package com.sejal.e_commerce.service;

import com.sejal.e_commerce.repository.InsightsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Builds the super admin dashboard: KPIs for a period compared with the
 * period before it, a day-by-day trend, product and category breakdowns,
 * and a list of growth strategies chosen from the shop's own numbers.
 *
 * Strategies are rules over real data (not guesses): each one explains
 * the number that triggered it and a concrete action to take.
 */
@Service
public class InsightsService {

    public static final Set<Integer> ALLOWED_DAYS = Set.of(7, 30, 90, 365);

    private final InsightsRepository repo;

    public InsightsService(InsightsRepository repo) {
        this.repo = repo;
    }

    // Heavy aggregations: cached for 2 minutes per period (CacheConfig)
    @org.springframework.cache.annotation.Cacheable(
            cacheNames = com.sejal.e_commerce.config.CacheConfig.INSIGHTS, key = "#days")
    @Transactional(readOnly = true)
    public Map<String, Object> build(int days) {

        LocalDate today = LocalDate.now();
        LocalDateTime to = today.plusDays(1).atStartOfDay();
        LocalDateTime from = to.minusDays(days);
        LocalDateTime prevFrom = from.minusDays(days);

        Totals now = totals(from, to);
        Totals before = totals(prevFrom, from);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("days", days);
        result.put("from", from.toLocalDate());
        result.put("to", today);
        result.put("kpis", kpis(now, before));
        result.put("daily", daily(from, to, days));

        List<Map<String, Object>> top = topProducts(from, to);
        List<Map<String, Object>> viewed = mostViewed(from, to);
        List<Map<String, Object>> wishlisted = mostWishlisted();
        List<Map<String, Object>> categories = categories(from, to);

        result.put("topProducts", top);
        result.put("mostViewed", viewed);
        result.put("mostWishlisted", wishlisted);
        result.put("categories", categories);
        result.put("payments", pairs(repo.paymentMix(from, to), "method", "orders"));

        Object[] carts = first(repo.openCarts());
        Map<String, Object> openCarts = new LinkedHashMap<>();
        openCarts.put("customers", num(carts, 0).longValue());
        openCarts.put("value", round(num(carts, 1).doubleValue()));
        result.put("openCarts", openCarts);

        Object[] repeat = first(repo.repeatCustomers());
        long repeatCustomers = num(repeat, 0).longValue();
        long buyers = num(repeat, 1).longValue();

        Object[] coverage = first(repo.costCoverage());
        long withoutCost = num(coverage, 0).longValue();
        long productCount = num(coverage, 1).longValue();

        result.put("strategies", strategies(
                now, before, top, viewed, wishlisted, categories,
                openCarts, repeatCustomers, buyers, withoutCost, productCount));

        return result;
    }

    // =========================
    // TOTALS FOR ONE PERIOD
    // =========================

    private record Totals(
            long orders, double revenue, long cancelled, double cancelledValue,
            long buyers, long units, double profit, double costedRevenue,
            long visitors, long logins, long loginUsers, long signups,
            long failedLogins, long productViews, long cartAdds) {

        double conversion() {
            return visitors == 0 ? 0 : (double) orders / visitors * 100;
        }

        double cancelRate() {
            long all = orders + cancelled;
            return all == 0 ? 0 : (double) cancelled / all * 100;
        }

        double avgOrder() {
            return orders == 0 ? 0 : revenue / orders;
        }
    }

    private Totals totals(LocalDateTime from, LocalDateTime to) {

        Object[] o = first(repo.orderTotals(from, to));
        Object[] i = first(repo.itemTotals(from, to));

        Map<String, Object[]> events = new HashMap<>();
        for (Object[] row : repo.eventTotals(from, to)) {
            events.put((String) row[0], row);
        }

        double costedRevenue = num(i, 1).doubleValue();
        double cost = num(i, 2).doubleValue();

        return new Totals(
                num(o, 0).longValue(),
                num(o, 1).doubleValue(),
                num(o, 2).longValue(),
                num(o, 3).doubleValue(),
                num(o, 4).longValue(),
                num(i, 0).longValue(),
                costedRevenue - cost,
                costedRevenue,
                num(events.get("VISIT"), 3).longValue(),
                num(events.get("LOGIN"), 1).longValue(),
                num(events.get("LOGIN"), 2).longValue(),
                num(events.get("SIGNUP"), 1).longValue(),
                num(events.get("LOGIN_FAILED"), 1).longValue(),
                num(events.get("PRODUCT_VIEW"), 1).longValue(),
                num(events.get("CART_ADD"), 1).longValue());
    }

