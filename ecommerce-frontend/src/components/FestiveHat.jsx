// A little hat on the corner of the product photo: Santa's until Christmas
// Day, then a party hat for New Year. Decoration only.

const Santa = () => (
    <svg viewBox="0 0 130 104">
        <path d="M22 72C24 40 46 12 76 12c24 0 40 18 41 42-9-9-18-12-27-9 8 8 12 17 13 27z" fill="#d8323c" />
        <path d="M90 45c8 8 12 17 13 27H84c1-12-2-22-10-31 5 1 11 2 16 4z" fill="#a81f2b" />
        <path d="M34 60c3-20 16-35 34-39" fill="none" stroke="#f0707a" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <circle cx="117" cy="60" r="11" fill="#fff" />
        <circle cx="114" cy="63" r="7" fill="#e6ecf2" opacity="0.7" />
        <rect x="10" y="66" width="104" height="24" rx="12" fill="#fff" />
        <path d="M18 84c10 5 78 5 88 0" fill="none" stroke="#d9e1ea" strokeWidth="4" strokeLinecap="round" />
    </svg>
);

const Party = () => (
    <svg viewBox="0 0 130 104">
        <path d="M65 16 98 88c-16 8-50 8-66 0z" fill="#3b3486" />
        <path d="m53 42 25 3 9 19-42-4zM40 71l52 4 6 13c-16 8-50 8-66 0z" fill="#f2b544" />
        <circle cx="66" cy="34" r="3" fill="#ff7d6b" />
        <circle cx="58" cy="66" r="3" fill="#fff" />
        <circle cx="78" cy="69" r="3" fill="#ff7d6b" />
        <path d="m65 2 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffd76a" />
    </svg>
);

function FestiveHat({ theme }) {
    return (
        <span className={`hat ${theme === "NEW_YEAR" ? "hat--party" : ""}`} aria-hidden="true">
            {theme === "NEW_YEAR" ? <Party /> : <Santa />}
        </span>
    );
}

export default FestiveHat;
