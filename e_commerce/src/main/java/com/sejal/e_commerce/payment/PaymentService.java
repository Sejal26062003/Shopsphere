package com.sejal.e_commerce.payment;

import com.sejal.e_commerce.entity.Cart;
import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.Payment;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.PaymentRepository;
import com.sejal.e_commerce.repository.UserRepository;
import com.sejal.e_commerce.service.OrderService;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Online payments (UPI, cards, netbanking) through Razorpay.
 *
 *  1. create:  the SERVER prices the cart from the database, freezes it,
 *              and opens a Razorpay order for that exact amount.
 *  2. verify:  after paying, the browser sends Razorpay's receipt. We
 *              check its HMAC signature AND ask Razorpay directly that
 *              the payment is real, captured, for this order and amount.
 *  3. webhook: Razorpay tells us directly too (signed), so the order is
 *              created even if the customer closed the tab mid-payment.
 *  Steps 2 and 3 both end in PaymentFulfilment, which is idempotent.
 */
@Service
public class PaymentService {

    private static final Pattern RZP_ORDER = Pattern.compile("^order_[A-Za-z0-9]{8,40}$");
    private static final Pattern RZP_PAYMENT = Pattern.compile("^pay_[A-Za-z0-9]{8,40}$");
    private static final Pattern SIGNATURE = Pattern.compile("^[0-9a-fA-F]{64}$");

    private static final long MIN_AMOUNT_PAISE = 100;            // ₹1 (Razorpay minimum)
    private static final long MAX_AMOUNT_PAISE = 50_00_000_00L;  // ₹50 lakh safety cap

    private final RazorpayClient razorpay;
    private final PaymentRepository paymentRepository;
    private final CartRepository cartRepository;
    private final UserRepository userRepository;
    private final PaymentFulfilment fulfilment;
    private final RefundService refundService;

    public PaymentService(RazorpayClient razorpay,
                          PaymentRepository paymentRepository,
                          CartRepository cartRepository,
                          UserRepository userRepository,
                          PaymentFulfilment fulfilment,
                          RefundService refundService) {
        this.razorpay = razorpay;
        this.paymentRepository = paymentRepository;
        this.cartRepository = cartRepository;
        this.userRepository = userRepository;
        this.fulfilment = fulfilment;
        this.refundService = refundService;
    }

