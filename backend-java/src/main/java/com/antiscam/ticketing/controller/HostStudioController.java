package com.antiscam.ticketing.controller;

import com.antiscam.ticketing.config.CurrentUser;
import com.antiscam.ticketing.dto.ApiResponse;
import com.antiscam.ticketing.dto.CheckoutDTOs;
import com.antiscam.ticketing.dto.HostDTOs;
import com.antiscam.ticketing.dto.RegistrationDTOs;
import com.antiscam.ticketing.service.HostPageService;
import com.antiscam.ticketing.service.RegistrationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** Host-only: approve / decline RSVP requests, edit the public host page, post announcements. */
@RestController
@RequestMapping("/api/host")
@PreAuthorize("hasAnyAuthority('ROLE_HOST', 'ROLE_ADMIN')")
public class HostStudioController {

    private final RegistrationService registrationService;
    private final HostPageService hostPageService;
    private final CurrentUser currentUser;

    public HostStudioController(RegistrationService registrationService, HostPageService hostPageService, CurrentUser currentUser) {
        this.registrationService = registrationService;
        this.hostPageService = hostPageService;
        this.currentUser = currentUser;
    }

    @GetMapping("/events/{eventId}/registrations")
    public ResponseEntity<ApiResponse<RegistrationDTOs.HostRegistrationsResponse>> registrations(
            @PathVariable Long eventId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(registrationService.registrationsForHost(currentUser.require(auth), eventId)));
    }

    @PostMapping("/registrations/{ticketId}/approve")
    public ResponseEntity<ApiResponse<CheckoutDTOs.TicketDetailResponse>> approve(@PathVariable Long ticketId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Guest approved", registrationService.decide(currentUser.require(auth), ticketId, true)));
    }

    @PostMapping("/registrations/{ticketId}/decline")
    public ResponseEntity<ApiResponse<CheckoutDTOs.TicketDetailResponse>> decline(@PathVariable Long ticketId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Request declined", registrationService.decide(currentUser.require(auth), ticketId, false)));
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<HostDTOs.HostPageResponse>> updateProfile(
            @Valid @RequestBody HostDTOs.HostProfileUpdateRequest req, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Host page updated", hostPageService.updateProfile(currentUser.require(auth), req)));
    }

    @PostMapping("/announcements")
    public ResponseEntity<ApiResponse<HostDTOs.AnnouncementDTO>> announce(
            @Valid @RequestBody HostDTOs.AnnouncementRequest req, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Announcement sent to your followers",
                hostPageService.postAnnouncement(currentUser.require(auth), req)));
    }
}
