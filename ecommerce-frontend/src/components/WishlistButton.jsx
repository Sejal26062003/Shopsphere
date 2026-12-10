import { useState } from "react";
import { FaHeart, FaRegHeart } from "react-icons/fa";

function WishlistButton({
                            productId,
                            isWishlisted,
                            addToWishlist,
                            removeFromWishlist
                        }) {

    // Shows the new state instantly while the request is in flight,
    // then follows the real value from the parent again.
    const [optimistic, setOptimistic] = useState(null);

    const liked = optimistic ?? isWishlisted;

    const handleClick = async (e) => {

        e.stopPropagation();

        setOptimistic(!liked);

        try {
            if (liked) {
                await removeFromWishlist(productId);
            } else {
                await addToWishlist(productId);
            }
        } finally {
            setOptimistic(null);
        }
    };

    return (

        <button
            type="button"
            onClick={handleClick}
            className={`heart ${liked ? "heart--on" : ""}`}
            aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={liked}
        >
            {liked ? <FaHeart size={16} /> : <FaRegHeart size={16} />}
        </button>

    );
}

export default WishlistButton;
