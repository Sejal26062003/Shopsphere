package com.sejal.e_commerce.config;

import com.sejal.e_commerce.entity.Products;
import com.sejal.e_commerce.repository.ProductRepository;
import com.sejal.e_commerce.service.CloudinaryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@Component
public class ImageMigrationRunner implements CommandLineRunner {

    private static final Logger log =
            LoggerFactory.getLogger(ImageMigrationRunner.class);

    private final ProductRepository productRepository;
    private final CloudinaryService cloudinaryService;

    @Value("${cloudinary.images-dir}")
    private String imagesDir;

    @Value("${cloudinary.migrate-on-startup}")
    private boolean migrateOnStartup;

    public ImageMigrationRunner(
            ProductRepository productRepository,
            CloudinaryService cloudinaryService) {

        this.productRepository = productRepository;
        this.cloudinaryService = cloudinaryService;
    }

    @Override
    public void run(String... args) {

        if (!migrateOnStartup) {
            log.info("Cloudinary image migration is disabled.");
            return;
        }

        if (!cloudinaryService.isConfigured()) {
            log.info("Cloudinary not configured, skipping image migration.");
            return;
        }

        List<Products> products = productRepository.findAll();

        int uploaded = 0;
        int skipped = 0;
        int failed = 0;

        for (Products product : products) {

            String imageUrl = product.getImageUrl();

            if (imageUrl == null || imageUrl.isBlank()
                    || imageUrl.startsWith("http")) {

                skipped++;
                continue;
            }

            Path file = Path.of(imagesDir, imageUrl);

            if (!Files.exists(file)) {
                log.warn(
                        "Skipping product {}: file {} not found",
                        product.getId(),
                        file
                );
                skipped++;
                continue;
            }

            try {

                // Prefix with the product id so products sharing a
                // local filename (e.g. s25.jpg) don't overwrite
                // each other in the same Cloudinary folder.
                String publicId = "p" + product.getId()
                        + "-"
                        + stripExtension(imageUrl);

                String cloudUrl = cloudinaryService.uploadBytes(
                        Files.readAllBytes(file),
                        publicId
                );

                product.setImageUrl(cloudUrl);
                productRepository.save(product);

                uploaded++;
                log.info("Migrated product {} -> {}", product.getId(), cloudUrl);

            } catch (Exception e) {

                failed++;
                log.error("Failed to migrate product {}", product.getId(), e);
            }
        }

        log.info(
                "Cloudinary image migration finished: "
                        + "{} uploaded, {} skipped, {} failed",
                uploaded,
                skipped,
                failed
        );

        if (failed > 0) {
            log.warn(
                    "{} product image(s) could not be uploaded. "
                            + "Check cloudinary.cloud-name / api-key / api-secret. "
                            + "Those products still use local image paths.",
                    failed
            );
        }
    }

    private String stripExtension(String fileName) {

        int dotIndex = fileName.lastIndexOf('.');
        return dotIndex > 0
                ? fileName.substring(0, dotIndex)
                : fileName;
    }
}