    private Map<String, Object> kpis(Totals now, Totals before) {

        Map<String, Object> k = new LinkedHashMap<>();

        k.put("revenue", kpi(now.revenue(), before.revenue()));
        k.put("profit", kpi(now.profit(), before.profit()));
        k.put("orders", kpi(now.orders(), before.orders()));
        k.put("unitsSold", kpi(now.units(), before.units()));
        k.put("avgOrderValue", kpi(now.avgOrder(), before.avgOrder()));
        k.put("visitors", kpi(now.visitors(), before.visitors()));
        k.put("conversionRate", kpi(now.conversion(), before.conversion()));
        k.put("logins", kpi(now.logins(), before.logins()));
        k.put("activeUsers", kpi(now.loginUsers(), before.loginUsers()));
        k.put("signups", kpi(now.signups(), before.signups()));
        k.put("productViews", kpi(now.productViews(), before.productViews()));
        k.put("cartAdds", kpi(now.cartAdds(), before.cartAdds()));
        k.put("cancelledOrders", kpi(now.cancelled(), before.cancelled()));
        k.put("cancelRate", kpi(now.cancelRate(), before.cancelRate()));
        k.put("failedLogins", kpi(now.failedLogins(), before.failedLogins()));

        // Share of revenue whose profit is known (products with a cost price)
        k.put("profitCoverage", now.revenue() == 0
                ? 100.0
                : round(Math.min(100, now.costedRevenue() / now.revenue() * 100)));

        return k;
    }

    private static Map<String, Object> kpi(double value, double previous) {

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("value", round(value));
        m.put("previous", round(previous));
        // % change; null when there is nothing to compare with
        m.put("change", previous == 0 ? null : round((value - previous) / Math.abs(previous) * 100));
        return m;
    }

    // =========================
    // DAILY TREND (every day present, zeros included)
    // =========================

    private List<Map<String, Object>> daily(LocalDateTime from, LocalDateTime to, int days) {

        Map<LocalDate, Map<String, Object>> byDay = new TreeMap<>();

        for (LocalDate d = from.toLocalDate(); d.isBefore(to.toLocalDate()); d = d.plusDays(1)) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("date", d);
            row.put("visitors", 0L);
            row.put("logins", 0L);
            row.put("orders", 0L);
            row.put("revenue", 0.0);
            row.put("profit", 0.0);
            byDay.put(d, row);
        }

        for (Object[] r : repo.dailySales(from, to)) {
            Map<String, Object> row = byDay.get(toDate(r[0]));
            if (row != null) {
                row.put("orders", num(r, 1).longValue());
                row.put("revenue", round(num(r, 2).doubleValue()));
                row.put("profit", round(num(r, 3).doubleValue()));
            }
        }

        for (Object[] r : repo.dailyTraffic(from, to)) {
            Map<String, Object> row = byDay.get(toDate(r[0]));
            if (row != null) {
                row.put("visitors", num(r, 1).longValue());
                row.put("logins", num(r, 2).longValue());
            }
        }

        List<Map<String, Object>> list = new ArrayList<>(byDay.values());

