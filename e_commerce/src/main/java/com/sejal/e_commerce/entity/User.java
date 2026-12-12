package com.sejal.e_commerce.entity;

import com.sejal.e_commerce.enums.Role;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Getter
@Setter
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    @Column(unique = true)
    private String email;

    // Accept password on input (register/update) but never send it back
    // in any response (protects user data).
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    // Saved at checkout so the user is not asked again
    private String address;

    private String phone;

    // When the password was last changed. Login tokens issued before
    // this moment are rejected, so a reset logs out every old session.
    @JsonIgnore
    private Instant passwordChangedAt;

    // Set when a super admin deletes an account that has past orders.
    // The row stays so those orders keep their customer, but every
    // personal detail is wiped and the account can never sign in again
    // (see AccountDeletionService).
    @JsonIgnore
    private Instant deletedAt;

    // Call whenever the password changes. Truncated to whole seconds
    // because token issue times are stored in whole seconds.
    public void markPasswordChanged() {
        this.passwordChangedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    }

}