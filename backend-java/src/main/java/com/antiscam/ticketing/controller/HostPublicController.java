package com.antiscam.ticketing.controller;

import com.antiscam.ticketing.config.CurrentUser;
import com.antiscam.ticketing.dto.ApiResponse;
import com.antiscam.ticketing.dto.HostDTOs;
import com.antiscam.ticketing.service.HostPageService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Public host / calendar pages and follow toggles (follow requires sign-in). */
@RestController
@RequestMapping("/api/hosts")
public class HostPublicController {

    private final HostPageService hostPageService;
    private final CurrentUser currentUser;

    public HostPublicController(HostPageService hostPageService, CurrentUser currentUser) {
        this.hostPageService = hostPageService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<HostDTOs.HostSummary>>> list(Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(hostPageService.listHosts(currentUser.optional(auth))));
    }

    @GetMapping("/following")
    public ResponseEntity<ApiResponse<List<HostDTOs.HostSummary>>> following(Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(hostPageService.following(currentUser.require(auth))));
    }

    @GetMapping("/{hostId}")
    public ResponseEntity<ApiResponse<HostDTOs.HostPageResponse>> page(@PathVariable Long hostId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(hostPageService.hostPage(hostId, currentUser.optional(auth))));
    }

    @PostMapping("/{hostId}/follow")
    public ResponseEntity<ApiResponse<HostDTOs.FollowResponse>> follow(@PathVariable Long hostId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Following", hostPageService.follow(currentUser.require(auth), hostId)));
    }

    @DeleteMapping("/{hostId}/follow")
    public ResponseEntity<ApiResponse<HostDTOs.FollowResponse>> unfollow(@PathVariable Long hostId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Unfollowed", hostPageService.unfollow(currentUser.require(auth), hostId)));
    }
}
