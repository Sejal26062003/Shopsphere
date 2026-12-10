package com.sejal.e_commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * One online payment attempt (Razorpay), created BEFORE the customer pays.
 *
 * It freezes what is being bought and the amount (`items`, `amountPaise`)
 * so the order is built from exactly what was paid for, even if the cart
 * or prices change meanwhile. Unique Razorpay ids + a row lock during
 * fulfilment mean one payment can never create two orders.
 *
 * Status: CREATED -> PAID (order created)
 *                 -> FAILED
 *                 -> REFUNDED / REFUND_FAILED (sold out while paying)
 */
@Getter
@Setter
@Entity
@Table(
        name = "payments",
        indexes = {
                @Index(name = "idx_payments_user", columnList = "user_id"),
                @Index(name = "idx_payments_status_created", columnList = "status, created_at")
        }
)
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "razorpay_order_id", nullable = false, unique = true, length = 40)
    private String razorpayOrderId;

    @Column(name = "razorpay_payment_id", unique = true, length = 40)
    private String razorpayPaymentId;

    // Money is kept in paise (whole numbers): no rounding errors
    @Column(name = "amount_paise", nullable = false)
    private Long amountPaise;

    @Column(nullable = false, length = 20)
    private String status;

    // Frozen cart: "productId:quantity:unitPricePaise;..."
    @Column(nullable = false, columnDefinition = "TEXT")
    private String items;

    @Column(nullable = false, length = 500)
    private String shippingAddress;

    @Column(nullable = false, length = 20)
    private String contactPhone;

    // Our order, once created
    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    private LocalDateTime paidAt;

    @Column(length = 200)
    private String failureReason;
}
