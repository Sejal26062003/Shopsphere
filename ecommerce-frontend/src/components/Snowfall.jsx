import { between } from "../utils/noise";

const COUNT = 34;

// Worked out once: the same gentle snowfall every time
const FLAKES = Array.from({ length: COUNT }, (_, n) => ({
    id: n,
    crystal: n % 4 === 0, // every fourth is a real snowflake, the rest are dots
    style: {
        left: `${between(n, 1, -2, 100)}%`,
        "--size": `${n % 4 === 0 ? between(n, 2, 12, 20) : between(n, 2, 3, 7)}px`,
        "--fall": `${between(n, 3, 11, 22)}s`,
        "--delay": `${between(n, 4, -22, 0)}s`,
        "--drift": `${between(n, 5, -70, 70)}px`,
        "--sway": `${between(n, 6, 3, 6)}s`,
        "--fade": between(n, 7, 0.35, 0.85)
    }
}));

// Light snow over the home page. Never blocks a click, and is switched off
// for people who ask their device for less motion (see index.css).
function Snowfall() {
    return (
        <div className="snow" aria-hidden="true">
            {FLAKES.map(({ id, crystal, style }) => (
                <span key={id} className="snow__flake" style={style}>
                    {crystal ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                            <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3.5 10.5 7 9.6 6 6M20.500 13.500 17 14.400 18 18M20.500 10.500 17 9.600 18 6M3.500 13.500 7 14.400 6 18" />
                        </svg>
                    ) : (
                        <i />
                    )}
                </span>
            ))}
        </div>
    );
}

export default Snowfall;
