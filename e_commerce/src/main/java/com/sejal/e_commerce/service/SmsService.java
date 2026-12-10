package com.sejal.e_commerce.service;

import com.twilio.Twilio;
import com.twilio.exception.ApiException;
import com.twilio.rest.api.v2010.account.Message;
import com.twilio.type.PhoneNumber;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * Sends password-reset codes by SMS through Twilio.
 *
 * TWILIO_FROM_NUMBER must be a number BOUGHT IN YOUR TWILIO ACCOUNT in
 * international format (e.g. +15551234567), or a Messaging Service SID
 * (MG...). A normal mobile number cannot be used as the sender.
 * The settings are checked once at startup and any problem is explained
 * in the console.
 */
@Service
public class SmsService {

    private static final String DEFAULT_COUNTRY_CODE = "+91";

    private static final Pattern ACCOUNT_SID = Pattern.compile("^AC[0-9a-fA-F]{32}$");
    private static final Pattern E164 = Pattern.compile("^\\+[1-9]\\d{7,14}$");
    private static final Pattern MESSAGING_SERVICE = Pattern.compile("^MG[0-9a-fA-F]{32}$");

    // Common Twilio error codes, explained in plain words for the console
    private static final Map<Integer, String> EXPLAIN = Map.of(
            20003, "Wrong TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN.",
            21211, "The customer's phone number is not a valid number.",
            21212, "TWILIO_FROM_NUMBER is not a valid sender. Use a number bought in Twilio (+1...) or a Messaging Service SID (MG...).",
            21606, "TWILIO_FROM_NUMBER is not a Twilio number that can send SMS.",
            21659, "TWILIO_FROM_NUMBER is not a number from your Twilio account.",
            21608, "Twilio TRIAL account: it can only text numbers verified in the Twilio console (Phone Numbers > Verified Caller IDs). Verify the number or upgrade the account.",
            21408, "SMS to this country is not enabled. Twilio console > Messaging > Settings > Geo permissions: enable India.",
            21612, "Twilio can't send from this sender to this destination (check Geo permissions and the sender number).",
            21610, "The customer replied STOP to your Twilio number, so Twilio blocks messages to them."
    );

    @Value("${twilio.account-sid:}")
    private String accountSid;

    @Value("${twilio.auth-token:}")
    private String authToken;

    @Value("${twilio.from-number:}")
    private String fromNumber;

    private boolean configured;
    private boolean useMessagingService;

    // Validate the settings once, and initialise Twilio once (not per SMS)
    @PostConstruct
    void checkSettings() {

        if (blank(accountSid) && blank(authToken) && blank(fromNumber)) {
            System.out.println("[SMS] Twilio is not set up: phone (SMS) password reset is switched off.");
            return;
        }

        String sid = trim(accountSid);
        String from = trim(fromNumber);

        if (!ACCOUNT_SID.matcher(sid).matches()) {
            warn("TWILIO_ACCOUNT_SID should start with AC and be 34 characters (copy it from the Twilio console home page).");
            return;
        }

        if (blank(authToken)) {
            warn("TWILIO_AUTH_TOKEN is empty.");
            return;
        }

        if (MESSAGING_SERVICE.matcher(from).matches()) {
            useMessagingService = true;
        } else if (!E164.matcher(from).matches()) {
            warn("TWILIO_FROM_NUMBER must be a phone number bought in your Twilio account, written with + and country code "
                    + "(e.g. +15551234567), or a Messaging Service SID starting with MG. A personal mobile number cannot send SMS through Twilio.");
            return;
        }

        Twilio.init(sid, trim(authToken));
        configured = true;

        System.out.println("[SMS] Twilio ready, sending from " + mask(from) + ".");
    }

    public boolean isConfigured() {
        return configured;
    }

    public void sendOtp(String phone, String otp) {

        if (!configured) {
            throw new IllegalStateException("SMS is not configured");
        }

        String to = toE164(phone);
        String body = "Your ShopSphere password reset code is " + otp
                + ". It expires in 10 minutes. Don't share it with anyone.";

        try {
            Message message = useMessagingService
                    ? Message.creator(new PhoneNumber(to), trim(fromNumber), body).create()
                    : Message.creator(new PhoneNumber(to), new PhoneNumber(trim(fromNumber)), body).create();

            // No code and no full phone number in the logs
            System.out.println("[SMS] Sent to " + mask(to) + " (Twilio status: " + message.getStatus() + ")");

        } catch (ApiException e) {

            String reason = EXPLAIN.getOrDefault(e.getCode(), e.getMessage());

            System.err.println("[SMS] Twilio refused the message to " + mask(to)
                    + " (error " + e.getCode() + "): " + reason);

            throw e;
        }
    }

    private String toE164(String phone) {

        String digits = phone == null ? "" : phone.trim().replaceAll("\\D", "");

        if (digits.isEmpty()) {
            return phone;
        }

        // A 10-digit number is treated as an Indian number by default.
        if (digits.length() == 10) {
            return DEFAULT_COUNTRY_CODE + digits;
        }

        return "+" + digits;
    }

    // "+919876543210" -> "+91******3210"
    private static String mask(String value) {
        if (value == null || value.length() <= 4) {
            return "****";
        }
        int keep = value.startsWith("+") ? 3 : 0;
        return value.substring(0, keep)
                + "*".repeat(Math.max(0, value.length() - keep - 4))
                + value.substring(value.length() - 4);
    }

    private static void warn(String problem) {
        System.err.println("==============================================================");
        System.err.println("[SMS] Phone (SMS) password reset is OFF: " + problem);
        System.err.println("==============================================================");
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }
}
