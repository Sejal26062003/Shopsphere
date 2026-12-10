import { useEffect, useState } from "react";
import { FiSun, FiMoon } from "react-icons/fi";

const THEME_EVENT = "shopsphere:theme";

const currentTheme = () =>
    document.documentElement.getAttribute("data-theme") === "light"
        ? "light"
        : "dark";

function applyTheme(theme) {

    document.documentElement.setAttribute("data-theme", theme);

    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", theme === "light" ? "#f7f2ea" : "#0b0a09");

    try {
        localStorage.setItem("theme", theme);
    } catch {
        // Private mode / storage blocked: the theme still applies for this visit
    }

    // Keeps every toggle on the page in sync
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
}

// Light/dark switch. The new theme spreads out in a circle from the
// button (View Transitions API); other browsers get a colour fade.
function ThemeToggle({ className = "icon-btn" }) {

    const [theme, setTheme] = useState(currentTheme);

    useEffect(() => {
        const sync = (e) => setTheme(e.detail);
        window.addEventListener(THEME_EVENT, sync);
        return () => window.removeEventListener(THEME_EVENT, sync);
    }, []);

    const toggle = (event) => {

        const next = theme === "dark" ? "light" : "dark";

        const reduceMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (!document.startViewTransition || reduceMotion) {
            const root = document.documentElement;
            root.classList.add("theme-switching");
            applyTheme(next);
            setTimeout(() => root.classList.remove("theme-switching"), 500);
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const radius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        const transition = document.startViewTransition(() => applyTheme(next));

        transition.ready
            .then(() => {
                document.documentElement.animate(
                    {
                        clipPath: [
                            `circle(0px at ${x}px ${y}px)`,
                            `circle(${radius}px at ${x}px ${y}px)`
                        ]
                    },
                    {
                        duration: 650,
                        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                        pseudoElement: "::view-transition-new(root)"
                    }
                );
            })
            .catch(() => {
                // Animation is optional; the theme has already changed
            });
    };

    const isDark = theme === "dark";

    return (
        <button
            type="button"
            className={`${className} theme-toggle`}
            onClick={toggle}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
        >
            {/* key re-mounts the icon so it spins in on every switch */}
            <span key={theme} className="theme-toggle__icon">
                {isDark ? <FiSun size={18} /> : <FiMoon size={18} />}
            </span>
        </button>
    );
}

export default ThemeToggle;
