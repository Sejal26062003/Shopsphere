import { FiCheck, FiAlertCircle } from "react-icons/fi";

// Pop-up message in the corner with a shrinking timer bar.
// `toast` = { show, message, type: "success" | "error" }
function Toast({ toast }) {

    if (!toast?.show) {
        return null;
    }

    const isError = toast.type === "error";

    return (
        <div
            className={`toast toast--${isError ? "error" : "success"}`}
            role="status"
            aria-live="polite"
        >
            <span className="toast__icon">
                {isError ? <FiAlertCircle size={18} /> : <FiCheck size={18} />}
            </span>

            <span>{toast.message}</span>

            <span className="toast__bar" />
        </div>
    );
}

export default Toast;
