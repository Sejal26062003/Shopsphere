import {
    FiArrowLeft,
    FiArrowRight,
    FiMinus,
    FiPlus,
    FiTrash2,
    FiShoppingBag,
    FiTruck,
    FiShield,
    FiClock
} from "react-icons/fi";

import { getImageSrc } from "../utils/image";

import { useSale } from "../services/sale";
import { cartTotals, priceOf, rupees } from "../utils/price";
import Price from "./Price";

function Cart({ cartItems, removeFromCart, updateCartQuantity, setShowCart, onCheckout }) {

    const sale = useSale();
    const { before, saved, total } = cartTotals(cartItems);

    const itemCount = cartItems.reduce((count, item) => count + item.quantity, 0);

    return (
        <div>
            <button type="button" className="back" onClick={() => setShowCart(false)}>
                <FiArrowLeft size={16} /> Continue shopping
            </button>

            <div className="section__head" style={{ marginTop: 18 }}>
                <div>
                    <span className="eyebrow">Your bag</span>
                    <h1 className="display section__title">
                        {cartItems.length === 0 ? <>Your cart is <em>empty</em></> : <>Ready when <em>you are</em></>}
                    </h1>
                    {cartItems.length > 0 && (
                        <p className="section__sub">
                            {itemCount} item{itemCount === 1 ? "" : "s"} in your cart
                        </p>
                    )}
                </div>
            </div>

            {cartItems.length === 0 ? (

                <div className="empty">
                    <span className="empty__icon">
                        <FiShoppingBag size={30} />
                    </span>
                    <p className="muted">
                        Save the things you love and they will wait for you here.
                    </p>
                    <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => setShowCart(false)}
                    >
                        Start shopping <FiArrowRight className="arrow" size={16} />
                    </button>
                </div>

            ) : (

                <div className="cart">

                    <div className="cart__list">
                        {cartItems.map((item, index) => (
                            <div key={item.id} className="citem" style={{ "--i": index }}>

                                <img
                                    className="citem__img"
                                    src={getImageSrc(item.product.imageUrl, {
                                        width: 224,
                                        height: 256
                                    })}
                                    alt={item.product.name}
                                />

                                <div style={{ minWidth: 0 }}>
                                    <h3 className="citem__name">{item.product.name}</h3>
                                    <p className="citem__unit">
                                        <Price product={item.product} /> each
                                    </p>

                                    <div className="stepper" aria-label="Quantity">
                                        <button
                                            type="button"
                                            aria-label="Decrease quantity"
                                            disabled={item.quantity <= 1}
                                            onClick={() =>
                                                updateCartQuantity(item.id, item.quantity - 1)
                                            }
                                        >
                                            <FiMinus size={14} />
                                        </button>

                                        <span>{item.quantity}</span>

                                        <button
                                            type="button"
                                            aria-label="Increase quantity"
                                            onClick={() =>
                                                updateCartQuantity(item.id, item.quantity + 1)
                                            }
                                        >
                                            <FiPlus size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div className="citem__side">
                                    <span className="citem__total price">
                                        {rupees(priceOf(item.product) * item.quantity)}
                                    </span>

                                    <button
                                        type="button"
                                        className="text-btn"
                                        onClick={() => removeFromCart(item.id)}
                                    >
                                        <FiTrash2 size={14} /> Remove
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <aside className="summary">
                        <h2 className="display summary__title">Order summary</h2>

                        <div className="summary__row">
                            <span>Subtotal ({itemCount} item{itemCount === 1 ? "" : "s"})</span>
                            <span>{rupees(before)}</span>
                        </div>

                        {saved > 0 && (
                            <div className="summary__row summary__row--saved">
                                <span>{sale ? `${sale.name} (${sale.percent}% off)` : "Sale discount"}</span>
                                <span>−{rupees(saved)}</span>
                            </div>
                        )}

                        <div className="summary__row">
                            <span>Delivery</span>
                            <span>5–7 days</span>
                        </div>

                        <div className="summary__total">
                            <span style={{ fontWeight: 700 }}>Total</span>
                            <span className="price">{rupees(total)}</span>
                        </div>

                        <button
                            type="button"
                            className="btn btn--primary btn--lg btn--block"
                            onClick={onCheckout}
                        >
                            Checkout <FiArrowRight className="arrow" size={18} />
                        </button>

                        <div className="perks">
                            <span className="perk"><FiShield size={16} /> Pay by UPI or Cash on Delivery</span>
                            <span className="perk"><FiTruck size={16} /> Delivered in 5–7 days</span>
                            <span className="perk"><FiClock size={16} /> Cancel within 30 minutes of ordering</span>
                        </div>
                    </aside>

                </div>

            )}
        </div>
    );
}

export default Cart;
