package com.sejal.e_commerce.service;

import com.sejal.e_commerce.config.CacheConfig;
import com.sejal.e_commerce.entity.Products;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.OrderItemRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import com.sejal.e_commerce.repository.ReviewRepository;
import com.sejal.e_commerce.repository.WishlistRepository;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CartRepository cartRepository;
    private final WishlistRepository wishlistRepository;
    private final OrderItemRepository orderItemRepository;
    private final ReviewRepository reviewRepository;
    private final CloudinaryService cloudinaryService;

    public ProductService(
            ProductRepository productRepository,
            CartRepository cartRepository,
            WishlistRepository wishlistRepository,
            OrderItemRepository orderItemRepository,
            ReviewRepository reviewRepository,
            CloudinaryService cloudinaryService) {

        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.cartRepository = cartRepository;
        this.wishlistRepository = wishlistRepository;
        this.orderItemRepository = orderItemRepository;
        this.cloudinaryService = cloudinaryService;
    }

    // =========================
    // GET ALL PRODUCTS
    // =========================

    // Lists that used to return the whole table are capped, so a big
    // catalogue can never produce a giant response
    private static final int MAX_LIST = 48;
    private static final int MAX_SEARCH_RESULTS = 24;

    // Browsing reads are cached briefly (CacheConfig); writes below
    // clear the caches so changes show up immediately.

    @Cacheable(cacheNames = CacheConfig.PRODUCT_PAGES,
            key = "'all:' + #pageable.pageNumber + ':' + #pageable.pageSize + ':' + #pageable.sort")
    public Page<Products> getAllProducts(Pageable pageable) {
        return productRepository.findAll(pageable);
    }

    // =========================
    // SAVE PRODUCT
    // =========================

    @CacheEvict(cacheNames = {CacheConfig.PRODUCT_PAGES, CacheConfig.PRODUCT, CacheConfig.PRODUCT_SEARCH},
            allEntries = true)
    public Products saveProduct(Products product) {
        return productRepository.save(product);
    }

    // =========================
    // GET PRODUCT BY ID
    // =========================

    @Cacheable(cacheNames = CacheConfig.PRODUCT, key = "#id")
    public Optional<Products> getProductById(Long id) {
        return productRepository.findById(id);
    }

    // =========================
    // GET PRODUCTS BY CATEGORY
    // WITH PAGINATION
    // =========================

    @Cacheable(cacheNames = CacheConfig.PRODUCT_PAGES,
            key = "'cat:' + #categoryId + ':' + #pageable.pageNumber + ':' + #pageable.pageSize + ':' + #pageable.sort")
    public Page<Products> getProductsByCategory(
            Long categoryId,
            Pageable pageable) {

        return productRepository.findByCategoryId(
                categoryId,
                pageable
        );
    }

    // =========================
    // SEARCH PRODUCTS (top matches only)
    // =========================

    @Cacheable(cacheNames = CacheConfig.PRODUCT_SEARCH, key = "#keyword.trim().toLowerCase()")
    public List<Products> searchProducts(String keyword) {
        return productRepository
                .findByNameContainingIgnoreCase(
                        keyword.trim(),
                        PageRequest.of(0, MAX_SEARCH_RESULTS, Sort.by("name")))
                .getContent();
    }

    // =========================
    // SORT PRODUCTS BY PRICE ASC
    // =========================

    public List<Products> getProductsSortedByPriceAsc() {
        return productRepository.findAll(
                PageRequest.of(0, MAX_LIST, Sort.by(Sort.Direction.ASC, "price"))
        ).getContent();
    }

    // =========================
    // SORT PRODUCTS BY PRICE DESC
    // =========================

    public List<Products> getProductsSortedByPriceDesc() {
        return productRepository.findAll(
                PageRequest.of(0, MAX_LIST, Sort.by(Sort.Direction.DESC, "price"))
        ).getContent();
    }

    // =========================
    // CATEGORY + PRICE FILTER
    // =========================

    public List<Products> getProductsByCategoryAndPriceRange(
            Long categoryId,
            Double minPrice,
            Double maxPrice) {

        return productRepository.findByCategoryIdAndPriceBetween(
                categoryId,
                minPrice,
                maxPrice,
                PageRequest.of(0, MAX_LIST, Sort.by("price"))
        );
    }

    // =========================
    // UPDATE PRODUCT
    // =========================

    @CacheEvict(cacheNames = {CacheConfig.PRODUCT_PAGES, CacheConfig.PRODUCT, CacheConfig.PRODUCT_SEARCH},
            allEntries = true)
    public Products updateProduct(
            Long id,
            Products updatedProduct) {

        Optional<Products> existingProduct =
                productRepository.findById(id);

        if (existingProduct.isPresent()) {

            Products product = existingProduct.get();

            product.setName(updatedProduct.getName());
            product.setDescription(updatedProduct.getDescription());
            product.setPrice(updatedProduct.getPrice());
            product.setImageUrl(updatedProduct.getImageUrl());

            // Cost is optional in the request: not sent = keep the current one
            if (updatedProduct.getCostPrice() != null) {
                product.setCostPrice(updatedProduct.getCostPrice());
            }

            List<String> removed = new java.util.ArrayList<>();

            // Only replace the extra photos when the request sends them
            // (older clients that don't know about them keep them intact)
            if (updatedProduct.getGalleryImages() != null) {

                if (product.getGalleryImages() == null) {
                    product.setGalleryImages(new java.util.ArrayList<>());
                }

                removed.addAll(product.getGalleryImages());
                removed.removeAll(updatedProduct.getGalleryImages());

                // A photo moved from the gallery to the cover is still in use
                removed.remove(updatedProduct.getImageUrl());

                product.getGalleryImages().clear();
                product.getGalleryImages().addAll(
                        updatedProduct.getGalleryImages());
            }

            product.setStock(updatedProduct.getStock());
            product.setRating(updatedProduct.getRating());
            product.setCategory(updatedProduct.getCategory());

            Products saved = productRepository.save(product);

            // Only after a successful save: tidy up photos nobody uses now
            removed.forEach(this::deleteFromCloudinary);

            return saved;
        }

        return null;
    }

    // =========================
    // DELETE PRODUCT
    // =========================

    @Transactional
    @CacheEvict(cacheNames = {CacheConfig.PRODUCT_PAGES, CacheConfig.PRODUCT, CacheConfig.PRODUCT_SEARCH},
            allEntries = true)
    public String deleteProduct(Long id) {

        if (productRepository.existsById(id)) {

            Products product = productRepository.findById(id).get();

            deleteFromCloudinary(product.getImageUrl());

            if (product.getGalleryImages() != null) {
                product.getGalleryImages().forEach(this::deleteFromCloudinary);
            }

            cartRepository.deleteByProductId(id);
            wishlistRepository.deleteByProductId(id);
            orderItemRepository.deleteByProductId(id);
            reviewRepository.deleteAllOfProduct(id);

            productRepository.deleteById(id);

            return "Product deleted successfully";
        }

        return "Product not found";
    }

    // Removes an image from Cloudinary if it lives there. Local file
    // names and other websites' images are left alone. A failure here
    // must not block the product change, so it is only logged.
    private void deleteFromCloudinary(String imageUrl) {

        if (imageUrl == null
                || imageUrl.isBlank()
                || !imageUrl.contains("res.cloudinary.com")) {
            return;
        }

        try {
            cloudinaryService.delete(
                    cloudinaryService.extractPublicId(imageUrl));
        } catch (RuntimeException e) {
            System.err.println(
                    "[CLOUDINARY] Could not delete " + imageUrl
                            + ": " + e.getMessage());
        }
    }
}