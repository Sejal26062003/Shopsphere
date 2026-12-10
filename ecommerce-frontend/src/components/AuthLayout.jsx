import { useNavigate } from "react-router-dom";
import { FiShield, FiTruck, FiClock, FiHome } from "react-icons/fi";
import ThemeToggle from "./ThemeToggle";

// Split screen used by Login, Register and Forgot password:
// an animated brand panel on the left, the form on the right.
function AuthLayout({ quote, children }) {

    const navigate = useNavigate();

    return (
        <div className="auth page">

            <aside className="auth__art">
                <div className="auth__rings" aria-hidden="true">
                    <span /><span /><span /><span />
                </div>

                <button
                    type="button"
                    className="brand"
                    style={{ position: "relative" }}
                    onClick={() => navigate("/")}
                >
                    <span className="brand__mark" />
                    <span className="brand__name">Shop<em>Sphere</em></span>
                </button>

                <h2 className="display auth__quote">
                    {quote.map((line, index) => (
                        <span className="line" key={index}>
                            <span style={{ "--i": index }}>{line}</span>
                        </span>
                    ))}
                </h2>

                <div className="auth__foot">
                    <span><FiShield size={15} /> UPI &amp; Cash on Delivery</span>
                    <span><FiTruck size={15} /> 5–7 day delivery</span>
                    <span><FiClock size={15} /> 30-minute cancellation</span>
                </div>
            </aside>

            <main className="auth__side" style={{ position: "relative" }}>
                <div style={{ position: "absolute", top: 24, right: 24, display: "flex", gap: 8 }}>
                    <button
                        type="button"
                        className="icon-btn"
                        aria-label="Home"
                        title="Home"
                        onClick={() => navigate("/")}
                    >
                        <FiHome size={18} />
                    </button>
                    <ThemeToggle />
                </div>
                <div className="auth__card">{children}</div>
            </main>

        </div>
    );
}

export default AuthLayout;
