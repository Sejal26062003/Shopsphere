package com.sejal.e_commerce.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * The festive sale: one percentage off every product between two dates.
 *
 * This is the ONLY place the discount is calculated. Product pages, cart,
 * Cash on Delivery, the UPI QR and Razorpay all ask here, so the price a
 * customer sees is always the price they pay. It starts and stops by
 * itself on the dates in application.properties (sale.*).
 */
@Component
public class SeasonSale {

    // What the website shows. percent 0 = no sale.
    public record Info(int percent, String theme, LocalDate lastDay) {
    }

    private static final int MAX_PERCENT = 90;

    // Product (an entity, not a Spring bean) needs to reach the sale
    private static volatile SeasonSale current;

    private final int percent;
    private final LocalDate start;
    private final LocalDate newYearFrom;
    private final LocalDate lastDay;

    public SeasonSale(@Value("${sale.percent}") int percent,
                      @Value("${sale.start}") String start,
                      @Value("${sale.new-year-from}") String newYearFrom,
                      @Value("${sale.last-day}") String lastDay) {

        boolean valid = percent >= 0 && percent <= MAX_PERCENT;

        if (!valid) {
            System.err.println("[SALE] sale.percent must be 0-" + MAX_PERCENT + ", so the sale is off");
        }

        this.percent = valid ? percent : 0;
        this.start = LocalDate.parse(start.trim());
        this.newYearFrom = LocalDate.parse(newYearFrom.trim());
        this.lastDay = LocalDate.parse(lastDay.trim());

        current = this;
    }

    // For the banner
    public Info info() {

        LocalDate today = LocalDate.now();

        if (percent == 0 || today.isBefore(start) || today.isAfter(lastDay)) {
            return new Info(0, null, null);
        }

        return new Info(percent,
                today.isBefore(newYearFrom) ? "CHRISTMAS" : "NEW_YEAR",
                lastDay);
    }

    /**
     * The reduced price right now, or null when there is no sale.
     *
     * Prices stay reduced for one more hour after the last day, so
     * somebody who is checking out at midnight is never charged more
     * than the page in front of them says.
     */
    public static Double reducedPrice(Double price) {

        SeasonSale sale = current;

        if (sale == null || price == null || sale.percent == 0) {
            return null;
        }

        LocalDateTime now = LocalDateTime.now();

        if (now.isBefore(sale.start.atStartOfDay())
                || !now.isBefore(sale.lastDay.plusDays(1).atStartOfDay().plusHours(1))) {
            return null;
        }

        // Whole paise, rounded down: never less than the promised percentage
        long paise = Math.round(price * 100) * (100 - sale.percent) / 100;

        // Neat prices from ₹100 up: ₹899 instead of ₹899.10
        if (paise >= 100_00) {
            paise -= paise % 100;
        }

        return paise / 100.0;
    }
}
