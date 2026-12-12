package com.sejal.e_commerce.service;

import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Set;

/**
 * The signed-in person's own details.
 *
 * Only the fields in {@link Details} can be changed here. The email is
 * shown but not editable: it is the sign-in name and receives password
 * codes, so a typo would lock the person out. Role and password are not
 * part of the profile at all.
 */
@Service
public class ProfileService {

    public record Details(String name, String phone, String address,
                          LocalDate dateOfBirth, String gender) {
    }

    public record Profile(String name, String email, String phone, String address,
                          LocalDate dateOfBirth, String gender) {
    }

    private static final int MAX_NAME = 80;
    private static final int MAX_ADDRESS = 250;
    private static final int MAX_AGE = 120;
    private static final Set<String> GENDERS = Set.of("FEMALE", "MALE", "OTHER");

    private final UserRepository users;

    public ProfileService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public Profile get(Long userId) {
        return describe(find(userId));
    }

    // Saves the whole form. Name, phone and address are required; leaving
    // the birth date or gender empty clears the old value.
    @Transactional
    public Profile update(Long userId, Details details) {

        String name = clean(details.name());
        String phone = phone(details.phone());
        String address = clean(details.address());
        String gender = clean(details.gender());
        LocalDate born = details.dateOfBirth();

        if (name == null) {
            throw invalid("Please enter your name");
        }

        if (name.length() > MAX_NAME) {
            throw invalid("Please keep your name under " + MAX_NAME + " characters");
        }

        if (phone == null) {
            throw invalid("Please enter your contact number");
        }

        if (!phone.matches("\\d{10}")) {
            throw invalid("Contact number must be 10 digits");
        }

        if (address == null) {
            throw invalid("Please enter your delivery address");
        }

        if (address.length() > MAX_ADDRESS) {
            throw invalid("Please keep your address under " + MAX_ADDRESS + " characters");
        }

        if (gender != null && !GENDERS.contains(gender)) {
            throw invalid("Please choose a gender from the list");
        }

        LocalDate today = LocalDate.now();

        if (born != null && (born.isAfter(today) || born.isBefore(today.minusYears(MAX_AGE)))) {
            throw invalid("Please enter a valid date of birth");
        }

        User user = find(userId);
        user.setName(name);
        user.setPhone(phone);
        user.setAddress(address);
        user.setGender(gender);
        user.setDateOfBirth(born);

        return describe(users.save(user));
    }

    private User find(Long userId) {
        return users.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private static Profile describe(User u) {
        return new Profile(u.getName(), u.getEmail(), u.getPhone(), u.getAddress(),
                u.getDateOfBirth(), u.getGender());
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    // Trims and removes invisible control characters (keeps line breaks).
    // Blank = not given.
    private static String clean(String text) {

        if (text == null) {
            return null;
        }

        String result = text
                .replace("\r\n", "\n")
                .replaceAll("[\\p{Cntrl}&&[^\n]]", "")
                .trim();

        return result.isEmpty() ? null : result;
    }

    // "+91 98765 43210" -> "9876543210"
    private static String phone(String text) {

        String value = clean(text);

        if (value == null) {
            return null;
        }

        value = value.replaceAll("[\\s()-]", "");

        return value.matches("(\\+91|91)\\d{10}")
                ? value.substring(value.length() - 10)
                : value;
    }
}
