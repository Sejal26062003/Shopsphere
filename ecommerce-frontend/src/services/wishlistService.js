import api from "./api";

// The backend takes the user from the login token, so only the
// product id matters when adding.
const wishlistService = {

    getWishlist(userId) {
        return api.get(`/wishlist/user/${userId}`);
    },

    addToWishlist(productId) {
        return api.post("/wishlist", {
            product: {
                id: productId
            }
        });
    },

    removeFromWishlist(id) {
        return api.delete(`/wishlist/${id}`);
    }

};

export default wishlistService;
