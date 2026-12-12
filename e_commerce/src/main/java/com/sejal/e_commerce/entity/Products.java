package com.sejal.e_commerce.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.sejal.e_commerce.config.SeasonSale;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.util.List;

@Getter
@Setter
@Entity
@Table(
        name = "products",
        indexes = {
                // Category pages and low-stock lists
                @Index(name = "idx_products_category", columnList = "category_id"),
                @Index(name = "idx_products_stock", columnList = "stock")
        }
)
public class Products {

    // Extra photos a product may have besides its main image
    public static final int MAX_GALLERY_IMAGES = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    private String description;

    private Double price;

    // What a customer pays right now during a sale; null = no sale (pay
    // "price"). Calculated, never stored and never accepted from a request.
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public Double getSalePrice() {
        return SeasonSale.reducedPrice(price);
    }

    // The price to charge. Every checkout must use this, not getPrice().
    @JsonIgnore
    public Double getCurrentPrice() {
        Double reduced = getSalePrice();
        return reduced != null ? reduced : price;
    }

    // What one unit costs the shop (used to calculate real profit).
    // Business-private: accepted from admins in requests but never
    // written into JSON, so the public /products API cannot leak it.
    // Admins read it through /admin/products instead.
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private Double costPrice;

    // Main (cover) image
    private String imageUrl;

    // Extra images shown in the product page slider, in order.
    // Stored in their own table (product_images), so products without
    // extra photos cost nothing. @BatchSize loads the photos of a whole
    // page of products in one query instead of one query per product.
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
            name = "product_images",
            joinColumns = @JoinColumn(name = "product_id")
    )
    @OrderColumn(name = "position")
    @Column(name = "url", length = 500, nullable = false)
    @BatchSize(size = 50)
    // null = "not sent" in a request (keeps the existing photos on edit);
    // products loaded from the database always have a list (maybe empty).
    private List<String> galleryImages;

    // Starting rating typed by an admin; shown only until the product has
    // real customer reviews
    private Double rating;

    // Real average and number of customer reviews. Calculated by
    // ReviewRepository.refreshProductRating only: never accepted from a
    // request, and never overwritten when an admin edits the product.
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(name = "review_average", insertable = false, updatable = false)
    private Double reviewAverage;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @Column(name = "review_count", insertable = false, updatable = false)
    private Integer reviewCount;

    // Available quantity in inventory
    private Integer stock;

    @ManyToOne
    @JoinColumn(name = "category_id")
    private Category category;
}
