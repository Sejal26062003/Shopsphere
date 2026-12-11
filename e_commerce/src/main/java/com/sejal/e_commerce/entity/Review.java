package com.sejal.e_commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A customer's star rating and (optional) comment on a product.
 * The unique constraint guarantees one review per person per product;
 * posting again edits the existing one.
 */
@Getter
@Setter
@Entity
@Table(
        name = "product_reviews",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_review_product_user",
                columnNames = {"product_id", "user_id"}),
        indexes = {
                // "Newest reviews of this product"
                @Index(name = "idx_reviews_product_updated", columnList = "product_id, updated_at")
        }
)
public class Review {

    public static final int MAX_COMMENT = 1000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    // 1 to 5
    @Column(nullable = false)
    private Integer rating;

    @Column(length = MAX_COMMENT)
    private String comment;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
