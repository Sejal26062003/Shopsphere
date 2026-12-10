import AnimatedNumber from "./AnimatedNumber";

// Ranked horizontal bars: one series, one colour (identity = the label).
// Bars grow in one after another while their values count up; the parent
// passes a new `key` for a new period so the animation replays.
function BarList({ items, label, value, format, detail, empty = "No data for this period." }) {

    if (!items.length) {
        return <p className="muted chart-empty">{empty}</p>;
    }

    const max = Math.max(...items.map((item) => Number(value(item)) || 0), 1);

    return (
        <ul className="barlist">
            {items.map((item, index) => {
                const v = Number(value(item)) || 0;
                return (
                    <li key={index} className="barlist__row" style={{ "--i": index }} title={detail ? detail(item) : undefined}>
                        <span className="barlist__label">{label(item)}</span>
                        <span className="barlist__track">
                            <span
                                className="barlist__bar"
                                style={{ width: `${Math.max(1.5, (v / max) * 100)}%` }}
                            />
                        </span>
                        <span className="barlist__value">
                            <AnimatedNumber value={v} format={format} delay={200 + index * 70} />
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

export default BarList;
