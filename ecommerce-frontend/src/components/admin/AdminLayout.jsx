import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
    FiGrid,
    FiBox,
    FiPlusSquare,
    FiPackage,
    FiTrendingUp,
    FiUsers,
    FiHome,
    FiLogOut,
    FiMenu,
    FiX
} from "react-icons/fi";

import ThemeToggle from "../ThemeToggle";

const NAV = [
    { to: "/admin", label: "Overview", icon: FiGrid, end: true },
    { to: "/admin/products", label: "Products", icon: FiBox },
    { to: "/admin/add-product", label: "Add product", icon: FiPlusSquare },
    { to: "/admin/orders", label: "Orders", icon: FiPackage },
    { to: "/admin/insights", label: "Insights", icon: FiTrendingUp, superOnly: true },
    { to: "/admin/users", label: "Users & roles", icon: FiUsers, superOnly: true }
];

// Shell for every admin page: sidebar, header and role gate.
// The gate only decides what to SHOW; the server checks the real role
// (from the database) on every admin request, so editing localStorage
// can't unlock anything.
function AdminLayout({ eyebrow, title, subtitle, actions, superOnly = false, children }) {

    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    const role = localStorage.getItem("role");
    const name = localStorage.getItem("name") || "Admin";
    const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
    const isSuper = role === "SUPER_ADMIN";
    const allowed = isAdmin && (!superOnly || isSuper);

    useEffect(() => {
        if (!isAdmin) {
            navigate("/login", { replace: true });
        } else if (superOnly && !isSuper) {
            navigate("/admin", { replace: true });
        }
    }, [isAdmin, isSuper, superOnly, navigate]);

    if (!allowed) {
        return null;
    }

    const logout = () => {
        localStorage.clear();
        navigate("/login");
    };

    return (
        <div className="admin page">

            <aside className={`admin__side ${menuOpen ? "is-open" : ""}`}>

                <div className="admin__brand">
                    <button type="button" className="brand" onClick={() => navigate("/")}>
                        <span className="brand__mark" />
                        <span className="brand__name">Shop<em>Sphere</em></span>
                    </button>
                    <button
                        type="button"
                        className="icon-btn admin__close"
                        aria-label="Close menu"
                        onClick={() => setMenuOpen(false)}
                    >
                        <FiX size={18} />
                    </button>
                </div>

                <span className="admin__badge">{isSuper ? "Super admin" : "Admin"}</span>

                <nav className="admin__nav" aria-label="Admin">
                    {NAV.filter((item) => !item.superOnly || isSuper).map(({ to, label, icon: Icon, end }) => (
                        <NavLink
                            key={to}
                            to={to}
                            end={end}
                            className={({ isActive }) => `admin__link ${isActive ? "is-active" : ""}`}
                            onClick={() => setMenuOpen(false)}
                        >
                            <Icon size={18} />
                            {label}
                        </NavLink>
                    ))}
                </nav>

                <div className="admin__foot">
                    <div className="admin__me">
                        <span className="avatar">{name.charAt(0).toUpperCase()}</span>
                        <div style={{ minWidth: 0 }}>
                            <div className="menu__name">{name}</div>
                            <div className="menu__email">{localStorage.getItem("email")}</div>
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={() => navigate("/")}>
                            <FiHome size={14} /> Home
                        </button>
                        <ThemeToggle />
                        <button type="button" className="icon-btn" aria-label="Sign out" title="Sign out" onClick={logout}>
                            <FiLogOut size={17} />
                        </button>
                    </div>
                </div>
            </aside>

            {menuOpen && <div className="admin__scrim" onClick={() => setMenuOpen(false)} />}

            <main className="admin__main">
                <header className="admin__head">
                    <button
                        type="button"
                        className="icon-btn admin__burger"
                        aria-label="Open menu"
                        onClick={() => setMenuOpen(true)}
                    >
                        <FiMenu size={18} />
                    </button>

                    <div className="admin__titles">
                        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                        <h1 className="display admin__title">{title}</h1>
                        {subtitle && <p className="muted admin__subtitle">{subtitle}</p>}
                    </div>

                    <div className="admin__actions">
                        {actions}
                        {/* Always visible, also on phones where the sidebar is hidden */}
                        <button
                            type="button"
                            className="btn btn--ghost"
                            title="Back to the store's home page"
                            onClick={() => navigate("/")}
                        >
                            <FiHome size={16} /> Home
                        </button>
                    </div>
                </header>

                <div className="admin__content">{children}</div>
            </main>
        </div>
    );
}

export default AdminLayout;
