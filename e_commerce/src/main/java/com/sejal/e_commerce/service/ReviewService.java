package com.sejal.e_commerce.service;

import com.sejal.e_commerce.config.CatalogCache;
import com.sejal.e_commerce.entity.Review;
import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.repository.ReviewRepository;
import com.sejal.e_commerce.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Product ratings and reviews.
 *
 * Public answers never contain an email address or user id, only a short
 * name ("Sejal B."). Comments are stored as plain text; the website
 * shows them as text, so HTML or scripts in a comment do nothing.
 */
@Service
public class ReviewService {

    private static final int MAX_PAGE_SIZE = 20;

    private final ReviewRepository reviews;
    private final UserRepository users;
    private final CatalogCache catalogCache;

    public ReviewService(ReviewRepository reviews,
                         UserRepository users,
                         CatalogCache catalogCache) {
        this.reviews = reviews;
        this.users = users;
        this.catalogCache = catalogCache;
    }

    // Summary (average, count, stars breakdown) + one page of reviews
    @Transactional(readOnly = true)
    public Map<String, Object> list(Long productId, int page, int size) {

        Page<Review> result = reviews.findByProductId(productId, PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "updatedAt", "id")));

        Map<Integer, Long> stars = new LinkedHashMap<>();
        for (int s = 5; s >= 1; s--) {
            stars.put(s, 0L);
        }

        long count = 0;
        long sum = 0;

        for (Object[] row : reviews.breakdown(productId)) {
            int s = ((Number) row[0]).intValue();
            long n = ((Number) row[1]).longValue();
            stars.put(s, n);
            count += n;
            sum += s * n;
        }

        Map<String, Object> answer = new LinkedHashMap<>();
        answer.put("count", count);
        answer.put("average", count == 0 ? null : Math.round(sum * 10.0 / count) / 10.0);
        answer.put("stars", stars);
        answer.put("reviews", describe(productId, result.getContent()));
        answer.put("hasMore", result.hasNext());
        return answer;
    }

    // The signed-in customer's own review (null if they haven't written one)
    @Transactional(readOnly = true)
    public Map<String, Object> mine(Long productId, Long userId) {

        Map<String, Object> answer = new LinkedHashMap<>();
        answer.put("review", reviews.findByProductIdAndUserId(productId, userId)
                .map(r -> describe(productId, List.of(r)).get(0))
                .orElse(null));
        return answer;
    }

    // Creates the customer's review, or edits it if they already have one
    @Transactional
    public Map<String, Object> save(Long productId, Long userId, Integer rating, String comment) {

        if (productId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product is required");
        }

        if (rating == null || rating < 1 || rating > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose 1 to 5 stars");
        }

        String text = clean(comment);

        if (text != null && text.length() > Review.MAX_COMMENT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Please keep your review under " + Review.MAX_COMMENT + " characters");
        }

        reviews.lockProduct(productId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        LocalDateTime now = LocalDateTime.now();

        Review review = reviews.findByProductIdAndUserId(productId, userId).orElseGet(() -> {
            Review fresh = new Review();
            fresh.setProductId(productId);
            fresh.setUserId(userId);
            fresh.setCreatedAt(now);
            return fresh;
        });

        review.setRating(rating);
        review.setComment(text);
        review.setUpdatedAt(now);

        Review saved = reviews.save(review);

        reviews.refreshProductRating(productId);
        catalogCache.evictProductsAfterCommit();

        return describe(productId, List.of(saved)).get(0);
    }

    // Customers delete their own review; admins may remove any (moderation)
    @Transactional
    public void delete(Long reviewId, Long userId, boolean admin) {

        Review review = reviews.findById(reviewId)
                // Someone else's review looks exactly like a missing one
                .filter(r -> admin || r.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Review not found"));

        Long productId = review.getProductId();

        reviews.lockProduct(productId);
        reviews.delete(review);
        reviews.refreshProductRating(productId);
        catalogCache.evictProductsAfterCommit();
    }

    // ---------- helpers ----------

    // Names and "verified purchase" for a whole page in two queries
    private List<Map<String, Object>> describe(Long productId, List<Review> page) {

        if (page.isEmpty()) {
            return List.of();
        }

        Set<Long> userIds = new HashSet<>();
        page.forEach(r -> userIds.add(r.getUserId()));

        Map<Long, String> names = new HashMap<>();
        for (User user : users.findAllById(userIds)) {
            names.put(user.getId(), shortName(user.getName()));
        }

        Set<Long> verified = new HashSet<>(reviews.verifiedBuyers(productId, userIds));

        List<Map<String, Object>> rows = new ArrayList<>();

        for (Review r : page) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", r.getId());
            row.put("author", names.getOrDefault(r.getUserId(), "Former customer"));
            row.put("rating", r.getRating());
            row.put("comment", r.getComment());
            row.put("date", r.getUpdatedAt());
            row.put("edited", r.getUpdatedAt().isAfter(r.getCreatedAt()));
            row.put("verified", verified.contains(r.getUserId()));
            rows.add(row);
        }

        return rows;
    }

    // "Sejal Bhaiswar" -> "Sejal B."
    private static String shortName(String name) {

        if (name == null || name.isBlank()) {
            return "Customer";
        }

        String[] parts = name.trim().split("\\s+");

        return parts.length == 1
                ? parts[0]
                : parts[0] + " " + parts[parts.length - 1].substring(0, 1).toUpperCase() + ".";
    }

    // Trims, removes invisible control characters (keeps line breaks) and
    // collapses long runs of empty lines. Blank = no comment.
    private static String clean(String comment) {

        if (comment == null) {
            return null;
        }

        String text = comment
                .replace("\r\n", "\n")
                .replaceAll("[\\p{Cntrl}&&[^\n]]", "")
                .replaceAll("\n{3,}", "\n\n")
                .trim();

        return text.isEmpty() ? null : text;
    }
}
