package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.config.SeasonSale;
import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.service.ProductService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

// CORS is configured globally in SecurityConfig (CORS_ORIGINS)
@RestController
public class ProductController {

    // Largest page anyone can ask for: stops "size=10000000" requests
    // from loading the whole table and overloading the server
    private static final int MAX_PAGE_SIZE = 50;

    private final ProductService productService;
    private final SeasonSale seasonSale;

    public ProductController(ProductService productService, SeasonSale seasonSale) {
        this.productService = productService;
        this.seasonSale = seasonSale;
    }

    // The festive sale, for the banner (percent 0 = no sale)
    @GetMapping("/products/sale")
    public SeasonSale.Info sale() {
        return seasonSale.info();
    }

    private static Pageable safePage(int page, int size) {
        return PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), MAX_PAGE_SIZE)
        );
    }

    // Rejects products that would break orders (negative price/stock)
    private static void validate(Products product) {

        if (product.getName() == null || product.getName().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Product name is required");
        }

        if (product.getPrice() == null || product.getPrice() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Price must be 0 or more");
        }

        if (product.getCostPrice() != null && product.getCostPrice() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Cost price must be 0 or more");
        }

        if (product.getStock() == null || product.getStock() < 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Stock must be 0 or more");
        }

        if (product.getRating() != null
                && (product.getRating() < 0 || product.getRating() > 5)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Rating must be between 0 and 5");
        }

        if (product.getImageUrl() != null && !product.getImageUrl().isBlank()) {
            product.setImageUrl(checkedImage(product.getImageUrl()));
        }

        List<String> gallery = product.getGalleryImages();

        if (gallery != null) {

            if (gallery.size() > Products.MAX_GALLERY_IMAGES) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A product can have at most "
                                + Products.MAX_GALLERY_IMAGES
                                + " extra images");
            }

            product.setGalleryImages(new java.util.ArrayList<>(
                    gallery.stream()
                            .filter(url -> url != null && !url.isBlank())
                            .map(ProductController::checkedImage)
                            .distinct()
                            .toList()
            ));
        }
    }

    // A local image file name (e.g. "iphone16.jpg", served from the
    // frontend's public/images) or an https:// address.
    private static final java.util.regex.Pattern LOCAL_IMAGE =
            java.util.regex.Pattern.compile(
                    "^[A-Za-z0-9._-]{1,120}\\.(jpg|jpeg|png|webp|gif|avif)$",
                    java.util.regex.Pattern.CASE_INSENSITIVE);

    // Rejects anything else (javascript:, data:, plain http://, paths
    // with "../", very long strings), so a stored image address can
    // never be turned into a script or a file-system path.
    private static String checkedImage(String raw) {

        String url = raw.trim();

        if (url.length() > 500) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Image address is too long");
        }

        if (LOCAL_IMAGE.matcher(url).matches()) {
            return url;
        }

        try {
            java.net.URI uri = new java.net.URI(url);

            if ("https".equalsIgnoreCase(uri.getScheme())
                    && uri.getHost() != null
                    && uri.getUserInfo() == null) {
                return url;
            }
        } catch (java.net.URISyntaxException ignored) {
            // falls through to the error below
        }

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Images must be an https:// address or a file name "
                        + "like photo.jpg");
    }

    // =========================
    // GET ALL PRODUCTS
    // =========================

    @GetMapping("/products")
    public Page<Products> getAllProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {

        return productService.getAllProducts(safePage(page, size));
    }

    // =========================
    // GET PRODUCT BY ID
    // =========================

    @GetMapping("/products/{id}")
    public Optional<Products> getProductById(
            @PathVariable Long id) {

        return productService.getProductById(id);
    }

    // =========================
    // GET PRODUCTS BY CATEGORY
    // WITH PAGINATION
    // =========================

    @GetMapping("/products/category/{categoryId}")
    public Page<Products> getProductsByCategory(
            @PathVariable Long categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {

        return productService.getProductsByCategory(
                categoryId,
                safePage(page, size)
        );
    }

    // =========================
    // CATEGORY + PRICE FILTER
    // =========================

    @GetMapping("/products/category/{categoryId}/filter")
    public List<Products> getProductsByCategoryAndPriceRange(
            @PathVariable Long categoryId,
            @RequestParam Double minPrice,
            @RequestParam Double maxPrice) {

        return productService.getProductsByCategoryAndPriceRange(
                categoryId,
                minPrice,
                maxPrice
        );
    }

    // =========================
    // SEARCH PRODUCTS
    // =========================

    @GetMapping("/products/search")
    public List<Products> searchProducts(
            @RequestParam String keyword) {

        // Long search strings are slow and pointless; reject them early
        if (keyword.length() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Search is too long");
        }

        return productService.searchProducts(keyword);
    }

    // =========================
    // CREATE PRODUCT
    // =========================

    @PostMapping("/products")
    public Products createProduct(
            @RequestBody Products product) {

        validate(product);

        // Always create a new product: a client-sent id would make
        // save() overwrite an existing one
        product.setId(null);

        return productService.saveProduct(product);
    }

    // =========================
    // SORT BY PRICE ASC
    // =========================

    @GetMapping("/products/sort/price-asc")
    public List<Products> getProductsSortedByPriceAsc() {

        return productService.getProductsSortedByPriceAsc();
    }

    // =========================
    // SORT BY PRICE DESC
    // =========================

    @GetMapping("/products/sort/price-desc")
    public List<Products> getProductsSortedByPriceDesc() {

        return productService.getProductsSortedByPriceDesc();
    }

    // =========================
    // UPDATE PRODUCT
    // =========================

    @PutMapping("/products/{id}")
    public Products updateProduct(
            @PathVariable Long id,
            @RequestBody Products product) {

        validate(product);

        return productService.updateProduct(
                id,
                product
        );
    }

    // =========================
    // DELETE PRODUCT
    // =========================

    @DeleteMapping("/products/{id}")
    public String deleteProduct(
            @PathVariable Long id) {

        return productService.deleteProduct(id);
    }
}