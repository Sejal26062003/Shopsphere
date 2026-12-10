import { useCallback, useEffect, useState } from "react";
import FallingLeaves from "./FallingLeaves";

const SEEN_KEY = "shopsphere:intro-seen";

// 2 seconds in total: everything (line, name, underline, logo) is in
// by ~1.4 s and the finished card holds for the rest.
const SHOW_MS = 2000;
const EXIT_MS = 800;    // curtain animation length (matches the CSS)

const AUTHOR = "Sejal";

const alreadySeen = () => {
    try {
        return sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
        return false;
    }
};

// Opening title card: falling autumn leaves and
// "Created & presented by Sejal". Plays once per browser session;
// click, Enter, Space or Esc skips it.
function IntroSplash() {

    const [phase, setPhase] = useState(() => (alreadySeen() ? "done" : "show"));

    const finish = useCallback(() => {
        setPhase((current) => (current === "show" ? "leave" : current));
    }, []);

    // Timeline: show → leave (curtain lifts) → done (removed)
    useEffect(() => {

        if (phase === "done") return undefined;

        if (phase === "show") {

            try {
                sessionStorage.setItem(SEEN_KEY, "1");
            } catch {
                // Storage blocked: the intro simply plays again next time
            }

            const reduceMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;

            const timer = setTimeout(finish, reduceMotion ? 1500 : SHOW_MS);
            return () => clearTimeout(timer);
        }

        const timer = setTimeout(() => setPhase("done"), EXIT_MS);
        return () => clearTimeout(timer);

    }, [phase, finish]);

    // No page scrolling behind the intro; keyboard can skip it
    useEffect(() => {

        if (phase === "done") return undefined;

        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKey = (e) => {
            if (["Escape", "Enter", " "].includes(e.key)) finish();
        };

        window.addEventListener("keydown", onKey);

        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener("keydown", onKey);
        };

    }, [phase, finish]);

    if (phase === "done") {
        return null;
    }

    return (
        <div
            className={`intro ${phase === "leave" ? "intro--leaving" : ""}`}
            style={{ "--intro-ms": `${SHOW_MS}ms` }}
            onClick={finish}
            role="dialog"
            aria-label={`ShopSphere, created and presented by ${AUTHOR}`}
        >
            <div className="intro__glow" aria-hidden="true" />

            <FallingLeaves />

            <div className="intro__content">

                <span className="intro__eyebrow">
                    <span className="intro__rule" />
                    Created &amp; presented by
                    <span className="intro__rule" />
                </span>

                <h1
                    className="intro__name"
                    aria-hidden="true"
                    style={{ "--count": AUTHOR.length }}
                >
                    {AUTHOR.split("").map((letter, index) => (
                        <span key={index} style={{ "--i": index }}>
                            {letter}
                        </span>
                    ))}
                </h1>

                {/* Hand-drawn swash under the name */}
                <svg
                    className="intro__swash"
                    viewBox="0 0 320 40"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M6 28 C 70 6, 150 6, 196 20 S 290 36, 314 12"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                    />
                </svg>

                <span className="intro__brand">
                    <span className="brand__mark" />
                    <span>
                        Shop<em>Sphere</em>
                    </span>
                </span>

            </div>

            <span className="intro__bar" aria-hidden="true" />

            <button
                type="button"
                className="intro__skip"
                onClick={(e) => {
                    e.stopPropagation();
                    finish();
                }}
            >
                Skip intro
            </button>
        </div>
    );
}

export default IntroSplash;
