package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByUserId(Long userId);

    List<Order> findByUserIdOrderByIdDesc(Long userId);

    // Admin order list, one page at a time
    Page<Order> findByStatus(String status, Pageable pageable);

    long countByStatus(String status);

    boolean existsByUserId(Long userId);

    long countByUserIdAndStatusIn(Long userId, java.util.Collection<String> statuses);

    Optional<Order> findFirstByPaymentRef(String paymentRef);

    // Row lock so a refund can never be sent twice for the same order
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> lockById(@org.springframework.data.repository.query.Param("id") Long id);
}