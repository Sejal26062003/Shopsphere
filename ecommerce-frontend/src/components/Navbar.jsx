import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiHome,
    FiSearch,
    FiHeart,
    FiShoppingBag,
    FiPackage,
    FiSettings,
    FiLogOut,
    FiUser
} from "react-icons/fi";

import api from "../services/axiosConfig";
import { getImageSrc } from "../utils/image";
import ThemeToggle from "./ThemeToggle";
import Price from "./Price";

function Navbar({
                    cartCount,
                    setShowCart,
                    searchText,
                    setSearchText
                }) {

    const navigate = useNavigate();

    const userId = localStorage.getItem("userId");
    const name = localStorage.getItem("name");
    const email = localStorage.getItem("email");
    const role = localStorage.getItem("role");

    const [showProfile, setShowProfile] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const searchInput = useRef(null);
    const profileRef = useRef(null);

    // =========================
    // SEARCH RECOMMENDATIONS
    // =========================

    const [recommendations, setRecommendations] = useState([]);
    const [recommendationsFor, setRecommendationsFor] = useState("");
    const [showRecommendations, setShowRecommendations] =
        useState(false);

    // Still waiting for suggestions for what's in the search box
    const query = searchText.trim();
    const searchLoading = Boolean(query) && recommendationsFor !== query;

    useEffect(() => {

        const typed = searchText.trim();

        // An older, slower answer must not replace newer suggestions
        let outdated = false;

        const searchProducts = async () => {

            if (!typed) {

                setRecommendations([]);
                setRecommendationsFor("");

                return;
            }

            try {

                const response = await api.get(
                    `/products/search?keyword=${encodeURIComponent(
                        searchText
                    )}`
                );

                if (outdated) return;

                setRecommendations(
                    response.data.slice(0, 5)
                );

            } catch (error) {

                if (outdated) return;

                console.error(
                    "Failed to load search recommendations:",
                    error
                );

                setRecommendations([]);
            }

            setRecommendationsFor(typed);
        };

        const timer = setTimeout(() => {
            searchProducts();
        }, 300);

        return () => {
            outdated = true;
            clearTimeout(timer);
        };

    }, [searchText]);

    // =========================
    // GLASS EFFECT ON SCROLL
    // =========================

    useEffect(() => {

        const onScroll = () => setScrolled(window.scrollY > 12);

        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });

        return () => window.removeEventListener("scroll", onScroll);

    }, []);

    // =========================
    // "/" FOCUSES SEARCH, CLICK OUTSIDE CLOSES MENU
    // =========================

    useEffect(() => {

        const onKey = (e) => {

            const typing = ["INPUT", "TEXTAREA"].includes(
                document.activeElement?.tagName
            );

            if (e.key === "/" && !typing) {
                e.preventDefault();
                searchInput.current?.focus();
            }

            if (e.key === "Escape") {
                setShowProfile(false);
                setShowRecommendations(false);
            }
        };

        const onClick = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setShowProfile(false);
            }
        };

        window.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onClick);

        return () => {
            window.removeEventListener("keydown", onKey);
            document.removeEventListener("mousedown", onClick);
        };

    }, []);

    // =========================
    // LOGOUT
    // =========================

    const logout = () => {

        localStorage.clear();

        navigate("/login");
    };

    // =========================
    // SELECT RECOMMENDATION
    // =========================

    const selectRecommendation = (product) => {

        setSearchText(product.name);

        setShowRecommendations(false);

        navigate(`/product/${product.id}`);
    };

    // =========================
    // SEARCH ENTER
    // =========================

    const handleSearchKeyDown = (e) => {

        if (e.key === "Enter") {

            setShowRecommendations(false);

            e.currentTarget.blur();

            navigate("/");
        }
    };

    const goTo = (path) => {
        setShowProfile(false);
        navigate(path);
    };

    // Home from anywhere: closes the cart view, clears search, back to top
    const goHome = () => {
        setShowProfile(false);
        setShowRecommendations(false);
        setShowCart(false);
        setSearchText("");
        navigate("/");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";

    return (

        <nav className={`nav ${scrolled ? "nav--scrolled" : ""}`}>

            <div className="container nav__inner">

                {/* LOGO */}

                <button
                    type="button"
                    className="brand"
                    onClick={goHome}
                    aria-label="ShopSphere home"
                >
                    <span className="brand__mark" />
                    <span className="brand__name">
                        Shop<em>Sphere</em>
                    </span>
                </button>

                {/* SEARCH */}

                <div className="search">

                    <div className="input-wrap">

                        <FiSearch size={17} />

                        <input
                            ref={searchInput}
                            className="input"
                            type="search"
                            placeholder="Search products…"
                            aria-label="Search products"
                            value={searchText}

                            onChange={(e) => {

                                setSearchText(
                                    e.target.value
                                );

                                setShowRecommendations(
                                    true
                                );

                            }}

                            onFocus={() => {

                                if (searchText.trim()) {

                                    setShowRecommendations(
                                        true
                                    );
                                }

                            }}

                            onBlur={() =>
                                setTimeout(() => setShowRecommendations(false), 120)
                            }

                            onKeyDown={
                                handleSearchKeyDown
                            }
                        />

                        {!searchText && <kbd className="search__kbd">/</kbd>}

                        {searchLoading && (
                            <span className="spinner search__spinner" aria-hidden="true" />
                        )}
                    </div>

                    {/* RECOMMENDATIONS */}

                    {showRecommendations && searchText.trim() && (

                        <div className="search__panel">

                            {searchLoading ? (

                                <div className="search__empty search__loading" role="status">
                                    <span className="spinner" aria-hidden="true" />
                                    Searching…
                                </div>

                            ) : recommendations.length > 0 ? (

                                recommendations.map((product, index) => (

                                    <button
                                        type="button"
                                        key={product.id}
                                        className="search__item"
                                        style={{ "--i": index }}
                                        onMouseDown={() =>
                                            selectRecommendation(product)
                                        }
                                    >
                                        <img
                                            className="search__thumb"
                                            src={getImageSrc(product.imageUrl, {
                                                width: 88,
                                                height: 88
                                            })}
                                            alt=""
                                        />

                                        <span style={{ minWidth: 0 }}>
                                            <span className="search__name" style={{ display: "block" }}>
                                                {product.name}
                                            </span>
                                            <Price className="search__price" product={product} />
                                        </span>
                                    </button>

                                ))

                            ) : (

                                <div className="search__empty">
                                    Nothing matches “{searchText.trim()}”
                                </div>

                            )}

                        </div>

                    )}

                </div>

                {/* RIGHT SIDE */}

                <div className="nav__actions">

                    <button
                        type="button"
                        className="icon-btn nav__home"
                        aria-label="Home"
                        title="Home"
                        onClick={goHome}
                    >
                        <FiHome size={18} />
                    </button>

                    <ThemeToggle />

                    <button
                        type="button"
                        // Signed in: always shown. Signed out it only leads to
                        // the sign-in page, so phones skip it to save room.
                        className={`icon-btn ${userId ? "nav__wish" : "nav__hide-sm"}`}
                        aria-label="Wishlist"
                        title="Wishlist"
                        onClick={() => {

                            if (!userId) {

                                navigate("/login");

                                return;
                            }

                            navigate("/wishlist");

                        }}
                    >
                        <FiHeart size={18} />
                    </button>

                    <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Cart, ${cartCount} items`}
                        title="Cart"
                        onClick={() => {

                            if (!userId) {

                                navigate("/login");

                                return;
                            }

                            setShowCart(true);

                            window.scrollTo({ top: 0, behavior: "smooth" });

                        }}
                    >
                        <FiShoppingBag size={18} />

                        {cartCount > 0 && (
                            // key restarts the "pop" animation whenever the count changes
                            <span key={cartCount} className="badge">
                                {cartCount}
                            </span>
                        )}
                    </button>

                    {!userId ? (

                        <>
                            <button
                                type="button"
                                className="btn btn--ghost btn--sm nav__hide-sm"
                                onClick={() => navigate("/login")}
                            >
                                Sign in
                            </button>

                            <button
                                type="button"
                                className="btn btn--light btn--sm"
                                onClick={() => navigate("/register")}
                            >
                                Join
                            </button>
                        </>

                    ) : (

                        <div ref={profileRef} style={{ position: "relative" }}>

                            <button
                                type="button"
                                className="avatar"
                                aria-label="Account menu"
                                aria-expanded={showProfile}
                                onClick={() =>
                                    setShowProfile(!showProfile)
                                }
                            >
                                {name?.charAt(0).toUpperCase() || <FiUser />}
                            </button>

                            {showProfile && (

                                <div className="menu" role="menu">

                                    <div className="menu__head">
                                        <span className="avatar">
                                            {name?.charAt(0).toUpperCase()}
                                        </span>
                                        <div style={{ minWidth: 0 }}>
                                            <div className="menu__name">{name}</div>
                                            <div className="menu__email">{email}</div>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="menu__item"
                                        onClick={() => goTo("/profile")}
                                    >
                                        <FiUser size={17} /> My profile
                                    </button>

                                    <button
                                        type="button"
                                        className="menu__item"
                                        onClick={() => goTo("/orders")}
                                    >
                                        <FiPackage size={17} /> My orders
                                    </button>

                                    <button
                                        type="button"
                                        className="menu__item"
                                        onClick={() => goTo("/wishlist")}
                                    >
                                        <FiHeart size={17} /> Wishlist
                                    </button>

                                    {isAdmin && (
                                        <button
                                            type="button"
                                            className="menu__item"
                                            onClick={() => goTo("/admin")}
                                        >
                                            <FiSettings size={17} /> Admin panel
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        className="menu__item menu__item--danger"
                                        onClick={logout}
                                    >
                                        <FiLogOut size={17} /> Sign out
                                    </button>

                                </div>

                            )}

                        </div>

                    )}

                </div>

            </div>

        </nav>
    );
}

export default Navbar;
