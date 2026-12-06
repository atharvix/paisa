package com.antiscam.ticketing.controller;

import com.antiscam.ticketing.config.CurrentUser;
import com.antiscam.ticketing.dto.ApiResponse;
import com.antiscam.ticketing.entity.Role;
import com.antiscam.ticketing.entity.Ticket;
import com.antiscam.ticketing.entity.TicketStatus;
import com.antiscam.ticketing.entity.User;
import com.antiscam.ticketing.repository.TicketRepository;
import com.antiscam.ticketing.service.CalendarService;
import com.antiscam.ticketing.service.WalletPassService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/** Ticket exports: Apple Wallet (.pkpass), Google Wallet, .ics and Google Calendar link. Owner (or admin) only. */
@RestController
@RequestMapping("/api/tickets/{ticketId}")
public class TicketExportController {

    private static final Logger log = LoggerFactory.getLogger(TicketExportController.class);
    private static final MediaType PKPASS = MediaType.parseMediaType("application/vnd.apple.pkpass");

    private final TicketRepository ticketRepository;
    private final WalletPassService walletPassService;
    private final CalendarService calendarService;
    private final CurrentUser currentUser;

    public TicketExportController(TicketRepository ticketRepository, WalletPassService walletPassService,
                                  CalendarService calendarService, CurrentUser currentUser) {
        this.ticketRepository = ticketRepository;
        this.walletPassService = walletPassService;
        this.calendarService = calendarService;
        this.currentUser = currentUser;
    }

    /**
     * Signed .pkpass when Apple certificates are configured; otherwise a JSON fallback with the pass content,
     * an .ics link and a Google Calendar link ({@code ?fallback=ics} returns the .ics file directly).
     */
    @GetMapping("/apple-wallet")
    @Transactional(readOnly = true)
    public ResponseEntity<?> appleWallet(@PathVariable Long ticketId,
                                         @RequestParam(required = false) String fallback,
                                         Authentication auth) {
        Ticket t = ownedIssuedTicket(ticketId, auth);
        if (walletPassService.isAppleConfigured()) {
            try {
                byte[] pkpass = walletPassService.buildSignedPkpass(t);
                return ResponseEntity.ok()
                        .contentType(PKPASS)
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + t.getTicketNumber() + ".pkpass\"")
                        .body(pkpass);
            } catch (Exception e) {
                log.error("Apple Wallet signing failed for ticket {}: {}", t.getTicketNumber(), e.getMessage());
                // fall through to the unsigned fallback
            }
        }
        if ("ics".equalsIgnoreCase(fallback)) return icsResponse(t);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("configured", false);
        body.put("reason", walletPassService.appleConfigurationHint());
        body.put("pass", walletPassService.buildPassJson(t, null, null));
        body.put("icsUrl", "/api/tickets/" + t.getId() + "/calendar.ics");
        body.put("googleCalendarUrl", calendarService.googleCalendarUrl(t.getEvent(), t));
        return ResponseEntity.ok(ApiResponse.ok("Apple Wallet signing is not configured on this server. Use the calendar file instead.", body));
    }

    @GetMapping("/google-wallet")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> googleWallet(@PathVariable Long ticketId, Authentication auth) {
        Ticket t = ownedIssuedTicket(ticketId, auth);
        Map<String, Object> body = new LinkedHashMap<>();
        if (walletPassService.isGoogleConfigured()) {
            try {
                body.put("configured", true);
                body.put("saveUrl", walletPassService.googleSaveUrl(t));
                return ResponseEntity.ok(ApiResponse.ok(body));
            } catch (Exception e) {
                log.error("Google Wallet signing failed for ticket {}: {}", t.getTicketNumber(), e.getMessage());
                body.clear();
            }
        }
        body.put("configured", false);
        body.put("payload", walletPassService.buildGooglePayload(t));
        body.put("icsUrl", "/api/tickets/" + t.getId() + "/calendar.ics");
        body.put("googleCalendarUrl", calendarService.googleCalendarUrl(t.getEvent(), t));
        return ResponseEntity.ok(ApiResponse.ok("Google Wallet is not configured on this server.", body));
    }

    @GetMapping("/calendar.ics")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> ics(@PathVariable Long ticketId, Authentication auth) {
        return icsResponse(ownedTicket(ticketId, auth));
    }

    @GetMapping("/google-calendar")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, String>>> googleCalendar(@PathVariable Long ticketId, Authentication auth) {
        Ticket t = ownedTicket(ticketId, auth);
        return ResponseEntity.ok(ApiResponse.ok(Map.of("url", calendarService.googleCalendarUrl(t.getEvent(), t))));
    }

    private ResponseEntity<byte[]> icsResponse(Ticket t) {
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "calendar", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + CalendarService.icsFilename(t.getEvent()) + "\"")
                .body(calendarService.ics(t.getEvent(), t).getBytes(StandardCharsets.UTF_8));
    }

    private Ticket ownedTicket(Long ticketId, Authentication auth) {
        User user = currentUser.require(auth);
        Ticket t = ticketRepository.findById(ticketId).orElseThrow(() -> new IllegalArgumentException("Ticket not found"));
        if (!t.getUser().getId().equals(user.getId()) && user.getRole() != Role.ROLE_ADMIN) {
            throw new SecurityException("Unauthorized access to ticket");
        }
        return t;
    }

    /** Wallet passes carry a scannable QR, so only confirmed tickets get one. */
    private Ticket ownedIssuedTicket(Long ticketId, Authentication auth) {
        Ticket t = ownedTicket(ticketId, auth);
        if (!TicketStatus.ISSUED.contains(t.getStatus())) {
            throw new IllegalStateException("Wallet passes are only available for confirmed tickets (status: " + t.getStatus() + ")");
        }
        return t;
    }
}
