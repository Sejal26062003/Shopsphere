package com.sejal.e_commerce.config;

import com.sejal.e_commerce.entity.User;
import com.sejal.e_commerce.repository.UserRepository;
import com.sejal.e_commerce.security.JwtService;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import java.time.Instant;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import java.util.List;

@Configuration
public class SecurityConfig {

    // Comma-separated list, e.g. "http://localhost:5173,https://myshop.com"
    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private List<String> allowedOrigins;

    private final UserRepository userRepository;

    public SecurityConfig(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // Uses the same key that JwtService signs tokens with
    // (loaded from the JWT_SECRET environment variable)
    @Bean
    public JwtDecoder jwtDecoder(JwtService jwtService) {

        return NimbusJwtDecoder
                .withSecretKey(jwtService.getKey())
                .macAlgorithm(MacAlgorithm.HS384)
                .build();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))

                // Stateless JWT API (no cookies), so CSRF tokens aren't needed
                .csrf(csrf -> csrf.disable())

                // Extra browser protections on every API response:
                // nothing may be framed or run from an API response
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(referrer -> referrer.policy(
                                org.springframework.security.web.header.writers
                                        .ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000)))

                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                .authorizeHttpRequests(auth -> auth

                        // PUBLIC: login, register, password reset
                        .requestMatchers(
                                "/users/login",
                                "/users/register",
                                "/password/**"
                        ).permitAll()

                        // PUBLIC, READ-ONLY: browsing the shop
                        .requestMatchers(
                                HttpMethod.GET,
                                "/products",
                                "/products/**",
                                "/categories",
                                "/categories/**"
                        ).permitAll()

                        // PUBLIC: health check for load balancers / Docker
                        // (only "UP"/"DOWN", no details)
                        .requestMatchers(HttpMethod.GET,
                                "/actuator/health", "/actuator/health/**")
                        .permitAll()

                        // PUBLIC: Razorpay webhook (accepted only with a valid
                        // HMAC signature) and the payment on/off switch
                        .requestMatchers(HttpMethod.POST, "/payments/webhook").permitAll()
                        .requestMatchers(HttpMethod.GET, "/payments/config").permitAll()

                        // PUBLIC, READ-ONLY: a product's reviews. ("*" is one
                        // path part, so ".../{id}/mine" still needs a login)
                        .requestMatchers(HttpMethod.GET, "/reviews/product/*").permitAll()

                        // PUBLIC: anonymous visit / product-view counting
                        // (strictly validated + rate-limited)
                        .requestMatchers(HttpMethod.POST, "/analytics/track")
                        .permitAll()

                        // SUPER_ADMIN ONLY: business numbers and role management
                        .requestMatchers(
                                "/admin/insights",
                                "/admin/insights/**",
                                "/admin/analytics",
                                "/admin/users",
                                "/admin/users/**"
                        ).hasRole("SUPER_ADMIN")

                        // ADMIN / SUPER_ADMIN: the admin panel API
                        .requestMatchers("/admin/**")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")

                        // ADMIN / SUPER_ADMIN ONLY: change the catalog
                        // and upload images
                        .requestMatchers(
                                HttpMethod.POST,
                                "/products",
                                "/products/**",
                                "/categories",
                                "/categories/**",
                                "/api/upload"
                        ).hasAnyRole("ADMIN", "SUPER_ADMIN")

                        .requestMatchers(
                                HttpMethod.PUT,
                                "/products/**",
                                "/categories/**"
                        ).hasAnyRole("ADMIN", "SUPER_ADMIN")

                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/products/**",
                                "/categories/**"
                        ).hasAnyRole("ADMIN", "SUPER_ADMIN")

                        // EVERYTHING ELSE REQUIRES LOGIN
                        .anyRequest().authenticated()
                )

                .oauth2ResourceServer(oauth2 ->
                        oauth2
                                .bearerTokenResolver(
                                        publicAwareBearerTokenResolver()
                                )
                                .jwt(jwt -> jwt.jwtAuthenticationConverter(
                                        jwtAuthenticationConverter()
                                ))
                );

        return http.build();
    }

    // Turns a valid JWT into the logged-in user, using the user's CURRENT
    // role from the database (ROLE_USER, ROLE_ADMIN, ROLE_SUPER_ADMIN)
    // instead of the role written in the token. This way:
    //  - a demoted admin loses admin access immediately,
    //  - a deleted account's tokens stop working,
    //  - tokens issued before a password change are rejected.
    private Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter() {

        return jwt -> {

            Object userId = jwt.getClaim("userId");

            if (!(userId instanceof Number number)) {
                throw new InvalidBearerTokenException("Invalid token");
            }

            User user = userRepository.findById(number.longValue())
                    .filter(u -> u.getDeletedAt() == null)
                    .orElseThrow(() -> new InvalidBearerTokenException(
                            "Account no longer exists"));

            Instant issuedAt = jwt.getIssuedAt();
            Instant passwordChangedAt = user.getPasswordChangedAt();

            if (passwordChangedAt != null
                    && (issuedAt == null
                    || issuedAt.isBefore(passwordChangedAt))) {
                throw new InvalidBearerTokenException(
                        "Session expired, please log in again");
            }

            List<GrantedAuthority> authorities = List.of(
                    new SimpleGrantedAuthority(
                            "ROLE_" + user.getRole().name())
            );

            return new JwtAuthenticationToken(
                    jwt, authorities, jwt.getSubject());
        };
    }

    // Public endpoints must NOT be rejected just because the browser
    // still sends a stale/expired JWT. An invalid token causes
    // BearerTokenAuthenticationFilter to return 401 BEFORE permitAll()
    // rules are evaluated, so for public requests we never resolve a token.
    // Only read-only (GET) browsing is public; product/category writes
    // and uploads must always carry the token.
    @Bean
    public BearerTokenResolver publicAwareBearerTokenResolver() {

        DefaultBearerTokenResolver defaultResolver =
                new DefaultBearerTokenResolver();

        return request -> {

            if (isPublicRequest(request)) {
                return null;
            }

            return defaultResolver.resolve(request);
        };
    }

    private boolean isPublicRequest(HttpServletRequest request) {

        String uri = request.getRequestURI();

        boolean publicBrowsing =
                "GET".equals(request.getMethod())
                        && (uri.startsWith("/products")
                        || uri.startsWith("/categories"));

        boolean tracking =
                "POST".equals(request.getMethod())
                        && uri.equals("/analytics/track");

        boolean health = uri.startsWith("/actuator/health");

        boolean payments =
                ("POST".equals(request.getMethod()) && uri.equals("/payments/webhook"))
                        || ("GET".equals(request.getMethod()) && uri.equals("/payments/config"));

        return publicBrowsing
                || tracking
                || health
                || payments
                || ("GET".equals(request.getMethod())
                        && uri.matches("/reviews/product/\\d+"))
                || uri.startsWith("/users/login")
                || uri.startsWith("/users/register")
                || uri.startsWith("/password");
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration =
                new CorsConfiguration();

        configuration.setAllowedOrigins(allowedOrigins);

        configuration.setAllowedMethods(
                List.of(
                        "GET",
                        "POST",
                        "PUT",
                        "DELETE",
                        "OPTIONS"
                )
        );

        configuration.setAllowedHeaders(
                List.of("*")
        );

        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration(
                "/**",
                configuration
        );

        return source;
    }
}