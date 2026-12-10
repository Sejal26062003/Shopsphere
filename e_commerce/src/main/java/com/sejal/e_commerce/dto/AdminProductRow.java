package com.sejal.e_commerce.dto;

import com.sejal.e_commerce.entity.Products;

import java.util.List;

/**
 * A product as admins see it: everything public plus the private cost
 * price, the margin and how many units have sold. Only returned by
 * /admin endpoints.
 */
public record AdminProductRow(
        Long id,
        String name,
        String description,
        Double price,
        Double costPrice,
        Double marginPercent,
        Integer stock,
        Double rating,
        String imageUrl,
        List<String> galleryImages,
        Long categoryId,
        String categoryName,
        long unitsSold
) {

    public static AdminProductRow of(Products p, long unitsSold) {

        Double margin = null;

        if (p.getCostPrice() != null && p.getPrice() != null && p.getPrice() > 0) {
            margin = Math.round((p.getPrice() - p.getCostPrice()) / p.getPrice() * 1000) / 10.0;
        }

        return new AdminProductRow(
                p.getId(),
                p.getName(),
                p.getDescription(),
                p.getPrice(),
                p.getCostPrice(),
                margin,
                p.getStock(),
                p.getRating(),
                p.getImageUrl(),
                p.getGalleryImages() == null ? List.of() : List.copyOf(p.getGalleryImages()),
                p.getCategory() == null ? null : p.getCategory().getId(),
                p.getCategory() == null ? null : p.getCategory().getName(),
                unitsSold
        );
    }
}
