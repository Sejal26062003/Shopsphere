package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.config.CatalogCache;
import com.sejal.e_commerce.dto.AdminProductRow;
import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.enums.Role;
import com.sejal.e_commerce.repository.OrderRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import com.sejal.e_commerce.repository.UserRepository;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.OrderService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Store management for ADMIN and SUPER_ADMIN.
 *
 * Access is checked twice: SecurityConfig only lets ADMIN/SUPER_ADMIN
 * reach /admin/**, and every method here checks the role again (the
 * role comes from the database on every request, not from the token).
 * Every list is paginated with a hard size cap, so pages stay fast no
 * matter how many products, orders or users there are.
 */
@RestController
@RequestMapping("/admin")
public class AdminController {

    private static final int MAX_PAGE_SIZE = 50;
    private static final int LOW_STOCK = 5;
    private static final int MAX_STOCK = 1_000_000;

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final CatalogCache catalogCache;
    private final com.sejal.e_commerce.payment.RefundService refundService;

    public AdminController(ProductRepository productRepository,
                           OrderRepository orderRepository,
                           UserRepository userRepository,
                           OrderService orderService,
                           CatalogCache catalogCache,
                           com.sejal.e_commerce.payment.RefundService refundService) {
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
        this.catalogCache = catalogCache;
        this.refundService = refundService;
    }

