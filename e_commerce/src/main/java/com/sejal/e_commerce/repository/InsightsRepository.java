package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Aggregations for the super admin insights dashboard.
 *
 * Every query sums inside PostgreSQL (GROUP BY / FILTER) over a date
 * range on indexed columns, so only a few summary rows travel to Java,
 * however many orders and events exist. Ranges are [from, to).
 * Cancelled orders never count as sales.
 */
public interface InsightsRepository extends Repository<AnalyticsEvent, Long> {

    // [orders, revenue, cancelledOrders, cancelledValue, buyingCustomers]
    @Query(value = "SELECT "
            + " COUNT(*) FILTER (WHERE status <> 'CANCELLED'), "
            + " COALESCE(SUM(total_amount) FILTER (WHERE status <> 'CANCELLED'), 0), "
            + " COUNT(*) FILTER (WHERE status = 'CANCELLED'), "
            + " COALESCE(SUM(total_amount) FILTER (WHERE status = 'CANCELLED'), 0), "
            + " COUNT(DISTINCT user_id) FILTER (WHERE status <> 'CANCELLED') "
            + "FROM orders WHERE order_date >= :from AND order_date < :to",
            nativeQuery = true)
    List<Object[]> orderTotals(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // [unitsSold, revenueWithKnownCost, costOfThoseUnits, itemRevenue]
    @Query(value = "SELECT "
            + " COALESCE(SUM(oi.quantity), 0), "
            + " COALESCE(SUM(oi.subtotal) FILTER (WHERE oi.cost_price IS NOT NULL), 0), "
            + " COALESCE(SUM(oi.cost_price * oi.quantity) FILTER (WHERE oi.cost_price IS NOT NULL), 0), "
            + " COALESCE(SUM(oi.subtotal), 0) "
            + "FROM order_items oi JOIN orders o ON o.id = oi.order_id "
            + "WHERE o.status <> 'CANCELLED' AND o.order_date >= :from AND o.order_date < :to",
            nativeQuery = true)
    List<Object[]> itemTotals(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // [eventType, events, distinctUsers, distinctVisitors]
    @Query(value = "SELECT event_type, COUNT(*), COUNT(DISTINCT user_id), COUNT(DISTINCT visitor_id) "
            + "FROM analytics_events WHERE occurred_at >= :from AND occurred_at < :to "
            + "GROUP BY event_type",
            nativeQuery = true)
    List<Object[]> eventTotals(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Per day: [day, orders, revenue, profitOnKnownCost]
    @Query(value = "SELECT CAST(o.order_date AS date), COUNT(DISTINCT o.id), "
            + " COALESCE(SUM(oi.subtotal), 0), "
            + " COALESCE(SUM(oi.subtotal - oi.cost_price * oi.quantity) FILTER (WHERE oi.cost_price IS NOT NULL), 0) "
            + "FROM orders o JOIN order_items oi ON oi.order_id = o.id "
            + "WHERE o.status <> 'CANCELLED' AND o.order_date >= :from AND o.order_date < :to "
            + "GROUP BY CAST(o.order_date AS date)",
            nativeQuery = true)
    List<Object[]> dailySales(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Per day: [day, uniqueVisitors, logins]
    @Query(value = "SELECT CAST(occurred_at AS date), "
            + " COUNT(DISTINCT visitor_id) FILTER (WHERE event_type = 'VISIT'), "
            + " COUNT(*) FILTER (WHERE event_type = 'LOGIN') "
            + "FROM analytics_events "
            + "WHERE event_type IN ('VISIT', 'LOGIN') AND occurred_at >= :from AND occurred_at < :to "
            + "GROUP BY CAST(occurred_at AS date)",
            nativeQuery = true)
    List<Object[]> dailyTraffic(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Best sellers: [productId, name, units, revenue, profitOnKnownCost (null if no cost), stock]
    @Query(value = "SELECT oi.product_id, COALESCE(MAX(p.name), 'Deleted product'), "
            + " SUM(oi.quantity), SUM(oi.subtotal), "
            + " SUM(oi.subtotal - oi.cost_price * oi.quantity) FILTER (WHERE oi.cost_price IS NOT NULL), "
            + " MAX(p.stock) "
            + "FROM order_items oi JOIN orders o ON o.id = oi.order_id "
            + "LEFT JOIN products p ON p.id = oi.product_id "
            + "WHERE o.status <> 'CANCELLED' AND o.order_date >= :from AND o.order_date < :to "
            + "GROUP BY oi.product_id ORDER BY SUM(oi.quantity) DESC LIMIT 8",
            nativeQuery = true)
    List<Object[]> topProducts(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Most viewed products and what they sold: [productId, name, views, unitsSold]
    @Query(value = "SELECT p.id, p.name, v.views, COALESCE(s.units, 0) "
            + "FROM (SELECT product_id, COUNT(*) AS views FROM analytics_events "
            + "      WHERE event_type = 'PRODUCT_VIEW' AND occurred_at >= :from AND occurred_at < :to "
            + "      GROUP BY product_id) v "
            + "JOIN products p ON p.id = v.product_id "
            + "LEFT JOIN (SELECT oi.product_id, SUM(oi.quantity) AS units "
            + "      FROM order_items oi JOIN orders o ON o.id = oi.order_id "
            + "      WHERE o.status <> 'CANCELLED' AND o.order_date >= :from AND o.order_date < :to "
            + "      GROUP BY oi.product_id) s ON s.product_id = v.product_id "
            + "ORDER BY v.views DESC LIMIT 8",
            nativeQuery = true)
    List<Object[]> mostViewed(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Revenue by category: [category, revenue]
    @Query(value = "SELECT COALESCE(c.name, 'Uncategorised'), COALESCE(SUM(oi.subtotal), 0) "
            + "FROM order_items oi JOIN orders o ON o.id = oi.order_id "
            + "LEFT JOIN products p ON p.id = oi.product_id "
            + "LEFT JOIN categories c ON c.id = p.category_id "
            + "WHERE o.status <> 'CANCELLED' AND o.order_date >= :from AND o.order_date < :to "
            + "GROUP BY COALESCE(c.name, 'Uncategorised') ORDER BY 2 DESC",
            nativeQuery = true)
    List<Object[]> categoryRevenue(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Payment methods used: [method, orders]
    @Query(value = "SELECT COALESCE(payment_method, 'COD'), COUNT(*) FROM orders "
            + "WHERE status <> 'CANCELLED' AND order_date >= :from AND order_date < :to "
            + "GROUP BY COALESCE(payment_method, 'COD')",
            nativeQuery = true)
    List<Object[]> paymentMix(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // ---- Current state (not date-bound) ----

    // Carts waiting right now: [usersWithItems, valueInCarts]
    @Query(value = "SELECT COUNT(DISTINCT c.user_id), COALESCE(SUM(c.quantity * p.price), 0) "
            + "FROM cart c JOIN products p ON p.id = c.product_id",
            nativeQuery = true)
    List<Object[]> openCarts();

    // Most wishlisted: [productId, name, saves, price]
    @Query(value = "SELECT p.id, p.name, COUNT(w.id), MAX(p.price) "
            + "FROM wishlist w JOIN products p ON p.id = w.product_id "
            + "GROUP BY p.id, p.name ORDER BY COUNT(w.id) DESC LIMIT 5",
            nativeQuery = true)
    List<Object[]> mostWishlisted();

    // Customers with 2+ orders vs all buying customers (all time): [repeat, total]
    @Query(value = "SELECT COUNT(*) FILTER (WHERE n > 1), COUNT(*) "
            + "FROM (SELECT user_id, COUNT(*) AS n FROM orders "
            + "      WHERE status <> 'CANCELLED' GROUP BY user_id) t",
            nativeQuery = true)
    List<Object[]> repeatCustomers();

    // [productsWithoutCost, products]
    @Query(value = "SELECT COUNT(*) FILTER (WHERE cost_price IS NULL), COUNT(*) FROM products",
            nativeQuery = true)
    List<Object[]> costCoverage();
}
