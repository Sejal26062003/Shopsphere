package com.sejal.e_commerce.config;

import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * One place to clear the catalogue caches after anything that changes
 * products, prices or stock, so shoppers see the change right away.
 */
@Component
public class CatalogCache {

    private final CacheManager cacheManager;

    public CatalogCache(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    public void evictProducts() {
        clear(CacheConfig.PRODUCT_PAGES);
        clear(CacheConfig.PRODUCT);
        clear(CacheConfig.PRODUCT_SEARCH);
    }

    // Inside a database transaction: clear only once it has committed,
    // so a request in between can't put the old numbers back in the cache.
    public void evictProductsAfterCommit() {

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evictProducts();
                }
            });
        } else {
            evictProducts();
        }
    }

    public void evictCategories() {
        clear(CacheConfig.CATEGORIES);
        // Product pages embed their category name
        evictProducts();
    }

    private void clear(String name) {
        Cache cache = cacheManager.getCache(name);
        if (cache != null) {
            cache.clear();
        }
    }
}
