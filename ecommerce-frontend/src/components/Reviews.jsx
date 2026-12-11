import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaStar } from "react-icons/fa";
import { FiCheckCircle, FiEdit2, FiMessageSquare, FiTrash2 } from "react-icons/fi";

import api from "../services/api";
import Stars from "./Stars";

const MAX_COMMENT = 1000; // same limit as the server
const PAGE_SIZE = 5;
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

const formatDate = (value) =>
    new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Five big stars to click. Real radio buttons underneath, so the
// keyboard arrows and screen readers work too.
function StarPicker({ value, onChange }) {

    const [hover, setHover] = useState(0);
    const shown = hover || value;

    return (
        <div className="star-picker">
            <div
                className="star-picker__stars"
                role="radiogroup"
                aria-label="Your rating"
                onMouseLeave={() => setHover(0)}
            >
                {[1, 2, 3, 4, 5].map((star) => (
                    <label
                        key={star}
                        className={`star-picker__star ${star <= shown ? "is-on" : ""}`}
                        onMouseEnter={() => setHover(star)}
                    >
                        <input
                            type="radio"
                            name="review-rating"
                            className="sr-only"
                            value={star}
                            checked={value === star}
                            onChange={() => onChange(star)}
                        />
                        <FaStar size={28} aria-hidden="true" />
                        <span className="sr-only">{star} star{star === 1 ? "" : "s"}</span>
                    </label>
                ))}
            </div>
            <span className="muted">{WORDS[shown] || "Tap a star"}</span>
        </div>
    );
}

/**
 * Ratings and reviews of one product: summary, "write a review" form and
 * the list. `onSummary({ average, count })` keeps the stars at the top of
 * the page in step. The server decides who may write or delete.
 */
