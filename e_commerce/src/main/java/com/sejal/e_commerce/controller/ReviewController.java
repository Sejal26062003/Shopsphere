package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.ReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Reading reviews is public. Writing needs a login, and the author always
 * comes from the login token, never from the request.
 */
@RestController
@RequestMapping("/reviews")
public class ReviewController {

    public record ReviewRequest(Long productId, Integer rating, String comment) {
    }

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/product/{productId}")
    public Map<String, Object> list(
            @PathVariable Long productId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size) {

        return reviewService.list(productId, page, size);
    }

    @GetMapping("/product/{productId}/mine")
    public Map<String, Object> mine(@PathVariable Long productId) {
        return reviewService.mine(productId, CurrentUser.id());
    }

    // Create or edit my review
    @PostMapping
    public ResponseEntity<Map<String, Object>> save(@RequestBody ReviewRequest request) {
        return ResponseEntity.status(HttpStatus.OK).body(
                reviewService.save(request.productId(), CurrentUser.id(),
                        request.rating(), request.comment()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        reviewService.delete(id, CurrentUser.id(), CurrentUser.isAdmin());
        return ResponseEntity.noContent().build();
    }
}
