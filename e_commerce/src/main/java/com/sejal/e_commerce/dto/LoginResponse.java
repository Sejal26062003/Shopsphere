package com.sejal.e_commerce.dto;

import com.sejal.e_commerce.enums.Role;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginResponse {


    private String message;
    private Long userId;
    private String name;
    private String email;
    private Role role;
    private String token;

    // Failed login
    public LoginResponse(String message) {
        this.message = message;
    }

    // Successful login
    public LoginResponse(
            String message,
            Long userId,
            String name,
            String email,
            Role role,
            String token
    ) {

        this.message = message;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.token = token;
    }


}
