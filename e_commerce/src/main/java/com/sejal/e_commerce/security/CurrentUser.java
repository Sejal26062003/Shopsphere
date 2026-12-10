package com.sejal.e_commerce.security;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

/**
 * Reads the logged-in user's id and role from the JWT of the current
 * request, and enforces "you can only touch your own data" rules.
 *
 * The user id must always come from the token, never from the URL or
 * the request body, because the client can change those freely.
 */
public final class CurrentUser {

    private CurrentUser() {
    }

    // The validated JWT of the current request (401 if not logged in)
    public static Jwt jwt() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication != null
                && authentication.getPrincipal() instanceof Jwt jwt) {
            return jwt;
        }

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Login required"
        );
    }

    // The logged-in user's id, from the "userId" claim
    public static Long id() {

        Object userId = jwt().getClaim("userId");

        if (userId instanceof Number number) {
            return number.longValue();
        }

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid token"
        );
    }

    // The logged-in user's CURRENT role (USER, ADMIN or SUPER_ADMIN),
    // loaded from the database by SecurityConfig, not the role that was
    // written into the token at login time.
    public static String role() {

        jwt(); // 401 if not logged in

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        for (GrantedAuthority authority : authentication.getAuthorities()) {

            String name = authority.getAuthority();

            if (name != null && name.startsWith("ROLE_")) {
                return name.substring("ROLE_".length());
            }
        }

        return null;
    }

    public static boolean isAdmin() {

        String role = role();

        return "ADMIN".equals(role)
                || "SUPER_ADMIN".equals(role);
    }

    // Only ADMIN or SUPER_ADMIN may continue (403 otherwise)
    public static void requireAdmin() {

        if (!isAdmin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Admin access required"
            );
        }
    }

    public static boolean isSuperAdmin() {
        return "SUPER_ADMIN".equals(role());
    }

    // Only SUPER_ADMIN may continue (403 otherwise)
    public static void requireSuperAdmin() {

        if (!isSuperAdmin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Super admin access required"
            );
        }
    }

    // A User object holding only the logged-in user's id, for linking
    // carts / orders / wishlists to the caller (never trust the body)
    public static com.sejal.e_commerce.entity.User reference() {

        com.sejal.e_commerce.entity.User user =
                new com.sejal.e_commerce.entity.User();

        user.setId(id());

        return user;
    }

    // The user may only act on their own data; admins may act on anyone's
    public static void requireSelfOrAdmin(Long userId) {

        if (isAdmin()) {
            return;
        }

        if (userId == null || !userId.equals(id())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only access your own data"
            );
        }
    }
}
