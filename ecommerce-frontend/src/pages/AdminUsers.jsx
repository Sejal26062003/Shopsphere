import { useCallback, useEffect, useRef, useState } from "react";
import { FiSearch, FiChevronLeft, FiChevronRight, FiShield, FiTrash2 } from "react-icons/fi";

import api from "../services/api";
import { count } from "../utils/format";
import AdminLayout from "../components/admin/AdminLayout";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import Toast from "../components/Toast";

const ROLES = ["USER", "ADMIN", "SUPER_ADMIN"];

const ROLE_INFO = {
    USER: { label: "Customer", tone: "var(--muted)" },
    ADMIN: { label: "Admin", tone: "var(--accent-2)" },
    SUPER_ADMIN: { label: "Super admin", tone: "var(--success)" }
};

const WHAT_IT_MEANS = {
    USER: "can shop only. Any admin access is removed immediately.",
    ADMIN: "can manage products, stock and orders, but cannot see business insights or change roles.",
    SUPER_ADMIN: "gets full control, including insights and giving or removing admin access."
};

// SUPER_ADMIN only (the page and the server both check). Role changes
// take effect on the person's very next request, because the server
// reads the role from the database each time.
function AdminUsers() {

    const myId = String(localStorage.getItem("userId"));

    const [search, setSearch] = useState("");
    const [q, setQ] = useState("");
    const [page, setPage] = useState(0);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pending, setPending] = useState(null); // { user, role }
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(null); // user to delete
    const [reload, setReload] = useState(0);
    const [toast, setToast] = useState({ show: false });
    const toastTimer = useRef(null);

    const showToast = useCallback((message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(() => setToast({ show: false }), 2600);
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setQ(search.trim());
            setPage(0);
        }, 350);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        let current = true;

        api.get("/admin/users", { params: { page, size: 12, q } })
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setError("");
            })
            .catch((err) => current && setError(err.response?.data?.message || "Could not load users."))
            .finally(() => current && setLoading(false));

        return () => {
            current = false;
        };
    }, [page, q, reload]);

    // The server decides what happens (see AccountDeletionService):
    // full delete, or wipe personal details if they have past orders
    const deleteUser = async () => {
        setSaving(true);
        try {
            const { data: result } = await api.delete(`/users/${deleting.id}`);
            showToast(result?.message || "Account deleted");
            setDeleting(null);
            // Last person on a later page: step back instead of an empty page
            if (data?.content?.length === 1 && page > 0) setPage(page - 1);
            else setReload((n) => n + 1);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete the account.", "error");
            setDeleting(null);
        } finally {
            setSaving(false);
        }
    };

    const applyRole = async () => {
        const { user, role } = pending;
        setSaving(true);
        try {
            await api.put(`/users/${user.id}/role`, { role });
            setData((d) => ({
                ...d,
                content: d.content.map((u) => (u.id === user.id ? { ...u, role } : u))
            }));
            showToast(`${user.name || user.email} is now ${ROLE_INFO[role].label.toLowerCase()}`);
            setPending(null);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not change the role.", "error");
        } finally {
            setSaving(false);
        }
    };

    const users = data?.content || [];

    return (
        <AdminLayout
            superOnly
            eyebrow="Access control"
            title={<>Users &amp; <em>roles</em></>}
            subtitle="Only a super admin can give or remove admin access."
        >
            <Toast toast={toast} />

            <div className="toolbar">
                <label className="input-wrap toolbar__search">
                    <FiSearch size={16} />
                    <input
                        className="input"
                        type="search"
                        placeholder="Search by name or email"
                        value={search}
                        maxLength={100}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </label>
                {data && <span className="muted">{count(data.totalElements)} people</span>}
            </div>

            {error && <p className="form-note form-note--error">{error}</p>}

            <div className="table-wrap" style={{ opacity: loading && data ? 0.6 : 1 }}>
                <table className="table">
                    <thead>
                        <tr>
                            <th>Person</th>
                            <th>Current role</th>
                            <th>Change role</th>
                            <th aria-label="Delete" />
                        </tr>
                    </thead>
                    <tbody>
                        {!data && Array.from({ length: 6 }, (_, i) => (
                            <tr key={i}><td colSpan={4}><div className="skeleton" style={{ height: 40 }} /></td></tr>
                        ))}

                        {data && users.length === 0 && (
                            <tr><td colSpan={4} className="muted" style={{ textAlign: "center", padding: 40 }}>No one matches “{q}”.</td></tr>
                        )}

                        {users.map((u) => {
                            const isMe = String(u.id) === myId;
                            return (
                                <tr key={u.id}>
                                    <td>
                                        <div className="cell-product">
                                            <span className="avatar" style={{ width: 38, height: 38, fontSize: 14 }}>
                                                {(u.name || u.email || "?").charAt(0).toUpperCase()}
                                            </span>
                                            <div style={{ minWidth: 0 }}>
                                                <div className="row__title">{u.name || "—"} {isMe && <span className="muted">(you)</span>}</div>
                                                <div className="row__meta">{u.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <span className="status" style={{ "--tone": ROLE_INFO[u.role]?.tone }}>
                                            {ROLE_INFO[u.role]?.label || u.role}
                                        </span>
                                    </td>
                                    <td>
                                        <select
                                            className="input input--sm"
                                            value={u.role}
                                            disabled={isMe}
                                            title={isMe ? "You can't change your own role" : undefined}
                                            aria-label={`Role for ${u.name || u.email}`}
                                            onChange={(e) => setPending({ user: u, role: e.target.value })}
                                        >
                                            {ROLES.map((role) => (
                                                <option key={role} value={role}>{ROLE_INFO[role].label}</option>
                                            ))}
                                        </select>
                                    </td>
                                    <td style={{ textAlign: "right" }}>
                                        {!isMe && (
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--danger"
                                                title="Delete account"
                                                aria-label={`Delete the account of ${u.name || u.email}`}
                                                onClick={() => setDeleting(u)}
                                            >
                                                <FiTrash2 size={15} />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {data && data.totalPages > 1 && (
                <div className="pager">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                        <FiChevronLeft size={15} /> Previous
                    </button>
                    <span className="muted">Page {page + 1} of {data.totalPages}</span>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
                        Next <FiChevronRight size={15} />
                    </button>
                </div>
            )}

            <p className="muted note">
                <FiShield size={14} /> You can't change your own role or delete yourself, so the store always keeps at least one super admin.
            </p>

            <ConfirmDialog
                open={Boolean(pending)}
                danger={pending?.role === "USER"}
                busy={saving}
                title={pending ? `Make ${pending.user.name || pending.user.email} ${ROLE_INFO[pending.role].label.toLowerCase()}?` : ""}
                message={pending ? `A ${ROLE_INFO[pending.role].label.toLowerCase()} ${WHAT_IT_MEANS[pending.role]}` : ""}
                confirmLabel="Change role"
                onConfirm={applyRole}
                onCancel={() => setPending(null)}
            />

            <ConfirmDialog
                open={Boolean(deleting)}
                danger
                busy={saving}
                title={deleting ? `Delete ${deleting.name || deleting.email}?` : ""}
                message="They are signed out at once and can never sign in again. Their cart, wishlist and reviews are removed. If they have past orders, those stay in your records as “Deleted customer”. This can't be undone."
                confirmLabel="Delete account"
                onConfirm={deleteUser}
                onCancel={() => setDeleting(null)}
            />
        </AdminLayout>
    );
}

export default AdminUsers;
