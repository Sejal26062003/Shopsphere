package com.sejal.e_commerce.service;

import com.sejal.e_commerce.config.CatalogCache;
import com.sejal.e_commerce.dto.UpiPaymentInfo;
import com.sejal.e_commerce.entity.Cart;
import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.OrderItem;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.OrderItemRepository;
import com.sejal.e_commerce.repository.OrderRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;
    private final CatalogCache catalogCache;
    private final com.sejal.e_commerce.payment.RefundService refundService;

    @Value("${upi.merchant.id}")
    private String upiId;

    @Value("${upi.merchant.name}")
    private String upiName;

    public OrderService(OrderRepository orderRepository,
                        CartRepository cartRepository,
                        ProductRepository productRepository,
                        OrderItemRepository orderItemRepository,
                        CatalogCache catalogCache,
                        com.sejal.e_commerce.payment.RefundService refundService) {

        this.orderRepository = orderRepository;
        this.cartRepository = cartRepository;
        this.productRepository = productRepository;
        this.orderItemRepository = orderItemRepository;
        this.catalogCache = catalogCache;
        this.refundService = refundService;
    }

    // One line of an order. unitPricePaise = the price that was PAID
    // (online payments); null = use the product's current price (COD).
    public record Line(Long productId, int quantity, Long unitPricePaise) {
    }

    private static final java.util.regex.Pattern UTR =
            java.util.regex.Pattern.compile("^[A-Za-z0-9]{12,16}$");

    /**
     * Checkout without the payment gateway: Cash on Delivery, or the
     * shop's own UPI QR. Razorpay payments go through PaymentService.
     */
    @Transactional
    public Order placeOrder(Order request) {

        Long userId = request.getUser().getId();

        // A real number and an address with a PIN code, cleaned up for saving
        String address = ContactRules.address(request.getShippingAddress());
        String phone = ContactRules.phone(request.getContactPhone());

        String method = request.getPaymentMethod() == null || request.getPaymentMethod().isBlank()
                ? "COD"
                : request.getPaymentMethod().trim().toUpperCase();

        String paymentStatus;
        String paymentRef = null;

        switch (method) {
            case "COD" -> paymentStatus = "COD";
            case "UPI" -> {
                // The shop's own UPI QR (money goes straight to the owner's
                // UPI account). Always available, alongside Razorpay.
                paymentRef = request.getPaymentRef() == null ? "" : request.getPaymentRef().trim();
                if (!UTR.matcher(paymentRef).matches()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "UPI transaction reference (UTR) must be 12-16 letters or digits");
                }
                // A typed UTR proves nothing: an admin must confirm the money
                paymentStatus = "UNVERIFIED";
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unsupported payment method");
        }

        List<Cart> cartItems = cartRepository.findByUserId(userId);

        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your cart is empty");
        }

        List<Line> lines = cartItems.stream()
                .map(c -> new Line(c.getProduct().getId(), c.getQuantity(), null))
                .toList();

        Order order = createOrder(userId, address, phone,
                method, paymentRef, paymentStatus, lines);

        cartRepository.deleteByUserId(userId);

        return order;
    }

    /**
     * Builds and saves an order, taking stock atomically for every line.
     * If any product has run out, the whole thing rolls back (CONFLICT).
     */
    @Transactional
    public Order createOrder(Long userId, String address, String phone,
                             String method, String paymentRef, String paymentStatus,
                             List<Line> lines) {

        if (address == null || address.isBlank() || address.length() > 500
                || phone == null || !phone.trim().matches("\\d{10}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A delivery address and a 10-digit contact number are required");
        }

        com.sejal.e_commerce.entity.User user = new com.sejal.e_commerce.entity.User();
        user.setId(userId);

        Order order = new Order();
        order.setUser(user);
        order.setShippingAddress(address.trim());
        order.setContactPhone(phone.trim());
        order.setPaymentMethod(method);
        order.setPaymentRef(paymentRef);
        order.setPaymentStatus(paymentStatus);
        order.setStatus("PLACED");
        order.setOrderDate(LocalDateTime.now());

        // Estimated delivery window: 5 to 7 days from today
        LocalDate today = LocalDate.now();
        order.setEstimatedDeliveryStart(today.plusDays(5));
        order.setEstimatedDeliveryEnd(today.plusDays(7));

        Order savedOrder = orderRepository.save(order);

        double totalAmount = 0;

        for (Line line : lines) {

            Products product = productRepository.findById(line.productId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                            "A product in your order is no longer available"));

            // Atomic "take if available": safe when many people check out
            // at once. Failing here rolls the whole order back.
            if (productRepository.takeStock(product.getId(), line.quantity()) == 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        product.getName() + " is out of stock"
                );
            }

            double unitPrice = line.unitPricePaise() != null
                    ? line.unitPricePaise() / 100.0
                    : product.getCurrentPrice();

            OrderItem orderItem = new OrderItem();

            orderItem.setOrder(savedOrder);
            orderItem.setProduct(product);
            orderItem.setQuantity(line.quantity());
            orderItem.setPrice(unitPrice);

            // Cost snapshot for profit reports (null if not set yet)
            orderItem.setCostPrice(product.getCostPrice());

            double subtotal = unitPrice * line.quantity();

            orderItem.setSubtotal(subtotal);

            orderItemRepository.save(orderItem);

            savedOrder.getOrderItems().add(orderItem);

            totalAmount += subtotal;
        }

        savedOrder.setTotalAmount(Math.round(totalAmount * 100) / 100.0);

        orderRepository.save(savedOrder);

        // Stock changed: shoppers should see the new numbers
        catalogCache.evictProductsAfterCommit();

        return savedOrder;
    }

    public Order getOrder(Long orderId) {

        return orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));
    }

    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    public UpiPaymentInfo getUpiPaymentInfo(Long userId) {

        double totalAmount = 0;

        List<Cart> cartItems =
                cartRepository.findByUserId(userId);

        for (Cart cart : cartItems) {

            Products product = productRepository.findById(
                    cart.getProduct().getId()
            ).orElse(null);

            if (product != null) {
                totalAmount +=
                        product.getCurrentPrice() * cart.getQuantity();
            }
        }

        totalAmount = Math.round(totalAmount * 100) / 100.0;

        String note = "ShopSphere order payment";

        String upiString =
                "upi://pay?pa=" + encode(upiId)
                        + "&pn=" + encode(upiName)
                        + "&am=" + String.format(java.util.Locale.ROOT, "%.2f", totalAmount)
                        + "&tn=" + encode(note)
                        + "&cu=INR";

        return new UpiPaymentInfo(
                totalAmount,
                upiId,
                upiName,
                note,
                upiString
        );
    }

    private String encode(String value) {
        return URLEncoder.encode(
                value == null ? "" : value,
                StandardCharsets.UTF_8
        );
    }

    public List<Order> getOrdersByUser(Long userId) {
        return orderRepository.findByUserIdOrderByIdDesc(userId);
    }

    @Transactional
    public Order cancelOrder(Long orderId) {

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Order not found"
                ));

        if (!"PLACED".equals(order.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only placed orders can be cancelled"
            );
        }

        LocalDateTime orderDate = order.getOrderDate();

        if (orderDate == null
                || orderDate.isBefore(
                LocalDateTime.now().minusMinutes(30))) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order can only be cancelled within 30 minutes "
                            + "of placing it"
            );
        }

        order.setStatus("CANCELLED");

        restock(order);
        refundIfPaidOnline(order);

        return orderRepository.save(order);
    }

    // A cancelled order that was paid online gets its money back
    // automatically, once the cancellation has been saved
    private void refundIfPaidOnline(Order order) {

        if (!"ONLINE".equals(order.getPaymentMethod()) || !"PAID".equals(order.getPaymentStatus())) {
            return;
        }

        order.setPaymentStatus("REFUND_DUE");
        Long orderId = order.getId();

        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        try {
                            refundService.refundOrder(orderId);
                        } catch (RuntimeException e) {
                            // Stays REFUND_DUE / REFUND_FAILED: admins can retry
                            System.err.println("[PAYMENTS] Refund for order #" + orderId
                                    + " not sent: " + e.getMessage());
                        }
                    }
                });
    }

    // Manual UPI (no gateway): an admin confirms the money reached the bank
    @Transactional
    public Order confirmManualPayment(Long orderId) {

        Order order = getOrder(orderId);

        if (!isUnverified(order)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This order has no payment waiting for confirmation");
        }

        order.setPaymentStatus("PAID");
        return orderRepository.save(order);
    }

    private static boolean isUnverified(Order order) {
        return "UNVERIFIED".equals(order.getPaymentStatus())
                || (order.getPaymentStatus() == null && "UPI".equals(order.getPaymentMethod()));
    }

    // Give the stock of a cancelled order back to the products
    private void restock(Order order) {

        for (OrderItem item : order.getOrderItems()) {

            if (item.getProduct() == null) {
                continue;
            }

            productRepository.returnStock(item.getProduct().getId(), item.getQuantity());
        }

        catalogCache.evictProductsAfterCommit();
    }

    // =========================
    // ADMIN: ORDER MANAGEMENT
    // =========================

    // Which status an order may move to next. Delivered and cancelled
    // orders are final, so history can't be rewritten.
    private static final java.util.Map<String, java.util.Set<String>> NEXT_STATUS =
            java.util.Map.of(
                    "PLACED", java.util.Set.of("SHIPPED", "CANCELLED"),
                    "SHIPPED", java.util.Set.of("DELIVERED", "CANCELLED"),
                    "DELIVERED", java.util.Set.of(),
                    "CANCELLED", java.util.Set.of()
            );

    public static final java.util.Set<String> STATUSES = NEXT_STATUS.keySet();

    public org.springframework.data.domain.Page<Order> getOrdersPage(
            String status,
            org.springframework.data.domain.Pageable pageable) {

        if (status == null || status.isBlank()) {
            return orderRepository.findAll(pageable);
        }

        if (!STATUSES.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Unknown order status");
        }

        return orderRepository.findByStatus(status, pageable);
    }

    @Transactional
    public Order adminUpdateStatus(Long orderId, String newStatus) {

        Order order = getOrder(orderId);

        String current = order.getStatus();

        if (newStatus == null
                || !NEXT_STATUS.getOrDefault(current, java.util.Set.of())
                .contains(newStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "An order that is " + current
                            + " cannot be changed to " + newStatus);
        }

        // Never ship goods for a UPI payment nobody has checked
        if ("SHIPPED".equals(newStatus) && isUnverified(order)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Confirm that the UPI payment reached your bank before shipping");
        }

        if ("CANCELLED".equals(newStatus)) {
            restock(order);
            refundIfPaidOnline(order);
        }

        // Cash on delivery is collected when the parcel is delivered
        if ("DELIVERED".equals(newStatus) && "COD".equals(order.getPaymentStatus())) {
            order.setPaymentStatus("PAID");
        }

        order.setStatus(newStatus);

        return orderRepository.save(order);
    }
}