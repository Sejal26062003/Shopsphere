package com.sejal.e_commerce.dto;

public class OtpResponse {

    private boolean success;

    private String message;

    // Only populated in development when no SMS gateway is
    // configured, so the phone OTP can still be tested.
    private String devOtp;

    public OtpResponse() {
    }

    public OtpResponse(boolean success, String message) {
        this.success = success;
        this.message = message;
    }

    public OtpResponse(boolean success, String message, String devOtp) {
        this.success = success;
        this.message = message;
        this.devOtp = devOtp;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getDevOtp() {
        return devOtp;
    }

    public void setDevOtp(String devOtp) {
        this.devOtp = devOtp;
    }
}