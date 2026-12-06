package com.antiscam.ticketing.config;

import com.antiscam.ticketing.entity.User;
import com.antiscam.ticketing.repository.UserRepository;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/** Resolves the JWT principal (email) to a {@link User}; optional for public endpoints. */
@Component
public class CurrentUser {

    private final UserRepository userRepository;

    public CurrentUser(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User require(Authentication auth) {
        User u = optional(auth);
        if (u == null) throw new SecurityException("Authentication required");
        return u;
    }

    public User optional(Authentication auth) {
        if (auth == null || auth instanceof AnonymousAuthenticationToken || auth.getName() == null) return null;
        return userRepository.findByEmail(auth.getName()).orElse(null);
    }
}
