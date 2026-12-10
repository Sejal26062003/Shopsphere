package com.sejal.e_commerce.dto;

import java.util.ArrayList;
import java.util.List;

public class DashboardAnalytics {

    private List<MonthlyMetrics> months = new ArrayList<>();

    private long totalOrders;
    private double totalRevenue;
    private double totalLoss;
    private double totalProfit;

    private long totalCartAdds;
    private long totalCartUsers;
    private long totalWishlistAdds;
    private long totalWishlistUsers;

    private long activeCartItems;
    private long activeCartUsers;
    private long wishlistSnapshot;
    private long wishlistSnapshotUsers;

    private long totalUsers;

    private List<TopProduct> topProducts = new ArrayList<>();

    public List<MonthlyMetrics> getMonths() {
        return months;
    }

    public void setMonths(List<MonthlyMetrics> months) {
        this.months = months;
    }

    public long getTotalOrders() {
        return totalOrders;
    }

    public void setTotalOrders(long totalOrders) {
        this.totalOrders = totalOrders;
    }

    public double getTotalRevenue() {
        return totalRevenue;
    }

    public void setTotalRevenue(double totalRevenue) {
        this.totalRevenue = totalRevenue;
    }

    public double getTotalLoss() {
        return totalLoss;
    }

    public void setTotalLoss(double totalLoss) {
        this.totalLoss = totalLoss;
    }

    public double getTotalProfit() {
        return totalProfit;
    }

    public void setTotalProfit(double totalProfit) {
        this.totalProfit = totalProfit;
    }

    public long getTotalCartAdds() {
        return totalCartAdds;
    }

    public void setTotalCartAdds(long totalCartAdds) {
        this.totalCartAdds = totalCartAdds;
    }

    public long getTotalCartUsers() {
        return totalCartUsers;
    }

    public void setTotalCartUsers(long totalCartUsers) {
        this.totalCartUsers = totalCartUsers;
    }

    public long getTotalWishlistAdds() {
        return totalWishlistAdds;
    }

    public void setTotalWishlistAdds(long totalWishlistAdds) {
        this.totalWishlistAdds = totalWishlistAdds;
    }

    public long getTotalWishlistUsers() {
        return totalWishlistUsers;
    }

    public void setTotalWishlistUsers(long totalWishlistUsers) {
        this.totalWishlistUsers = totalWishlistUsers;
    }

    public long getActiveCartItems() {
        return activeCartItems;
    }

    public void setActiveCartItems(long activeCartItems) {
        this.activeCartItems = activeCartItems;
    }

    public long getActiveCartUsers() {
        return activeCartUsers;
    }

    public void setActiveCartUsers(long activeCartUsers) {
        this.activeCartUsers = activeCartUsers;
    }

    public long getWishlistSnapshot() {
        return wishlistSnapshot;
    }

    public void setWishlistSnapshot(long wishlistSnapshot) {
        this.wishlistSnapshot = wishlistSnapshot;
    }

    public long getWishlistSnapshotUsers() {
        return wishlistSnapshotUsers;
    }

    public void setWishlistSnapshotUsers(long wishlistSnapshotUsers) {
        this.wishlistSnapshotUsers = wishlistSnapshotUsers;
    }

    public long getTotalUsers() {
        return totalUsers;
    }

    public void setTotalUsers(long totalUsers) {
        this.totalUsers = totalUsers;
    }

    public List<TopProduct> getTopProducts() {
        return topProducts;
    }

    public void setTopProducts(List<TopProduct> topProducts) {
        this.topProducts = topProducts;
    }
}