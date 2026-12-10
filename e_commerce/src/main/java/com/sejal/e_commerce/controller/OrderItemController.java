package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.OrderItem;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.OrderItemService;
import com.sejal.e_commerce.service.OrderService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class OrderItemController {

    private final OrderItemService orderItemService;
    private final OrderService orderService;

    public OrderItemController(OrderItemService orderItemService,
                               OrderService orderService) {
        this.orderItemService = orderItemService;
        this.orderService = orderService;
    }

    // Order items are created by the server when an order is placed.
    // Creating them by hand is an admin-only maintenance action.
    @PostMapping("/order-items")
    public OrderItem saveOrderItem(
            @RequestBody OrderItem orderItem) {

        CurrentUser.requireAdmin();

        orderItem.setId(null);

        return orderItemService.saveOrderItem(orderItem);
    }

    @GetMapping("/order-items")
    public List<OrderItem> getAllOrderItems() {

        CurrentUser.requireAdmin();

        return orderItemService.getAllOrderItems();
    }

    @GetMapping("/order-items/order/{orderId}")
    public List<OrderItem> getOrderItemsByOrder(
            @PathVariable Long orderId) {

        Order order = orderService.getOrder(orderId);

        CurrentUser.requireSelfOrAdmin(
                order.getUser() == null ? null : order.getUser().getId()
        );

        return orderItemService.getOrderItemsByOrder(orderId);
    }
}
