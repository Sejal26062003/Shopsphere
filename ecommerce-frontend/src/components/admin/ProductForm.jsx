import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiUpload, FiAlertCircle, FiImage, FiSave } from "react-icons/fi";

import api from "../../services/api";
import GalleryEditor from "../GalleryEditor";
import { getImageSrc, isValidImageRef, prepareGallery } from "../../utils/image";
import { uploadImage } from "../../services/upload";

const EMPTY = {
    name: "",
    description: "",
    price: "",
    costPrice: "",
    stock: "",
    rating: "",
    imageUrl: "",
    categoryId: ""
};

// Shared by Add product and Edit product. Everything is validated here
// for quick feedback, and again on the server (the source of truth).
function ProductForm({ productId }) {

    const navigate = useNavigate();
    const isEdit = Boolean(productId);

    const [form, setForm] = useState(EMPTY);
    const [gallery, setGallery] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState("");

    const fileInput = useRef(null);

    useEffect(() => {
        let current = true;

        const requests = [api.get("/categories")];
        if (isEdit) requests.push(api.get(`/admin/products/${productId}`));

        Promise.all(requests)
            .then(([categoryRes, productRes]) => {
                if (!current) return;
                setCategories(categoryRes.data);

                if (productRes) {
                    const p = productRes.data;
                    setForm({
                        name: p.name ?? "",
                        description: p.description ?? "",
                        price: p.price ?? "",
                        costPrice: p.costPrice ?? "",
                        stock: p.stock ?? "",
                        rating: p.rating ?? "",
                        imageUrl: p.imageUrl ?? "",
                        categoryId: p.categoryId ?? ""
                    });
                    setGallery(p.galleryImages ?? []);
                }
            })
            .catch(() => current && setMessage("Could not load the product."))
            .finally(() => current && setLoading(false));

        return () => {
            current = false;
        };
    }, [isEdit, productId]);

    const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

    const price = Number(form.price);
    const cost = Number(form.costPrice);
    const margin = form.price !== "" && form.costPrice !== "" && price > 0
        ? ((price - cost) / price) * 100
        : null;

    const uploadCover = async (file) => {
        setMessage("");
        setUploading(true);
        try {
            const url = await uploadImage(file);
            setForm((f) => ({ ...f, imageUrl: url }));
        } catch (error) {
            setMessage(error.message);
        } finally {
            setUploading(false);
            if (fileInput.current) fileInput.current.value = "";
        }
    };

    const submit = async (e) => {

        e.preventDefault();
        setMessage("");

        const image = form.imageUrl.trim();

        if (!form.name.trim()) return setMessage("Please enter a product name.");
        if (form.price === "" || price < 0) return setMessage("Price must be 0 or more.");
        if (form.costPrice !== "" && cost < 0) return setMessage("Cost price must be 0 or more.");
        if (form.rating !== "" && (Number(form.rating) < 0 || Number(form.rating) > 5)) {
            return setMessage("Rating must be between 0 and 5.");
        }
        if (image && !isValidImageRef(image)) {
            return setMessage("Main image must be an https:// address or a file name like photo.jpg.");
        }

        const { cleaned: galleryImages, invalid } = prepareGallery(gallery);
        if (invalid) return setMessage(`"${invalid}" is not a valid image address.`);

        const body = {
            name: form.name.trim(),
            description: form.description.trim(),
            price,
            costPrice: form.costPrice === "" ? null : cost,
            stock: form.stock === "" ? 0 : Number(form.stock),
            rating: form.rating === "" ? null : Number(form.rating),
            imageUrl: image,
            galleryImages,
            category: form.categoryId ? { id: Number(form.categoryId) } : null
        };

        setSaving(true);

        try {
            if (isEdit) {
                await api.put(`/products/${productId}`, body);
            } else {
                await api.post("/products", body);
            }
            navigate("/admin/products", { state: { saved: body.name } });
        } catch (error) {
            setMessage(error.response?.data?.message || "Could not save the product.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="skeleton" style={{ height: 520, borderRadius: "var(--r-xl)" }} />;
    }

    return (
        <form className="pform" onSubmit={submit} noValidate>

            <div className="pform__main">

                <section className="card">
                    <h2 className="card__title">Details</h2>

                    <label className="field">
                        <span className="field__label">Name</span>
                        <input className="input" value={form.name} onChange={set("name")} maxLength={150} required />
                    </label>

                    <label className="field">
                        <span className="field__label">Description</span>
                        <textarea className="input" rows={5} value={form.description} onChange={set("description")} maxLength={2000} />
                    </label>

                    <label className="field">
                        <span className="field__label">Category</span>
                        <select className="input" value={form.categoryId} onChange={set("categoryId")}>
                            <option value="">No category</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </label>
                </section>

                <section className="card">
                    <h2 className="card__title">Photos</h2>

                    <div className="cover">
                        <div className="cover__preview">
                            {isValidImageRef(form.imageUrl)
                                ? <img src={getImageSrc(form.imageUrl, { width: 320, height: 320 })} alt="Main product" />
                                : <FiImage size={28} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <label className="field">
                                <span className="field__label">Main image</span>
                                <input
                                    className="input"
                                    value={form.imageUrl}
                                    onChange={set("imageUrl")}
                                    placeholder="https://… or iphone16.jpg"
                                />
                            </label>
                            <button
                                type="button"
                                className="btn btn--ghost btn--sm"
                                style={{ marginTop: 10 }}
                                disabled={uploading}
                                onClick={() => fileInput.current?.click()}
                            >
                                {uploading ? <span className="spinner" /> : <FiUpload size={14} />}
                                {uploading ? "Uploading…" : "Upload image"}
                            </button>
                            <input
                                ref={fileInput}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                hidden
                                onChange={(e) => uploadCover(e.target.files?.[0])}
                            />
                        </div>
                    </div>

                    <GalleryEditor images={gallery} onChange={setGallery} />
                </section>
            </div>

            <aside className="pform__side">
                <section className="card">
                    <h2 className="card__title">Pricing & stock</h2>

                    <label className="field">
                        <span className="field__label">Selling price (₹)</span>
                        <input className="input" type="number" min="0" step="0.01" value={form.price} onChange={set("price")} required />
                    </label>

                    <label className="field">
                        <span className="field__label">Cost price (₹) · private</span>
                        <input className="input" type="number" min="0" step="0.01" value={form.costPrice} onChange={set("costPrice")} placeholder="What one unit costs you" />
                    </label>

                    {margin !== null && (
                        <p className="margin" style={{ color: margin < 0 ? "var(--danger)" : margin < 15 ? "var(--warning)" : "var(--success)" }}>
                            Margin {margin.toFixed(1)}% · profit ₹{(price - cost).toLocaleString("en-IN", { maximumFractionDigits: 2 })} per unit
                        </p>
                    )}
                    <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                        Cost is never shown to customers. It is used for profit in Insights.
                    </p>

                    <label className="field">
                        <span className="field__label">Stock</span>
                        <input className="input" type="number" min="0" step="1" value={form.stock} onChange={set("stock")} />
                    </label>

                    <label className="field">
                        <span className="field__label">Starting rating (until customers review)</span>
                        <input className="input" type="number" min="0" max="5" step="0.1" value={form.rating} onChange={set("rating")} />
                    </label>
                </section>

                {message && (
                    <p className="form-note form-note--error"><FiAlertCircle size={16} /> {message}</p>
                )}

                <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={saving || uploading}>
                    {saving ? <span className="spinner" /> : <FiSave size={17} />}
                    {saving ? "Saving…" : isEdit ? "Save changes" : "Add product"}
                </button>
                <button type="button" className="btn btn--ghost btn--block" style={{ marginTop: 10 }} onClick={() => navigate("/admin/products")}>
                    Cancel
                </button>
            </aside>
        </form>
    );
}

export default ProductForm;
