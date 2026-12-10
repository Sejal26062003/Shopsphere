package com.sejal.e_commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(
        name = "analytics_events",
        indexes = {
                @Index(
                        name = "idx_analytics_type_time",
                        columnList = "event_type, occurred_at"
                ),
                @Index(
                        name = "idx_analytics_visitor",
                        columnList = "visitor_id, event_type, occurred_at"
                )
        }
)
public class AnalyticsEvent {

    public static final String CART_ADD = "CART_ADD";
    public static final String WISHLIST_ADD = "WISHLIST_ADD";
    public static final String VISIT = "VISIT";
    public static final String PRODUCT_VIEW = "PRODUCT_VIEW";
    public static final String LOGIN = "LOGIN";
    public static final String LOGIN_FAILED = "LOGIN_FAILED";
    public static final String SIGNUP = "SIGNUP";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // One of the constants above
    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    // Random anonymous id the browser makes for itself (a UUID).
    // No IP address, name or device data is stored.
    @Column(name = "visitor_id", length = 36)
    private String visitorId;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "product_id")
    private Long productId;

    @Column(name = "quantity")
    private Integer quantity;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    public AnalyticsEvent() {
    }

    public AnalyticsEvent(String eventType,
                          Long userId,
                          Long productId,
                          Integer quantity,
                          LocalDateTime occurredAt) {
        this.eventType = eventType;
        this.userId = userId;
        this.productId = productId;
        this.quantity = quantity;
        this.occurredAt = occurredAt;
    }
}