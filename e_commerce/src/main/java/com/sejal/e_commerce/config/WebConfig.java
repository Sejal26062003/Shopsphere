package com.sejal.e_commerce.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Lets browsers and CDNs re-use public catalogue responses for a short
 * time, so repeat page views don't reach the server at all.
 *
 * Only GET /products/** and /categories/** (identical for every
 * visitor, no personal data) are cacheable. Everything else keeps
 * Spring Security's default "no-store".
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private static final String PUBLIC_CACHE =
            "public, max-age=30, stale-while-revalidate=60";

    @Override
    public void addInterceptors(InterceptorRegistry registry) {

        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request,
                                     HttpServletResponse response,
                                     Object handler) {
                if ("GET".equals(request.getMethod())) {
                    response.setHeader("Cache-Control", PUBLIC_CACHE);
                }
                return true;
            }
        }).addPathPatterns("/products", "/products/**", "/categories", "/categories/**");
    }
}
