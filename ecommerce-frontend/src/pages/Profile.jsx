import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiCalendar, FiHeart, FiMail, FiPackage, FiPhone, FiUser } from "react-icons/fi";

import api from "../services/api";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Toast from "../components/Toast";

const EMPTY = { name: "", phone: "", dateOfBirth: "", gender: "", address: "" };

// Server answer -> form values (inputs can't hold null)
const toForm = (profile) => ({
    name: profile.name || "",
    phone: (profile.phone || "").replace(/\D/g, "").slice(-10),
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
        const value = field === "phone" ? e.target.value.replace(/\D/g, "") : e.target.value;
        setForm((f) => ({ ...f, [field]: value }));
    };

    const saved = profile ? toForm(profile) : EMPTY;
    const changed = Object.keys(EMPTY).some((key) => form[key] !== saved[key]);
    const age = ageFrom(form.dateOfBirth);

    const submit = async (e) => {
        e.preventDefault();

        if (!form.name.trim()) return showToast("Please enter your name", "error");
        if (form.phone.length !== 10) return showToast("Contact number must be 10 digits", "error");
        if (!form.address.trim()) return showToast("Please enter your delivery address", "error");

        setSaving(true);
        try {
            const { data } = await api.put("/users/me", {
                name: form.name,
                phone: form.phone,
                address: form.address,
                dateOfBirth: form.dateOfBirth || null,
                gender: form.gender || null
            });
            setProfile(data);
            setForm(toForm(data));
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

                        <form className="card profile__form" onSubmit={submit}>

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
                                    <input className="input" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} placeholder="10-digit number" value={form.phone} onChange={set("phone")} />
                                </span>
                            </label>

                            <label className="field profile__wide">
                                <span className="field__label">Delivery address <Required /></span>
                                <textarea className="input" rows={3} autoComplete="street-address" required maxLength={250} placeholder="House no., street, city, state, PIN code" value={form.address} onChange={set("address")} />
                                <span className="muted profile__hint">Filled in for you at checkout.</span>
                            </label>

                            <div className="profile__wide profile__actions">
                                <button type="submit" className="btn btn--primary" disabled={saving || !changed}>
                                    {saving && <span className="spinner" />}
                                    {saving ? "Saving…" : "Save changes"}
                                </button>
                                {changed && !saving && (
                                    <button type="button" className="btn btn--ghost" onClick={() => setForm(saved)}>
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
