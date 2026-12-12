package com.sejal.e_commerce.service;

import com.sejal.e_commerce.entity.AnalyticsEvent;
import com.sejal.e_commerce.entity.Cart;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.repository.AnalyticsEventRepository;
import com.sejal.e_commerce.repository.CartRepository;
import com.sejal.e_commerce.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final AnalyticsEventRepository analyticsEventRepository;

    public CartService(CartRepository cartRepository,
                       ProductRepository productRepository,
                       AnalyticsEventRepository analyticsEventRepository) {
        this.cartRepository = cartRepository;
        this.productRepository = productRepository;
        this.analyticsEventRepository = analyticsEventRepository;
    }

    public Cart addToCart(Cart cart) {

        Long userId = cart.getUser().getId();
        Long productId = cart.getProduct().getId();

        Products product = productRepository.findById(productId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Product not found"));

        // Product Out Of Stock
        if (product.getStock() <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Product is out of stock");
        }

        Optional<Cart> existingCartItem =
                cartRepository.findByUserIdAndProductId(userId, productId);

        // Product already exists in cart
        if (existingCartItem.isPresent()) {

            Cart cartItem = existingCartItem.get();

            // Quantity cannot exceed stock
            if (cartItem.getQuantity() >= product.getStock()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT, "Maximum available stock reached");
            }

            cartItem.setQuantity(cartItem.getQuantity() + 1);

            recordCartAdd(userId, productId);

            return cartRepository.save(cartItem);
        }

        // New product
        cart.setQuantity(1);

        recordCartAdd(userId, productId);

        return cartRepository.save(cart);
    }

    private void recordCartAdd(Long userId, Long productId) {

        analyticsEventRepository.save(
                new AnalyticsEvent(
                        "CART_ADD",
                        userId,
                        productId,
                        1,
                        LocalDateTime.now()
                )
        );
    }

    public Optional<Cart> findById(Long id) {
        return cartRepository.findById(id);
    }

    public List<Cart> getAllCartItems() {
        return cartRepository.findAll();
    }

    public List<Cart> getCartByUser(Long userId) {
        return cartRepository.findByUserIdOrderByIdAsc(userId);
    }

    public String deleteCartItem(Long id) {

        if (cartRepository.existsById(id)) {
            cartRepository.deleteById(id);
            return "Cart item deleted successfully";
        }

        return "Cart item not found";
    }

    public Cart updateCartQuantity(Long id, int quantity) {

        Cart cartItem = cartRepository.findById(id)
                .orElse(null);

        if (cartItem == null) {
            return null;
        }

        Products product = productRepository.findById(
                cartItem.getProduct().getId()
        ).orElse(null);

        if (product == null) {
            return null;
        }

        // Quantity validation
        if (quantity > product.getStock()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only " + product.getStock() + " items available");
        }

        cartItem.setQuantity(quantity);

        return cartRepository.save(cartItem);
    }
}