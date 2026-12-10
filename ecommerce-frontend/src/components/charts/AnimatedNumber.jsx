import { useEffect, useRef, useState } from "react";

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

// A number that counts up to its value, and glides from the old value
// to the new one when it changes (e.g. switching 7 → 30 days).
// Screen readers get the final value straight away.
function AnimatedNumber({ value, format = (v) => v, duration = 1100, delay = 0 }) {

    const target = Number(value) || 0;
    const whole = Number.isInteger(target);

    const [shown, setShown] = useState(0);
    const current = useRef(0);

    useEffect(() => {

        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const from = current.current;
        let frame = 0;
        let start = null;

        const tick = (now) => {
            if (start === null) start = now + delay;
            const t = reduceMotion ? 1 : Math.min(1, Math.max(0, (now - start) / duration));
            const next = from + (target - from) * easeOutCubic(t);

            current.current = next;
            setShown(next);

            if (t < 1) frame = requestAnimationFrame(tick);
        };

        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);

    }, [target, duration, delay]);

    const display = whole ? Math.round(shown) : shown;

    return (
        <span className="anum">
            <span aria-hidden="true">{format(display)}</span>
            <span className="sr-only">{format(target)}</span>
        </span>
    );
}

export default AnimatedNumber;
