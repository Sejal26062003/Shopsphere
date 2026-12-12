package com.sejal.e_commerce.config;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Sends our own error messages ("Only 3 items available") to the website
 * as {"status": 409, "message": "..."}.
 *
 * Only ResponseStatusException is handled, because its text is always
 * written by us for people to read. Every other error keeps Spring Boot's
 * default answer, which has no message: database or code details must
 * never reach a visitor.
 */
@RestControllerAdvice
public class ApiErrors {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handle(ResponseStatusException error) {

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", error.getStatusCode().value());

        if (error.getReason() != null) {
            body.put("message", error.getReason());
        }

        return ResponseEntity.status(error.getStatusCode())
                .headers(error.getHeaders())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }
}
