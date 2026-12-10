package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PasswordResetTokenRepository
        extends JpaRepository<PasswordResetToken, Long> {

    Optional<PasswordResetToken> findByToken(String token);

    Optional<PasswordResetToken> findByUserIdAndToken(
            Long userId,
            String token);

    Optional<PasswordResetToken> findFirstByUserIdOrderByIdDesc(Long userId);

    void deleteByUserId(Long userId);
}