    private static Pageable page(int page, int size, Sort sort) {
        return PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                sort);
    }

    // =========================
    // OVERVIEW (operational numbers, no money)
    // =========================

    @GetMapping("/overview")
    public Map<String, Object> overview() {

        CurrentUser.requireAdmin();

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("products", productRepository.count());
        result.put("lowStock", productRepository.countByStockLessThanEqual(LOW_STOCK));
        result.put("outOfStock", productRepository.countByStock(0));

        Map<String, Long> orders = new LinkedHashMap<>();
        for (String status : List.of("PLACED", "SHIPPED", "DELIVERED", "CANCELLED")) {
            orders.put(status, orderRepository.countByStatus(status));
        }
        result.put("orders", orders);

        result.put("customers", userRepository.countByRoleAndDeletedAtIsNull(Role.USER));
        result.put("admins", userRepository.countByRoleAndDeletedAtIsNull(Role.ADMIN)
                + userRepository.countByRoleAndDeletedAtIsNull(Role.SUPER_ADMIN));

        result.put("restock", rows(
                productRepository.findTop8ByStockLessThanEqualOrderByStockAsc(LOW_STOCK)));

        result.put("recentOrders",
                orderRepository.findAll(page(0, 6, Sort.by(Sort.Direction.DESC, "id")))
                        .getContent()
                        .stream()
                        .map(AdminController::orderSummary)
                        .toList());

        return result;
    }

    // =========================
    // PRODUCTS (with private cost, margin and units sold)
    // =========================

    @GetMapping("/products")
    public Page<AdminProductRow> products(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "newest") String sort) {

        CurrentUser.requireAdmin();

        Sort order = switch (sort) {
            case "stock" -> Sort.by("stock").ascending();
            case "price" -> Sort.by("price").descending();
            case "name" -> Sort.by("name").ascending();
            default -> Sort.by("id").descending();
        };

        String keyword = q.trim();

        if (keyword.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Search is too long");
        }

        Page<Products> result = keyword.isEmpty()
                ? productRepository.findAll(page(page, size, order))
                : productRepository.findByNameContainingIgnoreCase(keyword, page(page, size, order));

        Map<Long, Long> sold = unitsSold(result.getContent());

        return result.map(p -> AdminProductRow.of(p, sold.getOrDefault(p.getId(), 0L)));
    }

    @GetMapping("/products/{id}")
    public AdminProductRow product(@PathVariable Long id) {

        CurrentUser.requireAdmin();

        Products product = productRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Product not found"));

        return rows(List.of(product)).get(0);
    }

    // Quick stock update from the products table
    @PutMapping("/products/{id}/stock")
    @Transactional
    public Map<String, Object> updateStock(
            @PathVariable Long id,
            @RequestBody Map<String, Integer> body) {

        CurrentUser.requireAdmin();

        Integer stock = body.get("stock");

        if (stock == null || stock < 0 || stock > MAX_STOCK) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Stock must be a whole number from 0 to " + MAX_STOCK);
        }

        if (productRepository.setStock(id, stock) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }

        catalogCache.evictProductsAfterCommit();

        return Map.of("id", id, "stock", stock);
    }

    // =========================
    // ORDERS
    // =========================

    @GetMapping("/orders")
    public Page<Map<String, Object>> orders(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "") String status) {

        CurrentUser.requireAdmin();

        return orderService
                .getOrdersPage(status.trim(), page(page, size, Sort.by(Sort.Direction.DESC, "id")))
                .map(AdminController::orderDetail);
    }

    @PutMapping("/orders/{id}/status")
    public Map<String, Object> updateOrderStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        CurrentUser.requireAdmin();

        return orderDetail(orderService.adminUpdateStatus(id, body.get("status")));
    }

    // Manual UPI only: the admin has checked the money arrived in the bank
    @PutMapping("/orders/{id}/confirm-payment")
    public Map<String, Object> confirmPayment(@PathVariable Long id) {

        CurrentUser.requireAdmin();

        return orderDetail(orderService.confirmManualPayment(id));
    }

    // Try again to send a refund that Razorpay didn't accept the first time
    @PostMapping("/orders/{id}/refund")
    public Map<String, Object> retryRefund(@PathVariable Long id) {

        CurrentUser.requireAdmin();

        return orderDetail(refundService.refundOrder(id));
    }

    // =========================
    // USERS (list for SUPER_ADMIN's role management)
    // =========================

    @GetMapping("/users")
    public Page<Map<String, Object>> users(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "") String q) {

        CurrentUser.requireSuperAdmin();

        String keyword = q.trim();

        if (keyword.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Search is too long");
        }

        Pageable pageable = page(page, size, Sort.by("id").ascending());

        // Deleted accounts are not listed
        Page<User> result = keyword.isEmpty()
                ? userRepository.findByDeletedAtIsNull(pageable)
                : userRepository.findByDeletedAtIsNullAndNameContainingIgnoreCaseOrDeletedAtIsNullAndEmailContainingIgnoreCase(
                keyword, keyword, pageable);

        // Only what the page needs (no address / phone)
        return result.map(u -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", u.getId());
            row.put("name", u.getName());
            row.put("email", u.getEmail());
            row.put("role", u.getRole());
            return row;
        });
    }

    // =========================
    // HELPERS
    // =========================

    private Map<Long, Long> unitsSold(List<Products> products) {

        Map<Long, Long> sold = new HashMap<>();

        if (products.isEmpty()) {
            return sold;
        }

        List<Long> ids = products.stream().map(Products::getId).toList();

        for (Object[] row : productRepository.unitsSoldFor(ids)) {
            sold.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }

        return sold;
    }

    private List<AdminProductRow> rows(List<Products> products) {
        Map<Long, Long> sold = unitsSold(products);
        return products.stream()
                .map(p -> AdminProductRow.of(p, sold.getOrDefault(p.getId(), 0L)))
                .toList();
    }

    private static Map<String, Object> orderSummary(Order o) {

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", o.getId());
        row.put("status", o.getStatus());
        row.put("totalAmount", o.getTotalAmount());
        row.put("orderDate", o.getOrderDate());
        row.put("customer", o.getUser() == null ? null : o.getUser().getName());
        row.put("items", o.getOrderItems().stream().mapToInt(i -> i.getQuantity() == null ? 0 : i.getQuantity()).sum());
        return row;
    }

    private static Map<String, Object> orderDetail(Order o) {

        Map<String, Object> row = orderSummary(o);
        row.put("customerEmail", o.getUser() == null || o.getUser().getDeletedAt() != null
                ? null : o.getUser().getEmail());
        row.put("paymentMethod", o.getPaymentMethod());
        row.put("paymentRef", o.getPaymentRef());
        row.put("paymentStatus", o.getPaymentStatus() != null ? o.getPaymentStatus()
                : "UPI".equals(o.getPaymentMethod()) ? "UNVERIFIED" : "COD");
        row.put("shippingAddress", o.getShippingAddress());
        row.put("contactPhone", o.getContactPhone());
        row.put("lines", o.getOrderItems().stream().map(i -> {
            Map<String, Object> line = new LinkedHashMap<>();
            line.put("productId", i.getProduct() == null ? null : i.getProduct().getId());
            line.put("name", i.getProduct() == null ? "Deleted product" : i.getProduct().getName());
            line.put("imageUrl", i.getProduct() == null ? null : i.getProduct().getImageUrl());
            line.put("quantity", i.getQuantity());
            line.put("subtotal", i.getSubtotal());
            return line;
        }).toList());
        return row;
    }
}
