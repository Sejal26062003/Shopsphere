package com.sejal.e_commerce.payment;

import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.Payment;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.OrderRepository;
import com.sejal.e_commerce.repository.PaymentRepository;
import com.sejal.e_commerce.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Turns a confirmed payment into an order, exactly once.
 *
 * The payment row is LOCKED for the whole transaction, so if the
 * customer's browser and Razorpay's webhook confirm the same payment at
 * the same moment, the second one simply finds it already PAID and gets
 * the same order back. If any product has sold out, everything rolls
 * back (no order, no stock taken) and the caller refunds the customer.
 */
@Service
public class PaymentFulfilment {

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final OrderService orderService;

    public PaymentFulfilment(PaymentRepository paymentRepository,
                             OrderRepository orderRepository,
                             CartRepository cartRepository,
                             OrderService orderService) {
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.cartRepository = cartRepository;
        this.orderService = orderService;
    }

    @Transactional
    public Order fulfil(Long paymentDbId, String razorpayPaymentId) {

        Payment payment = paymentRepository.lockById(paymentDbId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        // Already done (e.g. the webhook got here first): same answer again
        if ("PAID".equals(payment.getStatus()) && payment.getOrderId() != null) {
            return orderRepository.findById(payment.getOrderId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        }

        // FAILED is allowed: Razorpay lets the customer retry within the
        // same checkout, and a later attempt can succeed
        if (!"CREATED".equals(payment.getStatus()) && !"FAILED".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This payment was already refunded or failed");
        }

        List<OrderService.Line> lines = PaymentItems.parse(payment.getItems());

        // Throws CONFLICT (and rolls everything back) if something sold out
        Order order = orderService.createOrder(
                payment.getUserId(),
                payment.getShippingAddress(),
                payment.getContactPhone(),
                "ONLINE",
                razorpayPaymentId,
                "PAID",
                lines);

        payment.setStatus("PAID");
        payment.setRazorpayPaymentId(razorpayPaymentId);
        payment.setOrderId(order.getId());
        payment.setPaidAt(LocalDateTime.now());
        paymentRepository.save(payment);

        // Only the items that were paid for leave the cart
        List<Long> productIds = new ArrayList<>();
        lines.forEach(line -> productIds.add(line.productId()));
        cartRepository.deleteByUserIdAndProductIdIn(payment.getUserId(), productIds);

        return order;
    }
}
