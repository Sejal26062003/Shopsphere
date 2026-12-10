package com.sejal.e_commerce.service;

import com.sejal.e_commerce.dto.DashboardAnalytics;
import com.sejal.e_commerce.dto.MonthlyMetrics;
import com.sejal.e_commerce.dto.TopProduct;
import com.sejal.e_commerce.repository.AnalyticsRepository;
import com.sejal.e_commerce.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class AnalyticsService {

    private final AnalyticsRepository analyticsRepository;
    private final UserRepository userRepository;

    public AnalyticsService(AnalyticsRepository analyticsRepository,
                            UserRepository userRepository) {
        this.analyticsRepository = analyticsRepository;
        this.userRepository = userRepository;
    }

    public DashboardAnalytics getDashboard() {

        Map<String, MonthlyMetrics> byMonth = new TreeMap<>();

        // Orders -> revenue / loss per month
        for (Object[] row : analyticsRepository.monthlyOrderStats()) {

            String month = (String) row[0];

            MonthlyMetrics metrics = byMonth.computeIfAbsent(
                    month,
                    MonthlyMetrics::new
            );

            metrics.setOrdersCount(((Number) row[1]).longValue());
            metrics.setRevenue(((Number) row[2]).doubleValue());
            metrics.setLoss(((Number) row[3]).doubleValue());
            metrics.setNetProfit(
                    metrics.getRevenue() - metrics.getLoss()
            );
        }

        // Cart adds per month
        for (Object[] row : analyticsRepository.monthlyCartAdds()) {

            MonthlyMetrics metrics = byMonth.computeIfAbsent(
                    (String) row[0],
                    MonthlyMetrics::new
            );

            metrics.setCartAdds(((Number) row[1]).longValue());
            metrics.setCartUsers(((Number) row[2]).longValue());
        }

        // Wishlist adds per month
        for (Object[] row : analyticsRepository.monthlyWishlistAdds()) {

            MonthlyMetrics metrics = byMonth.computeIfAbsent(
                    (String) row[0],
                    MonthlyMetrics::new
            );

            metrics.setWishlistAdds(((Number) row[1]).longValue());
            metrics.setWishlistUsers(((Number) row[2]).longValue());
        }

        // Fill gaps so every month between the earliest record and today
        // appears in the trend (even months with all zeros).
        fillMissingMonths(byMonth);

        List<MonthlyMetrics> months = new ArrayList<>(byMonth.values());

        DashboardAnalytics dashboard = new DashboardAnalytics();
        dashboard.setMonths(months);

        long totalOrders = 0;
        double totalRevenue = 0;
        double totalLoss = 0;
        double totalProfit = 0;
        long totalCartAdds = 0;
        long totalCartUsers = 0;
        long totalWishlistAdds = 0;
        long totalWishlistUsers = 0;

        for (MonthlyMetrics m : months) {

            totalOrders += m.getOrdersCount();
            totalRevenue += m.getRevenue();
            totalLoss += m.getLoss();
            totalProfit += m.getNetProfit();
            totalCartAdds += m.getCartAdds();
            totalCartUsers += m.getCartUsers();
            totalWishlistAdds += m.getWishlistAdds();
            totalWishlistUsers += m.getWishlistUsers();
        }

        dashboard.setTotalOrders(totalOrders);
        dashboard.setTotalRevenue(totalRevenue);
        dashboard.setTotalLoss(totalLoss);
        dashboard.setTotalProfit(totalProfit);
        dashboard.setTotalCartAdds(totalCartAdds);
        dashboard.setTotalCartUsers(totalCartUsers);
        dashboard.setTotalWishlistAdds(totalWishlistAdds);
        dashboard.setTotalWishlistUsers(totalWishlistUsers);

        // Live snapshots (current state of cart / wishlist tables)
        List<Object[]> cartRows = analyticsRepository.cartSnapshot();
        if (!cartRows.isEmpty() && cartRows.get(0)[0] != null) {
            dashboard.setActiveCartItems(
                    ((Number) cartRows.get(0)[0]).longValue()
            );
            dashboard.setActiveCartUsers(
                    ((Number) cartRows.get(0)[1]).longValue()
            );
        }

        List<Object[]> wishRows = analyticsRepository.wishlistSnapshot();
        if (!wishRows.isEmpty() && wishRows.get(0)[0] != null) {
            dashboard.setWishlistSnapshot(
                    ((Number) wishRows.get(0)[0]).longValue()
            );
            dashboard.setWishlistSnapshotUsers(
                    ((Number) wishRows.get(0)[1]).longValue()
            );
        }

        dashboard.setTotalUsers(userRepository.count());

        // Top selling products
        List<TopProduct> topProducts = new ArrayList<>();

        for (Object[] row : analyticsRepository.topProducts()) {

            Long id = ((Number) row[0]).longValue();
            String name = (String) row[1];
            double revenue = ((Number) row[2]).doubleValue();
            long units = ((Number) row[3]).longValue();

            topProducts.add(new TopProduct(id, name, revenue, units));
        }

        dashboard.setTopProducts(topProducts);

        return dashboard;
    }

    private void fillMissingMonths(Map<String, MonthlyMetrics> byMonth) {

        if (byMonth.isEmpty()) {
            return;
        }

        String first = byMonth.keySet().iterator().next();

        YearMonth current = YearMonth.now();
        YearMonth cursor = YearMonth.parse(first);

        while (cursor.isBefore(current)) {
            byMonth.computeIfAbsent(cursor.toString(), MonthlyMetrics::new);
            cursor = cursor.plusMonths(1);
        }

        byMonth.computeIfAbsent(current.toString(), MonthlyMetrics::new);
    }
}