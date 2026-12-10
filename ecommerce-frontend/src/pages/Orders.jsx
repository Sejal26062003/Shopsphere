import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiArrowLeft,
    FiPackage,
    FiMapPin,
    FiPhone,
    FiTruck,
    FiCheck,
    FiX
} from "react-icons/fi";

import api from "../services/axiosConfig";
import { getImageSrc } from "../utils/image";
import { paymentLabel } from "../utils/format";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Toast from "../components/Toast";

function formatDateIso(isoDate) {
    if (!isoDate) return "";
    const date = new Date(isoDate + "T00:00:00");
    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function formatDateTime(dateTime) {
    if (!dateTime) return "";
    const date = new Date(dateTime);
    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    }) + " · " + date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

const rupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const STATUS_TONE = {
    PLACED: "var(--accent-2)",
    SHIPPED: "var(--warning)",
    DELIVERED: "var(--success)",
    CANCELLED: "var(--danger)"
};

const TRACK = ["PLACED", "SHIPPED", "DELIVERED"];

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

function Orders() {

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancellingId, setCancellingId] = useState(null);
    const [searchText, setSearchText] = useState("");
    const [now, setNow] = useState(() => Date.now());
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });

    const toastTimer = useRef(null);

    const navigate = useNavigate();

    const userId = localStorage.getItem("userId");
    const name = localStorage.getItem("name");

    const showToast = (message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(
            () => setToast({ show: false, message: "", type }),
            3000
        );
    };

    // Ticks every 20 s so the "minutes left to cancel" stays current
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 20000);
        return () => clearInterval(timer);
    }, []);

    const cancelMinutesLeft = (order) => {
        if (order.status !== "PLACED" || !order.orderDate) return 0;
        const left = CANCELLATION_WINDOW_MS - (now - new Date(order.orderDate).getTime());
        return left > 0 ? Math.ceil(left / 60000) : 0;
    };

    const handleCancel = async (order) => {

        const paidOnline = order.paymentMethod === "ONLINE" && order.paymentStatus === "PAID";

        if (!window.confirm(
            `Cancel Order #${order.id}? `
            + (paidOnline
                ? "Your payment will be refunded automatically to the same UPI / card within 5–7 working days."
                : "You have 30 minutes from placing the order to cancel it.")
        )) {
            return;
        }

        setCancellingId(order.id);

        try {

            const response = await api.put(
                `/orders/${order.id}/cancel`
            );

            const updated = response.data;

            setOrders((prev) =>
                prev.map((o) =>
                    o.id === updated.id ? updated : o
                )
            );

            showToast(paidOnline
                ? `Order #${order.id} cancelled. Refund started.`
                : `Order #${order.id} cancelled`);

        } catch (error) {

            console.error("Cancel order error:", error);

            showToast(
                error.response?.data?.message
                || "Could not cancel the order. "
                + "It may be past the 30-minute window.",
                "error"
            );

        } finally {

            setCancellingId(null);
        }
    };

    useEffect(() => {

        if (!userId) {

            navigate("/login");

            return;
        }

        const loadOrders = async () => {

            try {

                const response = await api.get(
                    `/orders/user/${userId}`
                );

                setOrders(response.data);

            } catch (error) {

                console.error(
                    "Failed to load orders:",
                    error
                );

            } finally {

                setLoading(false);
            }
        };

        loadOrders();

    }, [userId, navigate]);

    return (
        <div className="page">

            <Navbar
                userId={userId}
                cartCount={0}
                setShowCart={(open) => open && navigate("/", { state: { openCart: true } })}
                searchText={searchText}
                setSearchText={setSearchText}
            />

            <Toast toast={toast} />

            <main className="section" style={{ paddingTop: 32 }}>
                <div className="container">

                    <button type="button" className="back" onClick={() => navigate("/")}>
                        <FiArrowLeft size={16} /> Back to shop
                    </button>

                    <div className="section__head" style={{ marginTop: 18 }}>
                        <div>
                            <span className="eyebrow">{name ? `${name}'s account` : "Your account"}</span>
                            <h1 className="display section__title">
                                Your <em>orders</em>
                            </h1>
                            {!loading && orders.length > 0 && (
                                <p className="section__sub">
                                    {orders.length} order{orders.length === 1 ? "" : "s"} so far
                                </p>
                            )}
                        </div>
                    </div>

                    {loading ? (

                        <div className="orders">
                            {[0, 1].map((index) => (
                                <div key={index} className="skeleton" style={{ height: 260, borderRadius: "var(--r-xl)" }} />
                            ))}
                        </div>

                    ) : orders.length === 0 ? (

                        <div className="empty">
                            <span className="empty__icon"><FiPackage size={30} /></span>
                            <h2 className="display empty__title">No orders yet</h2>
                            <p className="muted">When you place an order, you can track it here.</p>
                            <button type="button" className="btn btn--primary" onClick={() => navigate("/")}>
                                Start shopping
                            </button>
                        </div>

                    ) : (

                        <div className="orders">
                            {orders.map((order, index) => {

                                const cancelled = order.status === "CANCELLED";
                                const stepIndex = TRACK.indexOf(order.status);
                                const minutesLeft = cancelMinutesLeft(order);

                                return (
                                    <article key={order.id} className="ocard" style={{ "--i": index }}>

                                        <div className="ocard__head">
                                            <div>
                                                <div className="ocard__id">Order #{order.id}</div>
                                                <div className="ocard__date">
                                                    Placed {formatDateTime(order.orderDate)}
                                                </div>
                                            </div>

                                            <span
                                                className="status"
                                                style={{ "--tone": STATUS_TONE[order.status] || "var(--muted)" }}
                                            >
                                                {order.status}
                                            </span>
                                        </div>

                                        {!cancelled && stepIndex >= 0 && (
                                            <div className="track" aria-label={`Order status: ${order.status}`}>
                                                <span
                                                    className="track__progress"
                                                    style={{ width: `${stepIndex * 33.33}%` }}
                                                />
                                                {TRACK.map((step, i) => (
                                                    <div
                                                        key={step}
                                                        className={`track__step ${i <= stepIndex ? "is-done" : ""}`}
                                                    >
                                                        <span className="track__dot">
                                                            {i <= stepIndex && <FiCheck size={14} />}
                                                        </span>
                                                        {step.charAt(0) + step.slice(1).toLowerCase()}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="ocard__info" style={{ marginTop: cancelled ? 20 : 0 }}>
                                            <div className="panel">
                                                <div className="panel__label" style={{ marginBottom: 8 }}>Delivering to</div>
                                                <p style={{ fontWeight: 600, fontSize: 14, display: "flex", gap: 8 }}>
                                                    <FiMapPin size={15} style={{ marginTop: 3, flexShrink: 0 }} />
                                                    {order.shippingAddress}
                                                </p>
                                                <p className="muted" style={{ fontSize: 14, display: "flex", gap: 8, marginTop: 6 }}>
                                                    <FiPhone size={15} style={{ marginTop: 3 }} />
                                                    {order.contactPhone}
                                                </p>
                                            </div>

                                            <div className="panel">
                                                <div className="panel__label" style={{ marginBottom: 8 }}>
                                                    {cancelled ? "Payment" : "Estimated delivery"}
                                                </div>
                                                {!cancelled && (
                                                    <p style={{ fontWeight: 700, display: "flex", gap: 8 }}>
                                                        <FiTruck size={15} style={{ marginTop: 3, color: "var(--accent-2)" }} />
                                                        {formatDateIso(order.estimatedDeliveryStart)}
                                                        {" – "}
                                                        {formatDateIso(order.estimatedDeliveryEnd)}
                                                    </p>
                                                )}
                                                <p className="pay-badge" style={{ "--tone": paymentLabel(order).tone, marginTop: 6 }}>
                                                    {paymentLabel(order).text}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="ocard__items">
                                            {order.orderItems?.map((item) => (
                                                <div key={item.id} className="oitem">
                                                    <img
                                                        src={getImageSrc(item.product.imageUrl, {
                                                            width: 112,
                                                            height: 112
                                                        })}
                                                        alt={item.product.name}
                                                    />
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div className="oitem__name">{item.product.name}</div>
                                                        <div className="muted" style={{ fontSize: 13 }}>
                                                            Qty {item.quantity}
                                                        </div>
                                                    </div>
                                                    <span className="price">{rupees(item.subtotal)}</span>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="ocard__foot">
                                            <div>
                                                <div className="panel__label">Total</div>
                                                <div className="price ocard__total">{rupees(order.totalAmount)}</div>
                                            </div>

                                            {minutesLeft > 0 && (
                                                <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                                                    <span className="countdown">
                                                        {minutesLeft} min left to cancel
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn--danger btn--sm"
                                                        onClick={() => handleCancel(order)}
                                                        disabled={cancellingId === order.id}
                                                    >
                                                        {cancellingId === order.id
                                                            ? <><span className="spinner" /> Cancelling…</>
                                                            : <><FiX size={14} /> Cancel order</>}
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                    </article>
                                );
                            })}
                        </div>

                    )}

                </div>
            </main>

            <Footer />
        </div>
    );
}

export default Orders;
