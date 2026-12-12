package com.sejal.e_commerce.controller;

import com.sejal.e_commerce.security.CurrentUser;
import com.sejal.e_commerce.service.ProfileService;
import org.springframework.web.bind.annotation.*;

/**
 * "My profile". There is no user id in the address on purpose: whose
 * profile it is always comes from the login token, so nobody can open or
 * change another person's details, not even by editing the request.
 */
@RestController
@RequestMapping("/users/me")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ProfileService.Profile get() {
        return profileService.get(CurrentUser.id());
    }

    @PutMapping
    public ProfileService.Profile update(@RequestBody ProfileService.Details details) {
        return profileService.update(CurrentUser.id(), details);
    }
}
