import { getImageSrc } from "../utils/image";

function WishlistCard({
                          item,
                          removeFromWishlist,
                          addToCart
                      }) {
    return (
        <div
            style={{
                width: "300px",
                background: "#1e293b",
                borderRadius: "18px",
                overflow: "hidden",
                boxShadow: "0 12px 25px rgba(0,0,0,0.35)",
                display: "flex",
                flexDirection: "column",
                border: "1px solid rgba(255,255,255,0.08)"
            }}
        >
            <img
                src={getImageSrc(item.product.imageUrl, {
                    width: 300,
                    height: 220
                })}
                alt={item.product.name}
                style={{
                    width: "100%",
                    height: "220px",
                    objectFit: "cover"
                }}
            />

            <div
                style={{
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px"
                }}
            >
                <h3
                    style={{
                        color: "white",
                        margin: 0
                    }}
                >
                    {item.product.name}
                </h3>

                <p
                    style={{
                        color: "#94a3b8",
                        margin: 0
                    }}
                >
                    {item.product.description}
                </p>

                <h2
                    style={{
                        color: "#38bdf8",
                        margin: 0
                    }}
                >
                    ₹{item.product.price}
                </h2>

                <button
                    onClick={() => addToCart(item.product.id)}
                    style={{
                        padding: "12px",
                        border: "none",
                        borderRadius: "10px",
                        background: "#2563eb",
                        color: "white",
                        cursor: "pointer",
                        fontWeight: "bold"
                    }}
                >
                    Add To Cart
                </button>

                <button
                    onClick={() => removeFromWishlist(item.id)}
                    style={{
                        padding: "12px",
                        border: "none",
                        borderRadius: "10px",
                        background: "#dc2626",
                        color: "white",
                        cursor: "pointer",
                        fontWeight: "bold"
                    }}
                >
                    Remove ❤️
                </button>
            </div>
        </div>
    );
}

export default WishlistCard;