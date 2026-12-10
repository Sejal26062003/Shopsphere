import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    FiChevronDown,
    FiChevronLeft,
    FiChevronRight,
    FiTruck,
    FiCheckCircle,
    FiXCircle,
    FiMapPin,
    FiPhone,
    FiMail,
    FiRefreshCw
} from "react-icons/fi";

import api from "../services/api";
import { getImageSrc } from "../utils/image";
import { formatDateTime, rupees, STATUS_TONE, paymentLabel } from "../utils/format";
import AdminLayout from "../components/admin/AdminLayout";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import Toast from "../components/Toast";

const TABS = ["", "PLACED", "SHIPPED", "DELIVERED", "CANCELLED"];
const TAB_LABEL = { "": "All", PLACED: "To ship", SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled" };

// Next steps an admin can take (the server enforces the same rules)
const ACTIONS = {
    PLACED: [
        { status: "SHIPPED", label: "Mark shipped", icon: FiTruck, primary: true },
        { status: "CANCELLED", label: "Cancel", icon: FiXCircle }
    ],
    SHIPPED: [
        { status: "DELIVERED", label: "Mark delivered", icon: FiCheckCircle, primary: true },
        { status: "CANCELLED", label: "Cancel", icon: FiXCircle }
    ]
};

function AdminOrders() {

    const [params, setParams] = useSearchParams();
    const status = TABS.includes(params.get("status")) ? params.get("status") : "";
    const page = Math.max(0, Number(params.get("page")) || 0);

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [version, setVersion] = useState(0);
    const [open, setOpen] = useState(null);
    const [working, setWorking] = useState(null);
    const [cancelling, setCancelling] = useState(null);
    const [toast, setToast] = useState({ show: false });
    const toastTimer = useRef(null);

    const showToast = useCallback((message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(() => setToast({ show: false }), 2600);
    }, []);

    useEffect(() => {
        let current = true;

        api.get("/admin/orders", { params: { page, size: 10, status } })
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setError("");
            })
            .catch((err) => current && setError(err.response?.data?.message || "Could not load orders."))
            .finally(() => current && setLoading(false));

        return () => {
            current = false;
        };
    }, [page, status, version]);

    const go = (changes) => {
        const next = new URLSearchParams(params);
        Object.entries(changes).forEach(([key, value]) => {
            if (!value) next.delete(key);
            else next.set(key, value);
        });
        setParams(next, { replace: true });
    };

    // Payment actions: confirm a manual UPI payment, or retry a refund
    const paymentAction = async (order, action) => {
        setWorking(order.id);
        try {
            if (action === "confirm") {
                await api.put(`/admin/orders/${order.id}/confirm-payment`);
                showToast(`Payment for order #${order.id} confirmed. You can ship it now.`);
            } else {
                const { data: updated } = await api.post(`/admin/orders/${order.id}/refund`);
                showToast(updated.paymentStatus === "REFUND_FAILED"
                    ? "Razorpay refused the refund again. Check the Razorpay Dashboard."
                    : `Refund for order #${order.id} sent`,
                updated.paymentStatus === "REFUND_FAILED" ? "error" : "success");
            }
            setVersion((v) => v + 1);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update the payment.", "error");
        } finally {
            setWorking(null);
        }
    };

    const changeStatus = async (order, nextStatus) => {
        setWorking(order.id);
        try {
            await api.put(`/admin/orders/${order.id}/status`, { status: nextStatus });
            showToast(`Order #${order.id} is now ${nextStatus.toLowerCase()}`);
            setCancelling(null);
            setVersion((v) => v + 1);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not update the order.", "error");
        } finally {
            setWorking(null);
        }
    };

    const orders = data?.content || [];

    return (
        <AdminLayout
            eyebrow="Fulfilment"
            title={<>Manage <em>orders</em></>}
            subtitle="Ship, deliver or cancel. Cancelling puts the items back in stock."
        >
            <Toast toast={toast} />

            <div className="toolbar">
                <div className="chips" role="tablist" aria-label="Order status">
                    {TABS.map((tab) => (
                        <button
                            type="button"
                            key={tab || "all"}
                            role="tab"
                            aria-selected={status === tab}
                            className={`chip ${status === tab ? "chip--active" : ""}`}
                            onClick={() => go({ status: tab, page: 0 })}
                        >
                            {TAB_LABEL[tab]}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className="form-note form-note--error">{error}</p>}

            <div className="olist" style={{ opacity: loading && data ? 0.6 : 1 }}>
                {!data && Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="skeleton" style={{ height: 76, borderRadius: "var(--r-lg)" }} />
                ))}

                {data && orders.length === 0 && (
                    <p className="muted" style={{ padding: 40, textAlign: "center" }}>No orders here.</p>
                )}

                {orders.map((o) => {
                    const expanded = open === o.id;
                    return (
                        <article key={o.id} className={`orow ${expanded ? "is-open" : ""}`}>
                            <button
                                type="button"
                                className="orow__head"
                                aria-expanded={expanded}
                                onClick={() => setOpen(expanded ? null : o.id)}
                            >
                                <span className="orow__id">#{o.id}</span>
                                <span className="orow__who">
                                    <b>{o.customer || "Customer"}</b>
                                    <span className="row__meta">
                                        {formatDateTime(o.orderDate)} · {o.items} item{o.items === 1 ? "" : "s"} ·{" "}
                                        <span className="pay-badge" style={{ "--tone": paymentLabel(o).tone }}>{paymentLabel(o).text}</span>
                                    </span>
                                </span>
                                <span className="price">{rupees(o.totalAmount)}</span>
                                <span className="status" style={{ "--tone": STATUS_TONE[o.status] }}>{o.status}</span>
                                <FiChevronDown className="orow__chev" size={18} />
                            </button>

                            {expanded && (
                                <div className="orow__body">
                                    <div className="orow__info">
                                        <p><FiMapPin size={14} /> {o.shippingAddress}</p>
                                        <p><FiPhone size={14} /> {o.contactPhone}</p>
                                        {o.customerEmail && <p><FiMail size={14} /> {o.customerEmail}</p>}
                                        {o.paymentMethod === "ONLINE" && o.paymentRef && (
                                            <p className="muted">Razorpay payment: <b style={{ color: "var(--text)" }}>{o.paymentRef}</b> · verified with Razorpay</p>
                                        )}
                                        {o.paymentMethod === "UPI" && o.paymentRef && (
                                            <p className="muted">UPI ref (UTR): <b style={{ color: "var(--text)" }}>{o.paymentRef}</b>{o.paymentStatus === "UNVERIFIED" && " · check it in your bank app before shipping"}</p>
                                        )}
                                    </div>

                                    <ul className="rows">
                                        {o.lines.map((line, i) => (
                                            <li key={i} className="row">
                                                {line.imageUrl
                                                    ? <img className="row__img" src={getImageSrc(line.imageUrl, { width: 96, height: 96 })} alt="" />
                                                    : <span className="row__img" />}
                                                <div className="row__main">
                                                    <div className="row__title">{line.name}</div>
                                                    <div className="row__meta">Qty {line.quantity}</div>
                                                </div>
                                                <span className="price">{rupees(line.subtotal)}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    {(o.paymentStatus === "UNVERIFIED" && o.status === "PLACED") && (
                                        <div className="orow__actions">
                                            <span className="muted" style={{ marginRight: "auto", fontSize: 13 }}>
                                                Ship only after this UTR shows up in your bank account.
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn--sm btn--primary"
                                                disabled={working === o.id}
                                                onClick={() => paymentAction(o, "confirm")}
                                            >
                                                {working === o.id ? <span className="spinner" /> : <FiCheckCircle size={14} />}
                                                Confirm payment received
                                            </button>
                                        </div>
                                    )}

                                    {o.paymentStatus === "REFUND_FAILED" && (
                                        <div className="orow__actions">
                                            <span className="muted" style={{ marginRight: "auto", fontSize: 13 }}>
                                                Razorpay didn't accept the refund. Try again, or refund it from the Razorpay Dashboard.
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn--sm btn--primary"
                                                disabled={working === o.id}
                                                onClick={() => paymentAction(o, "refund")}
                                            >
                                                {working === o.id ? <span className="spinner" /> : <FiRefreshCw size={14} />}
                                                Retry refund
                                            </button>
                                        </div>
                                    )}

                                    {ACTIONS[o.status] && (
                                        <div className="orow__actions">
                                            {ACTIONS[o.status]
                                                // No shipping until a manual UPI payment is confirmed
                                                .filter(({ status: next }) => !(next === "SHIPPED" && o.paymentStatus === "UNVERIFIED"))
                                                .map(({ status: next, label, icon: Icon, primary }) => (
                                                <button
                                                    type="button"
                                                    key={next}
                                                    className={`btn btn--sm ${primary ? "btn--primary" : "btn--danger"}`}
                                                    disabled={working === o.id}
                                                    onClick={() => (next === "CANCELLED" ? setCancelling(o) : changeStatus(o, next))}
                                                >
                                                    {working === o.id && primary ? <span className="spinner" /> : <Icon size={14} />}
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </article>
                    );
                })}
            </div>

            {data && data.totalPages > 1 && (
                <div className="pager">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page === 0} onClick={() => go({ page: page - 1 })}>
                        <FiChevronLeft size={15} /> Previous
                    </button>
                    <span className="muted">Page {page + 1} of {data.totalPages}</span>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page + 1 >= data.totalPages} onClick={() => go({ page: page + 1 })}>
                        Next <FiChevronRight size={15} />
                    </button>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(cancelling)}
                danger
                busy={working === cancelling?.id}
                title={`Cancel order #${cancelling?.id}?`}
                message={cancelling?.paymentStatus === "PAID" && cancelling?.paymentMethod === "ONLINE"
                    ? `The order will be cancelled, items returned to stock, and ${rupees(cancelling.totalAmount)} refunded to the customer automatically through Razorpay.`
                    : "The customer's order will be cancelled and its items returned to stock. Cancelled orders can't be reopened."}
                confirmLabel="Cancel order"
                onConfirm={() => changeStatus(cancelling, "CANCELLED")}
                onCancel={() => setCancelling(null)}
            />
        </AdminLayout>
    );
}

export default AdminOrders;
