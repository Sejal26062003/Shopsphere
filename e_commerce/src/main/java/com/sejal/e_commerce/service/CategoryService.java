package com.sejal.e_commerce.service;

import com.sejal.e_commerce.config.CacheConfig;
import com.sejal.e_commerce.config.CatalogCache;
import com.sejal.e_commerce.entity.Category;
import com.sejal.e_commerce.repository.CategoryRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final CatalogCache catalogCache;

    public CategoryService(CategoryRepository categoryRepository,
                           CatalogCache catalogCache) {
        this.categoryRepository = categoryRepository;
        this.catalogCache = catalogCache;
    }

    // Asked for on every page load; changes rarely
    @Cacheable(cacheNames = CacheConfig.CATEGORIES, key = "'all'")
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    public Category saveCategory(Category category) {
        Category saved = categoryRepository.save(category);
        catalogCache.evictCategories();
        return saved;
    }

    public Optional<Category> getCategoryById(Long id) {
        return categoryRepository.findById(id);
    }

    public Category updateCategory(Long id, Category updatedCategory) {

        Optional<Category> existingCategory =
                categoryRepository.findById(id);

        if (existingCategory.isPresent()) {

            Category category = existingCategory.get();

            category.setName(updatedCategory.getName());

            Category saved = categoryRepository.save(category);
            catalogCache.evictCategories();
            return saved;
        }

        return null;
    }

    public String deleteCategory(Long id) {

        if (categoryRepository.existsById(id)) {

            categoryRepository.deleteById(id);
            catalogCache.evictCategories();

            return "Category deleted successfully";
        }

        return "Category not found";
    }
}
