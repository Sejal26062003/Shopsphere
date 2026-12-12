package com.sejal.e_commerce.repository;

import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.enums.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByPhone(String phone);

    // Admin user list with search by name or email, one page at a time
    Page<User> findByNameContainingIgnoreCaseOrEmailContainingIgnoreCase(
            String name, String email, Pageable pageable);

    long countByRole(Role role);

    // The same, without deleted accounts
    Page<User> findByDeletedAtIsNull(Pageable pageable);

    Page<User> findByDeletedAtIsNullAndNameContainingIgnoreCaseOrDeletedAtIsNullAndEmailContainingIgnoreCase(
            String name, String email, Pageable pageable);

    long countByRoleAndDeletedAtIsNull(Role role);
}