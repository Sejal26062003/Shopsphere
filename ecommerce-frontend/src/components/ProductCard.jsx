import { useState } from "react";
import { FiImage, FiPlus, FiCamera } from "react-icons/fi";

import WishlistButton from "./WishlistButton";
import Stars from "./Stars";
import Price from "./Price";
import { getImageSrc } from "../utils/image";

function ProductCard({
                         id,
                         name,
                         price,
                         salePrice,
                         imageUrl,
                         description,
                         category,
                         rating,
                         reviewAverage,
                         reviewCount,
                         stock,
                         galleryImages = [],
                         index = 0,
                         addToCart,
                         addToWishlist,
                         removeFromWishlist,
                         isWishlisted,
                         onClick
                     }) {

    const [imgFailed, setImgFailed] = useState(false);

    // Moves the soft spotlight to follow the cursor over the image
    const trackSpotlight = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
    };

    const lowStock = typeof stock === "number" && stock > 0 && stock <= 5;
    const soldOut = stock === 0;

    // Real customer average once there are reviews, else the starting rating
    const stars = reviewCount > 0 ? reviewAverage : rating;

    // Second photo appears on hover, like most fashion stores
    const altImage = (galleryImages || []).find((url) => url && url !== imageUrl);
    const photoCount = 1 + (galleryImages || []).filter((url) => url && url !== imageUrl).length;

    return (
        <article
            className="pcard"
            data-reveal="up"
            // Stagger by column, so every new row animates in the same rhythm
            style={{ "--i": index % 4 }}
            onClick={onClick}
            onKeyDown={(e) => {
                if (e.key === "Enter") onClick?.();
            }}
            tabIndex={0}
            aria-label={name}
        >
            <div className="pcard__media" onMouseMove={trackSpotlight}>

                {imageUrl && !imgFailed ? (
                    <>
                        <img
                            className="pcard__img"
                            src={getImageSrc(imageUrl, { width: 500, height: 625 })}
                            alt={name}
                            loading="lazy"
                            decoding="async"
                            onError={() => setImgFailed(true)}
                        />
                        {altImage && (
                            <img
                                className="pcard__img pcard__img--alt"
                                src={getImageSrc(altImage, { width: 500, height: 625 })}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                onError={(e) => e.currentTarget.remove()}
                            />
                        )}
                    </>
                ) : (
                    <div className="pcard__fallback">
                        <FiImage size={36} />
                    </div>
                )}

                {category && <span className="pcard__tag">{category}</span>}

                {photoCount > 1 && (
                    <span className="pcard__photos" aria-label={`${photoCount} photos`}>
                        <FiCamera size={12} /> {photoCount}
                    </span>
                )}

                {(lowStock || soldOut) && (
                    <span className="pcard__tag pcard__tag--warn">
                        {soldOut ? "Sold out" : `Only ${stock} left`}
                    </span>
                )}

                <div
                    className="pcard__wish"
                    onClick={(e) => e.stopPropagation()}
                >
                    <WishlistButton
                        productId={id}
                        addToWishlist={addToWishlist}
                        isWishlisted={isWishlisted}
                        removeFromWishlist={removeFromWishlist}
                    />
                </div>

                {!soldOut && (
                    <div className="pcard__quick">
                        <button
                            type="button"
                            className="btn btn--light btn--block"
                            // Phones show only the + icon, so name the product for screen readers
                            aria-label={`Add to cart: ${name}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                addToCart(id);
                            }}
                        >
                            <FiPlus size={16} />
                            Add to cart
                        </button>
                    </div>
                )}
            </div>

            <div className="pcard__body">
                <div className="pcard__row">
                    <h3 className="pcard__name">{name}</h3>
                    <Price className="pcard__price" product={{ price, salePrice }} />
                </div>

                {description && (
                    <p className="pcard__desc">{description}</p>
                )}

                {stars != null && (
                    <div className="pcard__meta">
                        <Stars rating={stars} />
                        <span>{Number(stars).toFixed(1)}{reviewCount > 0 && ` (${reviewCount})`}</span>
                    </div>
                )}
            </div>
        </article>
    );
}

export default ProductCard;
