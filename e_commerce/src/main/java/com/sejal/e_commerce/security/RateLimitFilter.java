package com.sejal.e_commerce.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limits how often one IP address can call the public login / register /
 * password-reset endpoints. Stops password guessing, OTP guessing and
 * flooding users' inboxes with OTP emails.
 *
 * Simple in-memory counter: fine for a single server. With several
 * servers, use a shared store (e.g. Redis) instead.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private record Rule(int maxRequests, long windowMillis) {
    }

    private static final long MINUTE = 60_000L;

    private static final Map<String, Rule> RULES = Map.of(
            "/users/login", new Rule(10, MINUTE),
            "/users/register", new Rule(5, 10 * MINUTE),
            "/password/forgot", new Rule(5, 15 * MINUTE),
            "/password/verify-otp", new Rule(10, 15 * MINUTE),
            "/password/reset", new Rule(10, 15 * MINUTE),
            // A real visitor sends a few per minute; scripts get cut off
            "/analytics/track", new Rule(60, MINUTE),
            // Each create opens a gateway order: keep scripts from spamming it
            "/payments/create", new Rule(20, MINUTE),
            "/payments/verify", new Rule(30, MINUTE),
            // Nobody writes reviews faster than this by hand
            "/reviews", new Rule(10, MINUTE)
    );

    private static final long LONGEST_WINDOW = 15 * MINUTE;

    private static final class Window {
        private long start;
        private int count;
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"POST".equals(request.getMethod())
                || !RULES.containsKey(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String path = request.getRequestURI();
        Rule rule = RULES.get(path);
        long now = System.currentTimeMillis();

        // Keep memory bounded: drop old counters now and then
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(
                    e -> now - e.getValue().start > LONGEST_WINDOW);
        }

        // getRemoteAddr() is the real connection address. Do not trust
        // the X-Forwarded-For header: clients can fake it.
        String key = path + "|" + request.getRemoteAddr();

        Window window = windows.compute(key, (k, current) -> {

            if (current == null
                    || now - current.start >= rule.windowMillis()) {
                current = new Window();
                current.start = now;
            }

            current.count++;

            return current;
        });

        if (window.count > rule.maxRequests()) {

            long retryAfter =
                    (window.start + rule.windowMillis() - now) / 1000 + 1;

            response.setStatus(429); // Too Many Requests
            response.setHeader("Retry-After", String.valueOf(retryAfter));
            response.setContentType("application/json");
            response.getWriter().write(
                    "{\"success\":false,\"message\":\"Too many attempts. "
                            + "Please try again in " + retryAfter
                            + " seconds.\"}"
            );
            return;
        }

        chain.doFilter(request, response);
    }
}
