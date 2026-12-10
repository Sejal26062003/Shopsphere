import { useEffect, useMemo, useRef, useState } from "react";

// Rounds an axis maximum up to a "nice" number (1, 2, 2.5, 5 × 10ⁿ)
function nice(value) {
    if (value <= 0) return 1;
    const exp = 10 ** Math.floor(Math.log10(value));
    const f = value / exp;
    const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return step * exp;
}

const PAD = { top: 18, right: 78, bottom: 30, left: 58 };
const TICKS = 4;

/**
 * Multi-series line chart on ONE shared y-axis (series must share a
 * unit, e.g. ₹ revenue & ₹ profit). Hover or arrow keys show a
 * crosshair + tooltip; each line is labelled at its end and a legend
 * sits above, so identity never relies on colour alone.
 */
function LineChart({ data, series, xKey = "date", formatY, formatX, height = 260, label }) {

    const wrapRef = useRef(null);
    const [width, setWidth] = useState(640);
    const [active, setActive] = useState(null);

    useEffect(() => {
        const element = wrapRef.current;
        if (!element || typeof ResizeObserver === "undefined") return undefined;
        const observer = new ResizeObserver(([entry]) => {
            setWidth(Math.max(300, Math.round(entry.contentRect.width)));
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const geometry = useMemo(() => {

        const values = data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0));
        const rawMax = Math.max(0, ...values);
        const rawMin = Math.min(0, ...values);
        const max = nice(rawMax || 1);
        const min = rawMin < 0 ? -nice(-rawMin) : 0;

        const w = width - PAD.left - PAD.right;
        const h = height - PAD.top - PAD.bottom;
        const n = data.length;

        const x = (i) => PAD.left + (n <= 1 ? w / 2 : (i * w) / (n - 1));
        const y = (v) => PAD.top + h - ((v - min) / (max - min)) * h;

        const ticks = Array.from({ length: TICKS + 1 }, (_, i) => min + ((max - min) * i) / TICKS);

        const lines = series.map((s) => ({
            ...s,
            points: data.map((d, i) => [x(i), y(Number(d[s.key]) || 0)])
        }));

        // End labels, nudged apart if two lines finish close together
        const ends = lines
            .map((l) => ({ key: l.key, label: l.label, color: l.color, y: l.points[l.points.length - 1]?.[1] ?? 0 }))
            .sort((a, b) => a.y - b.y);
        for (let i = 1; i < ends.length; i++) {
            if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
        }

        // About six evenly spaced date labels
        const every = Math.max(1, Math.ceil(n / 6));
        const xLabels = data
            .map((d, i) => ({ i, text: formatX(d[xKey]) }))
            .filter(({ i }) => i % every === 0 || i === n - 1)
            .filter((item, idx, all) => !(idx === all.length - 2 && all[all.length - 1].i - item.i < every / 2));

        return { x, y, ticks, lines, ends, xLabels, w, h, zeroY: y(Math.max(min, 0)) };
    }, [data, series, width, height, formatX, xKey]);

    const { x, y, ticks, lines, ends, xLabels, w, zeroY } = geometry;

    // Changes whenever the numbers change (not when the window resizes),
    // so a new period replays the drawing animation
    const drawKey = useMemo(() => {
        let total = 0;
        data.forEach((d) => series.forEach((s) => { total += Number(d[s.key]) || 0; }));
        return `${data.length}-${data[0]?.[xKey] ?? ""}-${Math.round(total * 100)}`;
    }, [data, series, xKey]);

    const pickIndex = (clientX) => {
        const rect = wrapRef.current.getBoundingClientRect();
        const px = clientX - rect.left - PAD.left;
        const n = data.length;
        if (n === 0) return null;
        return Math.min(n - 1, Math.max(0, Math.round((px / w) * (n - 1))));
    };

    const path = (points) => points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");

    const activeX = active == null ? null : x(active);
    const tooltipLeft = activeX == null ? 0 : Math.min(Math.max(activeX, 90), width - 90);

    return (
        <div className="lchart">
            {series.length > 1 && (
                <div className="legend">
                    {series.map((s) => (
                        <span key={s.key} className="legend__item">
                            <span className="legend__swatch" style={{ background: s.color }} />
                            {s.label}
                        </span>
                    ))}
                </div>
            )}

            <div
                ref={wrapRef}
                className="lchart__plot"
                tabIndex={0}
                role="img"
                aria-label={label}
                onPointerMove={(e) => setActive(pickIndex(e.clientX))}
                onPointerLeave={() => setActive(null)}
                onBlur={() => setActive(null)}
                onKeyDown={(e) => {
                    if (e.key === "ArrowRight") setActive((a) => Math.min(data.length - 1, (a ?? -1) + 1));
                    if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? data.length) - 1));
                    if (e.key === "Escape") setActive(null);
                }}
            >
                <svg width={width} height={height} aria-hidden="true">
                    {/* Gridlines + y labels (slide in, one after another) */}
                    <g key={`grid-${drawKey}`}>
                        {ticks.map((t, i) => (
                            <g key={t} className="lchart__gridrow" style={{ "--i": i }}>
                                <line className="lchart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
                                <text className="lchart__tick" x={PAD.left - 10} y={y(t) + 4} textAnchor="end">{formatY(t)}</text>
                            </g>
                        ))}
                    </g>

                    {/* Baseline */}
                    <line className="lchart__axis" x1={PAD.left} x2={width - PAD.right} y1={zeroY} y2={zeroY} />

                    {/* x labels */}
                    {xLabels.map(({ i, text }) => (
                        <text key={i} className="lchart__tick" x={x(i)} y={height - 8} textAnchor="middle">{text}</text>
                    ))}

                    {/* New data = new key = the lines draw themselves again */}
                    <g key={drawKey}>
                        {/* Soft area under the first series, swept in left → right */}
                        {lines[0] && lines[0].points.length > 1 && (
                            <path
                                className="lchart__area"
                                style={{ fill: lines[0].color }}
                                d={`${path(lines[0].points)} L${lines[0].points.at(-1)[0]},${zeroY} L${lines[0].points[0][0]},${zeroY} Z`}
                            />
                        )}

                        {lines.map((l, i) => (
                            <path
                                key={l.key}
                                className="lchart__line"
                                pathLength="1"
                                style={{ stroke: l.color, "--i": i }}
                                d={path(l.points)}
                            />
                        ))}

                        {/* Direct labels at line ends, once the lines arrive */}
                        {ends.map((e, i) => (
                            <text key={e.key} className="lchart__end" style={{ "--i": i }} x={width - PAD.right + 8} y={e.y + 4}>{e.label}</text>
                        ))}
                    </g>

                    {/* Crosshair + markers glide between days */}
                    {activeX != null && (
                        <g className="lchart__hover" style={{ transform: `translateX(${activeX}px)` }}>
                            <line className="lchart__cross" x1={0} x2={0} y1={PAD.top} y2={height - PAD.bottom} />
                            {lines.map((l) => (
                                <g key={l.key} className="lchart__dotwrap" style={{ transform: `translateY(${l.points[active][1]}px)` }}>
                                    <circle className="lchart__ring" r={10} style={{ fill: l.color }} />
                                    <circle className="lchart__dot" r={4.5} style={{ fill: l.color }} />
                                </g>
                            ))}
                        </g>
                    )}
                </svg>

                {active != null && data[active] && (
                    <div className="tooltip" style={{ left: tooltipLeft }}>
                        <div className="tooltip__title">{formatX(data[active][xKey])}</div>
                        {series.map((s) => (
                            <div key={s.key} className="tooltip__row">
                                <span className="legend__swatch" style={{ background: s.color }} />
                                <span>{s.label}</span>
                                <b>{s.format ? s.format(data[active][s.key]) : formatY(data[active][s.key])}</b>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

export default LineChart;
