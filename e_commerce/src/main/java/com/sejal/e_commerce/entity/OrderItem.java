package com.sejal.e_commerce.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(
        name = "order_items",
        indexes = {
                // Loading an order's lines, and sales per product
                @Index(name = "idx_order_items_order", columnList = "order_id"),
                @Index(name = "idx_order_items_product", columnList = "product_id")
        }
)
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Many OrderItems belong to one Order.
    // Hidden from JSON responses to avoid infinite recursion
    // (Order -> OrderItem -> Order).
    @JsonIgnore
    @ManyToOne
    @JoinColumn(name = "order_id")
    private Order order;

    // Many OrderItems can refer to one Product
    @ManyToOne
    @JoinColumn(name = "product_id")
    private Products product;

    // Quantity ordered
    private Integer quantity;

    // Product price at the time of purchase
    private Double price;

    // quantity × price
    private Double subtotal;

    // Cost of one unit at the time of sale (snapshot, so later cost
    // changes don't rewrite past profit). Never sent to customers.
    @JsonIgnore
    private Double costPrice;
}