import api from "./api";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 10 * 1024 * 1024; // the server's limit

export const IMAGE_ACCEPT = ALLOWED_TYPES.join(",");

// Uploads one product photo to Cloudinary through the admin-only
// /api/upload endpoint and returns its https:// address.
// The same type/size rules are enforced again on the server.
export async function uploadImage(file) {

    if (!file) {
        throw new Error("No file chosen.");
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error("Only JPG, PNG, WEBP or GIF images can be uploaded.");
    }

    if (file.size > MAX_BYTES) {
        throw new Error("That image is larger than 10 MB.");
    }

    const data = new FormData();
    data.append("file", file);

    try {
        const response = await api.post("/api/upload", data);
        return response.data.url;
    } catch (error) {
        throw new Error(
            error.response?.data?.message
            || "Upload failed. Is Cloudinary configured on the server?",
            { cause: error }
        );
    }
}
