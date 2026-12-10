package com.sejal.e_commerce.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * In-memory caches for the reads that every visitor triggers.
 *
 * Browsing (home page, categories, product pages) is by far the most
 * frequent traffic, and it is the same for everyone, so it is served
 * from memory for a short time instead of hitting PostgreSQL on every
 * request. Every write (product edit, stock change, order) clears the
 * catalogue caches immediately (see CatalogCache), and anything that
 * must be exact (stock checks at add-to-cart and checkout) always reads
 * the database directly.
 *
 * Each cache has a size cap, so memory use stays bounded however many
 * different pages or searches are requested.
 */
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String PRODUCT_PAGES = "productPages";
    public static final String PRODUCT = "product";
    public static final String PRODUCT_SEARCH = "productSearch";
    public static final String CATEGORIES = "categories";
    public static final String INSIGHTS = "insights";

    @Bean
    public CacheManager cacheManager() {

        CaffeineCacheManager manager = new CaffeineCacheManager();

        manager.registerCustomCache(PRODUCT_PAGES, Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofSeconds(60))
                .maximumSize(2_000)
                .build());

        manager.registerCustomCache(PRODUCT, Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofSeconds(60))
                .maximumSize(10_000)
                .build());

        manager.registerCustomCache(PRODUCT_SEARCH, Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofSeconds(60))
                .maximumSize(5_000)
                .build());

        manager.registerCustomCache(CATEGORIES, Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofMinutes(10))
                .maximumSize(100)
                .build());

        // Dashboard aggregations are heavier; 2 minutes is fresh enough
        manager.registerCustomCache(INSIGHTS, Caffeine.newBuilder()
                .expireAfterWrite(Duration.ofMinutes(2))
                .maximumSize(10)
                .build());

        return manager;
    }
}
