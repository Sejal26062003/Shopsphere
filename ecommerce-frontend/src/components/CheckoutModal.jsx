import { useEffect, useRef, useState } from "react";
import {
    FiX,
    FiTruck,
    FiMapPin,
    FiPhone,
    FiEdit2,
    FiDollarSign,
    FiSmartphone,
    FiExternalLink,
    FiAlertCircle,
    FiArrowRight,
    FiShield,
    FiClock,
    FiRefreshCw
} from "react-icons/fi";

import { priceOf, rupees } from "../utils/price";
import {
    ADDRESS_MAX,
    addressProblem,
    normalisePhone,
    phoneProblem,
    phoneTyping
} from "../utils/contact";

// How long a UPI QR may be used, like the payment window in banking apps.
// After that the customer gets a fresh QR with the current price.
const UPI_QR_MINUTES = 10;
const UPI_QR_MS = UPI_QR_MINUTES * 60 * 1000;

// 547 seconds -> "09:07"
function clock(seconds) {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatDate(date) {
    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function formatDateIso(isoDate) {
    const date = new Date(isoDate + "T00:00:00");
    return formatDate(date);
}

function CheckoutModal({
    open,
    items,
    totalAmount,
    savedAddress,
    savedPhone,
    placing,
    placedOrder,
    onClose,
    onPlaceOrder,
    loadUpiInfo,
    onlineEnabled = false,
    paymentMode = null
}) {
    const [address, setAddress] = useState(savedAddress || "");
    const [phone, setPhone] = useState(savedPhone || "");
    // A saved address or number that breaks the rules opens the form, so
    // the customer sees what to fix before paying
    const [editing, setEditing] = useState(
        !(savedAddress && savedPhone)
        || Boolean(addressProblem(savedAddress) || phoneProblem(savedPhone))
    );
    // Errors under a box show once the customer has left it (or pressed the button)
    const [touched, setTouched] = useState({ address: false, phone: false });
    const [error, setError] = useState("");

    const [paymentMethod, setPaymentMethod] = useState("COD");
    const [utr, setUtr] = useState("");
    const [upiInfo, setUpiInfo] = useState(null);
    const [upiLoading, setUpiLoading] = useState(false);
    const [upiError, setUpiError] = useState("");
    const [qrDataUrl, setQrDataUrl] = useState("");
    const [qrExpiresAt, setQrExpiresAt] = useState(null); // ms timestamp
    const [now, setNow] = useState(() => Date.now());

    const estimatedStart = new Date();
    estimatedStart.setDate(estimatedStart.getDate() + 5);
    const estimatedEnd = new Date();
    estimatedEnd.setDate(estimatedEnd.getDate() + 7);

    // Numbers each UPI request. An answer is used only if no newer request
    // was started (or the customer didn't switch to another method) meanwhile.
    const upiRequest = useRef(0);

    // Loads the amount and UPI ID from the server, then draws the QR.
    // Started by the click on "UPI QR", not by an effect: an effect re-ran
    // as soon as it set "loading", cancelled its own request and left the
    // QR stuck on "Preparing…" forever.
    const loadUpi = async () => {

        const request = ++upiRequest.current;
        const current = () => request === upiRequest.current;

        setUpiLoading(true);
        setUpiError("");
        setUpiInfo(null);
        setQrDataUrl("");
        setQrExpiresAt(null);

        try {

            if (!loadUpiInfo) {
                throw new Error("UPI is not available right now");
            }

            const info = await loadUpiInfo();

            if (!current()) return;

            setUpiInfo(info);

            // The countdown starts when the amount arrives
            const startedAt = Date.now();
            setNow(startedAt);
            setQrExpiresAt(startedAt + UPI_QR_MS);

            if (info.upiString) {
                try {
                    // The QR library is downloaded only when someone pays by UPI
                    const { default: QRCode } = await import("qrcode");
                    const url = await QRCode.toDataURL(
                        info.upiString,
                        { width: 230, margin: 2 }
                    );
                    if (current()) setQrDataUrl(url);
                } catch (qrError) {
                    // The UPI ID and "Open UPI app" still work without the picture
                    console.error("Failed to draw the UPI QR:", qrError);
                }
            }

        } catch (loadError) {

            console.error("Failed to load UPI info:", loadError);

            if (current()) {
                setUpiError(
                    "Could not load UPI payment details. "
                    + "Please try again."
                );
            }

        } finally {

            if (current()) {
                setUpiLoading(false);
            }
        }
    };

    const switchMethod = (method) => {
        upiRequest.current++; // forget a UPI request that's still running
        setPaymentMethod(method);
        setUpiInfo(null);
        setQrDataUrl("");
        setQrExpiresAt(null);
        setUtr("");
        setUpiError("");
        setUpiLoading(false);
        setError("");

        if (method === "UPI") {
            loadUpi();
        }
    };

    // Ticks once a second while a QR is on screen. The time left is worked
    // out from the clock, not by counting ticks, so it stays right even when
    // the phone puts the tab to sleep.
    useEffect(() => {
        if (!qrExpiresAt) return undefined;

        const tick = () => {
            const time = Date.now();
            setNow(time);
            if (time >= qrExpiresAt) stop();
        };

        const timer = setInterval(tick, 1000);
        const stop = () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", tick);
        };

        // Coming back to the tab updates the clock straight away
        document.addEventListener("visibilitychange", tick);

        return stop;
    }, [qrExpiresAt]);

    // Escape closes the modal; the page behind does not scroll
    useEffect(() => {
        if (!open) return undefined;

        const onKey = (e) => {
            if (e.key === "Escape" && !placing) onClose();
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [open, placing, onClose]);

    if (!open) {
        return null;
    }

    const addressError = addressProblem(address);
    const phoneError = phoneProblem(phone);
    const showAddressError = touched.address && Boolean(addressError);
    const showPhoneError = touched.phone && Boolean(phoneError);

    const secondsLeft = qrExpiresAt
        ? Math.max(0, Math.ceil((qrExpiresAt - now) / 1000))
        : null;
    const qrExpired = secondsLeft === 0;
    const qrEnding = secondsLeft !== null && secondsLeft <= 60;

    const handlePlaceOrder = () => {
        const trimmedAddress = address.trim();
        const cleanPhone = normalisePhone(phone);
        const trimmedUtr = utr.trim();

        if (addressError || phoneError) {
            // Open the form, show the errors and take the customer to the first one
            setEditing(true);
            setTouched({ address: true, phone: true });
            setError("");
            const first = addressError ? "checkout-address" : "checkout-phone";
            setTimeout(() => document.getElementById(first)?.focus(), 0);
            return;
        }

        if (paymentMethod === "UPI") {

            if (!trimmedUtr) {
                setError(
                    "Please enter the UTR / reference number "
                    + "from your UPI app"
                );
                return;
            }

            if (!/^[A-Za-z0-9]{12,16}$/.test(trimmedUtr)) {
                setError(
                    "UTR must be 12-16 alphanumeric characters"
                );
                return;
            }
        }

        setError("");
        onPlaceOrder(
            trimmedAddress,
            cleanPhone,
            paymentMethod,
            trimmedUtr
        );
    };

    return (
        <div
            className="modal"
            onClick={() => {
                if (!placing) onClose();
            }}
        >
            <div
                className="modal__panel"
                role="dialog"
                aria-modal="true"
                aria-label={placedOrder ? "Order confirmed" : "Checkout"}
                onClick={(event) => event.stopPropagation()}
            >
                {placedOrder ? (

                    /* ===================
                        SUCCESS
                    ==================== */

                    <div className="success">
                        <div className="success__check">
                            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="5 12.5 10 17.5 19 7.5" />
                            </svg>
                        </div>

                        <span className="eyebrow">Order #{placedOrder.id}</span>
                        <h2 className="display modal__title" style={{ margin: "10px 0 6px" }}>
                            Thank <em>you!</em>
                        </h2>
                        <p className="muted">
                            {placedOrder.paymentStatus === "UNVERIFIED"
                                ? "We'll ship as soon as we've confirmed your UPI payment."
                                : "Your order is confirmed and on its way."}
                        </p>

                        <div className="panel delivery" style={{ margin: "24px 0 14px", textAlign: "left" }}>
                            <span className="delivery__icon"><FiTruck size={20} /></span>
                            <div>
                                <div className="panel__label">Estimated delivery</div>
                                <div className="delivery__date">
                                    {formatDateIso(placedOrder.estimatedDeliveryStart)}
                                    {" – "}
                                    {formatDateIso(placedOrder.estimatedDeliveryEnd)}
                                </div>
                            </div>
                        </div>

                        <div className="panel" style={{ textAlign: "left" }}>
                            <div className="panel__label" style={{ marginBottom: 8 }}>Delivering to</div>
                            <p style={{ fontWeight: 700, display: "flex", gap: 8 }}>
                                <FiMapPin size={16} style={{ marginTop: 3, flexShrink: 0 }} />
                                {placedOrder.shippingAddress}
                            </p>
                            <p className="muted" style={{ display: "flex", gap: 8, marginTop: 6 }}>
                                <FiPhone size={16} style={{ marginTop: 3 }} />
                                {placedOrder.contactPhone}
                            </p>
                            <div className="line-item line-item--total">
                                <span>{placedOrder.paymentStatus === "PAID" ? "Paid" : "Order total"}</span>
                                <span>{rupees(placedOrder.totalAmount)}</span>
                            </div>
                            {placedOrder.paymentMethod === "ONLINE" && (
                                <p className="pay-ref">
                                    <FiShield size={14} /> Paid securely online · ref {placedOrder.paymentRef}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            className="btn btn--primary btn--lg btn--block"
                            style={{ marginTop: 22 }}
                            onClick={onClose}
                        >
                            Continue shopping <FiArrowRight className="arrow" size={18} />
                        </button>
                    </div>

                ) : (

                    /* ===================
                        CHECKOUT FORM
                    ==================== */

                    <>
                        <div className="modal__head">
                            <h2 className="display modal__title">Checkout</h2>
                            <button
                                type="button"
                                className="icon-btn"
                                aria-label="Close"
                                onClick={() => {
                                    if (!placing) onClose();
                                }}
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        <div className="panel">
                            {items.map((item) => (
                                <div key={item.id} className="line-item">
                                    <span>{item.product.name} × {item.quantity}</span>
                                    <span>{rupees(priceOf(item.product) * item.quantity)}</span>
                                </div>
                            ))}
                            <div className="line-item line-item--total">
                                <span>Total</span>
                                <span>{rupees(totalAmount)}</span>
                            </div>
                        </div>

                        <div className="panel delivery">
                            <span className="delivery__icon"><FiTruck size={20} /></span>
                            <div>
                                <div className="panel__label">Estimated delivery</div>
                                <div className="delivery__date">
                                    {formatDate(estimatedStart)}
                                    {" – "}
                                    {formatDate(estimatedEnd)}
                                </div>
                            </div>
                        </div>

                        {editing ? (
                            <div style={{ marginTop: 18 }}>
                                <label className="field">
                                    <span className="field__label">Delivery address</span>
                                    <textarea
                                        id="checkout-address"
                                        className="input"
                                        value={address}
                                        onChange={(event) =>
                                            setAddress(event.target.value)
                                        }
                                        onBlur={() => setTouched((t) => ({ ...t, address: true }))}
                                        rows="3"
                                        maxLength={ADDRESS_MAX}
                                        autoComplete="street-address"
                                        placeholder="House no., street, area, city, PIN code"
                                        aria-invalid={showAddressError}
                                        aria-describedby={showAddressError ? "checkout-address-error" : undefined}
                                    />
                                    {showAddressError && (
                                        <span id="checkout-address-error" className="field__error">
                                            <FiAlertCircle size={14} aria-hidden="true" /> {addressError}
                                        </span>
                                    )}
                                </label>

                                <label className="field">
                                    <span className="field__label">Contact number</span>
                                    <span className="input-wrap">
                                        <FiPhone size={16} />
                                        <input
                                            id="checkout-phone"
                                            className="input"
                                            type="tel"
                                            inputMode="tel"
                                            autoComplete="tel"
                                            value={phone}
                                            onChange={(event) =>
                                                setPhone(phoneTyping(event.target.value))
                                            }
                                            onBlur={() => {
                                                setTouched((t) => ({ ...t, phone: true }));
                                                // "+91 98765 43210" becomes "9876543210"
                                                if (!phoneProblem(phone)) setPhone(normalisePhone(phone));
                                            }}
                                            placeholder="10-digit mobile number"
                                            maxLength={16}
                                            aria-invalid={showPhoneError}
                                            aria-describedby={showPhoneError ? "checkout-phone-error" : undefined}
                                        />
                                    </span>
                                    {showPhoneError && (
                                        <span id="checkout-phone-error" className="field__error">
                                            <FiAlertCircle size={14} aria-hidden="true" /> {phoneError}
                                        </span>
                                    )}
                                </label>
                            </div>
                        ) : (
                            <div className="panel">
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                    <span className="panel__label">Delivering to</span>
                                    <button
                                        type="button"
                                        className="btn btn--ghost btn--sm"
                                        onClick={() => setEditing(true)}
                                    >
                                        <FiEdit2 size={13} /> Edit
                                    </button>
                                </div>
                                <p style={{ fontWeight: 700, display: "flex", gap: 8 }}>
                                    <FiMapPin size={16} style={{ marginTop: 3, flexShrink: 0 }} />
                                    {address}
                                </p>
                                <p className="muted" style={{ display: "flex", gap: 8, marginTop: 6 }}>
                                    <FiPhone size={16} style={{ marginTop: 3 }} />
                                    {phone}
                                </p>
                            </div>
                        )}

                        {/* ===================
                            PAYMENT METHOD
                        ==================== */}

                        <div style={{ marginTop: 20 }}>
                            <span className="field__label">Payment method</span>

                            <div
                                className="segmented"
                                role="radiogroup"
                                aria-label="Payment method"
                                style={{ gridTemplateColumns: `repeat(${onlineEnabled ? 3 : 2}, 1fr)` }}
                            >
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={paymentMethod === "COD"}
                                    className={paymentMethod === "COD" ? "is-active" : ""}
                                    onClick={() => switchMethod("COD")}
                                >
                                    <FiDollarSign size={16} /> Cash on delivery
                                </button>
                                {/* The shop's own UPI QR: always offered */}
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={paymentMethod === "UPI"}
                                    className={paymentMethod === "UPI" ? "is-active" : ""}
                                    onClick={() => switchMethod("UPI")}
                                >
                                    <FiSmartphone size={16} /> UPI QR
                                </button>
                                {onlineEnabled && (
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={paymentMethod === "ONLINE"}
                                        className={paymentMethod === "ONLINE" ? "is-active" : ""}
                                        onClick={() => switchMethod("ONLINE")}
                                    >
                                        <FiShield size={16} /> Pay online
                                    </button>
                                )}
                            </div>

                            {/* Online payment through Razorpay (UPI first, cards too) */}
                            {paymentMethod === "ONLINE" && (
                                <div className="panel online-pay">
                                    <div className="online-pay__methods">
                                        <span>UPI apps</span>
                                        <span>UPI ID / QR</span>
                                        <span>Cards</span>
                                        <span>Netbanking</span>
                                    </div>
                                    <p className="muted" style={{ fontSize: 13, marginTop: 12, display: "flex", gap: 8 }}>
                                        <FiShield size={15} style={{ flexShrink: 0, marginTop: 2, color: "var(--success)" }} />
                                        You'll pay in Razorpay's secure window. We never see your
                                        UPI PIN or card details, and the order is created only after
                                        the payment is confirmed.
                                    </p>
                                    {paymentMode === "test" && (
                                        <p className="form-note" style={{ marginTop: 12, color: "var(--warning)", background: "rgba(255,200,87,0.1)", border: "1px solid rgba(255,200,87,0.25)" }}>
                                            <FiAlertCircle size={16} />
                                            <span>Test mode: no real money moves. Use UPI ID <b>success@razorpay</b> to simulate a payment.</span>
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* The shop's own UPI QR (money goes straight to the owner) */}
                            {paymentMethod === "UPI" && (
                                <div className="panel upi">
                                    {upiLoading ? (
                                        <>
                                            <div className="skeleton" style={{ width: 200, height: 200, margin: "4px auto" }} />
                                            <p className="muted" style={{ fontSize: 14 }}>Preparing your payment QR…</p>
                                        </>
                                    ) : upiError ? (
                                        <>
                                            <p className="form-note form-note--error">
                                                <FiAlertCircle size={16} /> {upiError}
                                            </p>
                                            <button
                                                type="button"
                                                className="btn btn--ghost btn--sm"
                                                style={{ marginTop: 12 }}
                                                onClick={loadUpi}
                                            >
                                                Try again
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            {/* Read out by screen readers (the clock itself is silent) */}
                                            <p className="sr-only" role="status">
                                                {qrExpired
                                                    ? "This QR has expired. Get a new QR to pay."
                                                    : qrEnding
                                                        ? "Less than a minute left to pay with this QR."
                                                        : ""}
                                            </p>

                                            {qrExpired ? (
                                                <div className="upi__expired">
                                                    <FiClock size={26} aria-hidden="true" />
                                                    <b>This QR has expired</b>
                                                    <span className="muted">
                                                        A QR works for {UPI_QR_MINUTES} minutes,
                                                        so you always pay the latest price.
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn--primary btn--sm"
                                                        onClick={loadUpi}
                                                    >
                                                        <FiRefreshCw size={14} /> Get a new QR
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <p className="muted" style={{ fontSize: 14 }}>
                                                        Scan with any UPI app and pay{" "}
                                                        <b style={{ color: "var(--accent-2)" }}>
                                                            {upiInfo ? rupees(upiInfo.totalAmount) : ""}
                                                        </b>
                                                    </p>

                                                    {secondsLeft !== null && (
                                                        <div className={`upi__timer${qrEnding ? " is-ending" : ""}`}>
                                                            <span className="upi__timer-text">
                                                                <FiClock size={14} aria-hidden="true" />
                                                                Pay within{" "}
                                                                <b role="timer" aria-label={`${Math.ceil(secondsLeft / 60)} minutes left`}>
                                                                    {clock(secondsLeft)}
                                                                </b>
                                                            </span>
                                                            <span className="upi__timer-bar" aria-hidden="true">
                                                                <span style={{ transform: `scaleX(${(secondsLeft * 1000) / UPI_QR_MS})` }} />
                                                            </span>
                                                        </div>
                                                    )}

                                                    {qrDataUrl && (
                                                        <img
                                                            className="upi__qr"
                                                            src={qrDataUrl}
                                                            alt="UPI payment QR code"
                                                        />
                                                    )}

                                                    <p className="muted" style={{ fontSize: 13 }}>
                                                        Pay to <b style={{ color: "var(--text)" }}>{upiInfo?.upiId}</b>{" "}
                                                        ({upiInfo?.payeeName})
                                                    </p>

                                                    <button
                                                        type="button"
                                                        className="btn btn--ghost btn--sm"
                                                        style={{ marginTop: 12 }}
                                                        onClick={() => {
                                                            // Only follow real UPI payment links
                                                            const link =
                                                                upiInfo?.upiString || "";

                                                            if (link.startsWith("upi://pay?")) {
                                                                window.location.href = link;
                                                            }
                                                        }}
                                                    >
                                                        Open UPI app <FiExternalLink size={13} />
                                                    </button>
                                                </>
                                            )}

                                            <label className="field" style={{ marginTop: 18, textAlign: "left" }}>
                                                <span className="field__label">UTR / reference number</span>
                                                <input
                                                    className="input"
                                                    type="text"
                                                    value={utr}
                                                    onChange={(event) =>
                                                        setUtr(event.target.value)
                                                    }
                                                    placeholder="12-digit UTR from your UPI app"
                                                />
                                            </label>
                                            <p className="muted" style={{ fontSize: 12, marginTop: 8, textAlign: "left" }}>
                                                {qrExpired
                                                    ? "Already paid? Enter the 12-digit UTR from your UPI app and place your order."
                                                    : "After paying, copy the 12-digit UTR shown in your UPI app to confirm your payment."}
                                            </p>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        {error && (
                            <p className="form-note form-note--error" style={{ marginTop: 16 }}>
                                <FiAlertCircle size={16} /> {error}
                            </p>
                        )}

                        <button
                            type="button"
                            className="btn btn--primary btn--lg btn--block"
                            style={{ marginTop: 20 }}
                            onClick={handlePlaceOrder}
                            disabled={placing}
                        >
                            {placing ? (
                                <><span className="spinner" /> {paymentMethod === "ONLINE" ? "Waiting for payment…" : "Placing order…"}</>
                            ) : (
                                <>
                                    {paymentMethod === "UPI"
                                        ? "I've paid, place order"
                                        : paymentMethod === "ONLINE"
                                            ? `Pay ${rupees(totalAmount)} securely`
                                            : `Place order · ${rupees(totalAmount)}`}
                                    <FiArrowRight className="arrow" size={18} />
                                </>
                            )}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

export default CheckoutModal;
