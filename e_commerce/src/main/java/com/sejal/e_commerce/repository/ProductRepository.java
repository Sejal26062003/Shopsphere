package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.Products;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductRepository extends JpaRepository<Products, Long> {

    Page<Products> findByCategoryId(
            Long categoryId,
            Pageable pageable
    );

    List<Products> findByNameContainingIgnoreCase(String keyword);

    // Admin product list with search, one page at a time
    Page<Products> findByNameContainingIgnoreCase(String keyword, Pageable pageable);

    // One SQL statement, so two admins updating at once can't corrupt it
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query(
            "UPDATE Products p SET p.stock = :stock WHERE p.id = :id")
    int setStock(
            @org.springframework.data.repository.query.Param("id") Long id,
            @org.springframework.data.repository.query.Param("stock") int stock);

    // Checkout: takes `qty` units ONLY if that many are left, in one
    // statement. Returns 0 when there isn't enough stock. Two shoppers
    // buying the last item at the same moment can't both get it.
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query(
            "UPDATE Products p SET p.stock = p.stock - :qty WHERE p.id = :id AND p.stock >= :qty")
    int takeStock(
            @org.springframework.data.repository.query.Param("id") Long id,
            @org.springframework.data.repository.query.Param("qty") int qty);

    // Cancellation: gives units back, also in one statement
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query(
            "UPDATE Products p SET p.stock = p.stock + :qty WHERE p.id = :id")
    int returnStock(
            @org.springframework.data.repository.query.Param("id") Long id,
            @org.springframework.data.repository.query.Param("qty") int qty);

    long countByStockLessThanEqual(int stock);

    long countByStock(int stock);

    // Lowest stock first, for the restock list
    List<Products> findTop8ByStockLessThanEqualOrderByStockAsc(int stock);

    // Units sold per product (cancelled orders excluded), for a set of ids.
    // [productId, units]
    @org.springframework.data.jpa.repository.Query(
            value = "SELECT oi.product_id, COALESCE(SUM(oi.quantity), 0) "
                    + "FROM order_items oi "
                    + "JOIN orders o ON o.id = oi.order_id "
                    + "WHERE o.status <> 'CANCELLED' AND oi.product_id IN (:ids) "
                    + "GROUP BY oi.product_id",
            nativeQuery = true)
    List<Object[]> unitsSoldFor(
            @org.springframework.data.repository.query.Param("ids")
            java.util.Collection<Long> ids);

    List<Products> findByCategoryIdAndPriceBetween(
            Long categoryId,
            Double minPrice,
            Double maxPrice,
            Pageable pageable
    );
}