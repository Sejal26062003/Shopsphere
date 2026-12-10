package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import java.util.List;

/**
 * Database-side aggregation for the admin analytics dashboard.
 *
 * All aggregation is done with GROUP BY in SQL so that only a handful
 * of summary rows are moved to the application — this stays fast even
 * for millions of orders / events (the heavy lifting happens on indexed
 * columns inside the database).
 *
 * Extends the {@link Repository} marker interface only so Spring Data's
 * bootstrapping registers it as a bean (no entity CRUD is exposed).
 */
public interface AnalyticsRepository
        extends Repository<AnalyticsEvent, Long> {

    // One row per month:
    // [month "yyyy-MM", ordersCount, revenue, loss]
    @Query(
            value = "SELECT " +
                    "  TO_CHAR(o.order_date, 'YYYY-MM') AS month, " +
                    "  COUNT(*) AS orders_count, " +
                    "  COALESCE(SUM(CASE " +
                    "    WHEN o.status <> 'CANCELLED' " +
                    "    THEN o.total_amount ELSE 0 END), 0) AS revenue, " +
                    "  COALESCE(SUM(CASE " +
                    "    WHEN o.status = 'CANCELLED' " +
                    "    THEN o.total_amount ELSE 0 END), 0) AS loss " +
                    "FROM orders o " +
                    "GROUP BY TO_CHAR(o.order_date, 'YYYY-MM') " +
                    "ORDER BY month",
            nativeQuery = true
    )
    List<Object[]> monthlyOrderStats();

    // One row per month:
    // [month "yyyy-MM", cartAdds, cartUsers]
    @Query(
            value = "SELECT " +
                    "  TO_CHAR(e.occurred_at, 'YYYY-MM') AS month, " +
                    "  COUNT(*) AS adds, " +
                    "  COUNT(DISTINCT e.user_id) AS users " +
                    "FROM analytics_events e " +
                    "WHERE e.event_type = 'CART_ADD' " +
                    "GROUP BY TO_CHAR(e.occurred_at, 'YYYY-MM') " +
                    "ORDER BY month",
            nativeQuery = true
    )
    List<Object[]> monthlyCartAdds();

    // One row per month:
    // [month "yyyy-MM", wishlistAdds, wishlistUsers]
    @Query(
            value = "SELECT " +
                    "  TO_CHAR(e.occurred_at, 'YYYY-MM') AS month, " +
                    "  COUNT(*) AS adds, " +
                    "  COUNT(DISTINCT e.user_id) AS users " +
                    "FROM analytics_events e " +
                    "WHERE e.event_type = 'WISHLIST_ADD' " +
                    "GROUP BY TO_CHAR(e.occurred_at, 'YYYY-MM') " +
                    "ORDER BY month",
            nativeQuery = true
    )
    List<Object[]> monthlyWishlistAdds();

    // Live snapshot of the cart table:
    // [items, distinctUsers]
    @Query(
            value = "SELECT COUNT(*), COUNT(DISTINCT user_id) FROM cart",
            nativeQuery = true
    )
    List<Object[]> cartSnapshot();

    // Live snapshot of the wishlist table:
    // [items, distinctUsers]
    @Query(
            value = "SELECT COUNT(*), COUNT(DISTINCT user_id) FROM wishlist",
            nativeQuery = true
    )
    List<Object[]> wishlistSnapshot();

    // Top 10 products by sales revenue (ignores cancelled orders):
    // [productId, productName, revenue, units]
    @Query(
            value = "SELECT " +
                    "  oi.product_id, " +
                    "  COALESCE(MAX(p.name), " +
                    "    'Deleted product #' || CAST(oi.product_id AS TEXT)), " +
                    "  COALESCE(SUM(oi.subtotal), 0), " +
                    "  COALESCE(SUM(oi.quantity), 0) " +
                    "FROM order_items oi " +
                    "JOIN orders o ON o.id = oi.order_id " +
                    "LEFT JOIN products p ON p.id = oi.product_id " +
                    "WHERE o.status <> 'CANCELLED' " +
                    "GROUP BY oi.product_id " +
                    "ORDER BY SUM(oi.subtotal) DESC " +
                    "LIMIT 10",
            nativeQuery = true
    )
    List<Object[]> topProducts();
}