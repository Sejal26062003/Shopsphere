package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.dto.LoginRequest;
import com.sejal.e_commerce.dto.LoginResponse;
import com.sejal.e_commerce.dto.RoleUpdateRequest;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.AccountDeletionService;
import com.sejal.e_commerce.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
public class UserController {

    private final UserService userService;
    private final AccountDeletionService accountDeletionService;

    public UserController(UserService userService,
                          AccountDeletionService accountDeletionService) {
        this.userService = userService;
        this.accountDeletionService = accountDeletionService;
    }

    @PostMapping("/users/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {

        if (user.getName() == null || user.getName().isBlank()
                || user.getEmail() == null || user.getEmail().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Name and email are required"));
        }

        if (!user.getEmail().trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please enter a valid email"));
        }

        if (user.getPassword() == null || user.getPassword().length() < 6) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            "Password must be at least 6 characters"));
        }

        User saved = userService.registerUser(user);

        if (saved == null) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Email is already registered"));
        }

        return ResponseEntity.ok(saved);
    }

    @PostMapping("/users/login")
    public ResponseEntity<LoginResponse> loginUser(
            @RequestBody LoginRequest loginRequest) {

        LoginResponse response = userService.loginUser(loginRequest);

        if (response.getToken() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(response);
        }

        return ResponseEntity.ok(response);
    }

    // Full user list (includes addresses / phones): SUPER_ADMIN only.
    // The admin panel uses the paginated, trimmed /admin/users instead.
    @GetMapping("/users")
    public List<User> getAllUsers() {

        CurrentUser.requireSuperAdmin();

        return userService.getAllUsers();
    }

    // Users may only view their own profile (admins may view anyone)
    @GetMapping("/users/{id}")
    public Optional<User> getUserById(@PathVariable Long id) {

        CurrentUser.requireSelfOrAdmin(id);

        return userService.getUserById(id);
    }

    // Users may only edit their own account; SUPER_ADMIN may edit anyone
    @PutMapping("/users/{id}")
    public ResponseEntity<?> updateUser(
            @PathVariable Long id,
            @RequestBody User user) {

        if (!CurrentUser.isSuperAdmin() && !id.equals(CurrentUser.id())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message",
                            "You can only update your own account"));
        }

        if (user.getPassword() != null
                && !user.getPassword().isBlank()
                && user.getPassword().length() < 6) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            "Password must be at least 6 characters"));
        }

        User updated = userService.updateUser(id, user);

        if (updated == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "User not found"));
        }

        return ResponseEntity.ok(updated);
    }

    @PutMapping("/users/{id}/role")
    public ResponseEntity<?> changeUserRole(
            @PathVariable Long id,
            @RequestBody RoleUpdateRequest request) {

        // Only a SUPER_ADMIN is allowed to change any user's role.
        if (!CurrentUser.isSuperAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message",
                            "Only SUPER_ADMIN can change user roles"));
        }

        if (id.equals(CurrentUser.id())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            "You cannot change your own role"));
        }

        if (request.getRole() == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Role is required"));
        }

        User updated = userService.changeUserRole(id, request.getRole());

        if (updated == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "User not found"));
        }

        return ResponseEntity.ok(updated);
    }

    // Only SUPER_ADMIN may delete accounts, and not their own
    @DeleteMapping("/users/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable Long id) {

        CurrentUser.requireSuperAdmin();

        if (id.equals(CurrentUser.id())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            "You cannot delete your own account"));
        }

        AccountDeletionService.Outcome outcome = accountDeletionService.delete(id);

        return ResponseEntity.ok(Map.of(
                "outcome", outcome.name(),
                "message", outcome == AccountDeletionService.Outcome.DELETED
                        ? "Account deleted"
                        : "Account deleted. Their past orders are kept as \"Deleted customer\"."));
    }

    @PutMapping("/users/{id}/address")
    public ResponseEntity<?> updateAddress(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {

        CurrentUser.requireSelfOrAdmin(id);

        String address = body.get("address");
        String phone = body.get("phone");

        if (address == null || address.isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Address is required"));
        }

        if (phone == null || !phone.matches("\\d{10}")) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            "Contact number must be 10 digits"));
        }

        User updated = userService.updateAddress(id, address, phone);

        if (updated == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "User not found"));
        }

        return ResponseEntity.ok(updated);
    }
}
