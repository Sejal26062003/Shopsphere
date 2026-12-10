import { useRef, useState } from "react";
import { FiChevronLeft, FiChevronRight, FiImage } from "react-icons/fi";

import { getImageSrc } from "../utils/image";

const SWIPE_THRESHOLD = 50; // px a finger must travel to change photo

// Product photo slider: arrows, thumbnails, keyboard (← →),
// touch swipe and hover zoom on the current photo.
function ProductGallery({ images, name }) {

    const [index, setIndex] = useState(0);
    const [failed, setFailed] = useState({});

    const trackRef = useRef(null);
    const swipe = useRef(null);

    const count = images.length;
    const hasMany = count > 1;

    // (The parent gives each product its own `key`, so a new product
    // starts fresh at its first photo.)

    const goTo = (next) => {
        const wrapped = (next + count) % count;
        setIndex(wrapped);

        const track = trackRef.current;
        if (track) {
            track.style.transition = "";
            track.style.transform = `translateX(-${wrapped * 100}%)`;
        }
    };

    // ---- touch swipe (mouse users get arrows, thumbnails and zoom) ----

    const onPointerDown = (e) => {
        if (!hasMany || e.pointerType === "mouse") return;
        swipe.current = { startX: e.clientX, dx: 0 };
        trackRef.current.style.transition = "none";
    };

    const onPointerMove = (e) => {
        if (!swipe.current) return;
        swipe.current.dx = e.clientX - swipe.current.startX;
        trackRef.current.style.transform =
            `translateX(calc(-${index * 100}% + ${swipe.current.dx}px))`;
    };

    const onPointerEnd = () => {
        if (!swipe.current) return;
        const { dx } = swipe.current;
        swipe.current = null;

        if (Math.abs(dx) > SWIPE_THRESHOLD) {
            goTo(dx < 0 ? index + 1 : index - 1);
        } else {
            goTo(index);
        }
    };

    // ---- hover zoom follows the cursor ----

    const zoomFollow = (e) => {
        if (e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        e.currentTarget.style.setProperty("--zx", `${x}%`);
        e.currentTarget.style.setProperty("--zy", `${y}%`);
    };

    if (count === 0) {
        return (
            <div className="gallery">
                <div className="gallery__stage">
                    <div className="pcard__fallback"><FiImage size={48} /></div>
                </div>
            </div>
        );
    }

    return (
        <div
            className="gallery"
            tabIndex={hasMany ? 0 : undefined}
            aria-roledescription="carousel"
            aria-label={`${name} photos`}
            onKeyDown={(e) => {
                if (!hasMany) return;
                if (e.key === "ArrowRight") goTo(index + 1);
                if (e.key === "ArrowLeft") goTo(index - 1);
            }}
        >
            <div
                className="gallery__stage"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
            >
                <div
                    ref={trackRef}
                    className="gallery__track"
                    style={{ transform: `translateX(-${index * 100}%)` }}
                >
                    {images.map((src, i) => (
                        <div
                            key={src}
                            className={`gallery__slide ${i === index ? "is-active" : ""}`}
                            aria-hidden={i !== index}
                            onPointerMove={zoomFollow}
                        >
                            {failed[src] ? (
                                <div className="pcard__fallback"><FiImage size={48} /></div>
                            ) : (
                                <img
                                    src={getImageSrc(src, { width: 1000, height: 1000 })}
                                    alt={`${name}, photo ${i + 1} of ${count}`}
                                    loading={i === 0 ? "eager" : "lazy"}
                                    draggable={false}
                                    onError={() => setFailed((f) => ({ ...f, [src]: true }))}
                                />
                            )}
                        </div>
                    ))}
                </div>

                {hasMany && (
                    <>
                        <button
                            type="button"
                            className="gallery__arrow gallery__arrow--prev"
                            aria-label="Previous photo"
                            onClick={() => goTo(index - 1)}
                        >
                            <FiChevronLeft size={20} />
                        </button>
                        <button
                            type="button"
                            className="gallery__arrow gallery__arrow--next"
                            aria-label="Next photo"
                            onClick={() => goTo(index + 1)}
                        >
                            <FiChevronRight size={20} />
                        </button>

                        <span className="gallery__count" aria-live="polite">
                            {String(index + 1).padStart(2, "0")}
                            <span> / {String(count).padStart(2, "0")}</span>
                        </span>
                    </>
                )}
            </div>

            {hasMany && (
                <div className="gallery__thumbs" role="tablist" aria-label="Choose photo">
                    {images.map((src, i) => (
                        <button
                            type="button"
                            key={src}
                            role="tab"
                            aria-selected={i === index}
                            aria-label={`Photo ${i + 1}`}
                            className={`gallery__thumb ${i === index ? "is-active" : ""}`}
                            onClick={() => goTo(i)}
                        >
                            {failed[src] ? (
                                <FiImage size={18} />
                            ) : (
                                <img
                                    src={getImageSrc(src, { width: 160, height: 160 })}
                                    alt=""
                                    loading="lazy"
                                    draggable={false}
                                />
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default ProductGallery;
