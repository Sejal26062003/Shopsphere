package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.Cart;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CartRepository extends JpaRepository<Cart, Long> {

    List<Cart> findByUserIdOrderByIdAsc(Long userId);

    Optional<Cart> findByUserIdAndProductId(Long userId, Long productId);

    List<Cart> findByUserId(Long userId);

    void deleteByUserId(Long userId);

    void deleteByProductId(Long productId);

    // After an online payment: remove only the items that were paid for
    // (anything added to the cart while paying stays)
    void deleteByUserIdAndProductIdIn(Long userId, java.util.Collection<Long> productIds);
}