package com.sejal.e_commerce.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

@Service
public class CloudinaryService {

    private final Cloudinary cloudinary;

    @Value("${cloudinary.cloud-name}")
    private String cloudName;

    @Value("${cloudinary.api-key}")
    private String apiKey;

    @Value("${cloudinary.api-secret}")
    private String apiSecret;

    public CloudinaryService(Cloudinary cloudinary) {
        this.cloudinary = cloudinary;
    }

    public boolean isConfigured() {
        return cloudName != null && !cloudName.isBlank()
                && apiKey != null && !apiKey.isBlank()
                && apiSecret != null && !apiSecret.isBlank();
    }

    public String upload(MultipartFile file) {

        try {

            return uploadBytes(
                    file.getBytes(),
                    file.getOriginalFilename()
            );

        } catch (IOException e) {
            throw new RuntimeException(
                    "Failed to upload image to Cloudinary",
                    e
            );
        }
    }

    public String uploadBytes(byte[] bytes, String fileName) {

        try {

            Map<String, Object> params = new HashMap<>();
            params.put("folder", "e_commerce/products");
            params.put("secure", true);

            if (fileName != null && !fileName.isBlank()) {
                params.put("public_id", stripExtension(fileName));
            }

            Map<?, ?> result = cloudinary.uploader().upload(
                    bytes,
                    params
            );

            return forceHttps((String) result.get("url"));

        } catch (IOException e) {
            throw new RuntimeException(
                    "Failed to upload image to Cloudinary",
                    e
            );
        }
    }

    private String stripExtension(String fileName) {

        int dotIndex = fileName.lastIndexOf('.');
        return dotIndex > 0
                ? fileName.substring(0, dotIndex)
                : fileName;
    }

    private String forceHttps(String url) {

        if (url == null) {
            return null;
        }

        return url.startsWith("http://")
                ? "https://" + url.substring("http://".length())
                : url;
    }

    public void delete(String publicId) {

        if (publicId == null || publicId.isBlank()) {
            return;
        }

        try {

            @SuppressWarnings("unused")
            Map<?, ?> result = cloudinary.uploader()
                    .destroy(publicId, ObjectUtils.emptyMap());

        } catch (IOException e) {
            throw new RuntimeException(
                    "Failed to delete image from Cloudinary",
                    e
            );
        }
    }

    public String extractPublicId(String imageUrl) {

        if (imageUrl == null || imageUrl.isBlank()) {
            return null;
        }

        String marker = "/upload/";
        int markerIndex = imageUrl.indexOf(marker);

        if (markerIndex == -1) {
            return null;
        }

        String publicId = imageUrl.substring(markerIndex + marker.length());

        int firstSlash = publicId.indexOf('/');
        if (firstSlash > 1
                && publicId.charAt(0) == 'v'
                && publicId.substring(1, firstSlash)
                        .chars().allMatch(Character::isDigit)) {

            publicId = publicId.substring(firstSlash + 1);
        }

        int dotIndex = publicId.lastIndexOf('.');
        if (dotIndex >= 0 && publicId.indexOf('?') == -1) {
            publicId = publicId.substring(0, dotIndex);
        }

        int queryIndex = publicId.indexOf('?');
        if (queryIndex >= 0) {
            publicId = publicId.substring(0, queryIndex);
        }

        return publicId;
    }
}