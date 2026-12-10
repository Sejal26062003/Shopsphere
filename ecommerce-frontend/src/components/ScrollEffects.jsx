import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { FiArrowUp } from "react-icons/fi";

// Site-wide scroll animations, mounted once in App:
//  1. elements marked data-reveal="up|scale|left|clip" animate in the
//     first time they scroll into view (one shared IntersectionObserver,
//     so it scales to any number of elements and new pages);
//  2. a reading-progress bar at the top;
//  3. --scroll-y on <html> for light parallax in CSS;
//  4. a back-to-top button with a progress ring.
function ScrollEffects() {

    const [showTop, setShowTop] = useState(false);
    const { pathname } = useLocation();

    // New page: start at the top
    useEffect(() => {
        window.scrollTo({ top: 0 });
    }, [pathname]);

    // 1. Reveal on scroll
    useEffect(() => {

        const root = document.documentElement;

        if (!("IntersectionObserver" in window)) {
            return undefined; // elements simply stay visible
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
        );

        const scan = () => {
            document
                .querySelectorAll("[data-reveal]:not([data-reveal-watched])")
                .forEach((element) => {
                    element.setAttribute("data-reveal-watched", "");
                    observer.observe(element);
                });
        };

        scan();

        // Only now hide not-yet-revealed elements, so nothing is ever
        // invisible if this code fails to run
        root.classList.add("reveal-ready");

        // Pick up elements React adds later (new pages, loaded products)
        let frame = 0;
        const mutations = new MutationObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(scan);
        });

        mutations.observe(document.body, { childList: true, subtree: true });

        return () => {
            observer.disconnect();
            mutations.disconnect();
            cancelAnimationFrame(frame);
            root.classList.remove("reveal-ready");
        };

    }, []);

    // 2–4. Progress, parallax value, back-to-top
    useEffect(() => {

        const root = document.documentElement;
        let frame = 0;

        const update = () => {
            frame = 0;

            const max = root.scrollHeight - window.innerHeight;
            const progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;

            root.style.setProperty("--scroll-progress", progress.toFixed(4));
            root.style.setProperty("--scroll-y", String(Math.round(window.scrollY)));

            setShowTop(window.scrollY > 700);
        };

        // At most one update per animation frame
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };

        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };

    }, []);

    return (
        <>
            <div className="scroll-progress" aria-hidden="true" />

            <button
                type="button"
                className={`to-top ${showTop ? "to-top--show" : ""}`}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Back to top"
                tabIndex={showTop ? 0 : -1}
            >
                <svg className="to-top__ring" viewBox="0 0 48 48" aria-hidden="true">
                    <circle cx="24" cy="24" r="20" />
                </svg>
                <FiArrowUp size={18} />
            </button>
        </>
    );
}

export default ScrollEffects;
