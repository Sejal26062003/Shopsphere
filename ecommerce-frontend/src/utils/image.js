const CLOUDINARY_MARKER = "/image/upload/";

// Keeps the aspect ratio and fills the box, cropping the overflow
// (matches CSS object-fit: cover)
const buildTransform = ({ width, height, mode }) => {

    const parts = [];

    if (width) {
        parts.push(`w_${width}`);
    }

    if (height) {
        parts.push(`h_${height}`);
    }

    if (width && height) {
        parts.push(mode === "contain" ? "c_fit" : "c_fill,g_auto");
    } else if (width || height) {
        parts.push("c_limit");
    }

    if (parts.length === 0) {
        return "";
    }

    // Serve modern formats and compress automatically
    parts.push("f_auto", "q_auto");

    return parts.join(",") + "/";
};

// All of a product's photos, cover first, without blanks or repeats
export const getProductImages = (product) => {

    if (!product) {
        return [];
    }

    return [product.imageUrl, ...(product.galleryImages || [])]
        .filter((url) => typeof url === "string" && url.trim() !== "")
        .filter((url, index, all) => all.indexOf(url) === index);
};

// Same rule as the server: a local file name like "photo.jpg"
// or an https:// address. Anything else is refused.
const LOCAL_IMAGE = /^[A-Za-z0-9._-]{1,120}\.(jpg|jpeg|png|webp|gif|avif)$/i;

export const isValidImageRef = (value) => {

    const url = (value || "").trim();

    if (!url || url.length > 500) {
        return false;
    }

    if (LOCAL_IMAGE.test(url)) {
        return true;
    }

    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password;
    } catch {
        return false;
    }
};

// Must match Products.MAX_GALLERY_IMAGES on the server
export const MAX_GALLERY_IMAGES = 5;

// Cleans an extra-photos list before saving: trims, drops blanks and
// repeats, and reports the first invalid entry (undefined if all good).
export const prepareGallery = (images) => {

    const cleaned = (images || [])
        .map((url) => url.trim())
        .filter(Boolean)
        .filter((url, index, all) => all.indexOf(url) === index);

    const invalid = cleaned.find((url) => !isValidImageRef(url));

    return { cleaned, invalid };
};

export const getImageSrc = (imageUrl, options = {}) => {

    if (!imageUrl) {
        return "";
    }

    if (!/^https?:\/\//i.test(imageUrl)) {
        // Local file: no server-side resizing available
        return `/images/${imageUrl}`;
    }

    if (!imageUrl.includes(CLOUDINARY_MARKER)) {
        // Remote URL that isn't Cloudinary: use as-is
        return imageUrl;
    }

    const transform = buildTransform(options);

    if (!transform) {
        return imageUrl;
    }

    const markerIndex = imageUrl.indexOf(CLOUDINARY_MARKER) +
        CLOUDINARY_MARKER.length;

    return imageUrl.slice(0, markerIndex) +
        transform +
        imageUrl.slice(markerIndex);
};
