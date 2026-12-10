import { useState } from "react";
import { FiBarChart2, FiList } from "react-icons/fi";

// Card around a chart with a Chart / Table switch, so every value can
// be read without hovering (and by screen readers).
function ChartCard({ title, subtitle, table, children, className = "" }) {

    const [view, setView] = useState("chart");

    return (
        <section className={`card ${className}`} data-reveal="up">
            <div className="card__head">
                <div>
                    <h2 className="card__title">{title}</h2>
                    {subtitle && <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{subtitle}</p>}
                </div>

                {table && (
                    <div className="mini-toggle" role="tablist" aria-label="View">
                        <button type="button" role="tab" aria-selected={view === "chart"} aria-label="Chart view" className={view === "chart" ? "is-active" : ""} onClick={() => setView("chart")}>
                            <FiBarChart2 size={14} />
                        </button>
                        <button type="button" role="tab" aria-selected={view === "table"} aria-label="Table view" className={view === "table" ? "is-active" : ""} onClick={() => setView("table")}>
                            <FiList size={14} />
                        </button>
                    </div>
                )}
            </div>

            {view === "chart" || !table ? (
                // key replays the fade when switching back from the table
                <div key="chart" className="chart-swap">{children}</div>
            ) : (
                <div key="table" className="table-wrap table-wrap--flat chart-swap">
                    <table className="table table--compact">
                        <thead>
                            <tr>
                                {table.columns.map((c) => (
                                    <th key={c.label} className={c.numeric ? "num" : undefined}>{c.label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {table.rows.length === 0 && (
                                <tr><td colSpan={table.columns.length} className="muted">No data for this period.</td></tr>
                            )}
                            {table.rows.map((row, i) => (
                                <tr key={i}>
                                    {table.columns.map((c) => (
                                        <td key={c.label} className={c.numeric ? "num" : undefined}>{c.render(row)}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export default ChartCard;
