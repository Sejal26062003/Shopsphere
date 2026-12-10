package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface AnalyticsEventRepository
        extends JpaRepository<AnalyticsEvent, Long> {

    // De-duplication: has this visitor already been counted since `since`?
    boolean existsByEventTypeAndVisitorIdAndOccurredAtAfter(
            String eventType, String visitorId, LocalDateTime since);

    boolean existsByEventTypeAndVisitorIdAndProductIdAndOccurredAtAfter(
            String eventType, String visitorId, Long productId, LocalDateTime since);
}