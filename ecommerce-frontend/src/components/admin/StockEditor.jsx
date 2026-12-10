import { useState } from "react";
import { FiCheck, FiMinus, FiPlus } from "react-icons/fi";

import api from "../../services/api";

const MAX_STOCK = 1000000; // same limit as the server

// Inline stock control for admin tables: − / + or type a number, then save.
// The server sets the value in a single SQL statement.
function StockEditor({ productId, stock, onSaved, onError }) {

    const [value, setValue] = useState(String(stock ?? 0));
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    const number = Number(value);
    const valid = value !== "" && Number.isInteger(number) && number >= 0 && number <= MAX_STOCK;
    const changed = valid && number !== stock;

    const save = async () => {

        if (!changed) return;

        setSaving(true);

        try {
            await api.put(`/admin/products/${productId}/stock`, { stock: number });
            setSaved(true);
            setTimeout(() => setSaved(false), 1500);
            onSaved?.(number);
        } catch (error) {
            onError?.(error.response?.data?.message || "Could not update stock");
            setValue(String(stock ?? 0));
        } finally {
            setSaving(false);
        }
    };

    const tone = number === 0 ? "var(--danger)" : number <= 5 ? "var(--warning)" : "var(--text)";

    return (
        <div className="stock-edit" onClick={(e) => e.stopPropagation()}>
            <button
                type="button"
                aria-label="Decrease stock"
                disabled={!valid || number <= 0}
                onClick={() => setValue(String(Math.max(0, number - 1)))}
            >
                <FiMinus size={13} />
            </button>

            <input
                value={value}
                inputMode="numeric"
                aria-label="Stock"
                style={{ color: tone }}
                onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 7))}
                onKeyDown={(e) => {
                    if (e.key === "Enter") save();
                }}
            />

            <button
                type="button"
                aria-label="Increase stock"
                disabled={!valid || number >= MAX_STOCK}
                onClick={() => setValue(String(number + 1))}
            >
                <FiPlus size={13} />
            </button>

            <button
                type="button"
                className={`stock-edit__save ${changed ? "is-ready" : ""} ${saved ? "is-saved" : ""}`}
                aria-label="Save stock"
                disabled={!changed || saving}
                onClick={save}
            >
                {saving ? <span className="spinner" /> : <FiCheck size={14} />}
            </button>
        </div>
    );
}

export default StockEditor;
