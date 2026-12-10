package com.sejal.e_commerce.dto;

public class ForgotPasswordRequest {

    // "EMAIL" or "PHONE"
    private String method;

    private String email;

    private String phone;

    public String getMethod() {
        return method;
    }

    public void setMethod(String method) {
        this.method = method;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }
}