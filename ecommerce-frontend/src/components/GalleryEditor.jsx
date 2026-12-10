import { useRef, useState } from "react";
import { FiArrowUp, FiArrowDown, FiX, FiPlus, FiUpload, FiImage } from "react-icons/fi";

import { getImageSrc, isValidImageRef, MAX_GALLERY_IMAGES } from "../utils/image";
import { uploadImage, IMAGE_ACCEPT } from "../services/upload";

// Admin field for a product's extra photos (shown in the product page
// slider). Each photo is a Cloudinary upload, an https:// address or a
// file name from public/images. The server re-checks every value.
function GalleryEditor({ images, onChange }) {

    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const fileInput = useRef(null);

    const full = images.length >= MAX_GALLERY_IMAGES;

    const update = (index, value) =>
        onChange(images.map((url, i) => (i === index ? value : url)));

    const remove = (index) =>
        onChange(images.filter((_, i) => i !== index));

    const move = (index, step) => {
        const target = index + step;
        if (target < 0 || target >= images.length) return;
        const next = [...images];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };

    const upload = async (file) => {
        setError("");
        setUploading(true);
        try {
            const url = await uploadImage(file);
            onChange([...images, url]);
        } catch (uploadError) {
            setError(uploadError.message);
        } finally {
            setUploading(false);
            if (fileInput.current) fileInput.current.value = "";
        }
    };

    return (
        <div className="gallery-edit">

            <div className="field__label" style={{ marginTop: 22 }}>
                Extra photos ({images.length}/{MAX_GALLERY_IMAGES})
            </div>
            <p className="muted" style={{ fontSize: 13, margin: "6px 0 12px" }}>
                Shown in the product page slider after the main image.
            </p>

            {images.map((url, index) => {

                const valid = isValidImageRef(url);

                return (
                    <div key={index} className="gallery-edit__row">
                        <div className={`gallery-edit__thumb ${url && !valid ? "is-bad" : ""}`}>
                            {valid
                                ? <img src={getImageSrc(url, { width: 104, height: 104 })} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                                : <FiImage size={16} />}
                        </div>

                        <input
                            className="input"
                            value={url}
                            onChange={(e) => update(index, e.target.value)}
                            placeholder="https://… or photo.jpg"
                            aria-label={`Extra photo ${index + 1}`}
                            aria-invalid={Boolean(url) && !valid}
                        />

                        <button type="button" className="icon-btn" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up"><FiArrowUp size={15} /></button>
                        <button type="button" className="icon-btn" onClick={() => move(index, 1)} disabled={index === images.length - 1} aria-label="Move down"><FiArrowDown size={15} /></button>
                        <button type="button" className="icon-btn" style={{ color: "var(--danger)" }} onClick={() => remove(index)} aria-label="Remove photo"><FiX size={15} /></button>
                    </div>
                );
            })}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="btn btn--ghost btn--sm" disabled={full} onClick={() => onChange([...images, ""])}>
                    <FiPlus size={14} /> Add by address
                </button>

                <button type="button" className="btn btn--ghost btn--sm" disabled={full || uploading} onClick={() => fileInput.current?.click()}>
                    {uploading ? <span className="spinner" /> : <FiUpload size={14} />}
                    {uploading ? "Uploading…" : "Upload photo"}
                </button>

                <input ref={fileInput} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => upload(e.target.files?.[0])} />
            </div>

            {error && <p className="form-note form-note--error" style={{ marginTop: 12 }}>{error}</p>}
        </div>
    );
}

export default GalleryEditor;
