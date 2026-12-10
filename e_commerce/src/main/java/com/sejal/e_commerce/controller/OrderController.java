package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.dto.UpiPaymentInfo;
import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/orders")

public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<Order> placeOrder(@RequestBody Order order) {

        // Only shipping / payment details come from the client.
        // The owner, items, total and status are decided by the server.
        order.setId(null);
        order.setUser(CurrentUser.reference());
        order.setOrderItems(new ArrayList<>());
        order.setTotalAmount(null);

        Order savedOrder = orderService.placeOrder(order);

        return new ResponseEntity<>(savedOrder, HttpStatus.CREATED);
    }

    // Every order in the shop: admins only
    @GetMapping
    public ResponseEntity<List<Order>> getAllOrders() {

        CurrentUser.requireAdmin();

        return ResponseEntity.ok(
                orderService.getAllOrders()
        );
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Order>> getOrdersByUser(
            @PathVariable Long userId) {

        CurrentUser.requireSelfOrAdmin(userId);

        return ResponseEntity.ok(
                orderService.getOrdersByUser(userId)
        );
    }

    @GetMapping("/payment-info/{userId}")
    public ResponseEntity<UpiPaymentInfo> getUpiPaymentInfo(
            @PathVariable Long userId) {

        CurrentUser.requireSelfOrAdmin(userId);

        return ResponseEntity.ok(
                orderService.getUpiPaymentInfo(userId)
        );
    }

    // Users may only cancel their own orders (admins may cancel any)
    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelOrder(
            @PathVariable Long id) {

        Order order = orderService.getOrder(id);

        CurrentUser.requireSelfOrAdmin(
                order.getUser() == null ? null : order.getUser().getId()
        );

        Order cancelled = orderService.cancelOrder(id);

        return ResponseEntity.ok(cancelled);
    }
}
