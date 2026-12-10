package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.InsightsService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * Business dashboard (revenue, profit, visitors, strategies).
 * SUPER_ADMIN only: checked in SecurityConfig and again here.
 */
@RestController
public class InsightsController {

    private final InsightsService insightsService;

    public InsightsController(InsightsService insightsService) {
        this.insightsService = insightsService;
    }

    @GetMapping("/admin/insights")
    public Map<String, Object> insights(@RequestParam(defaultValue = "30") int days) {

        CurrentUser.requireSuperAdmin();

        if (!InsightsService.ALLOWED_DAYS.contains(days)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Period must be 7, 30, 90 or 365 days");
        }

        return insightsService.build(days);
    }
}
