import { FaStar } from "react-icons/fa";

// Five stars filled to the exact rating (e.g. 4.3 → 86% filled)
function Stars({ rating, size = 13 }) {

    const value = Math.max(0, Math.min(5, Number(rating) || 0));

    const row = Array.from({ length: 5 }, (_, index) => (
        <FaStar key={index} size={size} style={{ marginRight: 2 }} />
    ));

    return (
        <span
            className="stars"
            role="img"
            aria-label={`Rated ${value.toFixed(1)} out of 5`}
        >
            {row}
            <span
                className="stars__fill"
                style={{ width: `${(value / 5) * 100}%` }}
            >
                {row}
            </span>
        </span>
    );
}

export default Stars;
