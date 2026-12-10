package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.entity.Wishlist;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.WishlistService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    // Add product to the logged-in user's wishlist
    @PostMapping
    public Wishlist addToWishlist(@RequestBody Wishlist wishlist) {

        if (wishlist.getProduct() == null
                || wishlist.getProduct().getId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Product is required");
        }

        wishlist.setId(null);
        wishlist.setUser(CurrentUser.reference());

        return wishlistService.addToWishlist(wishlist);
    }

    // Get all wishlist items of a user
    @GetMapping("/user/{userId}")
    public List<Wishlist> getWishlistByUser(
            @PathVariable Long userId) {

        CurrentUser.requireSelfOrAdmin(userId);

        return wishlistService.getWishlistByUser(userId);
    }

    // Remove item from wishlist
    @DeleteMapping("/{id}")
    public String removeFromWishlist(
            @PathVariable Long id) {

        Wishlist item = wishlistService.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Wishlist item not found"));

        CurrentUser.requireSelfOrAdmin(
                item.getUser() == null ? null : item.getUser().getId()
        );

        return wishlistService.removeFromWishlist(id);
    }

    @DeleteMapping("/user/{userId}/product/{productId}")
    public String removeByUserAndProduct(
            @PathVariable Long userId,
            @PathVariable Long productId) {

        CurrentUser.requireSelfOrAdmin(userId);

        wishlistService.removeByUserAndProduct(userId, productId);

        return "Product removed from wishlist";
    }
}