    // What the checkout page needs to know (no secrets)
    public Map<String, Object> config() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("enabled", razorpay.isConfigured());
        result.put("mode", razorpay.isConfigured() ? (razorpay.isLiveMode() ? "live" : "test") : null);
        return result;
    }

    // =========================
    // 1. CREATE
    // =========================

    public Map<String, Object> create(Long userId, String address, String phone) {

        requireConfigured();

        if (address == null || address.isBlank() || address.length() > 500
                || phone == null || !phone.trim().matches("\\d{10}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A delivery address and a 10-digit contact number are required");
        }

        List<Cart> cart = cartRepository.findByUserId(userId);

        if (cart.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty");
        }

        // Price everything from the DATABASE, in paise; never trust the browser
        List<OrderService.Line> lines = new ArrayList<>();
        long total = 0;

        for (Cart item : cart) {

            Products product = item.getProduct();

            if (product.getStock() == null || product.getStock() < item.getQuantity()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        product.getName() + " doesn't have enough stock left");
            }

            long unitPaise = Math.round(product.getCurrentPrice() * 100);
            lines.add(new OrderService.Line(product.getId(), item.getQuantity(), unitPaise));
            total += unitPaise * item.getQuantity();
        }

        if (total < MIN_AMOUNT_PAISE || total > MAX_AMOUNT_PAISE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order amount is out of range");
        }

        String receipt = "u" + userId + "-" + UUID.randomUUID().toString().substring(0, 12);

        Map<String, Object> rzpOrder = razorpay.createOrder(total, receipt,
                Map.of("userId", String.valueOf(userId)));

        Payment payment = new Payment();
        payment.setUserId(userId);
        payment.setRazorpayOrderId((String) rzpOrder.get("id"));
        payment.setAmountPaise(total);
        payment.setStatus("CREATED");
        payment.setItems(PaymentItems.format(lines));
        payment.setShippingAddress(address.trim());
        payment.setContactPhone(phone.trim());
        payment.setCreatedAt(LocalDateTime.now());
        paymentRepository.save(payment);

        User user = userRepository.findById(userId).orElse(null);

        // Everything Razorpay Checkout needs in the browser; no secrets
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("keyId", razorpay.publicKeyId());
        result.put("razorpayOrderId", payment.getRazorpayOrderId());
        result.put("amount", total);
        result.put("currency", "INR");
        result.put("name", user == null ? "" : user.getName());
        result.put("email", user == null ? "" : user.getEmail());
        result.put("contact", phone.trim());
        return result;
    }

    // =========================
    // 2. VERIFY (browser came back from Razorpay)
    // =========================

    public Order verify(Long userId, String razorpayOrderId, String razorpayPaymentId, String signature) {

        requireConfigured();

        if (razorpayOrderId == null || !RZP_ORDER.matcher(razorpayOrderId).matches()
                || razorpayPaymentId == null || !RZP_PAYMENT.matcher(razorpayPaymentId).matches()
                || signature == null || !SIGNATURE.matcher(signature).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment details");
        }

        Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId)
                // Someone else's payment looks exactly like a missing one
                .filter(p -> p.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!razorpay.verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, signature)) {
            System.err.println("[PAYMENTS] Bad signature for " + razorpayOrderId + " (user " + userId + ")");
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment could not be verified");
        }

        confirmWithRazorpay(payment, razorpayPaymentId);

        return complete(payment, razorpayPaymentId);
    }

    // Ask Razorpay itself; the browser's word is never enough
    private void confirmWithRazorpay(Payment payment, String razorpayPaymentId) {

        Map<String, Object> p = razorpay.fetchPayment(razorpayPaymentId);

        boolean sameOrder = payment.getRazorpayOrderId().equals(p.get("order_id"));
        boolean sameAmount = p.get("amount") instanceof Number n && n.longValue() == payment.getAmountPaise();
        boolean inr = "INR".equals(p.get("currency"));
        String status = String.valueOf(p.get("status"));

        if (!sameOrder || !sameAmount || !inr) {
            System.err.println("[PAYMENTS] Payment " + razorpayPaymentId + " does not match " + payment.getRazorpayOrderId());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment could not be verified");
        }

        if ("authorized".equals(status)) {
            // Auto-capture is off in the Razorpay account: capture it now
            razorpay.capture(razorpayPaymentId, payment.getAmountPaise());
        } else if (!"captured".equals(status)) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,
                    "The payment was not completed. No money has been taken.");
        }
    }

    // Order creation, or an automatic refund if something sold out meanwhile
    private Order complete(Payment payment, String razorpayPaymentId) {

        try {
            return fulfilment.fulfil(payment.getId(), razorpayPaymentId);

        } catch (ResponseStatusException e) {

            String state = paymentRepository.findById(payment.getId())
                    .map(Payment::getStatus).orElse("");

            if (e.getStatusCode().value() == HttpStatus.CONFLICT.value()
                    && ("CREATED".equals(state) || "FAILED".equals(state))) {

                refundService.refundUnfulfilledPayment(payment.getId(), razorpayPaymentId,
                        String.valueOf(e.getReason()));

                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        e.getReason() + ". Your payment has been refunded automatically; "
                                + "it reaches your account in 5–7 working days.");
            }

            throw e;
        }
    }

    // =========================
    // 3. WEBHOOK (Razorpay calls us directly)
    // =========================

    @SuppressWarnings("unchecked")
    public void handleWebhook(String rawBody, String signature) {

        if (!razorpay.verifyWebhookSignature(rawBody, signature)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid signature");
        }

        Map<String, Object> event = JsonParserFactory.getJsonParser().parseMap(rawBody);
        String type = String.valueOf(event.get("event"));
        Map<String, Object> payload = (Map<String, Object>) event.getOrDefault("payload", Map.of());

        switch (type) {

            case "payment.captured" -> {
                Map<String, Object> entity = entity(payload, "payment");
                String orderId = (String) entity.get("order_id");
                String paymentId = (String) entity.get("id");
                Object amount = entity.get("amount");

                if (orderId == null || paymentId == null) return;

                paymentRepository.findByRazorpayOrderId(orderId).ifPresent(payment -> {
                    if (!(amount instanceof Number n) || n.longValue() != payment.getAmountPaise()) {
                        System.err.println("[PAYMENTS] Webhook amount mismatch for " + orderId);
                        return;
                    }
                    try {
                        complete(payment, paymentId);
                    } catch (ResponseStatusException e) {
                        System.err.println("[PAYMENTS] Webhook could not fulfil " + orderId + ": " + e.getReason());
                    }
                });
            }

            case "payment.failed" -> {
                Map<String, Object> entity = entity(payload, "payment");
                String orderId = (String) entity.get("order_id");
                if (orderId == null) return;
                paymentRepository.findByRazorpayOrderId(orderId).ifPresent(payment -> {
                    if ("CREATED".equals(payment.getStatus())) {
                        payment.setStatus("FAILED");
                        Object reason = entity.get("error_description");
                        payment.setFailureReason(reason == null ? null
                                : String.valueOf(reason).substring(0, Math.min(200, String.valueOf(reason).length())));
                        paymentRepository.save(payment);
                    }
                });
            }

            case "refund.processed" -> {
                Map<String, Object> entity = entity(payload, "refund");
                Object paymentId = entity.get("payment_id");
                if (paymentId != null) {
                    refundService.markRefundProcessed(String.valueOf(paymentId));
                }
            }

            default -> {
                // Other events are not needed
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> entity(Map<String, Object> payload, String key) {
        Object wrapper = payload.get(key);
        if (wrapper instanceof Map<?, ?> map && map.get("entity") instanceof Map<?, ?> entity) {
            return (Map<String, Object>) entity;
        }
        return Map.of();
    }

    public boolean webhookEnabled() {
        return razorpay.webhookEnabled();
    }

    private void requireConfigured() {
        if (!razorpay.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Online payment isn't available right now. Please choose Cash on Delivery.");
        }
    }
}
