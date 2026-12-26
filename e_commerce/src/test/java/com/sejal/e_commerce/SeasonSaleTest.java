package com.sejal.e_commerce;

import com.sejal.e_commerce.config.SeasonSale;
import com.sejal.e_commerce.entity.Cart;
import com.sejal.e_commerce.entity.Payment;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.payment.PaymentFulfilment;
import com.sejal.e_commerce.payment.PaymentService;
import com.sejal.e_commerce.payment.RazorpayClient;
import com.sejal.e_commerce.payment.RefundService;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.PaymentRepository;
import com.sejal.e_commerce.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** The sale changes what people pay, so its sums are checked here. No database needed. */
class SeasonSaleTest {

    private static SeasonSale sale(int percent, int startsInDays, int newYearInDays, int endsInDays) {
        LocalDate today = LocalDate.now();
        return new SeasonSale(percent,
                today.plusDays(startsInDays).toString(),
                today.plusDays(newYearInDays).toString(),
                today.plusDays(endsInDays).toString());
    }

    @AfterEach
    void switchOff() {
        sale(0, 0, 0, 0);
    }

    @Test
    void reducesPricesByAtLeastThePromisedPercentage() {
        sale(10, 0, 5, 10);
        assertEquals(900.0, SeasonSale.reducedPrice(1000.0));
        assertEquals(899.0, SeasonSale.reducedPrice(999.0));
        assertEquals(134_910.0, SeasonSale.reducedPrice(149_900.0));
        assertEquals(89.55, SeasonSale.reducedPrice(99.5));
        assertEquals(0.9, SeasonSale.reducedPrice(1.0));
        assertEquals(0.0, SeasonSale.reducedPrice(0.0));
        assertNull(SeasonSale.reducedPrice(null));

        for (int rupees = 1; rupees <= 200_000; rupees += 7) {
            double reduced = SeasonSale.reducedPrice((double) rupees);
            assertTrue(reduced > 0 && reduced <= rupees * 0.9 + 1e-9, "price " + rupees + " -> " + reduced);
        }
    }

    @Test
    void runsOnlyBetweenItsDatesAndOnlyWithASensiblePercentage() {
        assertEquals("CHRISTMAS", sale(10, -1, 1, 5).info().theme());
        assertEquals("NEW_YEAR", sale(10, -1, 0, 5).info().theme());
        assertEquals(10, sale(10, 0, 1, 0).info().percent()); // first and last day count

        for (SeasonSale off : List.of(
                sale(10, 1, 5, 10), sale(10, -20, -10, -2), sale(0, -1, 1, 5),
                sale(95, -1, 1, 5), sale(-10, -1, 1, 5))) {
            assertEquals(0, off.info().percent());
        }

        sale(10, 1, 5, 10);
        assertNull(SeasonSale.reducedPrice(1000.0));
        sale(10, -20, -10, -2);
        assertNull(SeasonSale.reducedPrice(1000.0));
        sale(95, -1, 1, 5);
        assertNull(SeasonSale.reducedPrice(1000.0));
    }

    @Test
    void razorpayIsAskedForTheSalePrice() {
        assertEquals(179_800L, razorpayAmount(sale(10, 0, 5, 10)));
        assertEquals(199_800L, razorpayAmount(sale(0, 0, 5, 10)));
    }

    // Two lamps of ₹999, paid online: the amount in paise sent to Razorpay
    private static long razorpayAmount(SeasonSale ignored) {

        Products lamp = new Products();
        lamp.setId(7L);
        lamp.setName("Lamp");
        lamp.setPrice(999.0);
        lamp.setStock(5);

        Cart line = new Cart();
        line.setProduct(lamp);
        line.setQuantity(2);

        RazorpayClient razorpay = mock(RazorpayClient.class);
        PaymentRepository payments = mock(PaymentRepository.class);
        CartRepository carts = mock(CartRepository.class);

        when(razorpay.isConfigured()).thenReturn(true);
        when(razorpay.createOrder(anyLong(), anyString(), anyMap())).thenReturn(Map.of("id", "order_test1234"));
        when(carts.findByUserId(1L)).thenReturn(List.of(line));

        Map<String, Object> answer = new PaymentService(razorpay, payments, carts,
                mock(UserRepository.class), mock(PaymentFulfilment.class), mock(RefundService.class))
                .create(1L, "Flat 1, Test Road, Pune 411001", "9876543210");

        ArgumentCaptor<Long> asked = ArgumentCaptor.forClass(Long.class);
        verify(razorpay).createOrder(asked.capture(), anyString(), anyMap());
        ArgumentCaptor<Payment> stored = ArgumentCaptor.forClass(Payment.class);
        verify(payments).save(stored.capture());

        long amount = asked.getValue();
        assertEquals(amount, answer.get("amount"));
        assertEquals("7:2:" + amount / 2, stored.getValue().getItems()); // the order uses this price
        return amount;
    }
}
