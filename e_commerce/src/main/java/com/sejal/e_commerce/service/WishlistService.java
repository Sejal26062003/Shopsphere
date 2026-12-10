package com.sejal.e_commerce.service;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.entity.Wishlist;
import com.sejal.e_commerce.repository.AnalyticsEventRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import com.sejal.e_commerce.repository.WishlistRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final ProductRepository productRepository;
    private final AnalyticsEventRepository analyticsEventRepository;

    public WishlistService(WishlistRepository wishlistRepository,
                           ProductRepository productRepository,
                           AnalyticsEventRepository analyticsEventRepository) {

        this.wishlistRepository = wishlistRepository;
        this.productRepository = productRepository;
        this.analyticsEventRepository = analyticsEventRepository;
    }

    public Wishlist addToWishlist(Wishlist wishlist) {

        Long userId = wishlist.getUser().getId();
        Long productId = wishlist.getProduct().getId();

        Optional<Wishlist> existingWishlist =
                wishlistRepository.findByUserIdAndProductId(userId, productId);

        // Already exists → remove it
        if (existingWishlist.isPresent()) {

            wishlistRepository.delete(existingWishlist.get());

            return null;
        }

        Products product = productRepository.findById(productId)
                .orElseThrow(() -> new RuntimeException("Product not found"));

        wishlist.setProduct(product);

        // Record the wishlist add for analytics
        analyticsEventRepository.save(
                new AnalyticsEvent(
                        "WISHLIST_ADD",
                        userId,
                        productId,
                        1,
                        LocalDateTime.now()
                )
        );

        return wishlistRepository.save(wishlist);
    }

    public Optional<Wishlist> findById(Long id) {
        return wishlistRepository.findById(id);
    }

    public List<Wishlist> getWishlistByUser(Long userId) {
        return wishlistRepository.findByUserId(userId);
    }

    public String removeFromWishlist(Long id) {

        if (wishlistRepository.existsById(id)) {

            wishlistRepository.deleteById(id);

            return "Product removed from wishlist";
        }

        return "Wishlist item not found";
    }

    public void removeByUserAndProduct(Long userId, Long productId) {

        wishlistRepository.deleteByUserIdAndProductId(userId, productId);
    }

}