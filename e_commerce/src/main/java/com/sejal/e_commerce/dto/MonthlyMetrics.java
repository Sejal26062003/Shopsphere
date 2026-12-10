package com.sejal.e_commerce.dto;

public class MonthlyMetrics {

    private String month;

    private long ordersCount;
    private double revenue;
    private double loss;
    private double netProfit;

    private long cartAdds;
    private long cartUsers;
    private long wishlistAdds;
    private long wishlistUsers;

    public MonthlyMetrics() {
    }

    public MonthlyMetrics(String month) {
        this.month = month;
    }

    public String getMonth() {
        return month;
    }

    public void setMonth(String month) {
        this.month = month;
    }

    public long getOrdersCount() {
        return ordersCount;
    }

    public void setOrdersCount(long ordersCount) {
        this.ordersCount = ordersCount;
    }

    public double getRevenue() {
        return revenue;
    }

    public void setRevenue(double revenue) {
        this.revenue = revenue;
    }

    public double getLoss() {
        return loss;
    }

    public void setLoss(double loss) {
        this.loss = loss;
    }

    public double getNetProfit() {
        return netProfit;
    }

    public void setNetProfit(double netProfit) {
        this.netProfit = netProfit;
    }

    public long getCartAdds() {
        return cartAdds;
    }

    public void setCartAdds(long cartAdds) {
        this.cartAdds = cartAdds;
    }

    public long getCartUsers() {
        return cartUsers;
    }

    public void setCartUsers(long cartUsers) {
        this.cartUsers = cartUsers;
    }

    public long getWishlistAdds() {
        return wishlistAdds;
    }

    public void setWishlistAdds(long wishlistAdds) {
        this.wishlistAdds = wishlistAdds;
    }

    public long getWishlistUsers() {
        return wishlistUsers;
    }

    public void setWishlistUsers(long wishlistUsers) {
        this.wishlistUsers = wishlistUsers;
    }
}