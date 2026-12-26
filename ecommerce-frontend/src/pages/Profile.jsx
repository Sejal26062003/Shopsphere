import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiAlertCircle, FiArrowLeft, FiCalendar, FiHeart, FiMail, FiPackage, FiPhone, FiUser } from "react-icons/fi";

import api from "../services/api";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Toast from "../components/Toast";
import { ADDRESS_MAX, addressProblem, normalisePhone, phoneProblem, phoneTyping } from "../utils/contact";

const EMPTY = { name: "", phone: "", dateOfBirth: "", gender: "", address: "" };

// Server answer -> form values (inputs can't hold null)
const toForm = (profile) => ({
    name: profile.name || "",
    phone: normalisePhone(profile.phone || ""),
    dateOfBirth: profile.dateOfBirth || "",
    gender: profile.gender || "",
    address: profile.address || ""
});

// Today as yyyy-mm-dd in the visitor's own time zone
const today = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Worked out from the birth date, so it's always up to date
const ageFrom = (dateOfBirth) => {
    const now = today();
    if (!dateOfBirth || dateOfBirth > now || dateOfBirth < "1900-01-01") return null;
    const years = Number(now.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
    return now.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
};

// The star is only for the eye: screen readers announce "required" themselves
const Required = () => <span className="profile__star" aria-hidden="true">*</span>;

function Profile() {

    const navigate = useNavigate();
    const loggedIn = Boolean(localStorage.getItem("token"));

    const [profile, setProfile] = useState(null); // as saved on the server
    const [form, setForm] = useState(EMPTY);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [toast, setToast] = useState({ show: false });
    // Errors under a box show once the visitor has left it (or pressed Save)
    const [touched, setTouched] = useState({ phone: false, address: false });
    const toastTimer = useRef(null);

    const showToast = (message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(() => setToast({ show: false }), 3000);
    };

    useEffect(() => {
        if (!loggedIn) {
            navigate("/login");
            return undefined;
        }

        let current = true;

        api.get("/users/me")
            .then((response) => {
                if (!current) return;
                setProfile(response.data);
                setForm(toForm(response.data));
            })
            .catch(() => current && setFailed(true));

        return () => {
            current = false;
        };
    }, [loggedIn, navigate]);

    const set = (field) => (e) => {
        const value = field === "phone" ? phoneTyping(e.target.value) : e.target.value;
        setForm((f) => ({ ...f, [field]: value }));
    };

    const leave = (field) => () => {
        setTouched((t) => ({ ...t, [field]: true }));
        // "+91 98765 43210" becomes "9876543210"
        if (field === "phone" && !phoneProblem(form.phone)) {
            setForm((f) => ({ ...f, phone: normalisePhone(f.phone) }));
        }
    };

    const phoneError = phoneProblem(form.phone);
    const addressError = addressProblem(form.address);
    const showPhoneError = touched.phone && Boolean(phoneError);
    const showAddressError = touched.address && Boolean(addressError);

    const saved = profile ? toForm(profile) : EMPTY;
    const changed = Object.keys(EMPTY).some((key) => form[key] !== saved[key]);
    const age = ageFrom(form.dateOfBirth);

    const submit = async (e) => {
        e.preventDefault();

        if (!form.name.trim()) return showToast("Please enter your name", "error");

        if (phoneError || addressError) {
            setTouched({ phone: true, address: true });
            document.getElementById(phoneError ? "profile-phone" : "profile-address")?.focus();
            return showToast(phoneError || addressError, "error");
        }

        setSaving(true);
        try {
            const { data } = await api.put("/users/me", {
                name: form.name,
                phone: normalisePhone(form.phone),
                address: form.address,
                dateOfBirth: form.dateOfBirth || null,
                gender: form.gender || null
            });
            setProfile(data);
            setForm(toForm(data));
            setTouched({ phone: false, address: false });
            localStorage.setItem("name", data.name); // shown in the menu
            showToast("Your details are saved");
        } catch (error) {
            showToast(error.response?.data?.message || "Could not save your details", "error");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="page">

            <Navbar
                cartCount={0}
                setShowCart={(open) => open && navigate("/", { state: { openCart: true } })}
                searchText={searchText}
                setSearchText={setSearchText}
            />

            <Toast toast={toast} />

            <main className="container profile">

                <button type="button" className="back" onClick={() => navigate(-1)}>
                    <FiArrowLeft size={16} /> Back
                </button>

                <div className="profile__head">
                    <span className="eyebrow">Your account</span>
                    <h1 className="display profile__title">My <em>profile</em></h1>
                </div>

                {failed && (
                    <p className="form-note form-note--error">Your details could not be loaded. Please try again later.</p>
                )}

                {!profile && !failed && (
                    <div className="profile__grid">
                        <div className="skeleton" style={{ height: 230, borderRadius: "var(--r-xl)" }} />
                        <div className="skeleton" style={{ height: 520, borderRadius: "var(--r-xl)" }} />
                    </div>
                )}

                {profile && (
                    <div className="profile__grid">

                        <aside className="card profile__card">
                            <span className="avatar profile__avatar" aria-hidden="true">
                                {(profile.name || profile.email || "?").charAt(0).toUpperCase()}
                            </span>
                            <div className="profile__name">{profile.name}</div>
                            <div className="muted profile__email">{profile.email}</div>
                            <div className="profile__links">
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate("/orders")}>
                                    <FiPackage size={14} /> My orders
                                </button>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate("/wishlist")}>
                                    <FiHeart size={14} /> Wishlist
                                </button>
                            </div>
                        </aside>

                        <form className="card profile__form" onSubmit={submit} noValidate>

                            <h2 className="profile__section">
                                Personal details
                                <span className="muted profile__legend"><Required /> required</span>
                            </h2>

                            <label className="field profile__wide">
                                <span className="field__label">Full name <Required /></span>
                                <span className="input-wrap">
                                    <FiUser size={16} />
                                    <input className="input" type="text" autoComplete="name" required maxLength={80} value={form.name} onChange={set("name")} />
                                </span>
                            </label>

                            <label className="field">
                                <span className="field__label">
                                    Date of birth {age !== null && <span className="profile__age">Age {age}</span>}
                                </span>
                                <span className="input-wrap">
                                    <FiCalendar size={16} />
                                    <input className="input" type="date" autoComplete="bday" min="1907-01-01" max={today()} value={form.dateOfBirth} onChange={set("dateOfBirth")} />
                                </span>
                            </label>

                            <label className="field">
                                <span className="field__label">Gender</span>
                                <select className="input" value={form.gender} onChange={set("gender")}>
                                    <option value="">Prefer not to say</option>
                                    <option value="FEMALE">Female</option>
                                    <option value="MALE">Male</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </label>

                            <h2 className="profile__section">Contact &amp; delivery</h2>

                            <label className="field">
                                <span className="field__label">Email <Required /></span>
                                <span className="input-wrap">
                                    <FiMail size={16} />
                                    <input className="input" type="email" value={profile.email || ""} readOnly aria-describedby="email-note" />
                                </span>
                                <span id="email-note" className="muted profile__hint">You sign in with this, so it can't be changed here.</span>
                            </label>

                            <label className="field">
                                <span className="field__label">Contact number <Required /></span>
                                <span className="input-wrap">
                                    <FiPhone size={16} />
                                    <input
                                        id="profile-phone"
                                        className="input"
                                        type="tel"
                                        inputMode="tel"
                                        autoComplete="tel"
                                        required
                                        maxLength={16}
                                        placeholder="10-digit mobile number"
                                        value={form.phone}
                                        onChange={set("phone")}
                                        onBlur={leave("phone")}
                                        aria-invalid={showPhoneError}
                                        aria-describedby={showPhoneError ? "profile-phone-error" : undefined}
                                    />
                                </span>
                                {showPhoneError && (
                                    <span id="profile-phone-error" className="field__error">
                                        <FiAlertCircle size={14} aria-hidden="true" /> {phoneError}
                                    </span>
                                )}
                            </label>

                            <label className="field profile__wide">
                                <span className="field__label">Delivery address <Required /></span>
                                <textarea
                                    id="profile-address"
                                    className="input"
                                    rows={3}
                                    autoComplete="street-address"
                                    required
                                    maxLength={ADDRESS_MAX}
                                    placeholder="House no., street, area, city, state, PIN code"
                                    value={form.address}
                                    onChange={set("address")}
                                    onBlur={leave("address")}
                                    aria-invalid={showAddressError}
                                    aria-describedby={showAddressError ? "profile-address-error" : "profile-address-hint"}
                                />
                                {showAddressError ? (
                                    <span id="profile-address-error" className="field__error">
                                        <FiAlertCircle size={14} aria-hidden="true" /> {addressError}
                                    </span>
                                ) : (
                                    <span id="profile-address-hint" className="muted profile__hint">Include your 6-digit PIN code. Filled in for you at checkout.</span>
                                )}
                            </label>

                            <div className="profile__wide profile__actions">
                                <button type="submit" className="btn btn--primary" disabled={saving || !changed}>
                                    {saving && <span className="spinner" />}
                                    {saving ? "Saving…" : "Save changes"}
                                </button>
                                {changed && !saving && (
                                    <button type="button" className="btn btn--ghost" onClick={() => { setForm(saved); setTouched({ phone: false, address: false }); }}>
                                        Undo
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                )}
            </main>

            <Footer />
        </div>
    );
}

export default Profile;