        // A year is shown week by week so the chart stays readable
        return days > 90 ? weekly(list) : list;
    }

    private List<Map<String, Object>> weekly(List<Map<String, Object>> daysList) {

        List<Map<String, Object>> weeks = new ArrayList<>();

        for (int start = 0; start < daysList.size(); start += 7) {

            List<Map<String, Object>> chunk = daysList.subList(start, Math.min(start + 7, daysList.size()));
            Map<String, Object> week = new LinkedHashMap<>();
            week.put("date", chunk.get(0).get("date"));

            for (String key : List.of("visitors", "logins", "orders")) {
                week.put(key, chunk.stream().mapToLong(d -> (Long) d.get(key)).sum());
            }
            for (String key : List.of("revenue", "profit")) {
                week.put(key, round(chunk.stream().mapToDouble(d -> (Double) d.get(key)).sum()));
            }

            weeks.add(week);
        }

        return weeks;
    }

    // =========================
    // BREAKDOWNS
    // =========================

    private List<Map<String, Object>> topProducts(LocalDateTime from, LocalDateTime to) {

        List<Map<String, Object>> list = new ArrayList<>();

        for (Object[] r : repo.topProducts(from, to)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", num(r, 0).longValue());
            m.put("name", r[1]);
            m.put("units", num(r, 2).longValue());
            m.put("revenue", round(num(r, 3).doubleValue()));
            m.put("profit", r[4] == null ? null : round(((Number) r[4]).doubleValue()));
            m.put("stock", r[5] == null ? null : ((Number) r[5]).intValue());
            list.add(m);
        }

        return list;
    }

    private List<Map<String, Object>> mostViewed(LocalDateTime from, LocalDateTime to) {

        List<Map<String, Object>> list = new ArrayList<>();

        for (Object[] r : repo.mostViewed(from, to)) {
            long views = num(r, 2).longValue();
            long units = num(r, 3).longValue();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", num(r, 0).longValue());
            m.put("name", r[1]);
            m.put("views", views);
            m.put("units", units);
            m.put("conversion", views == 0 ? 0 : round((double) units / views * 100));
            list.add(m);
        }

        return list;
    }

    private List<Map<String, Object>> mostWishlisted() {

        List<Map<String, Object>> list = new ArrayList<>();

        for (Object[] r : repo.mostWishlisted()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", num(r, 0).longValue());
            m.put("name", r[1]);
            m.put("saves", num(r, 2).longValue());
            m.put("price", round(num(r, 3).doubleValue()));
            list.add(m);
        }

        return list;
    }

    private List<Map<String, Object>> categories(LocalDateTime from, LocalDateTime to) {
        return pairs(repo.categoryRevenue(from, to), "name", "revenue");
    }

    // =========================
    // GROWTH STRATEGIES
    // =========================

    private List<Map<String, Object>> strategies(
            Totals now, Totals before,
            List<Map<String, Object>> top,
            List<Map<String, Object>> viewed,
            List<Map<String, Object>> wishlisted,
            List<Map<String, Object>> categories,
            Map<String, Object> openCarts,
            long repeatCustomers, long buyers,
            long withoutCost, long productCount) {

        List<Map<String, Object>> list = new ArrayList<>();

        // Abandoned carts: money already chosen but not paid
        long cartCustomers = (Long) openCarts.get("customers");
        double cartValue = (Double) openCarts.get("value");
        if (cartCustomers > 0 && cartValue > 0) {
            list.add(strategy("high", "Recover abandoned carts",
                    String.format("%d customer(s) have ₹%,.0f waiting in their carts.", cartCustomers, cartValue),
                    "Send a reminder email/SMS 24 hours after an item is added (the mail and Twilio setup already exist), and offer free delivery or a small code that expires in 48 hours.",
                    "Cart recovery"));
        }

        // Low conversion
        if (now.visitors() >= 20 && now.conversion() < 2) {
            list.add(strategy("high", "Turn visitors into buyers",
                    String.format("Only %.1f%% of %d visitors placed an order (online stores usually reach 2–3%%).", now.conversion(), now.visitors()),
                    "Add a first-order discount for new sign-ups, show ratings and 'only N left' close to the Add to cart button, and keep checkout to one step.",
                    "Conversion"));
        }

        // Viewed a lot, rarely bought
        viewed.stream()
                .filter(v -> (Long) v.get("views") >= 10 && (Double) toDouble(v.get("conversion")) < 2)
                .findFirst()
                .ifPresent(v -> list.add(strategy("medium", "Fix a product people look at but don't buy",
                        String.format("“%s” was viewed %d times but sold %d unit(s).", v.get("name"), v.get("views"), v.get("units")),
                        "Check its price against competitors, add 2–3 extra photos (the slider supports up to 6), and improve the description with size, material or specs.",
                        "Product page")));

        // Wishlisted but waiting
        if (!wishlisted.isEmpty() && (Long) wishlisted.get(0).get("saves") >= 3) {
            Map<String, Object> w = wishlisted.get(0);
            list.add(strategy("medium", "Convert wishlists into sales",
                    String.format("%d people saved “%s” to their wishlist.", w.get("saves"), w.get("name")),
                    "Run a short 'wishlist week' price drop on the most-saved items and tell those customers by email.",
                    "Wishlist"));
        }

        // Best sellers about to run out
        top.stream()
                .filter(p -> p.get("stock") != null && (Integer) p.get("stock") <= 5)
                .findFirst()
                .ifPresent(p -> list.add(strategy("high", "Restock a best seller",
                        String.format("“%s” sold %d unit(s) in this period and only %d are left.", p.get("name"), p.get("units"), p.get("stock")),
                        "Reorder now so you don't lose sales, and show 'back in stock' on the product page when it returns.",
                        "Inventory")));

        // Best seller with a thin margin
        top.stream()
                .filter(p -> p.get("profit") != null && (Double) p.get("revenue") > 0
                        && (Double) toDouble(p.get("profit")) / (Double) p.get("revenue") < 0.15)
                .findFirst()
                .ifPresent(p -> list.add(strategy("medium", "Earn more from a popular product",
                        String.format("“%s” sells well but keeps less than 15%% as profit.", p.get("name")),
                        "Bundle it with a higher-margin item, or raise the price slightly; best sellers can usually absorb a small increase.",
                        "Pricing")));

        // Repeat customers
        if (buyers >= 5 && (double) repeatCustomers / buyers < 0.2) {
            list.add(strategy("medium", "Bring customers back",
                    String.format("Only %d of %d buying customers (%.0f%%) have ordered more than once.", repeatCustomers, buyers, (double) repeatCustomers / buyers * 100),
                    "Email a thank-you with personal recommendations after delivery, and add loyalty points or a 'second order' discount.",
                    "Retention"));
        }

        // Cancellations
        if (now.orders() + now.cancelled() >= 10 && now.cancelRate() > 10) {
            list.add(strategy("medium", "Reduce cancellations",
                    String.format("%.0f%% of orders were cancelled (₹%,.0f lost).", now.cancelRate(), now.cancelledValue()),
                    "Confirm Cash on Delivery orders by SMS, show the delivery date before checkout, and check whether one product is cancelled most often.",
                    "Operations"));
        }

        // Falling traffic
        if (before.visitors() >= 20 && now.visitors() < before.visitors() * 0.8) {
            list.add(strategy("high", "Win back traffic",
                    String.format("Visitors fell from %d to %d compared with the previous period.", before.visitors(), now.visitors()),
                    "Post new arrivals on Instagram and WhatsApp, share products with a direct link, and refresh the home page collection weekly.",
                    "Acquisition"));
        }

        // Few sign-ups
        if (now.visitors() >= 50 && now.signups() < now.visitors() * 0.03) {
            list.add(strategy("low", "Grow your customer list",
                    String.format("%d sign-up(s) from %d visitors this period.", now.signups(), now.visitors()),
                    "Offer a welcome coupon for creating an account and let shoppers save a wishlist before signing in.",
                    "Acquisition"));
        }

        // Revenue concentrated in one category
        double totalCategoryRevenue = categories.stream().mapToDouble(c -> (Double) toDouble(c.get("revenue"))).sum();
        if (categories.size() > 1 && totalCategoryRevenue > 0) {
            double share = (Double) toDouble(categories.get(0).get("revenue")) / totalCategoryRevenue;
            if (share > 0.6) {
                list.add(strategy("low", "Spread sales across categories",
                        String.format("%s brings %.0f%% of revenue.", categories.get(0).get("name"), share * 100),
                        "Feature other categories in the home page hero and create cross-category bundles (e.g. skincare with makeup).",
                        "Merchandising"));
            }
        }

        // Possible password attacks
        long attempts = now.logins() + now.failedLogins();
        if (now.failedLogins() >= 30 && attempts > 0 && (double) now.failedLogins() / attempts > 0.3) {
            list.add(strategy("high", "Watch for password attacks",
                    String.format("%d failed sign-ins (%.0f%% of all attempts).", now.failedLogins(), (double) now.failedLogins() / attempts * 100),
                    "Login is already rate-limited per IP. If this keeps rising, add a CAPTCHA after 3 failures and ask admins to use strong, unique passwords.",
                    "Security"));
        }

        // Profit visibility
        if (productCount > 0 && withoutCost > 0) {
            list.add(strategy(withoutCost * 2 > productCount ? "high" : "low", "Add cost prices to see true profit",
                    String.format("%d of %d products have no cost price, so their profit can't be measured.", withoutCost, productCount),
                    "Open Admin → Products and fill in each product's cost price; profit for new orders will then be exact.",
                    "Data"));
        }

        if (list.isEmpty()) {
            list.add(strategy("low", "Keep the momentum",
                    "No problems detected in this period.",
                    "Keep adding new arrivals weekly, ask happy customers for reviews, and try one small experiment (a bundle or a weekend offer) at a time.",
                    "Growth"));
        }

        List<String> order = List.of("high", "medium", "low");
        list.sort(Comparator.comparingInt(s -> order.indexOf((String) s.get("priority"))));

        return list;
    }

    private static Map<String, Object> strategy(String priority, String title,
                                                String insight, String action, String area) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("priority", priority);
        m.put("title", title);
        m.put("insight", insight);
        m.put("action", action);
        m.put("area", area);
        return m;
    }

    // =========================
    // HELPERS
    // =========================

    private static List<Map<String, Object>> pairs(List<Object[]> rows, String keyName, String valueName) {

        List<Map<String, Object>> list = new ArrayList<>();

        for (Object[] r : rows) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put(keyName, r[0]);
            Number value = (Number) r[1];
            m.put(valueName, value instanceof Double || value instanceof java.math.BigDecimal
                    ? round(value.doubleValue())
                    : (Object) value.longValue());
            list.add(m);
        }

        return list;
    }

    private static Object[] first(List<Object[]> rows) {
        return rows.isEmpty() ? new Object[0] : rows.get(0);
    }

    private static Number num(Object[] row, int index) {
        if (row == null || index >= row.length || row[index] == null) {
            return 0;
        }
        return (Number) row[index];
    }

    private static Object toDouble(Object value) {
        return value == null ? 0.0 : ((Number) value).doubleValue();
    }

    private static LocalDate toDate(Object value) {
        if (value instanceof java.sql.Date date) {
            return date.toLocalDate();
        }
        if (value instanceof LocalDate date) {
            return date;
        }
        return LocalDate.parse(value.toString().substring(0, 10));
    }

    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }
}
