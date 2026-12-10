package com.sejal.e_commerce.security;

import com.sejal.e_commerce.entity.User;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Date;

@Service
public class JwtService {

    // HS384 needs a key of at least 384 bits (48 bytes)
    private static final int MIN_KEY_BYTES = 48;

    private static final long EXPIRATION_TIME =
            1000 * 60 * 60 * 24; // 24 hours

    private final SecretKey key;

    // The secret comes from the JWT_SECRET environment variable and is
    // never stored in the source code. If it is missing, a random key is
    // generated at startup (fine for local development, but everyone has
    // to log in again after each restart).
    public JwtService(@Value("${jwt.secret:}") String secret) {

        byte[] keyBytes;

        if (secret != null
                && secret.getBytes(StandardCharsets.UTF_8).length
                >= MIN_KEY_BYTES) {

            keyBytes = secret.getBytes(StandardCharsets.UTF_8);

        } else {

            System.err.println(
                    "[SECURITY] JWT_SECRET is not set (or shorter than "
                            + MIN_KEY_BYTES + " characters). Using a random "
                            + "key: all users must log in again after "
                            + "each restart. Set JWT_SECRET in production."
            );

            keyBytes = new byte[64];
            new SecureRandom().nextBytes(keyBytes);
        }

        this.key = Keys.hmacShaKeyFor(keyBytes);
    }

    // Shared with SecurityConfig so tokens are verified with the same key
    public SecretKey getKey() {
        return key;
    }

    public String generateToken(User user) {

        return Jwts.builder()
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole().name())
                .issuedAt(new Date())
                .expiration(
                        new Date(
                                System.currentTimeMillis()
                                        + EXPIRATION_TIME
                        )
                )
                .signWith(key, Jwts.SIG.HS384)
                .compact();
    }
}
