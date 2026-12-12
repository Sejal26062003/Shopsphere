package com.sejal.e_commerce.entity;

import com.sejal.e_commerce.enums.Role;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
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

    // Optional personal details. Sent only to the person themself (see
    // ProfileController); @JsonIgnore keeps them out of every other answer
    // that contains a User, such as orders, carts and the admin panel.
    // The birth date is stored instead of the age, which would go out of date.
    @JsonIgnore
    private LocalDate dateOfBirth;

    // FEMALE, MALE or OTHER; empty = prefers not to say
    @JsonIgnore
    @Column(length = 10)
    private String gender;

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