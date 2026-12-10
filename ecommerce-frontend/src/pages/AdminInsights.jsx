import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    FiArrowUpRight,
    FiArrowDownRight,
    FiMinus,
    FiAlertOctagon,
    FiAlertTriangle,
    FiInfo,
    FiShoppingCart,
    FiHeart
} from "react-icons/fi";

import api from "../services/api";
import { rupees, rupeesShort, count, percent, formatDay } from "../utils/format";
import AdminLayout from "../components/admin/AdminLayout";
import LineChart from "../components/charts/LineChart";
import BarList from "../components/charts/BarList";
import ChartCard from "../components/charts/ChartCard";
import AnimatedNumber from "../components/charts/AnimatedNumber";

const PERIODS = [
    { days: 7, label: "7 days" },
    { days: 30, label: "30 days" },
    { days: 90, label: "90 days" },
    { days: 365, label: "12 months" }
];

// Headline numbers. `goodWhenDown` flips the colour of the change
// arrow for numbers where less is better (cancellations, failed logins).
const KPIS = [
    { key: "revenue", label: "Revenue", format: rupeesShort },
    { key: "profit", label: "Profit", format: rupeesShort },
    { key: "unitsSold", label: "Products sold", format: count },
    { key: "orders", label: "Orders", format: count },
    { key: "avgOrderValue", label: "Avg. order value", format: rupees },
    { key: "visitors", label: "Unique visitors", format: count },
    { key: "conversionRate", label: "Visitor → order", format: percent },
    { key: "logins", label: "User logins", format: count, sub: (k) => `${count(k.activeUsers.value)} different users` },
    { key: "signups", label: "New sign-ups", format: count },
    { key: "cancelRate", label: "Cancelled orders", format: percent, goodWhenDown: true, sub: (k) => `${count(k.cancelledOrders.value)} orders` }
];

// Colour follows the payment method, never its position in the list:
// cash on delivery vs. paid in advance (Razorpay online or manual UPI)
const methodColor = (method) => (method === "COD" ? "var(--series-1)" : "var(--series-2)");

// Razorpay and manual UPI are both "paid in advance": one segment
const mergePayments = (rows) => {
    const merged = {};
    rows.forEach(({ method, orders }) => {
        const key = method === "COD" ? "COD" : "ONLINE";
        merged[key] = (merged[key] || 0) + orders;
    });
    return Object.entries(merged).map(([method, orders]) => ({ method, orders }));
};

const PRIORITY = {
    high: { label: "High impact", icon: FiAlertOctagon, tone: "var(--danger)" },
    medium: { label: "Worth doing", icon: FiAlertTriangle, tone: "var(--warning)" },
    low: { label: "Quick win", icon: FiInfo, tone: "var(--success)" }
};

function Delta({ change, goodWhenDown, days }) {

    if (change == null) {
        return <span className="delta delta--flat"><FiMinus size={12} /> No earlier data</span>;
    }

    const up = change > 0;
    const flat = Math.abs(change) < 0.05;
    const good = flat ? null : up !== Boolean(goodWhenDown);
    const Icon = flat ? FiMinus : up ? FiArrowUpRight : FiArrowDownRight;

    return (
        <span className={`delta ${good == null ? "delta--flat" : good ? "delta--good" : "delta--bad"}`}>
            <Icon size={13} />
            {flat ? "No change" : `${Math.abs(change).toFixed(1)}%`}
            <span className="delta__vs">vs previous {days === 365 ? "12 months" : `${days} days`}</span>
        </span>
    );
}

