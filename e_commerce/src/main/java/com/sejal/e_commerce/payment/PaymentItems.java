package com.sejal.e_commerce.payment;

import com.sejal.e_commerce.service.OrderService;

import java.util.ArrayList;
import java.util.List;
import java.util.StringJoiner;

/**
 * The frozen cart of a payment, stored as plain numbers:
 * "productId:quantity:unitPricePaise;productId:quantity:unitPricePaise".
 * Numbers only, so nothing a user typed can ever end up in it.
 */
final class PaymentItems {

    private PaymentItems() {
    }

    static String format(List<OrderService.Line> lines) {
        StringJoiner joiner = new StringJoiner(";");
        for (OrderService.Line line : lines) {
            joiner.add(line.productId() + ":" + line.quantity() + ":" + line.unitPricePaise());
        }
        return joiner.toString();
    }

    static List<OrderService.Line> parse(String value) {
        List<OrderService.Line> lines = new ArrayList<>();
        for (String part : value.split(";")) {
            String[] f = part.split(":");
            lines.add(new OrderService.Line(
                    Long.parseLong(f[0]),
                    Integer.parseInt(f[1]),
                    Long.parseLong(f[2])));
        }
        return lines;
    }
}
