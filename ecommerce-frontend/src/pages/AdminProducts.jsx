import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiChevronLeft, FiChevronRight, FiImage } from "react-icons/fi";

import api from "../services/api";
import { getImageSrc } from "../utils/image";
import { rupees, count } from "../utils/format";
import AdminLayout from "../components/admin/AdminLayout";
import StockEditor from "../components/admin/StockEditor";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import Toast from "../components/Toast";

const SORTS = [
    { value: "newest", label: "Newest" },
    { value: "stock", label: "Lowest stock" },
    { value: "price", label: "Highest price" },
    { value: "name", label: "Name A–Z" }
];

function AdminProducts() {

    const navigate = useNavigate();
    const location = useLocation();
    const [params, setParams] = useSearchParams();

    const page = Math.max(0, Number(params.get("page")) || 0);
    const sort = SORTS.some((s) => s.value === params.get("sort")) ? params.get("sort") : "newest";
    const q = params.get("q") || "";

    const [search, setSearch] = useState(q);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [version, setVersion] = useState(0);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);

    // Coming back from the add/edit form: start with a "Saved" message
    const [toast, setToast] = useState(() =>
        location.state?.saved
            ? { show: true, message: `Saved “${location.state.saved}”`, type: "success" }
            : { show: false }
    );
    const showToast = useCallback((message, type = "success") => {
        setToast({ show: true, message, type });
    }, []);

    const update = useCallback((changes) => {
        const next = new URLSearchParams(params);
        Object.entries(changes).forEach(([key, value]) => {
            if (value === "" || value === null || value === 0 || value === "newest") next.delete(key);
            else next.set(key, value);
        });
        setParams(next, { replace: true });
    }, [params, setParams]);

    // Forget the "saved" note once, so a page refresh won't repeat it
    const savedNote = location.state?.saved;
    useEffect(() => {
        if (savedNote) {
            navigate(location.pathname + location.search, { replace: true, state: null });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
    }, []);

    // Any toast hides itself after a moment
    useEffect(() => {
        if (!toast.show) return undefined;
        const timer = setTimeout(() => setToast({ show: false }), 2600);
        return () => clearTimeout(timer);
    }, [toast]);

    // Debounced search box → URL
    useEffect(() => {
        const timer = setTimeout(() => {
            if (search.trim() !== q) update({ q: search.trim(), page: 0 });
        }, 350);
        return () => clearTimeout(timer);
    }, [search, q, update]);

    useEffect(() => {
        let current = true;

        api.get("/admin/products", { params: { page, size: 12, sort, q } })
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setError("");
            })
            .catch((err) => current && setError(err.response?.data?.message || "Could not load products."))
            .finally(() => current && setLoading(false));

        return () => {
            current = false;
        };
    }, [page, sort, q, version]);

    const confirmDelete = async () => {
        setBusy(true);
        try {
            await api.delete(`/products/${deleting.id}`);
            showToast(`Deleted “${deleting.name}”`);
            setDeleting(null);
            setVersion((v) => v + 1);
        } catch (err) {
            showToast(err.response?.data?.message || "Could not delete the product.", "error");
        } finally {
            setBusy(false);
        }
    };

    const rows = data?.content || [];

    return (
        <AdminLayout
            eyebrow="Catalogue"
            title={<>All <em>products</em></>}
            subtitle={data ? `${count(data.totalElements)} product${data.totalElements === 1 ? "" : "s"}` : " "}
            actions={
                <button type="button" className="btn btn--primary" onClick={() => navigate("/admin/add-product")}>
                    <FiPlus size={16} /> Add product
                </button>
            }
        >
            <Toast toast={toast} />

            <div className="toolbar">
                <label className="input-wrap toolbar__search">
                    <FiSearch size={16} />
                    <input
                        className="input"
                        type="search"
                        placeholder="Search products by name"
                        value={search}
                        maxLength={100}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </label>

                <div className="chips" role="tablist" aria-label="Sort">
                    {SORTS.map((s) => (
                        <button
                            type="button"
                            key={s.value}
                            role="tab"
                            aria-selected={sort === s.value}
                            className={`chip ${sort === s.value ? "chip--active" : ""}`}
                            onClick={() => update({ sort: s.value, page: 0 })}
                        >
                            {s.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className="form-note form-note--error">{error}</p>}

            <div className="table-wrap" style={{ opacity: loading && data ? 0.6 : 1 }}>
                <table className="table">
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th className="num">Price</th>
                            <th className="num">Cost</th>
                            <th className="num">Margin</th>
                            <th className="num">Sold</th>
                            <th>Stock</th>
                            <th aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {!data && Array.from({ length: 6 }, (_, i) => (
                            <tr key={i}><td colSpan={7}><div className="skeleton" style={{ height: 44 }} /></td></tr>
                        ))}

                        {data && rows.length === 0 && (
                            <tr><td colSpan={7} className="muted" style={{ textAlign: "center", padding: 40 }}>
                                {q ? `No products match “${q}”.` : "No products yet. Add your first one."}
                            </td></tr>
                        )}

                        {rows.map((p) => (
                            <tr key={p.id}>
                                <td>
                                    <div className="cell-product">
                                        {p.imageUrl
                                            ? <img src={getImageSrc(p.imageUrl, { width: 96, height: 96 })} alt="" />
                                            : <span className="cell-product__ph"><FiImage size={16} /></span>}
                                        <div style={{ minWidth: 0 }}>
                                            <div className="row__title">{p.name}</div>
                                            <div className="row__meta">
                                                #{p.id} · {p.categoryName || "No category"}
                                                {p.galleryImages.length > 0 && ` · ${p.galleryImages.length + 1} photos`}
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td className="num">{rupees(p.price)}</td>
                                <td className="num">
                                    {p.costPrice == null
                                        ? <span className="muted" title="Add a cost price to measure profit">—</span>
                                        : rupees(p.costPrice)}
                                </td>
                                <td className="num">
                                    {p.marginPercent == null ? <span className="muted">—</span> : (
                                        <span style={{ color: p.marginPercent < 0 ? "var(--danger)" : p.marginPercent < 15 ? "var(--warning)" : "var(--success)", fontWeight: 700 }}>
                                            {p.marginPercent.toFixed(1)}%
                                        </span>
                                    )}
                                </td>
                                <td className="num">{count(p.unitsSold)}</td>
                                <td>
                                    <StockEditor
                                        key={`${p.id}-${p.stock}`}
                                        productId={p.id}
                                        stock={p.stock}
                                        onSaved={(stock) => {
                                            showToast(`${p.name}: stock set to ${stock}`);
                                            setVersion((v) => v + 1);
                                        }}
                                        onError={(message) => showToast(message, "error")}
                                    />
                                </td>
                                <td>
                                    <div className="cell-actions">
                                        <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${p.name}`} onClick={() => navigate(`/admin/edit-product?id=${p.id}`)}>
                                            <FiEdit2 size={15} />
                                        </button>
                                        <button type="button" className="icon-btn icon-btn--danger" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                                            <FiTrash2 size={15} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {data && data.totalPages > 1 && (
                <div className="pager">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page === 0} onClick={() => update({ page: page - 1 })}>
                        <FiChevronLeft size={15} /> Previous
                    </button>
                    <span className="muted">Page {page + 1} of {data.totalPages}</span>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={page + 1 >= data.totalPages} onClick={() => update({ page: page + 1 })}>
                        Next <FiChevronRight size={15} />
                    </button>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(deleting)}
                danger
                busy={busy}
                title="Delete this product?"
                message={deleting ? `“${deleting.name}” will be removed from the store, carts and wishlists, and its photos deleted from Cloudinary. This can't be undone.` : ""}
                confirmLabel="Delete product"
                onConfirm={confirmDelete}
                onCancel={() => setDeleting(null)}
            />
        </AdminLayout>
    );
}

export default AdminProducts;
