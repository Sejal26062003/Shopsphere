package com.sejal.e_commerce.service;

import com.sejal.e_commerce.config.CatalogCache;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.enums.Role;
import com.sejal.e_commerce.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Deletes a customer's account (SUPER_ADMIN only; the controller checks).
 *
 *  - Orders still on their way block the deletion, so nobody loses an
 *    order they paid for: deliver or cancel them first.
 *  - Cart, wishlist, reviews and password-reset codes are always removed.
 *  - No order or payment history: the account row is deleted completely.
 *  - Past orders or payments: a shop has to keep its sales records, so the
 *    row stays for them, but the name, email, phone, address and password
 *    are wiped and the account can never sign in again.
 *
 * All of it happens in one transaction: it fully succeeds or changes nothing.
 */
@Service
public class AccountDeletionService {

    public enum Outcome { DELETED, ANONYMISED }

    private static final List<String> ACTIVE_ORDERS = List.of("PLACED", "SHIPPED");

    private final UserRepository users;
    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final CartRepository carts;
    private final WishlistRepository wishlists;
    private final ReviewRepository reviews;
    private final PasswordResetTokenRepository resetTokens;
    private final BCryptPasswordEncoder passwordEncoder;
    private final CatalogCache catalogCache;

    public AccountDeletionService(UserRepository users,
                                  OrderRepository orders,
                                  PaymentRepository payments,
                                  CartRepository carts,
                                  WishlistRepository wishlists,
                                  ReviewRepository reviews,
                                  PasswordResetTokenRepository resetTokens,
                                  BCryptPasswordEncoder passwordEncoder,
                                  CatalogCache catalogCache) {
        this.users = users;
        this.orders = orders;
        this.payments = payments;
        this.carts = carts;
        this.wishlists = wishlists;
        this.reviews = reviews;
        this.resetTokens = resetTokens;
        this.passwordEncoder = passwordEncoder;
        this.catalogCache = catalogCache;
    }

    @Transactional
    public Outcome delete(Long userId) {

        User user = users.findById(userId)
                .filter(u -> u.getDeletedAt() == null)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"));

        long active = orders.countByUserIdAndStatusIn(userId, ACTIVE_ORDERS);

        if (active > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This person has " + active + " order" + (active == 1 ? "" : "s")
                            + " still in progress. Deliver or cancel "
                            + (active == 1 ? "it" : "them") + " first, then delete the account.");
        }

        carts.deleteByUserId(userId);
        wishlists.deleteAllOfUser(userId);
        resetTokens.deleteByUserId(userId);

        List<Long> reviewed = reviews.productsReviewedBy(userId);

        if (!reviewed.isEmpty()) {
            // Same lock as ReviewService, so the averages stay exact
            reviewed.forEach(reviews::lockProduct);
            reviews.deleteAllOfUser(userId);
            reviewed.forEach(reviews::refreshProductRating);
            catalogCache.evictProductsAfterCommit();
        }

        if (!orders.existsByUserId(userId) && !payments.existsByUserId(userId)) {
            users.delete(user);
            return Outcome.DELETED;
        }

        user.setName("Deleted customer");
        // Unique, and ".invalid" can never receive mail. Frees the real
        // email, so the person could sign up again as a new customer.
        user.setEmail("deleted-" + userId + "@deleted.invalid");
        user.setPhone(null);
        user.setAddress(null);
        user.setDateOfBirth(null);
        user.setGender(null);
        user.setRole(Role.USER);
        // Random and never stored anywhere (BCrypt accepts at most 72 characters)
        user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.markPasswordChanged();
        user.setDeletedAt(Instant.now());

        users.save(user);
        return Outcome.ANONYMISED;
    }
}
