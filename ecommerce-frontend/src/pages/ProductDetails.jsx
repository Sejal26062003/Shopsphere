import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    FiArrowLeft,
    FiMinus,
    FiPlus,
    FiShoppingBag,
    FiZap,
    FiTruck,
    FiShield,
    FiClock,
    FiImage
} from "react-icons/fi";

import api from "../services/api";
import { trackProductView } from "../services/tracking";
import { getProductImages } from "../utils/image";
import Navbar from "../components/Navbar";
import ProductGallery from "../components/ProductGallery";
import Footer from "../components/Footer";
import Toast from "../components/Toast";
import Stars from "../components/Stars";
import Reviews from "../components/Reviews";
import Price from "../components/Price";
import FestiveHat from "../components/FestiveHat";
import { useSale } from "../services/sale";

function ProductDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const sale = useSale();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [quantity, setQuantity] = useState(1);
    const [adding, setAdding] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [reviewSummary, setReviewSummary] = useState(null);

    const [message, setMessage] = useState({
        show: false,
        message: "",
        type: "success"
    });

    const messageTimer = useRef(null);

    const showMessage = (text, type) => {
        clearTimeout(messageTimer.current);
        setMessage({ show: true, message: text, type });
        messageTimer.current = setTimeout(
            () => setMessage({ show: false, message: "", type }),
            2500
        );
    };

    useEffect(() => {
        const loadProduct = async () => {
            try {
                setLoading(true);
                setQuantity(1);
                setReviewSummary(null);

                const response = await api.get(`/products/${id}`);

                setProduct(response.data);
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        loadProduct();
        trackProductView(id);
        window.scrollTo({ top: 0 });
    }, [id]);

    // Adds the chosen quantity to the cart. Returns true on success.
    const addToCart = async () => {
        if (!localStorage.getItem("token")) {
            navigate("/login");
            return false;
        }

        setAdding(true);

        try {
            // The server adds the item to the logged-in user's cart
            // (taken from the login token, not from this request) and
            // always adds one unit...
            const response = await api.post("/cart", {
                product: {
                    id: product.id
                },
                quantity: quantity
            });

            // ...so for more than one, set the final quantity afterwards
            if (quantity > 1 && response.data?.id) {
                const target = response.data.quantity + quantity - 1;
                await api.put(`/cart/${response.data.id}?quantity=${target}`);
            }

            showMessage(
                quantity > 1
                    ? `${quantity} items added to your cart`
                    : "Added to your cart",
                "success"
            );

            return true;
        } catch (error) {
            console.error(error);

            showMessage(
                error.response?.data?.message || "Failed to add product",
                "error"
            );

            return false;
        } finally {
            setAdding(false);
        }
    };

    const buyNow = async () => {
        if (await addToCart()) {
            navigate("/", { state: { openCart: true } });
        }
    };

    const navbar = (
        <Navbar
            cartCount={0}
            setShowCart={(open) => open && navigate("/", { state: { openCart: true } })}
            searchText={searchText}
            setSearchText={setSearchText}
        />
    );

    if (loading) {
        return (
            <div className="page">
                {navbar}
                <main className="container">
                    <div className="pd">
                        <div className="skeleton" style={{ aspectRatio: "1 / 1", borderRadius: "var(--r-xl)" }} />
                        <div>
                            <div className="skeleton skeleton--line" style={{ width: 120 }} />
                            <div className="skeleton" style={{ height: 70, marginTop: 24, width: "85%" }} />
                            <div className="skeleton skeleton--line" style={{ width: "40%", marginTop: 24 }} />
                            <div className="skeleton" style={{ height: 120, marginTop: 30 }} />
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    if (!product) {
        return (
            <div className="page">
                {navbar}
                <main className="container">
                    <div className="empty">
                        <span className="empty__icon"><FiImage size={30} /></span>
                        <h1 className="display empty__title">Product not found</h1>
                        <p className="muted">It may have been removed from the store.</p>
                        <button type="button" className="btn btn--primary" onClick={() => navigate("/")}>
                            Back to the shop
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    const soldOut = product.stock === 0;
    const lowStock = !soldOut && product.stock <= 5;

    // Live numbers from the reviews below, or the ones saved on the product
    const reviewCount = reviewSummary?.count ?? product.reviewCount ?? 0;
    const reviewAverage = reviewSummary?.average ?? product.reviewAverage;

    return (
        <div className="page">
            {navbar}

            <Toast toast={{ show: message.show, message: message.message, type: message.type }} />

            <main className="container">

                <button type="button" className="back" style={{ marginTop: 24 }} onClick={() => navigate(-1)}>
                    <FiArrowLeft size={16} /> Back
                </button>

                <div className="pd">

                    <div className="pd__media">
                        {sale && <FestiveHat theme={sale.theme} />}
                        <ProductGallery
                            key={product.id}
                            images={getProductImages(product)}
                            name={product.name}
                        />
                    </div>

                    <div className="pd__info">

                        <span className="eyebrow">{product.category?.name || "ShopSphere"}</span>

                        <h1 className="display pd__title">{product.name}</h1>

                        <div className="pd__rating">
                            {/* Real customer average once there are reviews;
                                until then the shop's starting rating */}
                            <Stars rating={reviewCount > 0 ? reviewAverage : product.rating} size={15} />
                            <span>{Number((reviewCount > 0 ? reviewAverage : product.rating) || 0).toFixed(1)}</span>
                            <a
                                href="#reviews"
                                className="link"
                                onClick={(e) => {
                                    e.preventDefault();
                                    document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });
                                }}
                            >
                                {reviewCount > 0
                                    ? `${reviewCount} review${reviewCount === 1 ? "" : "s"}`
                                    : "Be the first to review"}
                            </a>
                            <span style={{ color: "var(--faint)" }}>·</span>
                            <span>#{product.id}</span>
                        </div>

                        <div className="pd__price">
                            <Price product={product} />
                            {sale && product.salePrice != null && (
                                <span className="sale-chip">{sale.percent}% off · {sale.name}</span>
                            )}
                        </div>

                        <p className="pd__desc">{product.description}</p>

                        <div className="stock">
                            <div className="stock__top">
                                <span style={{
                                    color: soldOut
                                        ? "var(--danger)"
                                        : lowStock
                                            ? "var(--warning)"
                                            : "var(--success)"
                                }}>
                                    {soldOut
                                        ? "Sold out"
                                        : lowStock
                                            ? `Only ${product.stock} left, order soon`
                                            : "In stock"}
                                </span>
                                {!soldOut && (
                                    <span className="muted">{product.stock} available</span>
                                )}
                            </div>
                            <div className="stock__bar">
                                <div
                                    className="stock__fill"
                                    style={{
                                        width: `${Math.min(100, (product.stock / 20) * 100)}%`,
                                        background: soldOut
                                            ? "var(--danger)"
                                            : lowStock
                                                ? "var(--warning)"
                                                : "var(--success)"
                                    }}
                                />
                            </div>
                        </div>

                        <div className="pd__actions">
                            <div className="stepper stepper--lg" aria-label="Quantity">
                                <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    disabled={quantity <= 1 || soldOut}
                                    onClick={() => setQuantity(quantity - 1)}
                                >
                                    <FiMinus size={16} />
                                </button>
                                <span>{quantity}</span>
                                <button
                                    type="button"
                                    aria-label="Increase quantity"
                                    disabled={quantity >= product.stock || soldOut}
                                    onClick={() => setQuantity(quantity + 1)}
                                >
                                    <FiPlus size={16} />
                                </button>
                            </div>

                            <button
                                type="button"
                                className="btn btn--light btn--lg"
                                onClick={addToCart}
                                disabled={soldOut || adding}
                            >
                                {adding ? <span className="spinner" /> : <FiShoppingBag size={17} />}
                                {soldOut ? "Sold out" : "Add to cart"}
                            </button>

                            <button
                                type="button"
                                className="btn btn--primary btn--lg"
                                onClick={buyNow}
                                disabled={soldOut || adding}
                            >
                                <FiZap size={17} /> Buy now
                            </button>
                        </div>

                        <div className="pd__perks">
                            <div className="pd__perk">
                                <FiTruck size={20} />
                                <b>5–7 day delivery</b>
                                Shipped to your door
                            </div>
                            <div className="pd__perk">
                                <FiShield size={20} />
                                <b>UPI or COD</b>
                                Pay the way you like
                            </div>
                            <div className="pd__perk">
                                <FiClock size={20} />
                                <b>30-minute cancel</b>
                                Changed your mind? No problem
                            </div>
                        </div>

                    </div>
                </div>

                <Reviews
                    key={product.id}
                    productId={product.id}
                    onSummary={setReviewSummary}
                    notify={showMessage}
                />
            </main>

            <Footer />
        </div>
    );
}

export default ProductDetails;
