// Prices as the customer pays them. The server works out salePrice (see
// SeasonSale.java) and charges the same amount; nothing is discounted here.

// ₹1,798 or ₹44.50 (paise only when there are any)
export const rupees = (value) => {
    const amount = Number(value || 0);
    return `₹${amount.toLocaleString("en-IN", {
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2
    })}`;
};

export const priceOf = (product) => Number(product.salePrice ?? product.price);

const round = (value) => Math.round(value * 100) / 100;

// before = normal prices, total = to pay, saved = the difference
export function cartTotals(items) {
    const before = round(items.reduce((sum, i) => sum + Number(i.product.price) * i.quantity, 0));
    const total = round(items.reduce((sum, i) => sum + priceOf(i.product) * i.quantity, 0));
    return { before, total, saved: round(before - total) };
}
