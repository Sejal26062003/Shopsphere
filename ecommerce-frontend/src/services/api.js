import axios from "axios";

// Backend URL comes from .env (VITE_API_URL); use HTTPS in production.
export const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:8080";

const api = axios.create({
    baseURL: API_BASE_URL
});

api.interceptors.request.use(
    (config) => {

        const token = localStorage.getItem("token");

        if (!token) {
            return config;
        }

        const method = config.method;

        // Public endpoints that never need a token.
        // Sending an expired/invalid JWT here causes Spring Security's
        // BearerTokenAuthenticationFilter to reject the request with 401
        // BEFORE the permitAll rules are evaluated, so we skip it entirely.

        // Some callers pass full URLs like
        // "http://localhost:8080/password/forgot", so compare against the
        // path portion only, not the raw url.
        const urlPath = (config.url || "")
            .replace(/^https?:\/\/[^/]+/i, "");

        // Only browsing is public. Creating, editing and deleting
        // products always needs the admin's token.
        const isPublicProductRequest =
            method === "get" &&
            urlPath.startsWith("/products");

        const isPublicCategoryGet =
            method === "get" &&
            urlPath.startsWith("/categories");

        const isPublicPassword =
            urlPath.startsWith("/password");

        const isPublicAuth =
            urlPath.startsWith("/users/login")
            || urlPath.startsWith("/users/register");

        // Anonymous tracking never carries the login token
        const isTracking = urlPath.startsWith("/analytics/track");

        // Per-request control via custom headers:
        //   headers.SkipAuth = true  -> never send the token (bare request)
        //   headers.ForceAuth = true -> always send the token
        const forceNoAuth = config.headers?.SkipAuth === true;
        const forceAuth = config.headers?.ForceAuth === true;

        config.headers = config.headers || {};

        if (forceNoAuth) {
            delete config.headers.Authorization;
            config._skipAuth = true;
        } else if (forceAuth) {
            config.headers.Authorization =
                `Bearer ${token}`;
        } else if (
            !isPublicProductRequest
            && !isPublicCategoryGet
            && !isPublicPassword
            && !isPublicAuth
            && !isTracking
        ) {
            config.headers.Authorization =
                `Bearer ${token}`;
        } else {
            delete config.headers.Authorization;
        }

        // Clean up the control flags so they never reach the server as headers.
        delete config.headers.SkipAuth;
        delete config.headers.ForceAuth;

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => response,
    (error) => {

        const status = error.response?.status;
        const requestUrl = error.config?.url || "";
        const wasForcePublic = error.config?._skipAuth === true;

        // A 401 means the stored JWT is missing, expired or invalid.
        // Clear the stale session and send the user to re-login.
        // Skip this for force-public requests: callers handle the 401
        // themselves (e.g. retrying with a token).
        if (
            status === 401 &&
            !requestUrl.includes("/users/login") &&
            !wasForcePublic
        ) {

            localStorage.removeItem("token");
            localStorage.removeItem("user");
            localStorage.removeItem("userId");
            localStorage.removeItem("name");
            localStorage.removeItem("email");
            localStorage.removeItem("role");

            if (
                window.location.pathname !== "/login" &&
                !window.location.pathname.includes("forgot-password")
            ) {
                window.location.href = "/login";
            }
        }

        return Promise.reject(error);
    }
);

export default api;