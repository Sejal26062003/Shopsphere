import { useNavigate } from "react-router-dom";

function Footer() {

    const navigate = useNavigate();
    const loggedIn = Boolean(localStorage.getItem("userId"));

    const go = (path) => {
        navigate(path);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <footer className="footer">
            <div className="container">

                <div className="footer__top">
                    <div data-reveal="up">
                        <span className="brand">
                            <span className="brand__mark" />
                            <span className="brand__name">
                                Shop<em>Sphere</em>
                            </span>
                        </span>
                        <p className="footer__tagline">
                            Electronics, fashion, books, skincare and makeup,
                            all in one place.
                        </p>
                    </div>

                    <div data-reveal="up" style={{ "--i": 1 }}>
                        <h4 className="footer__heading">Shop</h4>
                        <ul className="footer__links">
                            <li><button type="button" onClick={() => go("/")}>All products</button></li>
                            <li><button type="button" onClick={() => go(loggedIn ? "/wishlist" : "/login")}>Wishlist</button></li>
                        </ul>
                    </div>

                    <div data-reveal="up" style={{ "--i": 2 }}>
                        <h4 className="footer__heading">Account</h4>
                        <ul className="footer__links">
                            {loggedIn ? (
                                <li><button type="button" onClick={() => go("/orders")}>My orders</button></li>
                            ) : (
                                <>
                                    <li><button type="button" onClick={() => go("/login")}>Sign in</button></li>
                                    <li><button type="button" onClick={() => go("/register")}>Create account</button></li>
                                </>
                            )}
                            <li><button type="button" onClick={() => go("/forgot-password")}>Reset password</button></li>
                        </ul>
                    </div>

                    <div data-reveal="up" style={{ "--i": 3 }}>
                        <h4 className="footer__heading">Good to know</h4>
                        <ul className="footer__links">
                            <li><span>UPI &amp; Cash on Delivery</span></li>
                            <li><span>Delivery in 5–7 days</span></li>
                            <li><span>Cancel within 30 minutes</span></li>
                        </ul>
                    </div>
                </div>

                <div className="footer__word" aria-hidden="true" data-reveal="clip">ShopSphere</div>

                <div className="footer__bottom">
                    <span>© {new Date().getFullYear()} ShopSphere</span>
                    <span>Built by <strong className="footer__author">Sejal</strong> with React &amp; Spring Boot</span>
                </div>

            </div>
        </footer>
    );
}

export default Footer


