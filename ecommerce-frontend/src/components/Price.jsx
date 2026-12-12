import { priceOf, rupees } from "../utils/price";

// A product's price. During a sale: the sale price, with the normal price
// crossed out next to it.
function Price({ product, className = "" }) {

    const reduced = product.salePrice != null && product.salePrice < product.price;

    return (
        <span className={`price ${className}`}>
            {reduced && <span className="sr-only">Sale price </span>}
            {rupees(priceOf(product))}
            {reduced && (
                <>
                    <span className="sr-only">, normal price </span>
                    <del className="price__was">{rupees(product.price)}</del>
                </>
            )}
        </span>
    );
}

export default Price;
