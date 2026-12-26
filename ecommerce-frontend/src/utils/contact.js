// Rules for the delivery address and the contact number.
// Used at checkout and on the profile page. The server checks the very same
// rules again (ContactRules.java), so they can't be skipped.

export const ADDRESS_MAX = 250;

// A 6-digit Indian PIN code ("440001" or "440 001"), not part of a longer number
const PIN_CODE = /(^|\D)[1-9]\d{2} ?\d{3}(?!\d)/;

// What may be typed in the number box: digits, "+", spaces and dashes
export const phoneTyping = (text) => text.replace(/[^\d+\s-]/g, "").slice(0, 16);

// "+91 98765-43210", "919876543210" or "09876543210" -> "9876543210"
export function normalisePhone(text) {
    const value = String(text ?? "").replace(/[\s().-]/g, "");

    if (/^\+91\d{10}$/.test(value)) return value.slice(3);
    if (/^91\d{10}$/.test(value)) return value.slice(2);
    if (/^0\d{10}$/.test(value)) return value.slice(1);

    return value;
}

// "" when the number is fine, otherwise what to fix
export function phoneProblem(text) {
    const phone = normalisePhone(text);

    if (!phone) return "Please enter your contact number";
    if (!/^\d{10}$/.test(phone)) return "Please enter a valid 10-digit mobile number";
    if (!/^[6-9]/.test(phone)) return "Indian mobile numbers start with 6, 7, 8 or 9";
    if (/^(\d)\1{9}$/.test(phone)) return "Please enter your real mobile number";

    return "";
}

// "" when the address is fine, otherwise what to fix
export function addressProblem(text) {
    const address = String(text ?? "").trim();

    if (!address) return "Please enter your delivery address";
    if (address.length > ADDRESS_MAX) return `Please keep your address under ${ADDRESS_MAX} characters`;

    const letters = address.match(/\p{L}/gu) || [];
    const different = new Set(letters.map((letter) => letter.toLowerCase())).size;

    // "aaaaaaaa" or "12345" is not an address someone can deliver to
    if (address.length < 15 || letters.length < 8 || different < 4) {
        return "Please enter your full address: house no., street, area and city";
    }

    if (!PIN_CODE.test(address)) return "Please add your 6-digit PIN code to the address";

    return "";
}
