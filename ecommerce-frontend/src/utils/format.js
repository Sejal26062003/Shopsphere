// Shared number/date formatting (Indian locale)

export const rupees = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

// ₹1.2L, ₹3.4Cr style for big numbers in tiles and chart axes
export const rupeesShort = (value) =>
    `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value || 0))}`;

export const count = (value) => Number(value || 0).toLocaleString("en-IN");

export const percent = (value) => `${Number(value || 0).toFixed(1)}%`;

export function formatDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
        + " · "
        + date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(isoDate) {
    if (!isoDate) return "";
    return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// Where the money stands, in words a customer understands
export function paymentLabel(order) {

    const method = order?.paymentMethod;
    const state = order?.paymentStatus
        || (method === "UPI" ? "UNVERIFIED" : "COD");

    switch (state) {
        case "PAID":
            return { text: method === "COD" ? "Paid on delivery" : "Paid online", tone: "var(--success)" };
        case "COD":
            return { text: "Pay on delivery", tone: "var(--muted)" };
        case "UNVERIFIED":
            return { text: "UPI payment being checked", tone: "var(--warning)" };
        case "REFUND_DUE":
        case "REFUND_PROCESSING":
            return { text: "Refund on its way (5–7 days)", tone: "var(--warning)" };
        case "REFUNDED":
            return { text: "Refunded", tone: "var(--success)" };
        case "REFUND_FAILED":
            return { text: "Refund delayed", tone: "var(--danger)" };
        default:
            return { text: state, tone: "var(--muted)" };
    }
}

export const STATUS_TONE = {
    PLACED: "var(--accent-2)",
    SHIPPED: "var(--warning)",
    DELIVERED: "var(--success)",
    CANCELLED: "var(--danger)"
};
