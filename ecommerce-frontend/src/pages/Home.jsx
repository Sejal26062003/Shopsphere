import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
    FiArrowRight,
    FiTruck,
    FiShield,
    FiClock,
    FiSmartphone,
    FiStar,
    FiSearch,
    FiCheck
} from "react-icons/fi";

import api from "../services/axiosConfig";
import { getImageSrc } from "../utils/image";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ProductCard from "../components/ProductCard";
import Cart from "../components/Cart";
import CheckoutModal from "../components/CheckoutModal";
import Toast from "../components/Toast";
import Price from "../components/Price";
import SeasonBanner from "../components/SeasonBanner";
import Snowfall from "../components/Snowfall";
import { getPaymentConfig, payOnline } from "../services/payments";
import { useSale } from "../services/sale";
import { cartTotals } from "../utils/price";

const MARQUEE = [
    "New arrivals every week",
    "UPI & Cash on Delivery",
    "Delivered in 5–7 days",
    "Cancel within 30 minutes",
    "Electronics · Fashion · Books",
    "Skincare & Makeup"
];

const MARQUEE_ICONS = [FiStar, FiSmartphone, FiTruck, FiClock, FiShield];

function Home() {

    const [products, setProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [heroProducts, setHeroProducts] = useState([]);
    const [cartItems, setCartItems] = useState([]);
    const [wishlistIds, setWishlistIds] = useState([]);
    const [showCart, setShowCart] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [resultsFor, setResultsFor] = useState("");
    const [searchFailed, setSearchFailed] = useState(false);

    const [checkoutOpen, setCheckoutOpen] = useState(false);
    const [checkoutAddress, setCheckoutAddress] = useState("");
    const [checkoutPhone, setCheckoutPhone] = useState("");
    const [placingOrder, setPlacingOrder] = useState(false);
    const [placedOrder, setPlacedOrder] = useState(null);
    const [paymentConfig, setPaymentConfig] = useState(null);

    const [categories, setCategories] = useState([]);

    const navigate = useNavigate();
    const location = useLocation();
    const productsRef = useRef(null);
    const sale = useSale();

    const userId = localStorage.getItem("userId");

    // =========================
    // CATEGORY LIST
    // =========================

    const categoryList = [
        "All",
        "Electronics",
        "Fashion",
        "Books",
        "Skincare",
        "Makeup"
    ];

    const [selectedCategory, setSelectedCategory] = useState("All");

    // =========================
    // TOAST
    // =========================

    const [toast, setToast] = useState({
        show: false,
        message: "",
        type: "success"
    });

    const toastTimer = useRef(null);

    const showToast = (message, type = "success") => {

        clearTimeout(toastTimer.current);

        // Hide first so a new toast restarts its animation
        setToast({ show: false, message: "", type });

        requestAnimationFrame(() =>
            setToast({
                show: true,
                message,
                type
            })
        );

        toastTimer.current = setTimeout(() => {

            setToast({
                show: false,
                message: "",
                type: "success"
            });

        }, 2500);
    };

    // =========================
    // LOAD CATEGORIES
    // =========================

    const loadCategories = async () => {

        try {

            const response = await api.get("/categories");

            setCategories(response.data);

        } catch (error) {

            console.error(
                "Failed to load categories:",
                error
            );
        }
    };

    // =========================
    // LOAD PRODUCTS
    // =========================

    const loadProducts = async () => {

        setLoadingProducts(true);

        try {

            let response;

            if (selectedCategory === "All") {

                response = await api.get(
                    "/products?page=0&size=8"
                );

            } else {

                const selectedCategoryObject =
                    categories.find(
                        (category) =>
                            category.name ===
                            selectedCategory
                    );

                if (!selectedCategoryObject) {

                    console.error(
                        "Category not found:",
                        selectedCategory
                    );

                    setProducts([]);

                    return;
                }

                response = await api.get(
                    `/products/category/${selectedCategoryObject.id}?page=0&size=8`
                );
            }

            const list = response.data.content || [];

            setProducts(list);

            // The hero collage shows the first products of the shop
            if (selectedCategory === "All") {
                setHeroProducts((current) =>
                    current.length ? current : list.filter((p) => p.imageUrl).slice(0, 3)
                );
            }

        } catch (error) {

            console.error(
                "Failed to load products:",
                error
            );

        } finally {

            setLoadingProducts(false);
        }
    };

    // =========================
    // LOAD CART
    // =========================

    const loadCart = async () => {

        if (!userId) return;

        try {

            const response = await api.get(
                `/cart/user/${userId}`
            );

            setCartItems(response.data);

        } catch (error) {

            console.error(
                "Failed to load cart:",
                error
            );
        }
    };

    // =========================
    // LOAD WISHLIST
    // =========================

    const loadWishlist = async () => {

        if (!userId) return;

        try {

            const response = await api.get(
                `/wishlist/user/${userId}`
            );

            setWishlistIds(
                response.data.map(
                    (item) =>
                        item.product.id
                )
            );

        } catch (error) {

            console.error(
                "Failed to load wishlist:",
                error
            );
        }
    };

    // =========================
    // ADD / REMOVE WISHLIST
    // =========================

    const addToWishlist = async (productId) => {

        if (!userId) {

            navigate("/login");

            return;
        }

        try {

            if (wishlistIds.includes(productId)) {

                await api.delete(
                    `/wishlist/user/${userId}/product/${productId}`
                );

                showToast("Removed from your wishlist");

            } else {

                await api.post(
                    "/wishlist",
                    {
                        product: {
                            id: productId
                        }
                    }
                );

                showToast("Saved to your wishlist");
            }

            await loadWishlist();

        } catch (error) {

            console.error(
                "Wishlist error:",
                error
            );

            showToast(
                "Wishlist update failed",
                "error"
            );
        }
    };

    const removeFromWishlist = async (productId) => {

        if (!userId) {

            navigate("/login");

            return;
        }

        try {

            await api.delete(
                `/wishlist/user/${userId}/product/${productId}`
            );

            await loadWishlist();

            showToast("Removed from your wishlist");

        } catch (error) {

            console.error(
                "Failed to remove from wishlist:",
                error
            );

            showToast(
                "Failed to remove from wishlist",
                "error"
            );
        }
    };

    // =========================
    // CART ACTIONS
    // =========================

    const addToCart = async (productId) => {

        if (!userId) {

            navigate("/login");

            return;
        }

        try {

            await api.post(
                "/cart",
                {
                    product: {
                        id: productId
                    },
                    quantity: 1
                }
            );

            await loadCart();

            showToast("Added to your cart");

        } catch (error) {

            console.error(
                "Failed to add product to cart:",
                error
            );

            showToast(
                error.response?.data?.message || "Unable to add product",
                "error"
            );
        }
    };

    const removeFromCart = async (cartId) => {

        try {

            await api.delete(
                `/cart/${cartId}`
            );

            await loadCart();

            showToast("Removed from your cart");

        } catch (error) {

            console.error(
                "Failed to remove cart item:",
                error
            );

            showToast(
                "Failed to remove item",
                "error"
            );
        }
    };

    const updateCartQuantity = async (
        cartId,
        newQuantity
    ) => {

        if (newQuantity < 1) {

            return;
        }

        try {

            await api.put(
                `/cart/${cartId}?quantity=${newQuantity}`
            );

            await loadCart();

        } catch (error) {

            console.error(
                "Failed to update cart quantity:",
                error
            );

            showToast(
                error.response?.data?.message || "Failed to update quantity",
                "error"
            );
        }
    };

    // =========================
    // CHECKOUT
    // =========================

    const proceedToCheckout = async () => {

        if (!userId) {

            navigate("/login");

            return;
        }

        if (cartItems.length === 0) {

            return;
        }

        setPlacedOrder(null);

        try {

            const response = await api.get(
                `/users/${userId}`
            );

            setCheckoutAddress(
                response.data.address || ""
            );

            setCheckoutPhone(
                response.data.phone || ""
            );

        } catch (error) {

            console.error(
                "Failed to load user details:",
                error
            );

            setCheckoutAddress("");
            setCheckoutPhone("");
        }

        // Is online payment (Razorpay) switched on?
        setPaymentConfig(await getPaymentConfig());

        setCheckoutOpen(true);
    };

    const loadUpiInfo = async () => {

        const response = await api.get(
            `/orders/payment-info/${userId}`
        );

        return response.data;
    };

    const placeOrder = async (
        address,
        phone,
        paymentMethod,
        paymentRef
    ) => {

        setPlacingOrder(true);

        try {

            await api.put(
                `/users/${userId}/address`,
                { address, phone }
            );

            let order;

            if (paymentMethod === "ONLINE") {

                // Razorpay window; resolves once the server has verified
                // the payment and created the order
                order = await payOnline({ address, phone });

            } else {

                const response = await api.post(
                    "/orders",
                    {
                        shippingAddress: address,
                        contactPhone: phone,
                        paymentMethod: paymentMethod || "COD",
                        paymentRef: paymentRef || null
                    }
                );

                order = response.data;
            }

            setPlacedOrder(order);
            setCheckoutAddress(address);
            setCheckoutPhone(phone);

            await loadCart();

            showToast(paymentMethod === "ONLINE" ? "Payment received, order placed" : "Order placed successfully");

        } catch (error) {

            if (!error.cancelled) {
                console.error("Failed to place order:", error);
            }

            showToast(
                error.response?.data?.message
                    || error.message
                    || "Failed to place order",
                "error"
            );

            // The cart may have changed (e.g. sold-out refund)
            loadCart();

        } finally {

            setPlacingOrder(false);
        }
    };

    // =========================
    // INITIAL DATA LOAD
    // =========================

    useEffect(() => {

        loadCategories();

        if (userId) {

            loadCart();

            loadWishlist();
        }

        // "Buy now" on the product page sends the user here with the cart open
        if (location.state?.openCart && userId) {
            setShowCart(true);
            navigate(location.pathname, { replace: true, state: null });
        }

    }, []);

    useEffect(() => {

        if (selectedCategory === "All") {

            loadProducts();

            return;
        }

        if (categories.length > 0) {

            loadProducts();
        }

    }, [
        selectedCategory,
        categories
    ]);

    // =========================
    // SEARCH PRODUCTS
    // =========================

    useEffect(() => {

        const query = searchText.trim();

        // Set when the user types again: an older, slower answer must not
        // replace the results of the newer search
        let outdated = false;

        const searchProducts = async () => {

            if (!query) {
                setSearchResults([]);
                setResultsFor("");
                return;
            }

            try {

                const response = await api.get(
                    `/products/search?keyword=${encodeURIComponent(searchText)}`
                );

                if (outdated) return;

                setSearchResults(response.data);
                setSearchFailed(false);

            } catch (error) {

                if (outdated) return;

                console.error("Search failed:", error);

                setSearchResults([]);
                setSearchFailed(true);
            }

            setResultsFor(query);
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
    // HELPERS
    // =========================

    const scrollToProducts = () =>
        productsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    const searching = Boolean(searchText.trim());

    // Still waiting for the results of what's in the search box
    const searchLoading = searching && resultsFor !== searchText.trim();

    const displayedProducts = searching ? searchResults : products;

    const categoryCount = categories.length || categoryList.length - 1;

    const sectionTitle = searching
        ? <>Results for <em>“{searchText.trim()}”</em></>
        : selectedCategory === "All"
            ? <>Featured <em>this week</em></>
            : <><em>{selectedCategory}</em> picks</>;

    // =========================
    // UI
    // =========================

    return (

        <div className="page">

            <Navbar
                userId={userId}
                cartCount={cartItems.length}
                setShowCart={setShowCart}
                searchText={searchText}
                setSearchText={setSearchText}
            />

            <Toast toast={toast} />

            <main>

                {showCart ? (

                    /* =========================
                       CART
                    ========================= */

                    <section className="section" style={{ paddingTop: 32 }}>
                        <div className="container">
                            <Cart
                                cartItems={cartItems}
                                removeFromCart={removeFromCart}
                                updateCartQuantity={updateCartQuantity}
                                setShowCart={setShowCart}
                                onCheckout={proceedToCheckout}
                            />
                        </div>
                    </section>

                ) : (

                    <>
                        {/* =========================
                            HERO
                        ========================= */}

                        {!searching && sale && (
                            <>
                                <Snowfall />
                                <SeasonBanner sale={sale} onShop={scrollToProducts} />
                            </>
                        )}

                        {!searching && (

                            <section className="hero">
                                <div className="container hero__grid">

                                    <div className="hero__copy">
                                        <span className="eyebrow">
                                            The {new Date().toLocaleString("en-IN", { month: "long" })} edit
                                        </span>

                                        <h1 className="display hero__title">
                                            <span className="line"><span style={{ "--i": 0 }}>Things worth</span></span>
                                            <span className="line"><span style={{ "--i": 1 }}><em>keeping,</em> chosen</span></span>
                                            <span className="line"><span style={{ "--i": 2 }}>with care.</span></span>
                                        </h1>

                                        <p className="hero__lead">
                                            Electronics, fashion, books, skincare and
                                            makeup in one considered store, at your
                                            door within a week.
                                        </p>

                                        <div className="hero__cta">
                                            <button
                                                type="button"
                                                className="btn btn--primary btn--lg"
                                                onClick={scrollToProducts}
                                            >
                                                Shop the collection
                                                <FiArrowRight className="arrow" size={18} />
                                            </button>

                                            <button
                                                type="button"
                                                className="btn btn--ghost btn--lg"
                                                onClick={() =>
                                                    navigate(userId ? "/wishlist" : "/register")
                                                }
                                            >
                                                {userId ? "Your wishlist" : "Create an account"}
                                            </button>
                                        </div>

                                        <div className="hero__stats">
                                            <div>
                                                <div className="stat__value">{categoryCount}</div>
                                                <div className="stat__label">Categories</div>
                                            </div>
                                            <div>
                                                <div className="stat__value">5–7</div>
                                                <div className="stat__label">Days to your door</div>
                                            </div>
                                            <div>
                                                <div className="stat__value">30<span style={{ fontSize: 20 }}> min</span></div>
                                                <div className="stat__label">Free cancellation</div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Floating collage of real products */}

                                    <div className="collage" aria-hidden={heroProducts.length === 0}>
                                        <span className="collage__orb collage__orb--a" />
                                        <span className="collage__orb collage__orb--b" />

                                        {[0, 1, 2].map((slot) => {

                                            const product = heroProducts[slot];

                                            return (
                                                <div
                                                    key={slot}
                                                    className={`collage__card collage__card--${slot}`}
                                                    style={{ "--i": slot }}
                                                    onClick={() =>
                                                        product && navigate(`/product/${product.id}`)
                                                    }
                                                >
                                                    {product ? (
                                                        <>
                                                            <img
                                                                src={getImageSrc(product.imageUrl, {
                                                                    width: slot === 0 ? 700 : 500,
                                                                    height: slot === 0 ? 800 : 500
                                                                })}
                                                                alt={product.name}
                                                            />
                                                            <div className="collage__label">
                                                                <span>{product.name}</span>
                                                                <Price product={product} />
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div className="collage__placeholder" />
                                                    )}
                                                </div>
                                            );
                                        })}

                                        <div className="collage__chip">
                                            <span className="collage__chip-icon">
                                                <FiCheck size={18} />
                                            </span>
                                            <span>
                                                Secure checkout
                                                <small>UPI or Cash on Delivery</small>
                                            </span>
                                        </div>
                                    </div>

                                </div>
                            </section>

                        )}

                        {/* =========================
                            MARQUEE
                        ========================= */}

                        {!searching && (
                            <div className="marquee" aria-hidden="true" data-reveal="scale">
                                <div className="marquee__track">
                                    {[...MARQUEE, ...MARQUEE].map((text, index) => {
                                        const Icon = MARQUEE_ICONS[index % MARQUEE_ICONS.length];
                                        return (
                                            <span className="marquee__item" key={index}>
                                                <Icon size={16} />
                                                {text}
                                            </span>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* =========================
                            PRODUCTS
                        ========================= */}

                        <section className="section" ref={productsRef} style={{ scrollMarginTop: 60 }}>
                            <div className="container">

                                <div className="section__head">
                                    <div data-reveal="up">
                                        <span className="eyebrow">
                                            {searching ? "Search" : "The collection"}
                                        </span>
                                        <h2 className="display section__title" data-reveal="clip" style={{ "--i": 1 }}>
                                            {sectionTitle}
                                        </h2>
                                        <p className="section__sub">
                                            {searchLoading
                                                ? "Searching…"
                                                : searching
                                                ? `${displayedProducts.length} product${displayedProducts.length === 1 ? "" : "s"} found`
                                                : selectedCategory === "All"
                                                    ? "A rotating selection from every corner of the store."
                                                    : `The best of ${selectedCategory.toLowerCase()} right now.`}
                                        </p>
                                    </div>

                                    {!searching && (
                                        <div className="chips" role="tablist" aria-label="Categories" data-reveal="left" style={{ "--i": 2 }}>
                                            {categoryList.map((category) => (
                                                <button
                                                    type="button"
                                                    key={category}
                                                    role="tab"
                                                    aria-selected={selectedCategory === category}
                                                    className={`chip ${selectedCategory === category ? "chip--active" : ""}`}
                                                    onClick={() => setSelectedCategory(category)}
                                                >
                                                    {category}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {searchLoading ? (

                                    <div className="search-wait" role="status">
                                        <span className="spinner search-wait__spinner" aria-hidden="true" />
                                        <span>Searching for “{searchText.trim()}”…</span>
                                    </div>

                                ) : loadingProducts && !searching ? (

                                    <div className="grid">
                                        {Array.from({ length: 8 }, (_, index) => (
                                            <div key={index}>
                                                <div className="skeleton skeleton--media" />
                                                <div className="skeleton skeleton--line" style={{ width: "70%" }} />
                                                <div className="skeleton skeleton--line" style={{ width: "40%" }} />
                                            </div>
                                        ))}
                                    </div>

                                ) : displayedProducts.length > 0 ? (

                                    // key re-runs the staggered entrance when the list changes
                                    <div className="grid" key={`${selectedCategory}-${searchText}`}>
                                        {displayedProducts.map((product, index) => (
                                            <ProductCard
                                                key={product.id}
                                                index={index}
                                                id={product.id}
                                                name={product.name}
                                                price={product.price}
                                                salePrice={product.salePrice}
                                                imageUrl={product.imageUrl}
                                                description={product.description}
                                                category={product.category?.name}
                                                rating={product.rating}
                                                reviewAverage={product.reviewAverage}
                                                reviewCount={product.reviewCount}
                                                stock={product.stock}
                                                galleryImages={product.galleryImages}
                                                addToCart={addToCart}
                                                addToWishlist={addToWishlist}
                                                removeFromWishlist={removeFromWishlist}
                                                isWishlisted={wishlistIds.includes(product.id)}
                                                onClick={() => navigate(`/product/${product.id}`)}
                                            />
                                        ))}
                                    </div>

                                ) : (

                                    <div className="empty">
                                        <span className="empty__icon">
                                            <FiSearch size={30} />
                                        </span>
                                        <h3 className="display empty__title">
                                            {searching && searchFailed ? "Search didn’t work" : "Nothing here yet"}
                                        </h3>
                                        <p className="muted">
                                            {searching && searchFailed
                                                ? "Check your internet connection and try again."
                                                : searching
                                                ? "Try a different word, or browse the categories."
                                                : "This category has no products at the moment."}
                                        </p>
                                        <button
                                            type="button"
                                            className="btn btn--ghost"
                                            onClick={() => {
                                                setSearchText("");
                                                setSelectedCategory("All");
                                            }}
                                        >
                                            Show everything
                                        </button>
                                    </div>

                                )}

                            </div>
                        </section>
                    </>
                )}

            </main>

            <CheckoutModal
                key={checkoutOpen ? "open" : "closed"}
                open={checkoutOpen}
                items={cartItems}
                totalAmount={cartTotals(cartItems).total}
                savedAddress={checkoutAddress}
                savedPhone={checkoutPhone}
                placing={placingOrder}
                placedOrder={placedOrder}
                onClose={() =>
                    setCheckoutOpen(false)
                }
                onPlaceOrder={placeOrder}
                loadUpiInfo={loadUpiInfo}
                onlineEnabled={Boolean(paymentConfig?.enabled)}
                paymentMode={paymentConfig?.mode}
            />

            <Footer />

        </div>
    );
}

export default Home;
