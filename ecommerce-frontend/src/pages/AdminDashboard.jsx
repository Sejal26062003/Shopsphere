import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiBox,
    FiAlertTriangle,
    FiSlash,
    FiPackage,
    FiTruck,
    FiUsers,
    FiArrowRight,
    FiPlus,
    FiTrendingUp
} from "react-icons/fi";

import api from "../services/api";
import { getImageSrc } from "../utils/image";
import AdminLayout from "../components/admin/AdminLayout";
import StockEditor from "../components/admin/StockEditor";
import AnimatedNumber from "../components/charts/AnimatedNumber";
import Toast from "../components/Toast";
import { formatDateTime, rupees, STATUS_TONE } from "../utils/format";

function AdminDashboard() {

    const navigate = useNavigate();
    const isSuper = localStorage.getItem("role") === "SUPER_ADMIN";

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [toast, setToast] = useState({ show: false });
    const toastTimer = useRef(null);

    const showToast = (message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(() => setToast({ show: false }), 2500);
    };

    // Bumping this number re-fetches the overview
    const [version, setVersion] = useState(0);
    const load = useCallback(() => setVersion((v) => v + 1), []);

    useEffect(() => {
        let current = true; // ignore answers that arrive after leaving the page

        api.get("/admin/overview")
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setError("");
            })
            .catch((err) => {
                if (current) setError(err.response?.data?.message || "Could not load the overview.");
            });

        return () => {
            current = false;
        };
    }, [version]);

    const tiles = data ? [
        { label: "Products", value: data.products, icon: FiBox, to: "/admin/products" },
        { label: "Low stock (≤ 5)", value: data.lowStock, icon: FiAlertTriangle, tone: data.lowStock ? "var(--warning)" : null, to: "/admin/products?sort=stock" },
        { label: "Out of stock", value: data.outOfStock, icon: FiSlash, tone: data.outOfStock ? "var(--danger)" : null, to: "/admin/products?sort=stock" },
        { label: "Orders to ship", value: data.orders.PLACED, icon: FiPackage, tone: data.orders.PLACED ? "var(--accent-2)" : null, to: "/admin/orders?status=PLACED" },
        { label: "On the way", value: data.orders.SHIPPED, icon: FiTruck, to: "/admin/orders?status=SHIPPED" },
        { label: "Customers", value: data.customers, icon: FiUsers, to: isSuper ? "/admin/users" : null }
    ] : [];

    return (
        <AdminLayout
            eyebrow={`Welcome back, ${localStorage.getItem("name") || "admin"}`}
            title={<>Store <em>overview</em></>}
            subtitle="What needs your attention today."
            actions={
                <button type="button" className="btn btn--primary" onClick={() => navigate("/admin/add-product")}>
                    <FiPlus size={16} /> Add product
                </button>
            }
        >
            <Toast toast={toast} />

            {error && <p className="form-note form-note--error">{error}</p>}

            {/* KPI TILES */}
            <div className="tiles">
                {!data && !error && Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="skeleton" style={{ height: 116, borderRadius: "var(--r-lg)" }} />
                ))}

                {tiles.map(({ label, value, icon: Icon, tone, to }, index) => {
                    const Tag = to ? Link : "div";
                    return (
                        <Tag key={label} to={to} className="tile" style={{ "--i": index }} data-reveal="up">
                            <span className="tile__icon" style={tone ? { color: tone } : undefined}>
                                <Icon size={18} />
                            </span>
                            <span className="tile__value">
                                <AnimatedNumber value={value} format={(v) => Number(v || 0).toLocaleString("en-IN")} delay={index * 60} />
                            </span>
                            <span className="tile__label">{label}</span>
                        </Tag>
                    );
                })}
            </div>

            {isSuper && (
                <Link to="/admin/insights" className="promo" data-reveal="up">
                    <span className="tile__icon"><FiTrendingUp size={18} /></span>
                    <span style={{ flex: 1 }}>
                        <b>Business insights</b>
                        <span className="muted" style={{ display: "block", fontSize: 14 }}>
                            Revenue, profit, visitors, logins and growth strategies.
                        </span>
                    </span>
                    <FiArrowRight className="arrow" size={18} />
                </Link>
            )}

            {data && (
                <div className="admin-grid">

                    {/* RESTOCK */}
                    <section className="card" data-reveal="up">
                        <div className="card__head">
                            <h2 className="card__title">Restock soon</h2>
                            <Link to="/admin/products?sort=stock" className="link" style={{ fontSize: 13 }}>All products</Link>
                        </div>

                        {data.restock.length === 0 ? (
                            <p className="muted" style={{ padding: "12px 0" }}>Every product has more than 5 in stock. Nice.</p>
                        ) : (
                            <ul className="rows">
                                {data.restock.map((p) => (
                                    <li key={p.id} className="row">

                                        <img className="row__img" src={getImageSrc(p.imageUrl, { width: 96, height: 96 })} alt="" />
                                        <div className="row__main">
                                            <div className="row__title">{p.name}</div>
                                            <div className="row__meta">{p.unitsSold} sold · {p.categoryName || "No category"}</div>
                                        </div>
                                        <StockEditor
                                            key={`${p.id}-${p.stock}`}
                                            productId={p.id}
                                            stock={p.stock}
                                            onSaved={(stock) => {
                                                showToast(`${p.name}: stock set to ${stock}`);
                                                load();
                                            }}
                                            onError={(message) => showToast(message, "error")}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    {/* RECENT ORDERS */}
                    <section className="card" data-reveal="up" style={{ "--i": 1 }}>
                        <div className="card__head">
                            <h2 className="card__title">Latest orders</h2>
                            <Link to="/admin/orders" className="link" style={{ fontSize: 13 }}>Manage orders</Link>
                        </div>

                        {data.recentOrders.length === 0 ? (
                            <p className="muted" style={{ padding: "12px 0" }}>No orders yet.</p>
                        ) : (
                            <ul className="rows">
                                {data.recentOrders.map((o) => (
                                    <li key={o.id} className="row row--link" onClick={() => navigate(`/admin/orders?status=${o.status}`)}>
                                        <div className="row__main">
                                            <div className="row__title">#{o.id} · {o.customer || "Customer"}</div>
                                            <div className="row__meta">{formatDateTime(o.orderDate)} · {o.items} item{o.items === 1 ? "" : "s"}</div>
                                        </div>
                                        <span className="price">{rupees(o.totalAmount)}</span>
                                        <span className="status" style={{ "--tone": STATUS_TONE[o.status] }}>{o.status}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            )}
        </AdminLayout>
    );
}

export default AdminDashboard;
