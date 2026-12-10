package com.sejal.e_commerce.dto;

public class UpiPaymentInfo {

    private double totalAmount;

    private String upiId;

    private String payeeName;

    private String note;

    private String upiString;

    public UpiPaymentInfo() {
    }

    public UpiPaymentInfo(
            double totalAmount,
            String upiId,
            String payeeName,
            String note,
            String upiString) {

        this.totalAmount = totalAmount;
        this.upiId = upiId;
        this.payeeName = payeeName;
        this.note = note;
        this.upiString = upiString;
    }

    public double getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(double totalAmount) {
        this.totalAmount = totalAmount;
    }

    public String getUpiId() {
        return upiId;
    }

    public void setUpiId(String upiId) {
        this.upiId = upiId;
    }

    public String getPayeeName() {
        return payeeName;
    }

    public void setPayeeName(String payeeName) {
        this.payeeName = payeeName;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getUpiString() {
        return upiString;
    }

    public void setUpiString(String upiString) {
        this.upiString = upiString;
    }
}