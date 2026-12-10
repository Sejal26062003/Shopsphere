package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.dto.ForgotPasswordRequest;
import com.sejal.e_commerce.dto.OtpResponse;
import com.sejal.e_commerce.dto.OtpVerifyRequest;
import com.sejal.e_commerce.dto.ResetPasswordRequest;
import com.sejal.e_commerce.service.PasswordResetService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/password")
public class PasswordResetController {

    private final PasswordResetService passwordResetService;

    public PasswordResetController(
            PasswordResetService passwordResetService) {

        this.passwordResetService = passwordResetService;
    }

    // Step 1: send OTP to email or phone
    @PostMapping("/forgot")
    public OtpResponse forgotPassword(
            @RequestBody ForgotPasswordRequest request) {

        return passwordResetService.requestOtp(request);
    }

    // Step 2: verify the received OTP
    @PostMapping("/verify-otp")
    public OtpResponse verifyOtp(
            @RequestBody OtpVerifyRequest request) {

        return passwordResetService.verifyOtp(request);
    }

    // Step 3: verify OTP again and set the new password
    @PostMapping("/reset")
    public OtpResponse resetPassword(
            @RequestBody ResetPasswordRequest request) {

        return passwordResetService.resetPassword(request);
    }
}