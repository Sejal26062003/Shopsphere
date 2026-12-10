package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.service.CloudinaryService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.Set;

@RestController
public class UploadController {

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif"
    );

    private final CloudinaryService cloudinaryService;

    public UploadController(CloudinaryService cloudinaryService) {
        this.cloudinaryService = cloudinaryService;
    }

    @PostMapping("/api/upload")
    public Map<String, String> uploadImage(
            @RequestParam("file") MultipartFile file) {

        if (file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Cannot upload an empty file");
        }

        // Product images only: reject scripts, HTML, SVG (can carry
        // JavaScript) and anything else that is not a plain image.
        String type = file.getContentType();

        if (type == null || !ALLOWED_TYPES.contains(type.toLowerCase())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only JPG, PNG, WEBP or GIF images are allowed");
        }

        String url = cloudinaryService.upload(file);

        return Map.of(
                "url", url,
                "publicId", cloudinaryService.extractPublicId(url)
        );
    }
}