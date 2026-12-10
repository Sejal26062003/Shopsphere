import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiMail,
    FiLock,
    FiEye,
    FiEyeOff,
    FiArrowRight,
    FiAlertCircle
} from "react-icons/fi";

import api from "../services/api";
import AuthLayout from "../components/AuthLayout";

function Login() {

    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const [message, setMessage] = useState("");

    const loginUser = async (e) => {

        e.preventDefault();

        setLoading(true);
        setMessage("");

        try {

            const response = await api.post(
                "/users/login",
                {
                    email,
                    password
                }
            );

            if (response.data.message === "Login successful") {

                // Store user information
                localStorage.setItem("userId", response.data.userId);
                localStorage.setItem("name", response.data.name);
                localStorage.setItem("email", response.data.email);
                localStorage.setItem("role", response.data.role || "USER");

                // Store JWT token
                localStorage.setItem("token", response.data.token);

                // Store complete user information
                localStorage.setItem(
                    "user",
                    JSON.stringify({
                        id: response.data.userId,
                        name: response.data.name,
                        email: response.data.email,
                        role: response.data.role || "USER",
                        token: response.data.token
                    })
                );

                navigate("/");
                return;
            }

            setMessage(response.data.message);

        } catch (error) {

            console.error(error);

            setMessage(
                error.response?.data?.message || "Login Failed"
            );

        } finally {

            setLoading(false);
        }
    };

    return (

        <AuthLayout quote={["Welcome", <>back, <em>friend.</em></>]}>

            <span className="eyebrow">Sign in</span>
            <h1 className="display auth__title">Good to see you</h1>
            <p className="auth__sub">Sign in to see your cart, wishlist and orders.</p>

            <form onSubmit={loginUser} noValidate={false}>

                <label className="field">
                    <span className="field__label">Email</span>
                    <span className="input-wrap">
                        <FiMail size={17} />
                        <input
                            className="input"
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            autoFocus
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
                            placeholder="Your password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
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
                </label>

                <div className="auth__row">
                    <Link to="/forgot-password" className="link">
                        Forgot password?
                    </Link>
                </div>

                {message && (
                    <p className="form-note form-note--error" style={{ marginBottom: 16 }}>
                        <FiAlertCircle size={16} /> {message}
                    </p>
                )}

                <button
                    type="submit"
                    className="btn btn--primary btn--lg btn--block"
                    disabled={loading}
                >
                    {loading ? <span className="spinner" /> : null}
                    {loading ? "Signing in…" : "Sign in"}
                    {!loading && <FiArrowRight className="arrow" size={18} />}
                </button>

            </form>

            <p className="auth__switch">
                New to ShopSphere?{" "}
                <Link to="/register" className="link">
                    Create an account
                </Link>
            </p>

        </AuthLayout>
    );
}

export default Login;
