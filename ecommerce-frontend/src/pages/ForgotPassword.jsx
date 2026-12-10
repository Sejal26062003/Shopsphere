import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
    FiMail,
    FiSmartphone,
    FiLock,
    FiArrowLeft,
    FiArrowRight,
    FiAlertCircle,
    FiCheckCircle,
    FiInfo,
    FiCheck,
    FiRefreshCw
} from "react-icons/fi";

import api from "../services/api";
import AuthLayout from "../components/AuthLayout";

const STEPS = ["Send code", "Verify", "New password"];

// Must match RESEND_COOLDOWN_SECONDS on the server
const RESEND_SECONDS = 12;

function ForgotPassword() {

    const navigate = useNavigate();

    const [step, setStep] = useState(1);

    const [method, setMethod] = useState("EMAIL");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [devOtp, setDevOtp] = useState("");

    const [message, setMessage] = useState({ success: false, text: "" });
    const [loading, setLoading] = useState(false);
    const [resetDone, setResetDone] = useState(false);

    // "Resend code" unlocks after RESEND_SECONDS (the server enforces it too)
    const [resendIn, setResendIn] = useState(0);
    const [resending, setResending] = useState(false);

    useEffect(() => {
        if (resendIn <= 0) return undefined;
        const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
        return () => clearTimeout(timer);
    }, [resendIn]);

    const showMessage = (success, text) => {
        setMessage({ success, text });
    };

    const basePayload = () => {
        if (method === "EMAIL") {
            return {
                method,
                email: email.trim(),
                phone: null
            };
        }
        return {
            method,
            email: null,
            phone: phone.trim()
        };
    };

    // =========================
    // STEP 1 - SEND OTP
    // =========================

    // Asks the server for a code (first time and "Resend code").
    // Returns true when the request was accepted.
    const requestCode = async () => {

        try {

            const response = await api.post(
                "/password/forgot",
                basePayload()
            );

            const data = response.data;

            showMessage(data.success, data.message);

            if (data.success) {
                setDevOtp(data.devOtp || "");
                setResendIn(RESEND_SECONDS);
            }

            return data.success;

        } catch (error) {

            console.error("Send OTP error:", error);
            showMessage(
                false,
                error.response?.data?.message
                || "Server error occurred. Please try again."
            );

            return false;
        }
    };

    const handleResend = async () => {

        if (resendIn > 0 || resending) return;

        setResending(true);
        setOtp("");
        showMessage(false, "");

        try {
            await requestCode();
        } finally {
            setResending(false);
        }
    };

    const handleSendOtp = async (e) => {

        e.preventDefault();

        if (method === "PHONE" && !/^[0-9]{10}$/.test(phone.trim())) {
            showMessage(false, "Please enter a valid 10-digit phone number");
            return;
        }

        setLoading(true);
        showMessage(false, "");

        try {

            if (await requestCode()) {
                setStep(2);
            }

        } finally {

            setLoading(false);
        }
    };

    // =========================
    // STEP 2 - VERIFY OTP
    // =========================

    const handleVerifyOtp = async (e) => {

        e.preventDefault();

        if (!/^[0-9]{6}$/.test(otp.trim())) {
            showMessage(false, "Please enter the 6-digit OTP");
            return;
        }

        setLoading(true);
        showMessage(false, "");

        try {

            const response = await api.post(
                "/password/verify-otp",
                {
                    ...basePayload(),
                    otp: otp.trim()
                }
            );

            const data = response.data;

            if (data.success) {
                setStep(3);
            } else {
                showMessage(false, data.message);
            }

        } catch (error) {

            console.error("Verify OTP error:", error);
            showMessage(
                false,
                error.response?.data?.message
                || "Server error occurred. Please try again."
            );

        } finally {

            setLoading(false);
        }
    };

    // =========================
    // STEP 3 - RESET PASSWORD
    // =========================

    const handleResetPassword = async (e) => {

        e.preventDefault();

        if (newPassword.length < 6) {
            showMessage(false, "Password must be at least 6 characters");
            return;
        }

        if (newPassword !== confirmPassword) {
            showMessage(false, "Passwords do not match");
            return;
        }

        setLoading(true);
        showMessage(false, "");

        try {

            const response = await api.post(
                "/password/reset",
                {
                    ...basePayload(),
                    otp: otp.trim(),
                    newPassword
                }
            );

            const data = response.data;

            if (data.success) {
                setResetDone(true);
            } else {
                showMessage(false, data.message);
            }

        } catch (error) {

            console.error("Reset password error:", error);
            showMessage(
                false,
                error.response?.data?.message
                || "Server error occurred. Please try again."
            );

        } finally {

            setLoading(false);
        }
    };

    const submitButton = (idleLabel, busyLabel) => (
        <button
            type="submit"
            className="btn btn--primary btn--lg btn--block"
            style={{ marginTop: 22 }}
            disabled={loading}
        >
            {loading ? <><span className="spinner" /> {busyLabel}</> : <>{idleLabel} <FiArrowRight className="arrow" size={18} /></>}
        </button>
    );

    return (

        <AuthLayout quote={["It happens", <>to <em>everyone.</em></>]}>

            {resetDone ? (

                <div className="step-panel" style={{ textAlign: "center" }}>
                    <div className="success__check">
                        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="5 12.5 10 17.5 19 7.5" />
                        </svg>
                    </div>
                    <h1 className="display auth__title">All set</h1>
                    <p className="auth__sub">
                        Your password has been changed. For your safety,
                        you have been signed out everywhere else.
                    </p>
                    <button
                        type="button"
                        className="btn btn--primary btn--lg btn--block"
                        onClick={() => navigate("/login")}
                    >
                        Sign in <FiArrowRight className="arrow" size={18} />
                    </button>
                </div>

            ) : (

                <>
                    <span className="eyebrow">Account recovery</span>
                    <h1 className="display auth__title">Reset password</h1>
                    <p className="auth__sub">
                        We'll send a 6-digit code to your email or phone.
                    </p>

                    {/* STEP INDICATOR */}

                    <div className="steps" aria-label={`Step ${step} of 3`}>
                        {STEPS.map((label, index) => {
                            const number = index + 1;
                            const state = number < step ? "is-done" : number === step ? "is-current" : "";
                            return (
                                <span key={label} style={{ display: "contents" }}>
                                    <span className={`steps__item ${state}`}>
                                        <span className="steps__num">
                                            {number < step ? <FiCheck size={13} /> : number}
                                        </span>
                                        <span className="steps__label">{label}</span>
                                    </span>
                                    {index < STEPS.length - 1 && <span className="steps__bar" />}
                                </span>
                            );
                        })}
                    </div>

                    {/* STEP 1 - SEND OTP */}

                    {step === 1 && (

                        <form className="step-panel" onSubmit={handleSendOtp}>

                            <div className="segmented" role="radiogroup" aria-label="Send code by" style={{ marginTop: 0, marginBottom: 20 }}>
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={method === "EMAIL"}
                                    className={method === "EMAIL" ? "is-active" : ""}
                                    onClick={() => setMethod("EMAIL")}
                                >
                                    <FiMail size={15} /> Email
                                </button>
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={method === "PHONE"}
                                    className={method === "PHONE" ? "is-active" : ""}
                                    onClick={() => setMethod("PHONE")}
                                >
                                    <FiSmartphone size={15} /> Phone
                                </button>
                            </div>

                            {method === "EMAIL" ? (
                                <label className="field">
                                    <span className="field__label">Registered email</span>
                                    <span className="input-wrap">
                                        <FiMail size={17} />
                                        <input
                                            className="input"
                                            type="email"
                                            placeholder="you@example.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            autoFocus
                                        />
                                    </span>
                                </label>
                            ) : (
                                <label className="field">
                                    <span className="field__label">Registered phone</span>
                                    <span className="input-wrap">
                                        <FiSmartphone size={17} />
                                        <input
                                            className="input"
                                            type="tel"
                                            inputMode="numeric"
                                            placeholder="10-digit mobile number"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            maxLength="10"
                                            required
                                            autoFocus
                                        />
                                    </span>
                                </label>
                            )}

                            {submitButton("Send code", "Sending…")}

                        </form>
                    )}

                    {/* STEP 2 - VERIFY OTP */}

                    {step === 2 && (

                        <form className="step-panel" onSubmit={handleVerifyOtp}>

                            <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>
                                If an account matches, a code was sent to{" "}
                                <b style={{ color: "var(--text)" }}>
                                    {method === "EMAIL" ? email : `+91 ${phone}`}
                                </b>
                            </p>

                            <label className="field">
                                <span className="field__label">6-digit code</span>
                                <input
                                    className="input otp-input"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="••••••"
                                    value={otp}
                                    onChange={(e) =>
                                        setOtp(e.target.value.replace(/\D/g, ""))
                                    }
                                    maxLength="6"
                                    required
                                    autoFocus
                                />
                            </label>

                            {devOtp && (
                                <p className="form-note" style={{ marginTop: 14, color: "var(--warning)", background: "rgba(255,200,87,0.1)", border: "1px solid rgba(255,200,87,0.25)" }}>
                                    <FiInfo size={16} />
                                    <span>Dev mode: your code is <strong>{devOtp}</strong></span>
                                </p>
                            )}

                            {submitButton("Verify code", "Verifying…")}

                            <div className="resend">
                                <span className="muted">Didn't get it?</span>
                                <button
                                    type="button"
                                    className="resend__btn"
                                    disabled={resendIn > 0 || resending}
                                    onClick={handleResend}
                                    aria-live="polite"
                                >
                                    {resending ? (
                                        <><span className="spinner" /> Sending…</>
                                    ) : resendIn > 0 ? (
                                        <>
                                            <span className="resend__ring" style={{ "--p": resendIn / RESEND_SECONDS }} aria-hidden="true" />
                                            Resend code in 0:{String(resendIn).padStart(2, "0")}
                                        </>
                                    ) : (
                                        <><FiRefreshCw size={14} /> Resend code</>
                                    )}
                                </button>
                            </div>

                            <button
                                type="button"
                                className="back"
                                style={{ marginTop: 18 }}
                                onClick={() => {
                                    setStep(1);
                                    setOtp("");
                                    showMessage(false, "");
                                }}
                            >
                                <FiArrowLeft size={15} /> Change {method === "EMAIL" ? "email" : "phone number"}
                            </button>

                        </form>
                    )}

                    {/* STEP 3 - NEW PASSWORD */}

                    {step === 3 && (

                        <form className="step-panel" onSubmit={handleResetPassword}>

                            <label className="field">
                                <span className="field__label">New password</span>
                                <span className="input-wrap">
                                    <FiLock size={17} />
                                    <input
                                        className="input"
                                        type="password"
                                        placeholder="At least 6 characters"
                                        autoComplete="new-password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                </span>
                            </label>

                            <label className="field">
                                <span className="field__label">Confirm password</span>
                                <span className="input-wrap">
                                    <FiLock size={17} />
                                    <input
                                        className="input"
                                        type="password"
                                        placeholder="Type it again"
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                    />
                                </span>
                            </label>

                            {submitButton("Reset password", "Resetting…")}

                        </form>
                    )}

                    {message.text && (
                        <p
                            className={`form-note ${message.success ? "form-note--success" : "form-note--error"}`}
                            style={{ marginTop: 18 }}
                        >
                            {message.success ? <FiCheckCircle size={16} /> : <FiAlertCircle size={16} />}
                            {message.text}
                        </p>
                    )}

                    <p className="auth__switch">
                        Remembered it?{" "}
                        <Link to="/login" className="link">Back to sign in</Link>
                    </p>
                </>
            )}

        </AuthLayout>
    );
}

export default ForgotPassword;
