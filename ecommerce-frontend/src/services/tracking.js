import api from "./api";

// Anonymous, privacy-friendly traffic counting for the admin dashboard.
// The browser makes a random id for itself; nothing personal is sent.
// Failures are ignored: tracking must never affect shopping.

const VISITOR_KEY = "shopsphere:visitor";
const VISIT_DAY_KEY = "shopsphere:visit-day";

const storage = {
    get(key) {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch {
            // Private mode: the visit is just counted again next time
        }
    }
};

function visitorId() {

    let id = storage.get(VISITOR_KEY);

    if (!id && typeof crypto !== "undefined" && crypto.randomUUID) {
        id = crypto.randomUUID();
        storage.set(VISITOR_KEY, id);
    }

    return id;
}

const send = (body) =>
    api.post("/analytics/track", body).catch(() => {
        // ignored on purpose
    });

// Once per visitor per day (the server de-duplicates too)
export function trackVisit() {

    const id = visitorId();
    const today = new Date().toISOString().slice(0, 10);

    if (!id || storage.get(VISIT_DAY_KEY) === today) {
        return;
    }

    storage.set(VISIT_DAY_KEY, today);
    send({ type: "VISIT", visitorId: id });
}

export function trackProductView(productId) {

    const id = visitorId();

    if (!id || !Number.isFinite(Number(productId))) {
        return;
    }

    send({ type: "PRODUCT_VIEW", visitorId: id, productId: Number(productId) });
}
