import { useMemo } from "react";

// Autumn palette: ember, amber, rust, ochre, deep brown
const COLORS = ["#e8662a", "#f2a541", "#c2410c", "#d97706", "#a33a1c", "#f4c27a", "#8c3b1a"];

// Two simple leaf outlines drawn in a 24×24 box
const SHAPES = {
    maple:
        "M12 1l1.6 4.6 3.4-1.4-1.1 4.2 5.1-.4-2.8 3.4 2.3 1.6-5.1 1.2.6 3.3-3.4-1.9V23h-1.2v-7.4L8 17.5l.6-3.3-5.1-1.2 2.3-1.6L3 8l5.1.4L7 4.2l3.4 1.4z",
    oval:
        "M12 2C6.5 6.5 5 12.5 12 22c7-9.5 5.5-15.5 0-20z"
};

// Deterministic "random" number in [0, 1) for leaf n and property k:
// looks random, but is the same on every render (pure, no Math.random)
const noise = (n, k) => {
    const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
};

const between = (n, k, min, max) => min + noise(n, k) * (max - min);

// Pure CSS/SVG falling leaves: no images to download, no libraries.
// Each leaf falls (outer span) while swaying and tumbling (inner span).
function FallingLeaves({ count = 26 }) {

    const leaves = useMemo(
        () =>
            Array.from({ length: count }, (_, index) => ({
                id: index,
                left: between(index, 1, -5, 100),
                size: between(index, 2, 14, 34),
                fall: between(index, 3, 7, 13),
                delay: between(index, 4, -12, 1.5),
                sway: between(index, 5, 2.6, 4.6),
                drift: between(index, 6, -60, 60),
                spin: between(index, 7, -200, 200),
                color: COLORS[index % COLORS.length],
                shape: index % 3 === 0 ? "oval" : "maple",
                blur: noise(index, 8) < 0.18 ? between(index, 9, 1, 2.5) : 0
            })),
        [count]
    );

    return (
        <div className="leaves" aria-hidden="true">
            {leaves.map((leaf) => (
                <span
                    key={leaf.id}
                    className="leaf"
                    style={{
                        left: `${leaf.left}%`,
                        "--fall": `${leaf.fall}s`,
                        "--delay": `${leaf.delay}s`,
                        "--drift": `${leaf.drift}px`,
                        filter: leaf.blur ? `blur(${leaf.blur}px)` : undefined
                    }}
                >
                    <span
                        className="leaf__body"
                        style={{
                            "--sway": `${leaf.sway}s`,
                            "--spin": `${leaf.spin}deg`
                        }}
                    >
                        <svg
                            width={leaf.size}
                            height={leaf.size}
                            viewBox="0 0 24 24"
                            fill={leaf.color}
                        >
                            <path d={SHAPES[leaf.shape]} />
                        </svg>
                    </span>
                </span>
            ))}
        </div>
    );
}

export default FallingLeaves;
