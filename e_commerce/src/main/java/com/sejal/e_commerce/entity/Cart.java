package com.sejal.e_commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(
        name = "cart",
        indexes = {
                // "My cart" and "is this product already in my cart?"
                @Index(name = "idx_cart_user_product", columnList = "user_id, product_id"),
                @Index(name = "idx_cart_product", columnList = "product_id")
        }
)
public class Cart {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne
    @JoinColumn(name = "product_id")
    private Products product;

    private Integer quantity;
}