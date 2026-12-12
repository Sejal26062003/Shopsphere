package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    Page<Review> findByProductId(Long productId, Pageable pageable);

    Optional<Review> findByProductIdAndUserId(Long productId, Long userId);

    // [stars, how many reviews gave that many stars]
    @Query("SELECT r.rating, COUNT(r) FROM Review r WHERE r.productId = :productId GROUP BY r.rating")
    List<Object[]> breakdown(@Param("productId") Long productId);

    // Which of these people really received the product?
    @Query(value = "SELECT DISTINCT o.user_id FROM order_items oi JOIN orders o ON o.id = oi.order_id "
            + "WHERE oi.product_id = :productId AND o.user_id IN (:userIds) AND o.status = 'DELIVERED'",
            nativeQuery = true)
    List<Long> verifiedBuyers(@Param("productId") Long productId,
                              @Param("userIds") Collection<Long> userIds);

    // Locks the product row, so reviews of the same product are saved one
    // after another and its average is never calculated from old data.
    // Empty = no such product.
    @Query(value = "SELECT id FROM products WHERE id = :productId FOR UPDATE", nativeQuery = true)
    Optional<Long> lockProduct(@Param("productId") Long productId);

    // Stores the product's average and count, so showing them on product
    // cards never has to read the reviews table
    @Modifying(flushAutomatically = true)
    @Query(value = "UPDATE products SET review_count = s.total, review_average = s.average "
            + "FROM (SELECT COUNT(*) AS total, ROUND(AVG(rating), 1) AS average "
            + "      FROM product_reviews WHERE product_id = :productId) s "
            + "WHERE products.id = :productId",
            nativeQuery = true)
    int refreshProductRating(@Param("productId") Long productId);

    @Modifying(flushAutomatically = true)
    @Query("DELETE FROM Review r WHERE r.productId = :productId")
    void deleteAllOfProduct(@Param("productId") Long productId);

    // Products this person reviewed, lowest id first (always locking in
    // the same order means two deletions can never block each other)
    @Query("SELECT DISTINCT r.productId FROM Review r WHERE r.userId = :userId ORDER BY r.productId")
    List<Long> productsReviewedBy(@Param("userId") Long userId);

    @Modifying(flushAutomatically = true)
    @Query("DELETE FROM Review r WHERE r.userId = :userId")
    void deleteAllOfUser(@Param("userId") Long userId);
}
