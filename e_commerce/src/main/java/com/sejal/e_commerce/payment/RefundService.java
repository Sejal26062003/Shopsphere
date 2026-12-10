package com.sejal.e_commerce.payment;

import com.sejal.e_commerce.entity.Order;
import com.sejal.e_commerce.entity.Payment;
import com.sejal.e_commerce.repository.OrderRepository;
import com.sejal.e_commerce.repository.PaymentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * Sends money back to customers through Razorpay (to the same UPI / card
 * they paid with). Every refund runs with the order/payment row LOCKED
 * and only from a "refund due" state, so it can never be sent twice.
 */
@Service
public class RefundService {

    private final RazorpayClient razorpay;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;

    public RefundService(RazorpayClient razorpay,
                         OrderRepository orderRepository,
                         PaymentRepository paymentRepository) {
        this.razorpay = razorpay;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
    }

    /**
     * Refunds a cancelled order that was paid online. Called after the
     * cancellation has been saved (and by admins to retry a failed refund).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Order refundOrder(Long orderId) {

        Order order = orderRepository.lockById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        String state = order.getPaymentStatus();

        if (!"ONLINE".equals(order.getPaymentMethod())
                || !("REFUND_DUE".equals(state) || "REFUND_FAILED".equals(state))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This order has no refund to send");
        }

        long amountPaise = Math.round(order.getTotalAmount() * 100);

        try {
            Map<String, Object> refund = razorpay.refund(
                    order.getPaymentRef(),
                    amountPaise,
                    Map.of("reason", "Order #" + order.getId() + " cancelled"));

            // "processed" = money already sent; otherwise Razorpay finishes it
            // shortly and tells us through the refund.processed webhook
            order.setPaymentStatus("processed".equals(refund.get("status")) ? "REFUNDED" : "REFUND_PROCESSING");

        } catch (RazorpayClient.RazorpayException e) {
            order.setPaymentStatus("REFUND_FAILED");
            System.err.println("[PAYMENTS] Refund for order #" + order.getId() + " failed: " + e.getMessage());
        }

        return orderRepository.save(order);
    }

    /**
     * Refunds a payment that never became an order (an item sold out while
     * the customer was paying).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void refundUnfulfilledPayment(Long paymentDbId, String razorpayPaymentId, String reason) {

        Payment payment = paymentRepository.lockById(paymentDbId).orElse(null);

        if (payment == null
                || !("CREATED".equals(payment.getStatus()) || "FAILED".equals(payment.getStatus()))) {
            return; // already paid out into an order, or already refunded
        }

        payment.setRazorpayPaymentId(razorpayPaymentId);
        payment.setFailureReason(reason.length() > 200 ? reason.substring(0, 200) : reason);

        try {
            razorpay.refund(razorpayPaymentId, payment.getAmountPaise(), Map.of("reason", "Sold out during payment"));
            payment.setStatus("REFUNDED");
        } catch (RazorpayClient.RazorpayException e) {
            payment.setStatus("REFUND_FAILED");
            System.err.println("[PAYMENTS] Automatic refund of " + razorpayPaymentId + " failed: " + e.getMessage()
                    + " -> refund it from the Razorpay Dashboard.");
        }

        paymentRepository.save(payment);
    }

    // Razorpay's refund.processed webhook: the money has reached the customer
    @Transactional
    public void markRefundProcessed(String razorpayPaymentId) {
        orderRepository.findFirstByPaymentRef(razorpayPaymentId).ifPresent(order -> {
            if (!"REFUNDED".equals(order.getPaymentStatus())) {
                order.setPaymentStatus("REFUNDED");
                orderRepository.save(order);
            }
        });
    }
}
