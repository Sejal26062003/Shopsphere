import api from "./api";

// Online payment through Razorpay Checkout (UPI, cards, netbanking).
// The amount and order come from OUR server; the browser only opens
// Razorpay's own secure window and hands the receipt back to the server,
// which verifies it with Razorpay before creating the order.

const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

let loading = null;

// Razorpay's script is downloaded only when someone actually pays
function loadRazorpay() {

    if (window.Razorpay) {
        return Promise.resolve(window.Razorpay);
    }

    if (!loading) {
        loading = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = CHECKOUT_SCRIPT;
            script.async = true;
            script.onload = () =>
                window.Razorpay
                    ? resolve(window.Razorpay)
                    : reject(new Error("The payment window could not start."));
            script.onerror = () => {
                loading = null;
                reject(new Error("Couldn't load the payment window. Check your internet connection and try again."));
            };
            document.body.appendChild(script);
        });
    }

    return loading;
}

export async function getPaymentConfig() {
    try {
        const { data } = await api.get("/payments/config");
        return data;
    } catch {
        return { enabled: false };
    }
}

const cancelled = () => Object.assign(new Error("Payment cancelled. Nothing was charged."), { cancelled: true });

/**
 * Opens Razorpay for the current cart and resolves with the created order.
 * Rejects with { cancelled: true } if the customer closes the window.
 */
export async function payOnline({ address, phone }) {

    const { data } = await api.post("/payments/create", {
        shippingAddress: address,
        contactPhone: phone
    });

    const Razorpay = await loadRazorpay();

    return new Promise((resolve, reject) => {

        const checkout = new Razorpay({
            key: data.keyId,
            order_id: data.razorpayOrderId,
            amount: data.amount,
            currency: data.currency,
            name: "ShopSphere",
            description: "Order payment",
            prefill: {
                name: data.name,
                email: data.email,
                contact: data.contact
            },
            theme: { color: "#ff6b35" },

            // Show UPI first (apps, UPI ID, QR); cards & netbanking below
            config: {
                display: {
                    blocks: {
                        upi: { name: "Pay with UPI", instruments: [{ method: "upi" }] }
                    },
                    sequence: ["block.upi"],
                    preferences: { show_default_blocks: true }
                }
            },

            modal: {
                confirm_close: true,
                ondismiss: () => reject(cancelled())
            },

            // Payment done: the SERVER verifies it with Razorpay and creates the order
            handler: async (response) => {
                try {
                    const verified = await api.post("/payments/verify", {
                        razorpayOrderId: response.razorpay_order_id,
                        razorpayPaymentId: response.razorpay_payment_id,
                        razorpaySignature: response.razorpay_signature
                    });
                    resolve(verified.data);
                } catch (error) {
                    reject(error);
                }
            }
        });

        // A failed attempt: Razorpay lets the customer retry in the same window
        checkout.on("payment.failed", () => {});

        checkout.open();
    });
}
