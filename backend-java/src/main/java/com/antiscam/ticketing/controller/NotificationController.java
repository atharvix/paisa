package com.antiscam.ticketing.controller;

import com.antiscam.ticketing.config.CurrentUser;
import com.antiscam.ticketing.dto.ApiResponse;
import com.antiscam.ticketing.dto.NotificationDTOs;
import com.antiscam.ticketing.entity.User;
import com.antiscam.ticketing.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final CurrentUser currentUser;

    public NotificationController(NotificationService notificationService, CurrentUser currentUser) {
        this.notificationService = notificationService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationDTOs.NotificationListResponse>> list(
            @RequestParam(defaultValue = "50") int limit, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(notificationService.list(currentUser.require(auth), limit)));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<NotificationDTOs.UnreadCountResponse>> unread(Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(new NotificationDTOs.UnreadCountResponse(
                notificationService.unreadCount(currentUser.require(auth)))));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> readAll(Authentication auth) {
        int n = notificationService.markAllRead(currentUser.require(auth));
        return ResponseEntity.ok(ApiResponse.ok("All caught up", Map.of("updated", n)));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<Void>> read(@PathVariable Long id, Authentication auth) {
        notificationService.markRead(currentUser.require(auth), id);
        return ResponseEntity.ok(ApiResponse.ok("Marked as read", null));
    }

    @GetMapping("/preferences")
    public ResponseEntity<ApiResponse<NotificationDTOs.PrefsDTO>> prefs(Authentication auth) {
        User u = currentUser.require(auth);
        return ResponseEntity.ok(ApiResponse.ok(NotificationDTOs.PrefsDTO.from(notificationService.prefsFor(u.getId()))));
    }

    @PutMapping("/preferences")
    public ResponseEntity<ApiResponse<NotificationDTOs.PrefsDTO>> updatePrefs(
            @RequestBody NotificationDTOs.PrefsDTO dto, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok("Preferences saved",
                NotificationDTOs.PrefsDTO.from(notificationService.updatePrefs(currentUser.require(auth), dto))));
    }
}
