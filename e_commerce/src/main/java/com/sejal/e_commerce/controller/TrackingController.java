package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import com.sejal.e_commerce.repository.AnalyticsEventRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Anonymous traffic counting for the super admin dashboard.
 *
 * Public (visitors are not logged in), so it is deliberately strict:
 *  - only two event types are accepted;
 *  - the visitor id must be a UUID the browser generated (nothing that
 *    identifies a person: no IP, no user agent, no name is stored);
 *  - each visitor counts once per day, and once per product per day,
 *    so refreshing can't inflate the numbers;
 *  - product views must name a real product;
 *  - the endpoint is rate-limited per IP (RateLimitFilter);
 *  - bad input is ignored with 204, so it reveals nothing to scripts.
 */
@RestController
public class TrackingController {

    private static final Pattern UUID = Pattern.compile(
            "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$");

    private final AnalyticsEventRepository events;
    private final ProductRepository products;

    public TrackingController(AnalyticsEventRepository events,
                              ProductRepository products) {
        this.events = events;
        this.products = products;
    }

    @PostMapping("/analytics/track")
    public ResponseEntity<Void> track(@RequestBody Map<String, Object> body) {

        Object typeValue = body.get("type");
        Object visitorValue = body.get("visitorId");

        if (!(typeValue instanceof String type)
                || !(visitorValue instanceof String visitorId)
                || !UUID.matcher(visitorId).matches()) {
            return ResponseEntity.noContent().build();
        }

        String visitor = visitorId.toLowerCase();
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime now = LocalDateTime.now();

        if (AnalyticsEvent.VISIT.equals(type)) {

            if (!events.existsByEventTypeAndVisitorIdAndOccurredAtAfter(
                    AnalyticsEvent.VISIT, visitor, startOfDay)) {

                AnalyticsEvent event = new AnalyticsEvent(
                        AnalyticsEvent.VISIT, null, null, null, now);
                event.setVisitorId(visitor);
                events.save(event);
            }

        } else if (AnalyticsEvent.PRODUCT_VIEW.equals(type)
                && body.get("productId") instanceof Number number) {

            long productId = number.longValue();

            if (productId > 0
                    && products.existsById(productId)
                    && !events.existsByEventTypeAndVisitorIdAndProductIdAndOccurredAtAfter(
                    AnalyticsEvent.PRODUCT_VIEW, visitor, productId, startOfDay)) {

                AnalyticsEvent event = new AnalyticsEvent(
                        AnalyticsEvent.PRODUCT_VIEW, null, productId, null, now);
                event.setVisitorId(visitor);
                events.save(event);
            }
        }

        return ResponseEntity.noContent().build();
    }
}
