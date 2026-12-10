package com.sejal.e_commerce.payment;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Minimal, server-side-only client for the Razorpay REST API.
 *
 * - The key SECRET never leaves the server (only the public key id is
 *   given to browsers).
 * - Every signature check is HMAC-SHA256 compared in constant time.
 * - Short timeouts, so a slow gateway can't tie up the server.
 *
 * Settings (environment variables): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
 * RAZORPAY_WEBHOOK_SECRET. Test keys (rzp_test_...) move no real money.
 */
@Component
public class RazorpayClient {

    private static final Pattern KEY_ID = Pattern.compile("^rzp_(test|live)_[A-Za-z0-9]{8,32}$");

    @Value("${razorpay.key-id:}")
    private String keyId;

    @Value("${razorpay.key-secret:}")
    private String keySecret;

    @Value("${razorpay.webhook-secret:}")
    private String webhookSecret;

    private RestClient http;
    private boolean configured;

    @PostConstruct
    void init() {

        if (blank(keyId) && blank(keySecret)) {
            System.out.println("[PAYMENTS] Razorpay is not set up: online payment is off (Cash on Delivery still works).");
            return;
        }

        if (!KEY_ID.matcher(keyId.trim()).matches() || blank(keySecret)) {
            System.err.println("==============================================================");
            System.err.println("[PAYMENTS] Online payment is OFF: RAZORPAY_KEY_ID must look like rzp_test_xxxxx "
                    + "(or rzp_live_xxxxx) and RAZORPAY_KEY_SECRET must be set. Both are in the Razorpay "
                    + "Dashboard > Account & Settings > API Keys.");
            System.err.println("==============================================================");
            return;
        }

        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));

        http = RestClient.builder()
                .baseUrl("https://api.razorpay.com/v1")
                .requestFactory(factory)
                .defaultHeaders(headers -> headers.setBasicAuth(keyId.trim(), keySecret.trim()))
                .build();

        configured = true;

        System.out.println("[PAYMENTS] Razorpay ready in " + (isLiveMode() ? "LIVE" : "TEST")
                + " mode" + (blank(webhookSecret) ? " (webhook secret not set: webhook disabled)." : "."));
    }

    public boolean isConfigured() {
        return configured;
    }

    public boolean isLiveMode() {
        return keyId != null && keyId.trim().startsWith("rzp_live_");
    }

    public boolean webhookEnabled() {
        return configured && !blank(webhookSecret);
    }

    // Public key id: safe to give to the browser for Razorpay Checkout
    public String publicKeyId() {
        return configured ? keyId.trim() : null;
    }

    // ---------- API calls ----------

    public Map<String, Object> createOrder(long amountPaise, String receipt, Map<String, String> notes) {
        return post("/orders", Map.of(
                "amount", amountPaise,
                "currency", "INR",
                "receipt", receipt,
                "notes", notes));
    }

    public Map<String, Object> fetchPayment(String paymentId) {
        return call(() -> http.get().uri("/payments/{id}", paymentId)
                .retrieve().body(MAP));
    }

    public Map<String, Object> capture(String paymentId, long amountPaise) {
        return post("/payments/" + paymentId + "/capture",
                Map.of("amount", amountPaise, "currency", "INR"));
    }

    public Map<String, Object> refund(String paymentId, long amountPaise, Map<String, String> notes) {
        return post("/payments/" + paymentId + "/refund",
                Map.of("amount", amountPaise, "speed", "normal", "notes", notes));
    }

    // ---------- Signatures ----------

    // Checkout success: HMAC_SHA256(order_id + "|" + payment_id, key_secret)
    public boolean verifyPaymentSignature(String orderId, String paymentId, String signature) {
        return configured && matches(orderId + "|" + paymentId, keySecret.trim(), signature);
    }

    // Webhook: HMAC_SHA256(raw request body, webhook_secret)
    public boolean verifyWebhookSignature(String rawBody, String signature) {
        return webhookEnabled() && matches(rawBody, webhookSecret.trim(), signature);
    }

    private static boolean matches(String payload, String secret, String signature) {

        if (signature == null || signature.isBlank()) {
            return false;
        }

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));

            // Constant-time comparison: no timing hints for attackers
            return MessageDigest.isEqual(
                    expected.getBytes(StandardCharsets.UTF_8),
                    signature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));

        } catch (Exception e) {
            return false;
        }
    }

    // ---------- plumbing ----------

    private static final ParameterizedTypeReference<Map<String, Object>> MAP =
            new ParameterizedTypeReference<>() { };

    private Map<String, Object> post(String path, Object body) {
        return call(() -> http.post().uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve().body(MAP));
    }

    private Map<String, Object> call(java.util.function.Supplier<Map<String, Object>> request) {

        if (!configured) {
            throw new RazorpayException("Online payment is not configured");
        }

        try {
            Map<String, Object> result = request.get();
            if (result == null) {
                throw new RazorpayException("Empty answer from Razorpay");
            }
            return result;

        } catch (RestClientResponseException e) {
            // Log Razorpay's reason for us; never echo raw gateway details to users
            System.err.println("[PAYMENTS] Razorpay error " + e.getStatusCode().value() + ": "
                    + e.getResponseBodyAsString());
            throw new RazorpayException("Razorpay refused the request (" + e.getStatusCode().value() + ")");

        } catch (RestClientException e) {
            System.err.println("[PAYMENTS] Could not reach Razorpay: " + e.getMessage());
            throw new RazorpayException("Payment service unreachable, please try again");
        }
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    public static class RazorpayException extends RuntimeException {
        public RazorpayException(String message) {
            super(message);
        }
    }
}
