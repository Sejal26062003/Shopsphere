package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.entity.Cart;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.CartService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController

public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    // The cart item always belongs to the logged-in user, whatever
    // user id the request body contains.
    @PostMapping("/cart")
    public Cart addToCart(@RequestBody Cart cart) {

        if (cart.getProduct() == null || cart.getProduct().getId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Product is required");
        }

        cart.setId(null);
        cart.setUser(CurrentUser.reference());

        return cartService.addToCart(cart);
    }

    @GetMapping("/cart/user/{userId}")
    public List<Cart> getCartByUser(@PathVariable Long userId) {

        CurrentUser.requireSelfOrAdmin(userId);

        return cartService.getCartByUser(userId);
    }

    // Every cart in the shop: admins only
    @GetMapping("/cart")
    public List<Cart> getAllCartItems() {

        CurrentUser.requireAdmin();

        return cartService.getAllCartItems();
    }

    @DeleteMapping("/cart/{id}")
    public String deleteCartItem(@PathVariable Long id) {

        requireOwnCartItem(id);

        return cartService.deleteCartItem(id);
    }

    @PutMapping("/cart/{id}")
    public Cart updateCartQuantity(
            @PathVariable Long id,
            @RequestParam int quantity
    ) {

        if (quantity < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Quantity must be at least 1");
        }

        requireOwnCartItem(id);

        return cartService.updateCartQuantity(id, quantity);
    }

    private void requireOwnCartItem(Long cartId) {

        Cart item = cartService.findById(cartId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Cart item not found"));

        CurrentUser.requireSelfOrAdmin(
                item.getUser() == null ? null : item.getUser().getId()
        );
    }
}
