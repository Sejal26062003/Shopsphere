package com.sejal.e_commerce.service;

import com.sejal.e_commerce.dto.LoginRequest;
import com.sejal.e_commerce.dto.LoginResponse;
import com.sejal.e_commerce.entity.AnalyticsEvent;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.enums.Role;
import com.sejal.e_commerce.repository.AnalyticsEventRepository;
import com.sejal.e_commerce.repository.UserRepository;
import com.sejal.e_commerce.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AnalyticsEventRepository analyticsEventRepository;

    public UserService(UserRepository userRepository,
                       BCryptPasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       AnalyticsEventRepository analyticsEventRepository) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.analyticsEventRepository = analyticsEventRepository;
    }

    public User registerUser(User user) {

        // Never let the client choose the id: an existing id would make
        // save() overwrite that account (e.g. the SUPER_ADMIN).
        user.setId(null);
        user.setEmail(user.getEmail().trim());

        Optional<User> existingUser =
                userRepository.findByEmail(user.getEmail());

        if (existingUser.isPresent()) {
            return null;
        }

        // The very first registered user becomes SUPER_ADMIN;
        // every user after that is a normal USER.
        if (userRepository.count() == 0) {
            user.setRole(Role.SUPER_ADMIN);
        } else {
            user.setRole(Role.USER);
        }

        // Encrypt password before saving
        user.setPassword(
                passwordEncoder.encode(user.getPassword())
        );

        User saved = userRepository.save(user);

        record(AnalyticsEvent.SIGNUP, saved.getId());

        return saved;
    }

    // Analytics must never break login or sign-up, so failures are only logged
    private void record(String type, Long userId) {
        try {
            analyticsEventRepository.save(
                    new AnalyticsEvent(type, userId, null, null, LocalDateTime.now()));
        } catch (RuntimeException e) {
            System.err.println("[ANALYTICS] Could not record " + type + ": " + e.getMessage());
        }
    }

    public LoginResponse loginUser(LoginRequest loginRequest) {

        Optional<User> user =
                userRepository.findByEmail(loginRequest.getEmail());

        // Same message for both cases so attackers cannot find out
        // which email addresses have an account.
        if (user.isEmpty()
                || loginRequest.getPassword() == null
                || !passwordEncoder.matches(
                        loginRequest.getPassword(),
                        user.get().getPassword())) {

            // Counted (without who) so the dashboard can spot attacks
            record(AnalyticsEvent.LOGIN_FAILED, null);

            return new LoginResponse("Invalid email or password");
        }

        record(AnalyticsEvent.LOGIN, user.get().getId());

        // Generate JWT after successful login
        String token = jwtService.generateToken(user.get());

        return new LoginResponse(
                "Login successful",
                user.get().getId(),
                user.get().getName(),
                user.get().getEmail(),
                user.get().getRole(),
                token
        );
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public Optional<User> getUserById(Long id) {
        return userRepository.findById(id);
    }

    public User updateUser(Long id, User updatedUser) {

        Optional<User> existingUser =
                userRepository.findById(id);

        if (existingUser.isPresent()) {

            User user = existingUser.get();

            // Only change the fields that were actually sent
            if (updatedUser.getName() != null
                    && !updatedUser.getName().isBlank()) {
                user.setName(updatedUser.getName());
            }

            if (updatedUser.getEmail() != null
                    && !updatedUser.getEmail().isBlank()) {

                String newEmail = updatedUser.getEmail().trim();

                Optional<User> owner =
                        userRepository.findByEmail(newEmail);

                if (owner.isPresent()
                        && !owner.get().getId().equals(id)) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Email is already registered"
                    );
                }

                user.setEmail(newEmail);
            }

            // Encrypt updated password
            if (updatedUser.getPassword() != null
                    && !updatedUser.getPassword().isBlank()) {
                user.setPassword(
                        passwordEncoder.encode(updatedUser.getPassword())
                );

                // Log out every session that used the old password
                user.markPasswordChanged();
            }

            // Role cannot be changed through normal user update
            // user.setRole(updatedUser.getRole());

            return userRepository.save(user);
        }

        return null;
    }

    public String deleteUser(Long id) {

        if (userRepository.existsById(id)) {

            userRepository.deleteById(id);

            return "User deleted successfully";
        }

        return "User not found";
    }

    public User changeUserRole(Long id, Role newRole) {

        Optional<User> existingUser =
                userRepository.findById(id);

        if (existingUser.isPresent()) {

            User user = existingUser.get();

            user.setRole(newRole);

            return userRepository.save(user);
        }

        return null;
    }

    public User updateAddress(Long id, String address, String phone) {

        Optional<User> existingUser =
                userRepository.findById(id);

        if (existingUser.isPresent()) {

            User user = existingUser.get();

            user.setAddress(address);
            user.setPhone(phone);

            return userRepository.save(user);
        }

        return null;
    }
}