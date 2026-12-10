package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.dto.DashboardAnalytics;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.AnalyticsService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/analytics")
    public ResponseEntity<DashboardAnalytics> getAnalytics() {

        // Business numbers: SUPER_ADMIN only (role from the database)
        CurrentUser.requireSuperAdmin();

        return ResponseEntity.ok(analyticsService.getDashboard());
    }
}

