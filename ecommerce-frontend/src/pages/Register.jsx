import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiUser,
    FiMail,
    FiLock,
    FiEye,
    FiEyeOff,
    FiArrowRight,
    FiAlertCircle
} from "react-icons/fi";

import api from "../services/api";
import AuthLayout from "../components/AuthLayout";

// 0–4: length, mixed case, a number, a symbol
function passwordScore(password) {
    if (!password) return 0;

    let score = password.length >= 6 ? 1 : 0;
    if (password.length >= 10) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;

    return Math.min(score, 4);
}

const STRENGTH = [
    { label: "Too short", color: "var(--danger)" },
    { label: "Weak", color: "var(--danger)" },
    { label: "Okay", color: "var(--warning)" },
    { label: "Good", color: "var(--accent-2)" },
    { label: "Strong", color: "var(--success)" }
];

function Register() {

    const navigate = useNavigate();

    // No "role" here: the server always decides the role of a new account.
    const [user, setUser] = useState({

        name: "",
        email: "",
        password: ""

    });

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    const score = passwordScore(user.password);

    const registerUser = async (e) => {

        e.preventDefault();

        setLoading(true);
        setMessage("");

        try {

            const response = await api.post(

                "/users/register",

                user

            );

            if (response.data) {

                navigate("/login");

            }

        } catch (error) {

            setMessage(
                error.response?.data?.message || "Registration Failed"
            );

        } finally {

            setLoading(false);
        }

    };

    return (

        <AuthLayout quote={["Good things,", <><em>gathered</em> for</>, "you."]}>

            <span className="eyebrow">Create account</span>
            <h1 className="display auth__title">Join ShopSphere</h1>
            <p className="auth__sub">Save favourites, check out faster and track every order.</p>

            <form onSubmit={registerUser}>

                <label className="field">
                    <span className="field__label">Full name</span>
                    <span className="input-wrap">
                        <FiUser size={17} />
                        <input
                            className="input"
                            placeholder="Your name"
                            autoComplete="name"
                            value={user.name}
                            onChange={(e) => setUser({
                                ...user,
                                name: e.target.value
                            })}
                            required
                            autoFocus
                        />
                    </span>
                </label>

                <label className="field">
                    <span className="field__label">Email</span>
                    <span className="input-wrap">
                        <FiMail size={17} />
                        <input
                            className="input"
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            value={user.email}
                            onChange={(e) => setUser({
                                ...user,
                                email: e.target.value
                            })}
                            required
                        />
                    </span>
                </label>

                <label className="field">
                    <span className="field__label">Password</span>
                    <span className="input-wrap">
                        <FiLock size={17} />
                        <input
                            className="input"
                            type={showPassword ? "text" : "password"}
                            placeholder="At least 6 characters"
                            autoComplete="new-password"
                            minLength={6}
                            value={user.password}
                            onChange={(e) => setUser({
                                ...user,
                                password: e.target.value
                            })}
                            required
                        />
                        <button
                            type="button"
                            className="input-action"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword(!showPassword)}
                        >
                            {showPassword ? <FiEyeOff size={17} /> : <FiEye size={17} />}
                        </button>
                    </span>

                    {user.password && (
                        <>
                            <span className="strength" aria-hidden="true">
                                {[1, 2, 3, 4].map((step) => (
                                    <span
                                        key={step}
                                        style={{
                                            background: score >= step
                                                ? STRENGTH[score].color
                                                : undefined
                                        }}
                                    />
                                ))}
                            </span>
                            <span style={{ fontSize: 12, color: STRENGTH[score].color, fontWeight: 700 }}>
                                {STRENGTH[score].label}
                            </span>
                        </>
                    )}
                </label>

                {message && (
                    <p className="form-note form-note--error" style={{ marginTop: 18 }}>
                        <FiAlertCircle size={16} /> {message}
                    </p>
                )}

                <button
                    type="submit"
                    className="btn btn--primary btn--lg btn--block"
                    style={{ marginTop: 24 }}
                    disabled={loading}
                >
                    {loading ? <span className="spinner" /> : null}
                    {loading ? "Creating account…" : "Create account"}
                    {!loading && <FiArrowRight className="arrow" size={18} />}
                </button>

            </form>

            <p className="auth__switch">
                Already have an account?{" "}
                <Link to="/login" className="link">
                    Sign in
                </Link>
            </p>

        </AuthLayout>

    );

}

export default Register;
