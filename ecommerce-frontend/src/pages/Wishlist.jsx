import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiHeart, FiShoppingBag, FiTrash2, FiImage } from "react-icons/fi";

import api from "../services/axiosConfig";
import { getImageSrc } from "../utils/image";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Toast from "../components/Toast";

function Wishlist() {

    const navigate = useNavigate();

    const userId = localStorage.getItem("userId");

    const [wishlist, setWishlist] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchText, setSearchText] = useState("");
    const [toast, setToast] = useState({ show: false, message: "", type: "success" });

    const toastTimer = useRef(null);

    const showToast = (message, type = "success") => {
        clearTimeout(toastTimer.current);
        setToast({ show: true, message, type });
        toastTimer.current = setTimeout(
            () => setToast({ show: false, message: "", type }),
            2500
        );
    };

    const loadWishlist = async () => {
        try {
            const response = await api.get(
                `/wishlist/user/${userId}`
            );

            setWishlist(response.data);

        } catch (error) {
            console.log(error);
        } finally {
            setLoading(false);
        }
    };

    const removeWishlist = async (id) => {

        try {

            await api.delete(
                `/wishlist/${id}`
            );

            await loadWishlist();

            showToast("Removed from your wishlist");

        } catch (error) {
            console.log(error);
            showToast("Could not remove item", "error");
        }
    };

    const moveToCart = async (item) => {

        try {

            await api.post("/cart", { product: { id: item.product.id } });
            await api.delete(`/wishlist/${item.id}`);
            await loadWishlist();

            showToast("Moved to your cart");

        } catch (error) {
            console.log(error);
            showToast(error.response?.data?.message || "Could not move to cart", "error");
        }
    };

    useEffect(() => {

        if (!userId) {
            navigate("/login");
            return;
        }

        loadWishlist();

    }, []);

    return (

        <div className="page">

            <Navbar
                cartCount={0}
                setShowCart={(open) => open && navigate("/", { state: { openCart: true } })}
                searchText={searchText}
                setSearchText={setSearchText}
            />

            <Toast toast={toast} />

            <main className="section" style={{ paddingTop: 32 }}>
                <div className="container">

                    <button type="button" className="back" onClick={() => navigate("/")}>
                        <FiArrowLeft size={16} /> Continue shopping
                    </button>

                    <div className="section__head" style={{ marginTop: 18 }}>
                        <div>
                            <span className="eyebrow">Saved for later</span>
                            <h1 className="display section__title">
                                Your <em>wishlist</em>
                            </h1>
                            {!loading && wishlist.length > 0 && (
                                <p className="section__sub">
                                    {wishlist.length} saved item{wishlist.length === 1 ? "" : "s"}
                                </p>
                            )}
                        </div>
                    </div>

                    {loading ? (

                        <div className="grid">
                            {Array.from({ length: 4 }, (_, index) => (
                                <div key={index}>
                                    <div className="skeleton skeleton--media" />
                                    <div className="skeleton skeleton--line" style={{ width: "70%" }} />
                                </div>
                            ))}
                        </div>

                    ) : wishlist.length === 0 ? (

                        <div className="empty">
                            <span className="empty__icon"><FiHeart size={30} /></span>
                            <h2 className="display empty__title">Nothing saved yet</h2>
                            <p className="muted">Tap the heart on any product to keep it here.</p>
                            <button type="button" className="btn btn--primary" onClick={() => navigate("/")}>
                                Discover products
                            </button>
                        </div>

                    ) : (

                        <div className="grid">

                            {wishlist.map((item, index) => (

                                <article key={item.id} className="pcard wcard" style={{ "--i": index }}>

                                    <div
                                        className="pcard__media"
                                        onClick={() => navigate(`/product/${item.product.id}`)}
                                    >
                                        {item.product.imageUrl ? (
                                            <img
                                                className="pcard__img"
                                                src={getImageSrc(item.product.imageUrl, {
                                                    width: 500,
                                                    height: 625
                                                })}
                                                alt={item.product.name}
                                                loading="lazy"
                                            />
                                        ) : (
                                            <div className="pcard__fallback"><FiImage size={36} /></div>
                                        )}
                                    </div>

                                    <div className="pcard__body">
                                        <div className="pcard__row">
                                            <h3 className="pcard__name">{item.product.name}</h3>
                                            <span className="pcard__price price">
                                                ₹{Number(item.product.price).toLocaleString("en-IN")}
                                            </span>
                                        </div>

                                        <p className="pcard__desc">{item.product.description}</p>

                                        <div className="wcard__actions">
                                            <button
                                                type="button"
                                                className="btn btn--light btn--sm"
                                                disabled={item.product.stock === 0}
                                                onClick={() => moveToCart(item)}
                                            >
                                                <FiShoppingBag size={14} />
                                                {item.product.stock === 0 ? "Sold out" : "Move to cart"}
                                            </button>

                                            <button
                                                type="button"
                                                className="icon-btn"
                                                style={{ width: 38, height: 38 }}
                                                aria-label="Remove from wishlist"
                                                onClick={() => removeWishlist(item.id)}
                                            >
                                                <FiTrash2 size={15} />
                                            </button>
                                        </div>
                                    </div>

                                </article>

                            ))}

                        </div>

                    )}

                </div>
            </main>

            <Footer />

        </div>

    );

}

export default Wishlist;
