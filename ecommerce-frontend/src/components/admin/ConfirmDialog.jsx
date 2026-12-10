import { useEffect } from "react";
import { FiAlertTriangle } from "react-icons/fi";

// Themed replacement for window.confirm (Esc or the backdrop cancels)
function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", danger = false, busy = false, onConfirm, onCancel }) {

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => {
            if (e.key === "Escape" && !busy) onCancel();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, busy, onCancel]);

    if (!open) return null;

    return (
        <div className="modal" onClick={() => !busy && onCancel()}>
            <div
                className="modal__panel"
                role="alertdialog"
                aria-modal="true"
                aria-label={title}
                style={{ maxWidth: 440 }}
                onClick={(e) => e.stopPropagation()}
            >
                <span className="empty__icon" style={{ width: 56, height: 56, margin: "0 0 16px", color: danger ? "var(--danger)" : "var(--accent-2)", background: danger ? "var(--danger-soft)" : "var(--accent-soft)", animation: "none" }}>
                    <FiAlertTriangle size={22} />
                </span>
                <h2 className="display" style={{ fontSize: 30 }}>{title}</h2>
                <p className="muted" style={{ marginTop: 8 }}>{message}</p>
                <div style={{ display: "flex", gap: 10, marginTop: 24, justifyContent: "flex-end" }}>
                    <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
                        Keep it
                    </button>
                    <button
                        type="button"
                        className={`btn ${danger ? "btn--danger" : "btn--primary"}`}
                        onClick={onConfirm}
                        disabled={busy}
                        autoFocus
                    >
                        {busy && <span className="spinner" />} {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmDialog;
