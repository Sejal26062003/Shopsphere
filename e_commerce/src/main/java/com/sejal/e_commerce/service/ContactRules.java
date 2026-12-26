package com.sejal.e_commerce.service;

import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * The rules for a delivery address and a contact number, in one place.
 * Used by the profile page, checkout and online payments. The website
 * checks the same rules (src/utils/contact.js) to show errors early,
 * but only this check counts.
 *
 * Each method returns the cleaned value to save, or throws BAD_REQUEST
 * with a message the customer can act on.
 */
public final class ContactRules {

    public static final int MAX_ADDRESS = 250; // the column holds 255

    // A 6-digit Indian PIN code ("440001" or "440 001"), not part of a longer number
    private static final Pattern PIN_CODE = Pattern.compile("(^|\\D)[1-9]\\d{2} ?\\d{3}(?!\\d)");

    private static final Pattern MOBILE = Pattern.compile("[6-9]\\d{9}");
    private static final Pattern SAME_DIGIT = Pattern.compile("(\\d)\\1{9}");

    private ContactRules() {
    }

    // "+91 98765-43210" -> "9876543210"
    public static String phone(String text) {

        String value = text == null ? "" : text.replaceAll("[\\s().-]", "");

        if (value.matches("\\+91\\d{10}")) {
            value = value.substring(3);
        } else if (value.matches("91\\d{10}")) {
            value = value.substring(2);
        } else if (value.matches("0\\d{10}")) {
            value = value.substring(1);
        }

        if (value.isEmpty()) {
            throw invalid("Please enter your contact number");
        }

        if (!value.matches("\\d{10}")) {
            throw invalid("Please enter a valid 10-digit mobile number");
        }

        if (!MOBILE.matcher(value).matches()) {
            throw invalid("Indian mobile numbers start with 6, 7, 8 or 9");
        }

        if (SAME_DIGIT.matcher(value).matches()) {
            throw invalid("Please enter your real mobile number");
        }

        return value;
    }

    public static String address(String text) {

        String address = clean(text);

        if (address.isEmpty()) {
            throw invalid("Please enter your delivery address");
        }

        if (address.length() > MAX_ADDRESS) {
            throw invalid("Please keep your address under " + MAX_ADDRESS + " characters");
        }

        long letters = address.codePoints().filter(Character::isLetter).count();
        long different = address.codePoints()
                .filter(Character::isLetter)
                .map(Character::toLowerCase)
                .distinct()
                .count();

        // "aaaaaaaa" or "12345" is not an address someone can deliver to
        if (address.length() < 15 || letters < 8 || different < 4) {
            throw invalid("Please enter your full address: house no., street, area and city");
        }

        if (!PIN_CODE.matcher(address).find()) {
            throw invalid("Please add your 6-digit PIN code to the address");
        }

        return address;
    }

    // Trims and removes invisible control characters (keeps line breaks)
    private static String clean(String text) {

        if (text == null) {
            return "";
        }

        return text
                .replace("\r\n", "\n")
                .replaceAll("[\\p{Cntrl}&&[^\n]]", "")
                .trim();
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
