package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.payment.PaymentService;
import com.sejal.e_commerce.security.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Online payment endpoints. create/verify need a logged-in customer
 * (the user always comes from the login token). The webhook is public
 * but only accepts requests signed with the Razorpay webhook secret.
 */
@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return paymentService.config();
    }

    @PostMapping("/create")
    public Map<String, Object> create(@RequestBody Map<String, String> body) {
        return paymentService.create(
                CurrentUser.id(),
                body.get("shippingAddress"),
                body.get("contactPhone"));
    }

    @PostMapping("/verify")
    public ResponseEntity<Order> verify(@RequestBody Map<String, String> body) {
        Order order = paymentService.verify(
                CurrentUser.id(),
                body.get("razorpayOrderId"),
                body.get("razorpayPaymentId"),
                body.get("razorpaySignature"));
        return new ResponseEntity<>(order, HttpStatus.CREATED);
    }

    // Razorpay → us. Raw body is needed to check the signature exactly.
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(
            @RequestBody String rawBody,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {

        if (!paymentService.webhookEnabled()) {
            return ResponseEntity.notFound().build();
        }

        paymentService.handleWebhook(rawBody, signature);
        return ResponseEntity.ok().build();
    }
}
