package com.antiscam.ticketing.controller;

import com.antiscam.ticketing.config.CurrentUser;
import com.antiscam.ticketing.dto.ApiResponse;
import com.antiscam.ticketing.dto.CheckoutDTOs;
import com.antiscam.ticketing.dto.RegistrationDTOs;
import com.antiscam.ticketing.entity.Event;
import com.antiscam.ticketing.entity.TicketStatus;
import com.antiscam.ticketing.entity.User;
import com.antiscam.ticketing.repository.EventRepository;
import com.antiscam.ticketing.service.CalendarService;
import com.antiscam.ticketing.service.RegistrationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.Map;

/** Attendee-facing registration (RSVP / approval request) and public calendar exports for an event. */
@RestController
@RequestMapping("/api/events/{eventId}")
public class RegistrationController {

    private final RegistrationService registrationService;
    private final CalendarService calendarService;
    private final EventRepository eventRepository;
    private final CurrentUser currentUser;

    public RegistrationController(RegistrationService registrationService, CalendarService calendarService,
                                  EventRepository eventRepository, CurrentUser currentUser) {
        this.registrationService = registrationService;
        this.calendarService = calendarService;
        this.eventRepository = eventRepository;
        this.currentUser = currentUser;
    }

    /** Free RSVP (instant GOING) or approval request (PENDING_APPROVAL). Paid tiers use /api/bookings. */
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<CheckoutDTOs.TicketDetailResponse>> register(
            @PathVariable Long eventId,
            @Valid @RequestBody RegistrationDTOs.RegistrationRequest request,
            Authentication auth) {
        User user = currentUser.require(auth);
        CheckoutDTOs.TicketDetailResponse t = registrationService.register(user, eventId, request);
        String msg = t.getStatus() == TicketStatus.PENDING_APPROVAL ? "Request sent. The host will review it." : "You're going. Ticket saved.";
        return ResponseEntity.ok(ApiResponse.ok(msg, t));
    }

    @GetMapping("/my-registration")
    public ResponseEntity<ApiResponse<CheckoutDTOs.TicketDetailResponse>> myRegistration(
            @PathVariable Long eventId, Authentication auth) {
        User user = currentUser.require(auth);
        return ResponseEntity.ok(ApiResponse.ok(registrationService.myRegistration(user, eventId).orElse(null)));
    }

    @GetMapping("/guests")
    public ResponseEntity<ApiResponse<RegistrationDTOs.GuestListResponse>> guests(
            @PathVariable Long eventId, Authentication auth) {
        return ResponseEntity.ok(ApiResponse.ok(registrationService.guests(currentUser.optional(auth), eventId)));
    }

    /** Public .ics download for the event. */
    @GetMapping(value = "/calendar.ics")
    public ResponseEntity<byte[]> eventIcs(@PathVariable Long eventId) {
        Event e = eventRepository.findById(eventId).orElseThrow(() -> new IllegalArgumentException("Event not found"));
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "calendar", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + CalendarService.icsFilename(e) + "\"")
                .body(calendarService.ics(e, null).getBytes(StandardCharsets.UTF_8));
    }

    /** Prefilled Google Calendar TEMPLATE link for the event. */
    @GetMapping("/google-calendar")
    public ResponseEntity<ApiResponse<Map<String, String>>> googleCalendar(@PathVariable Long eventId) {
        Event e = eventRepository.findById(eventId).orElseThrow(() -> new IllegalArgumentException("Event not found"));
        return ResponseEntity.ok(ApiResponse.ok(Map.of("url", calendarService.googleCalendarUrl(e, null))));
    }
}
