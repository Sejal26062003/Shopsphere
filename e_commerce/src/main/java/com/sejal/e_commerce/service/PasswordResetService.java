package com.sejal.e_commerce.service;

import com.sejal.e_commerce.dto.ForgotPasswordRequest;
import com.sejal.e_commerce.dto.OtpResponse;
import com.sejal.e_commerce.dto.OtpVerifyRequest;
import com.sejal.e_commerce.dto.ResetPasswordRequest;
import com.sejal.e_commerce.entity.PasswordResetToken;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.repository.PasswordResetTokenRepository;
import com.sejal.e_commerce.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class PasswordResetService {

    private static final String EMAIL_METHOD = "EMAIL";
    private static final String PHONE_METHOD = "PHONE";
    private static final int OTP_VALID_MINUTES = 10;

    // A new code can be requested at most this often (matches the
    // "Resend code" timer on the page)
    private static final int RESEND_COOLDOWN_SECONDS = 12;

    private static final String GENERIC_SENT =
            "If the details are correct, a 6-digit code has been sent.";
    private static final int MAX_OTP_ATTEMPTS = 5;
    private static final String INVALID_OTP = "Invalid or expired OTP";

    private static final SecureRandom RANDOM = new SecureRandom();

    // Only for local testing without email/SMS: when true, the OTP is
    // sent back in the API response. Must stay false anywhere real,
    // because it lets anyone reset anyone's password.
    @Value("${app.otp.expose-in-response:false}")
    private boolean exposeOtpInResponse;

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final EmailService emailService;
    private final SmsService smsService;
    private final BCryptPasswordEncoder passwordEncoder;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            EmailService emailService,
            SmsService smsService,
            BCryptPasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.emailService = emailService;
        this.smsService = smsService;
        this.passwordEncoder = passwordEncoder;
    }

    // =========================
    // STEP 1 - SEND OTP
    // =========================

    public OtpResponse requestOtp(ForgotPasswordRequest request) {

        String method = normalizeMethod(request.getMethod());

        if (method == null) {
            return new OtpResponse(false,
                    "Please choose Email or Phone method");
        }

        if (method.equals(EMAIL_METHOD)
                && (request.getEmail() == null
                || request.getEmail().isBlank())) {
            return new OtpResponse(false,
                    "Email address is required");
        }

        if (method.equals(PHONE_METHOD)
                && (request.getPhone() == null
                || request.getPhone().isBlank())) {
            return new OtpResponse(false,
                    "Phone number is required");
        }

        // SMS not set up on the server: say so honestly (before looking up
        // any account, so this reveals nothing about who is registered)
        if (method.equals(PHONE_METHOD)
                && !smsService.isConfigured()
                && !exposeOtpInResponse) {
            return new OtpResponse(false,
                    "Codes by text message aren't available right now. "
                            + "Please choose Email instead.");
        }

        Optional<User> userOptional =
                method.equals(EMAIL_METHOD)
                        ? userRepository.findByEmail(
                        request.getEmail().trim())
                        : findUserByPhone(request.getPhone());

        // Do not reveal whether the account exists.
        if (userOptional.isEmpty()) {
            return new OtpResponse(true, GENERIC_SENT);
        }

        User user = userOptional.get();

        // Resend cooldown: a new code at most every 12 seconds per account,
        // so nobody can flood someone's phone or inbox (each SMS costs money).
        // Same answer as a real send, so it reveals nothing either.
        Optional<PasswordResetToken> previous =
                tokenRepository.findFirstByUserIdOrderByIdDesc(user.getId());

        if (previous.isPresent()) {
            LocalDateTime sentAt = previous.get().getExpiryDate()
                    .minusMinutes(OTP_VALID_MINUTES);
            if (sentAt.isAfter(LocalDateTime.now().minusSeconds(RESEND_COOLDOWN_SECONDS))) {
                return new OtpResponse(true, GENERIC_SENT);
            }
        }

        // 6-digit OTP from a cryptographically secure generator
        String otp = String.format("%06d", RANDOM.nextInt(1000000));

        // Remove old unused OTPs for this user
        tokenRepository.deleteByUserId(user.getId());

        PasswordResetToken resetToken =
                new PasswordResetToken();

        resetToken.setToken(otp);
        resetToken.setUser(user);
        resetToken.setExpiryDate(
                LocalDateTime.now().plusMinutes(OTP_VALID_MINUTES)
        );

        tokenRepository.save(resetToken);

        if (method.equals(EMAIL_METHOD)) {

            String emailText =
                    "Hello " + user.getName() + ",\n\n"
                            + "We received a request to reset your "
                            + "ShopSphere password.\n\n"
                            + "Your One-Time Password (OTP) is: "
                            + otp + "\n\n"
                            + "This OTP is valid for "
                            + OTP_VALID_MINUTES + " minutes.\n\n"
                            + "If you did not request this, you can "
                            + "safely ignore this email.\n\n"
                            + "Regards,\n"
                            + "ShopSphere";

            try {
                emailService.sendEmail(
                        user.getEmail(),
                        "ShopSphere - Password Reset OTP",
                        emailText
                );

                // Same words as for an unknown email: reveals nothing
                return new OtpResponse(true, GENERIC_SENT);
            } catch (RuntimeException e) {

                System.err.println(
                        "[EMAIL] SMTP send failed: " + e.getMessage()
                );

                return devResponse(GENERIC_SENT, otp);
            }
        }

        // PHONE method
        if (!smsService.isConfigured()) {
            // Only reachable in explicit dev mode (checked above)
            return devResponse(GENERIC_SENT, otp);
        }

        try {
            smsService.sendOtp(user.getPhone(), otp);
        } catch (RuntimeException e) {

            // The exact Twilio reason is printed by SmsService. The user gets
            // the same answer as for any number, so this reveals nothing;
            // the code can be re-requested with "Resend code".
            return devResponse(GENERIC_SENT, otp);
        }

        return new OtpResponse(true, GENERIC_SENT);
    }

    // Email/SMS could not deliver the OTP. Only in explicit dev mode is
    // it returned to the browser; otherwise it never leaves the server.
    private OtpResponse devResponse(String message, String otp) {

        if (exposeOtpInResponse) {
            System.err.println(
                    "[DEV OTP] app.otp.expose-in-response=true: returning "
                            + "the OTP in the response. Never enable this "
                            + "in production."
            );
            return new OtpResponse(true, message, otp);
        }

        return new OtpResponse(true, message);
    }

    // =========================
    // STEP 2 - VERIFY OTP
    // =========================

    public OtpResponse verifyOtp(OtpVerifyRequest request) {

        User user = resolveUser(
                request.getMethod(),
                request.getEmail(),
                request.getPhone()
        );

        if (user == null) {
            return new OtpResponse(false, INVALID_OTP);
        }

        PasswordResetToken token =
                findValidToken(user.getId(), request.getOtp());

        if (token == null) {
            return new OtpResponse(false, INVALID_OTP);
        }

        return new OtpResponse(true,
                "OTP verified successfully");
    }

    // =========================
    // STEP 3 - RESET PASSWORD
    // =========================

    public OtpResponse resetPassword(ResetPasswordRequest request) {

        String newPassword = request.getNewPassword();

        if (newPassword == null || newPassword.length() < 6) {
            return new OtpResponse(false,
                    "New password must be at least 6 characters");
        }

        User user = resolveUser(
                request.getMethod(),
                request.getEmail(),
                request.getPhone()
        );

        if (user == null) {
            return new OtpResponse(false, INVALID_OTP);
        }

        PasswordResetToken token =
                findValidToken(user.getId(), request.getOtp());

        if (token == null) {
            return new OtpResponse(false, INVALID_OTP);
        }

        user.setPassword(
                passwordEncoder.encode(newPassword)
        );

        // Log out every session that used the old password
        // (e.g. an attacker who had stolen a login token)
        user.markPasswordChanged();

        userRepository.save(user);

        // OTP can only be used once
        tokenRepository.delete(token);

        return new OtpResponse(true,
                "Password reset successfully");
    }

    // =========================
    // HELPERS
    // =========================

    private String normalizeMethod(String method) {

        if (method == null) {
            return null;
        }

        String normalized = method.trim().toUpperCase();

        if (!normalized.equals(EMAIL_METHOD)
                && !normalized.equals(PHONE_METHOD)) {
            return null;
        }

        return normalized;
    }

    private String cleanPhone(String phone) {
        return phone == null
                ? null
                : phone.trim().replaceAll("\\D", "");
    }

    private User resolveUser(
            String methodRaw,
            String email,
            String phone) {

        String method = normalizeMethod(methodRaw);

        if (method == null) {
            return null;
        }

        if (method.equals(EMAIL_METHOD)) {
            return email == null
                    ? null
                    : userRepository.findByEmail(email.trim())
                    .orElse(null);
        }

        String cleanedPhone = cleanPhone(phone);

        if (cleanedPhone == null || cleanedPhone.isEmpty()) {
            return null;
        }

        return findUserByPhone(phone).orElse(null);
    }

    // Stored phone formats vary (e.g. "9876543210", "+919876543210",
    // "91 98765 43210"), so try several candidate formats before giving up.
    private Optional<User> findUserByPhone(String phone) {

        if (phone == null) {
            return Optional.empty();
        }

        List<String> candidates = new ArrayList<>();

        candidates.add(phone.trim());

        String digits = cleanPhone(phone);

        if (!digits.isEmpty()) {
            candidates.add(digits);
        }

        if (digits.length() == 10) {
            candidates.add("91" + digits);
            candidates.add("+91" + digits);
        } else if (!digits.isEmpty()) {
            candidates.add("+" + digits);
        }

        for (String candidate : candidates) {

            Optional<User> userOptional =
                    userRepository.findByPhone(candidate);

            if (userOptional.isPresent()) {
                return userOptional;
            }
        }

        return Optional.empty();
    }

    private PasswordResetToken findValidToken(
            Long userId,
            String otp) {

        if (otp == null || otp.isBlank()) {
            return null;
        }

        // Each user has at most one active OTP (old ones are deleted
        // when a new one is requested).
        Optional<PasswordResetToken> tokenOptional =
                tokenRepository.findFirstByUserIdOrderByIdDesc(userId);

        if (tokenOptional.isEmpty()) {
            return null;
        }

        PasswordResetToken token = tokenOptional.get();

        if (token.getExpiryDate()
                .isBefore(LocalDateTime.now())) {

            tokenRepository.delete(token);

            return null;
        }

        boolean matches = MessageDigest.isEqual(
                token.getToken().getBytes(StandardCharsets.UTF_8),
                otp.trim().getBytes(StandardCharsets.UTF_8)
        );

        if (!matches) {

            // Limit guesses: a 6-digit OTP must not be brute-forced
            int attempts = (token.getFailedAttempts() == null
                    ? 0 : token.getFailedAttempts()) + 1;

            if (attempts >= MAX_OTP_ATTEMPTS) {
                tokenRepository.delete(token);
            } else {
                token.setFailedAttempts(attempts);
                tokenRepository.save(token);
            }

            return null;
        }

        return token;
    }
}