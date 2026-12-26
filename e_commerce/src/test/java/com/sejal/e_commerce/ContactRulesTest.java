package com.sejal.e_commerce;

import com.sejal.e_commerce.service.ContactRules;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

/** The same examples are checked against the website's rules (contact.js). */
class ContactRulesTest {

    private static String phoneError(String phone) {
        return assertThrows(ResponseStatusException.class, () -> ContactRules.phone(phone)).getReason();
    }

    private static String addressError(String address) {
        return assertThrows(ResponseStatusException.class, () -> ContactRules.address(address)).getReason();
    }

    @Test
    void acceptsRealMobileNumbersInEveryCommonFormat() {
        assertEquals("9876543210", ContactRules.phone("9876543210"));
        assertEquals("9876543210", ContactRules.phone("+91 98765 43210"));
        assertEquals("9876543210", ContactRules.phone("+91-98765-43210"));
        assertEquals("9876543210", ContactRules.phone("919876543210"));
        assertEquals("9876543210", ContactRules.phone("09876543210"));
        assertEquals("6123456789", ContactRules.phone(" 6123456789 "));
        assertEquals("9123456789", ContactRules.phone("9123456789")); // starts with 91 but is 10 digits
    }

    @Test
    void refusesNumbersThatCannotBeReal() {
        assertEquals("Please enter your contact number", phoneError(null));
        assertEquals("Please enter your contact number", phoneError("  "));
        assertEquals("Please enter a valid 10-digit mobile number", phoneError("98765"));
        assertEquals("Please enter a valid 10-digit mobile number", phoneError("98765432101"));
        assertEquals("Please enter a valid 10-digit mobile number", phoneError("98765abcde"));
        assertEquals("Indian mobile numbers start with 6, 7, 8 or 9", phoneError("1234567890"));
        assertEquals("Indian mobile numbers start with 6, 7, 8 or 9", phoneError("0123456789"));
        assertEquals("Please enter your real mobile number", phoneError("9999999999"));
        assertEquals("Please enter your real mobile number", phoneError("+91 66666 66666"));
    }

    @Test
    void acceptsFullAddressesWithAPinCode() {
        assertEquals("Flat 2, MG Road, Pune 411001", ContactRules.address("  Flat 2, MG Road, Pune 411001  "));
        assertEquals("12 Civil Lines\nNagpur, Maharashtra 440 001",
                ContactRules.address("12 Civil Lines\r\nNagpur, Maharashtra 440 001"));
        assertEquals("घर 5, गांधी नगर, भोपाल 462001", ContactRules.address("घर 5, गांधी नगर, भोपाल 462001"));
        assertEquals("House 4, Lake Road, Kolkata, PIN: 700029.", ContactRules.address("House 4, Lake Road, Kolkata, PIN: 700029."));
    }

    @Test
    void refusesAddressesNobodyCouldDeliverTo() {
        String full = "Please enter your full address: house no., street, area and city";
        String pin = "Please add your 6-digit PIN code to the address";

        assertEquals("Please enter your delivery address", addressError(null));
        assertEquals("Please enter your delivery address", addressError("   "));
        assertEquals(full, addressError("Pune 411001"));            // too short
        assertEquals(full, addressError("12345 67890 411001"));     // no words
        assertEquals(full, addressError("aaaaaaaaaaaa 411001"));    // junk
        assertEquals(pin, addressError("Flat 2, MG Road, Pune"));   // no PIN code
        assertEquals(pin, addressError("Flat 2, MG Road, Pune 41100"));   // 5 digits
        assertEquals(pin, addressError("Flat 2, MG Road, Pune 4110012")); // 7 digits
        assertEquals(pin, addressError("Flat 2, MG Road, Pune 011001"));  // PIN codes don't start with 0
        assertEquals(pin, addressError("Flat 2, MG Road, call 9876543210")); // a phone number is not a PIN
        assertEquals("Please keep your address under 250 characters",
                addressError("Flat 2, MG Road, Pune 411001 " + "x".repeat(250)));
    }

    @Test
    void removesInvisibleControlCharacters() {
        assertEquals("Flat 2, MG Road, Pune 411001", ContactRules.address("Flat 2,\u0000 MG Road,\u0007 Pune 411001"));
    }
}