// SUPER_ADMIN only: the page, the API route and the controller all check.
function AdminInsights() {

    const [days, setDays] = useState(30);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let current = true;

        api.get("/admin/insights", { params: { days } })
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setError("");
            })
            .catch((err) => current && setError(err.response?.data?.message || "Could not load insights."))
            .finally(() => current && setLoading(false));

        return () => {
            current = false;
        };
    }, [days]);

    const formatX = useMemo(() => (iso) => formatDay(iso), []);

    const salesSeries = useMemo(() => [
        { key: "revenue", label: "Revenue", color: "var(--series-1)", format: rupees },
        { key: "profit", label: "Profit", color: "var(--series-2)", format: rupees }
    ], []);

    const trafficSeries = useMemo(() => [
        { key: "visitors", label: "Visitors", color: "var(--series-1)", format: count },
        { key: "logins", label: "Logins", color: "var(--series-2)", format: count }
    ], []);

    const k = data?.kpis;
    const payments = mergePayments(data?.payments || []);
    const paymentsTotal = payments.reduce((sum, p) => sum + p.orders, 0);

    return (
        <AdminLayout
            superOnly
            eyebrow="Super admin"
            title={<>Business <em>insights</em></>}
            subtitle={data ? `${formatDay(data.from)} – ${formatDay(data.to)}` : " "}
            actions={
                <div className="segmented segmented--inline" role="radiogroup" aria-label="Period">
                    {PERIODS.map((p) => (
                        <button
                            type="button"
                            key={p.days}
                            role="radio"
                            aria-checked={days === p.days}
                            className={days === p.days ? "is-active" : ""}
                            onClick={() => {
                                setLoading(true);
                                setDays(p.days);
                            }}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            }
        >
            {error && <p className="form-note form-note--error">{error}</p>}

            {!data && !error && (
                <div className="tiles tiles--kpi">
                    {Array.from({ length: 10 }, (_, i) => (
                        <div key={i} className="skeleton" style={{ height: 128, borderRadius: "var(--r-lg)" }} />
                    ))}
                </div>
            )}

            {data && (
                // Keep the old numbers (dimmed) while a new period loads: no jumpy skeletons
                <div style={{ opacity: loading ? 0.55 : 1, transition: "opacity 0.3s ease" }}>

                    {/* KPI TILES */}
                    <div className="tiles tiles--kpi">
                        {KPIS.map(({ key, label, format, goodWhenDown, sub }, index) => (
                            <div key={key} className="tile tile--kpi" style={{ "--i": index % 5 }} data-reveal="up">
                                <span className="tile__label">{label}</span>
                                <span className="tile__value">
                                    <AnimatedNumber value={k[key].value} format={format} delay={index * 60} />
                                </span>
                                {/* key replays the pop-in when the period changes */}
                                <Delta key={days} change={k[key].change} goodWhenDown={goodWhenDown} days={days} />
                                {key === "profit" && k.profitCoverage < 100 && (
                                    <span className="tile__sub">
                                        From {k.profitCoverage.toFixed(0)}% of sales with a cost price
                                    </span>
                                )}
                                {sub && <span className="tile__sub">{sub(k)}</span>}
                            </div>
                        ))}
                    </div>

                    {/* STRATEGIES */}
                    <section className="strategies" data-reveal="up">
                        <div className="card__head">
                            <div>
                                <span className="eyebrow">From your numbers</span>
                                <h2 className="display" style={{ fontSize: 36, marginTop: 8 }}>Next moves to grow engagement</h2>
                            </div>
                        </div>

                        <div className="strategy-grid" key={days}>
                            {data.strategies.map((s, index) => {
                                const p = PRIORITY[s.priority];
                                const Icon = p.icon;
                                return (
                                    <article key={index} className="strategy" style={{ "--tone": p.tone, "--i": index % 3 }} data-reveal="up">
                                        <div className="strategy__top">
                                            <span className="status" style={{ "--tone": p.tone }}>
                                                <Icon size={12} /> {p.label}
                                            </span>
                                            <span className="strategy__area">{s.area}</span>
                                        </div>
                                        <h3 className="strategy__title">{s.title}</h3>
                                        <p className="strategy__insight">{s.insight}</p>
                                        <p className="strategy__action"><b>Do this:</b> {s.action}</p>
                                    </article>
                                );
                            })}
                        </div>
                    </section>

                    {/* TRENDS */}
                    <div className="admin-grid">
                        <ChartCard
                            title="Revenue and profit"
                            subtitle={days > 90 ? "Per week, ₹" : "Per day, ₹"}
                            table={{
                                columns: [
                                    { label: days > 90 ? "Week of" : "Day", render: (r) => formatDay(r.date) },
                                    { label: "Orders", numeric: true, render: (r) => count(r.orders) },
                                    { label: "Revenue", numeric: true, render: (r) => rupees(r.revenue) },
                                    { label: "Profit", numeric: true, render: (r) => rupees(r.profit) }
                                ],
                                rows: data.daily
                            }}
                        >
                            <LineChart
                                data={data.daily}
                                series={salesSeries}
                                formatY={rupeesShort}
                                formatX={formatX}
                                label={`Revenue and profit over the last ${days} days`}
                            />
                        </ChartCard>

                        <ChartCard
                            title="Visitors and logins"
                            subtitle={days > 90 ? "Per week" : "Per day"}
                            table={{
                                columns: [
                                    { label: days > 90 ? "Week of" : "Day", render: (r) => formatDay(r.date) },
                                    { label: "Visitors", numeric: true, render: (r) => count(r.visitors) },
                                    { label: "Logins", numeric: true, render: (r) => count(r.logins) }
                                ],
                                rows: data.daily
                            }}
                        >
                            <LineChart
                                data={data.daily}
                                series={trafficSeries}
                                formatY={count}
                                formatX={formatX}
                                label={`Visitors and logins over the last ${days} days`}
                            />
                        </ChartCard>
                    </div>

                    {/* BREAKDOWNS */}
                    <div className="admin-grid">
                        <ChartCard
                            title="Best sellers"
                            subtitle="Units sold"
                            table={{
                                columns: [
                                    { label: "Product", render: (r) => <Link className="link" to={`/admin/edit-product?id=${r.id}`}>{r.name}</Link> },
                                    { label: "Units", numeric: true, render: (r) => count(r.units) },
                                    { label: "Revenue", numeric: true, render: (r) => rupees(r.revenue) },
                                    { label: "Profit", numeric: true, render: (r) => (r.profit == null ? "—" : rupees(r.profit)) },
                                    { label: "Stock", numeric: true, render: (r) => (r.stock == null ? "—" : count(r.stock)) }
                                ],
                                rows: data.topProducts
                            }}
                        >
                            <BarList
                                key={days}
                                items={data.topProducts}
                                label={(r) => r.name}
                                value={(r) => r.units}
                                format={count}
                                detail={(r) => `${rupees(r.revenue)} revenue${r.profit == null ? "" : ` · ${rupees(r.profit)} profit`}`}
                            />
                        </ChartCard>

                        <ChartCard
                            title="Revenue by category"
                            subtitle="₹"
                            table={{
                                columns: [
                                    { label: "Category", render: (r) => r.name },
                                    { label: "Revenue", numeric: true, render: (r) => rupees(r.revenue) }
                                ],
                                rows: data.categories
                            }}
                        >
                            <BarList
                                key={days}
                                items={data.categories}
                                label={(r) => r.name}
                                value={(r) => r.revenue}
                                format={rupeesShort}
                            />
                        </ChartCard>
                    </div>

                    <div className="admin-grid admin-grid--3">
                        <ChartCard
                            title="Most viewed"
                            subtitle="Views and how many turned into sales"
                        >
                            {data.mostViewed.length === 0 ? (
                                <p className="muted chart-empty">Product views are counted from now on.</p>
                            ) : (
                                <div className="table-wrap table-wrap--flat">
                                    <table className="table table--compact">
                                        <thead>
                                            <tr><th>Product</th><th className="num">Views</th><th className="num">Sold</th><th className="num">Conv.</th></tr>
                                        </thead>
                                        <tbody>
                                            {data.mostViewed.map((r) => (
                                                <tr key={r.id}>
                                                    <td>{r.name}</td>
                                                    <td className="num">{count(r.views)}</td>
                                                    <td className="num">{count(r.units)}</td>
                                                    <td className="num">{percent(r.conversion)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </ChartCard>

                        <ChartCard title="Most wishlisted" subtitle="Saved right now">
                            {data.mostWishlisted.length === 0 ? (
                                <p className="muted chart-empty">Nothing saved yet.</p>
                            ) : (
                                <ul className="rows">
                                    {data.mostWishlisted.map((r) => (
                                        <li key={r.id} className="row">
                                            <span className="tile__icon" style={{ width: 34, height: 34 }}><FiHeart size={15} /></span>
                                            <div className="row__main">
                                                <div className="row__title">{r.name}</div>
                                                <div className="row__meta">{rupees(r.price)}</div>
                                            </div>
                                            <b>{count(r.saves)}</b>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </ChartCard>

                        <ChartCard title="Checkout" subtitle="Payments and waiting carts">
                            <div className="stack">
                                <div>
                                    <div className="field__label" style={{ marginBottom: 10 }}>Payment method</div>
                                    {paymentsTotal === 0 ? (
                                        <p className="muted">No orders in this period.</p>
                                    ) : (
                                        <>
                                            <div className="segbar" key={days} role="img" aria-label="Payment method split">
                                                {payments.map((p) => (
                                                    <span
                                                        key={p.method}
                                                        style={{ flex: p.orders, background: methodColor(p.method) }}
                                                        title={`${p.method}: ${p.orders}`}
                                                    />
                                                ))}
                                            </div>
                                            <div className="legend" style={{ marginTop: 10 }}>
                                                {payments.map((p) => (
                                                    <span key={p.method} className="legend__item">
                                                        <span className="legend__swatch" style={{ background: methodColor(p.method) }} />
                                                        {p.method === "COD" ? "Cash on delivery" : "Paid online / UPI"} · {Math.round((p.orders / paymentsTotal) * 100)}% ({count(p.orders)})
                                                    </span>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="mini-stat">
                                    <span className="tile__icon"><FiShoppingCart size={16} /></span>
                                    <div>
                                        <div className="mini-stat__value">
                                            <AnimatedNumber value={data.openCarts.value} format={rupees} delay={300} />
                                        </div>
                                        <div className="muted" style={{ fontSize: 13 }}>
                                            waiting in {count(data.openCarts.customers)} customer cart{data.openCarts.customers === 1 ? "" : "s"}
                                        </div>
                                    </div>
                                </div>

                                <div className="mini-stat">
                                    <span className="tile__icon" style={{ color: k.failedLogins.value > 0 ? "var(--warning)" : undefined }}><FiAlertTriangle size={16} /></span>
                                    <div>
                                        <div className="mini-stat__value">
                                            <AnimatedNumber value={k.failedLogins.value} format={count} delay={400} />
                                        </div>
                                        <div className="muted" style={{ fontSize: 13 }}>failed sign-in attempts</div>
                                    </div>
                                </div>
                            </div>
                        </ChartCard>
                    </div>

                    <p className="muted note">
                        Visitors are counted anonymously (a random id per browser, once a day; no IP addresses are stored).
                        Profit uses each product's cost price at the time of sale. Cancelled orders are excluded from sales.
                    </p>
                </div>
            )}
        </AdminLayout>
    );
}

export default AdminInsights;
