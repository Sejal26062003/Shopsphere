package com.sejal.e_commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Entity
@Table(
        name = "orders",
        indexes = {
                @Index(
                        name = "idx_order_status_date",
                        columnList = "status, order_date"
                ),
                @Index(
                        name = "idx_order_user",
                        columnList = "user_id"
                )
        }
)
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // User who placed the order
    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    // Total bill amount
    private Double totalAmount;

    // PLACED, SHIPPED, DELIVERED, CANCELLED
    private String status;

    // Date and time of order
    private LocalDateTime orderDate;

    // COD, UPI, CARD etc.
    private String paymentMethod;

    // ONLINE: the Razorpay payment id. Manual UPI: the UTR the customer typed.
    private String paymentRef;

    // Where the money stands (set by the server only):
    //   PAID             paid online (verified with Razorpay) or COD collected
    //   COD              cash to collect on delivery
    //   UNVERIFIED       manual UPI: an admin must confirm the money arrived
    //   REFUND_DUE       cancelled, refund being sent
    //   REFUND_PROCESSING / REFUNDED / REFUND_FAILED
    @Column(length = 20)
    private String paymentStatus;

    // Shipping Address
    private String shippingAddress;

    // Contact number for delivery
    private String contactPhone;

    // Estimated delivery window (computed on order placement)
    private LocalDate estimatedDeliveryStart;

    private LocalDate estimatedDeliveryEnd;

    // One Order -> Many Order Items
    @OneToMany(
            mappedBy = "order",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            fetch = FetchType.EAGER
    )
    // Loads the items of a whole page of orders in one query
    @org.hibernate.annotations.BatchSize(size = 50)
    private List<OrderItem> orderItems = new ArrayList<>();
}