function Reviews({ productId, onSummary, notify }) {

    const loggedIn = Boolean(localStorage.getItem("token"));
    const role = localStorage.getItem("role");
    const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";

    const [data, setData] = useState(null);      // summary + reviews shown so far
    const [failed, setFailed] = useState(false);
    const [page, setPage] = useState(0);
    const [loadingMore, setLoadingMore] = useState(false);
    const [version, setVersion] = useState(0);   // +1 = reload from the start

    const [mine, setMine] = useState(null);      // my existing review, if any
    const [editing, setEditing] = useState(false);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let current = true;

        api.get(`/reviews/product/${productId}`, { params: { page: 0, size: PAGE_SIZE } })
            .then((response) => {
                if (!current) return;
                setData(response.data);
                setPage(0);
                setFailed(false);
                onSummary?.({ average: response.data.average, count: response.data.count });
            })
            .catch(() => current && setFailed(true));

        if (loggedIn) {
            api.get(`/reviews/product/${productId}/mine`)
                .then((response) => current && setMine(response.data.review))
                .catch(() => {
                    // Not critical: the form simply starts empty
                });
        }

        return () => {
            current = false;
        };
    }, [productId, version, loggedIn, onSummary]);

    const loadMore = async () => {
        setLoadingMore(true);
        try {
            const { data: next } = await api.get(`/reviews/product/${productId}`, {
                params: { page: page + 1, size: PAGE_SIZE }
            });
            setData((old) => {
                // A review posted meanwhile can shift the pages: skip repeats
                const seen = new Set(old.reviews.map((r) => r.id));
                return { ...next, reviews: [...old.reviews, ...next.reviews.filter((r) => !seen.has(r.id))] };
            });
            setPage(page + 1);
        } catch {
            notify("Could not load more reviews", "error");
        } finally {
            setLoadingMore(false);
        }
    };

    const startEditing = () => {
        setRating(mine?.rating || 0);
        setComment(mine?.comment || "");
        setEditing(true);
    };

    const submit = async (e) => {
        e.preventDefault();

        if (!rating) {
            notify("Please choose 1 to 5 stars", "error");
            return;
        }

        setSaving(true);
        try {
            const { data: saved } = await api.post("/reviews", {
                productId: Number(productId),
                rating,
                comment
            });
            notify(mine ? "Your review was updated" : "Thank you for your review", "success");
            setMine(saved);
            setEditing(false);
            setVersion((v) => v + 1);
        } catch (error) {
            notify(error.response?.data?.message || "Could not save your review", "error");
        } finally {
            setSaving(false);
        }
    };

    const remove = async (review) => {
        const own = review.id === mine?.id;

        if (!window.confirm(own ? "Delete your review?" : `Remove the review by ${review.author}?`)) {
            return;
        }

        try {
            await api.delete(`/reviews/${review.id}`);
            notify("Review deleted", "success");
            if (own) {
                setMine(null);
                setRating(0);
                setComment("");
                setEditing(false);
            }
            setVersion((v) => v + 1);
        } catch (error) {
            notify(error.response?.data?.message || "Could not delete the review", "error");
        }
    };

    const showForm = loggedIn && (!mine || editing);

    return (
        <section className="reviews" id="reviews" aria-label="Customer reviews">

            <div className="reviews__head">
                <span className="eyebrow">What customers say</span>
                <h2 className="display reviews__title">Ratings &amp; <em>reviews</em></h2>
            </div>

            <div className="reviews__grid">

                {/* SUMMARY + FORM */}
                <div className="reviews__side">

                    {data && data.count > 0 && (
                        <div className="card">
                            <div className="reviews__score">
                                <span className="reviews__average">{Number(data.average).toFixed(1)}</span>
                                <div>
                                    <Stars rating={data.average} size={16} />
                                    <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>
                                        {data.count} review{data.count === 1 ? "" : "s"}
                                    </div>
                                </div>
                            </div>

                            <ul className="reviews__bars">
                                {[5, 4, 3, 2, 1].map((star) => {
                                    const n = data.stars[star] || 0;
                                    return (
                                        <li key={star}>
                                            <span>{star} ★</span>
                                            <span className="reviews__track" aria-hidden="true">
                                                <span style={{ width: `${(n / data.count) * 100}%` }} />
                                            </span>
                                            <span>{n}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}

                    {!loggedIn && (
                        <div className="card">
                            <p className="muted" style={{ marginBottom: 14 }}>
                                Bought it or tried it? Sign in to rate this product.
                            </p>
                            <Link to="/login" className="btn btn--light btn--block">Sign in to review</Link>
                        </div>
                    )}

                    {loggedIn && mine && !editing && (
                        <div className="card">
                            <p style={{ fontWeight: 800, marginBottom: 10 }}>Your review</p>
                            <Stars rating={mine.rating} size={16} />
                            {mine.comment && <p className="review__text">{mine.comment}</p>}
                            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                                <button type="button" className="btn btn--ghost btn--sm" onClick={startEditing}>
                                    <FiEdit2 size={13} /> Edit
                                </button>
                                <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(mine)}>
                                    <FiTrash2 size={13} /> Delete
                                </button>
                            </div>
                        </div>
                    )}

                    {showForm && (
                        <form className="card" onSubmit={submit}>
                            <p style={{ fontWeight: 800, marginBottom: 12 }}>
                                {mine ? "Edit your review" : "Rate this product"}
                            </p>

                            <StarPicker value={rating} onChange={setRating} />

                            <label className="field" style={{ marginTop: 16 }}>
                                <span className="field__label">Your review (optional)</span>
                                <textarea
                                    className="input"
                                    rows={4}
                                    maxLength={MAX_COMMENT}
                                    placeholder="What did you like or dislike?"
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                />
                            </label>
                            <div className="muted" style={{ fontSize: 12, textAlign: "right", marginTop: 6 }}>
                                {comment.length}/{MAX_COMMENT}
                            </div>

                            <button type="submit" className="btn btn--primary btn--block" style={{ marginTop: 12 }} disabled={saving}>
                                {saving && <span className="spinner" />}
                                {saving ? "Saving…" : mine ? "Save changes" : "Post review"}
                            </button>

                            {mine && (
                                <button type="button" className="btn btn--ghost btn--block" style={{ marginTop: 8 }} onClick={() => setEditing(false)}>
                                    Cancel
                                </button>
                            )}
                        </form>
                    )}
                </div>

                {/* LIST */}
                <div>
                    {failed && !data && (
                        <p className="form-note form-note--error">Reviews could not be loaded. Please try again later.</p>
                    )}

                    {!data && !failed && [0, 1].map((i) => (
                        <div key={i} className="skeleton" style={{ height: 110, marginBottom: 14, borderRadius: "var(--r-lg)" }} />
                    ))}

                    {data && data.reviews.length === 0 && (
                        <div className="empty" style={{ padding: "40px 20px" }}>
                            <span className="empty__icon"><FiMessageSquare size={28} /></span>
                            <h3 className="display" style={{ fontSize: 28 }}>No reviews yet</h3>
                            <p className="muted">Be the first to share what you think.</p>
                        </div>
                    )}

                    {data?.reviews.map((review) => (
                        <article key={review.id} className="review">
                            <div className="review__top">
                                <span className="avatar review__avatar" aria-hidden="true">
                                    {review.author.charAt(0).toUpperCase()}
                                </span>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div className="review__author">
                                        {review.author}
                                        {review.id === mine?.id && <span className="muted"> (you)</span>}
                                        {review.verified && (
                                            <span className="review__verified">
                                                <FiCheckCircle size={12} /> Verified purchase
                                            </span>
                                        )}
                                    </div>
                                    <div className="muted" style={{ fontSize: 12 }}>
                                        {formatDate(review.date)}{review.edited && " · edited"}
                                    </div>
                                </div>
                                <Stars rating={review.rating} size={14} />
                                {isAdmin && review.id !== mine?.id && (
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--danger"
                                        style={{ width: 34, height: 34 }}
                                        title="Remove this review (admin)"
                                        aria-label={`Remove the review by ${review.author}`}
                                        onClick={() => remove(review)}
                                    >
                                        <FiTrash2 size={14} />
                                    </button>
                                )}
                            </div>

                            {/* Plain text: React never runs HTML typed in a comment */}
                            {review.comment && <p className="review__text">{review.comment}</p>}
                        </article>
                    ))}

                    {data?.hasMore && (
                        <button type="button" className="btn btn--ghost btn--block" style={{ marginTop: 8 }} disabled={loadingMore} onClick={loadMore}>
                            {loadingMore && <span className="spinner" />} Show more reviews
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}

export default Reviews;
