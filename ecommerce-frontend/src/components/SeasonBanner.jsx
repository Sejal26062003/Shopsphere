import { FiArrowRight } from "react-icons/fi";

import FestiveHat from "./FestiveHat";

const TITLES = {
    CHRISTMAS: <>Merry <em>Christmas</em></>,
    NEW_YEAR: <>Happy <em>New Year</em></>
};

const BULBS = Array.from({ length: 24 }, (_, i) => i);

const formatDay = (isoDate) =>
    new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

// Festive sale banner at the top of the home page. Everything it says
// comes from the server's sale settings, so it can't promise a discount
// that checkout doesn't give.
function SeasonBanner({ sale, onShop }) {
    return (
        <section className="container season" aria-label={sale.name}>
            <div className={`season__card ${sale.theme === "NEW_YEAR" ? "season__card--new-year" : ""}`}>

                <div className="season__lights" aria-hidden="true">
                    {BULBS.map((i) => <i key={i} style={{ "--i": i }} />)}
                </div>

                <FestiveHat theme={sale.theme} />

                <div className="season__text">
                    <p className="display season__title">{TITLES[sale.theme]}</p>
                    <p className="season__sub">
                        Prices are already reduced, no code needed. Until {formatDay(sale.lastDay)}.
                    </p>
                </div>

                <p className="season__offer">
                    <b>{sale.percent}%</b>
                    <span>off<br />everything</span>
                </p>

                <button type="button" className="btn season__btn" onClick={onShop}>
                    Shop the sale <FiArrowRight className="arrow" size={17} />
                </button>
            </div>
        </section>
    );
}

export default SeasonBanner;
