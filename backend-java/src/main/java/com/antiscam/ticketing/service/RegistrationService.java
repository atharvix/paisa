package com.antiscam.ticketing.service;

import com.antiscam.ticketing.dto.CheckoutDTOs;
import com.antiscam.ticketing.dto.RegistrationDTOs;
import com.antiscam.ticketing.entity.*;
import com.antiscam.ticketing.repository.EventRepository;
import com.antiscam.ticketing.repository.HostProfileRepository;
import com.antiscam.ticketing.repository.TicketRepository;
import com.antiscam.ticketing.repository.TicketTierRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * Free RSVP and host-approval registration (Kaigi registration sheet).
 *
 * <ul>
 *   <li>Free tier, no approval: instant {@code GOING} ticket (seat counted as sold under a row lock).</li>
 *   <li>Free tier, approval required: {@code PENDING_APPROVAL}; the host approves ({@code GOING}, seat taken
 *       at approval time) or declines ({@code DECLINED}).</li>
 *   <li>Paid tiers are rejected here: they always go through Razorpay escrow checkout.</li>
 * </ul>
 */
@Service
public class RegistrationService {

    private static final Logger log = LoggerFactory.getLogger(RegistrationService.class);
    private static final List<TicketStatus> LIVE_RSVP = List.of(TicketStatus.PENDING_APPROVAL, TicketStatus.GOING);

    private final EventRepository eventRepository;
    private final TicketRepository ticketRepository;
    private final TicketTierRepository ticketTierRepository;
    private final HostProfileRepository hostProfileRepository;
    private final TicketSigningService signingService;
    private final RegistrationQuestions registrationQuestions;
    private final NotificationService notificationService;
    private final CalendarService calendarService;
    private final TicketBookingService bookingService;

    @PersistenceContext
    private EntityManager entityManager;

    public RegistrationService(EventRepository eventRepository,
                               TicketRepository ticketRepository,
                               TicketTierRepository ticketTierRepository,
                               HostProfileRepository hostProfileRepository,
                               TicketSigningService signingService,
                               RegistrationQuestions registrationQuestions,
                               NotificationService notificationService,
                               CalendarService calendarService,
                               TicketBookingService bookingService) {
        this.eventRepository = eventRepository;
        this.ticketRepository = ticketRepository;
        this.ticketTierRepository = ticketTierRepository;
        this.hostProfileRepository = hostProfileRepository;
        this.signingService = signingService;
        this.registrationQuestions = registrationQuestions;
        this.notificationService = notificationService;
        this.calendarService = calendarService;
        this.bookingService = bookingService;
    }

    // ------------------------------------------------------------------ attendee

    @Transactional
    public CheckoutDTOs.TicketDetailResponse register(User user, Long eventId, RegistrationDTOs.RegistrationRequest req) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Event not found"));
        if (event.getStatus() != EventStatus.VERIFIED_LIVE) {
            throw new IllegalStateException("This event is not open for registration (status: " + event.getStatus() + ")");
        }
        if (event.getEndTime().isBefore(OffsetDateTime.now())) {
            throw new IllegalStateException("This event has already ended");
        }
        if (event.getHost().getId().equals(user.getId())) {
            throw new IllegalStateException("You're hosting this event");
        }

        TicketTier tier = resolveFreeTier(event, req.getTicketTierId());

        // Idempotent: an existing pending / going RSVP is returned as-is.
        List<Ticket> mine = ticketRepository.findByEventIdAndUserIdOrderByCreatedAtDesc(eventId, user.getId());
        Optional<Ticket> live = mine.stream().filter(t -> LIVE_RSVP.contains(t.getStatus())).findFirst();
        if (live.isPresent()) return bookingService.mapToTicketDetail(live.get());
        if (Boolean.TRUE.equals(event.getRequiresApproval())
                && mine.stream().anyMatch(t -> t.getStatus() == TicketStatus.DECLINED)) {
            throw new IllegalStateException("The host declined your earlier request for this event");
        }
        if (req.getIdempotencyKey() != null && !req.getIdempotencyKey().isBlank()) {
            Optional<Ticket> byKey = ticketRepository.findByIdempotencyKey(req.getIdempotencyKey());
            if (byKey.isPresent()) {
                if (!byKey.get().getUser().getId().equals(user.getId())) throw new IllegalArgumentException("Idempotency key already used");
                return bookingService.mapToTicketDetail(byKey.get());
            }
        }

        String answers = registrationQuestions.validateAnswers(event.getRegistrationQuestions(), req.getAnswers());

        Ticket t = new Ticket();
        t.setTicketNumber("RSVP-EVT" + event.getId() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        t.setEvent(event);
        t.setUser(user);
        t.setPurchasePrice(tier.getPrice());
        t.setIdempotencyKey(req.getIdempotencyKey() != null && !req.getIdempotencyKey().isBlank()
                ? req.getIdempotencyKey() : "RSVP-" + UUID.randomUUID());
        t.setQrCodeSignature(signingService.signQrPayload(t.getTicketNumber(), user.getId(), event.getId()));
        t.setAttendeeName(notBlank(req.getAttendeeName()) ? req.getAttendeeName().trim() : user.getFullName());
        t.setAttendeeEmail(notBlank(req.getAttendeeEmail()) ? req.getAttendeeEmail().trim() : user.getEmail());
        t.setShowProfile(req.getShowProfile() == null || req.getShowProfile());
        t.setRegistrationAnswers(answers);

        if (Boolean.TRUE.equals(event.getRequiresApproval())) {
            t.setTicketTier(tier);
            t.setStatus(TicketStatus.PENDING_APPROVAL);
            t = ticketRepository.save(t);
            notifyPending(user, t);
            notifyHostOfRequest(t);
            log.info("RSVP request {} pending host approval for event {}", t.getTicketNumber(), eventId);
        } else {
            TicketTier locked = lockAndTakeSeat(tier.getId());
            t.setTicketTier(locked);
            t.setStatus(TicketStatus.GOING);
            t = ticketRepository.save(t);
            notifyConfirmed(user, t, NotificationType.REGISTRATION_CONFIRMED);
            log.info("RSVP {} confirmed (GOING) for event {}", t.getTicketNumber(), eventId);
        }
        return bookingService.mapToTicketDetail(t);
    }

    @Transactional(readOnly = true)
    public Optional<CheckoutDTOs.TicketDetailResponse> myRegistration(User user, Long eventId) {
        List<Ticket> mine = ticketRepository.findByEventIdAndUserIdOrderByCreatedAtDesc(eventId, user.getId());
        // Prefer a live ticket (going / paid / pending) over historical declined ones.
        Comparator<Ticket> rank = Comparator.comparingInt(t -> switch (t.getStatus()) {
            case GOING, PAID_HELD_IN_ESCROW, CHECKED_IN -> 0;
            case PENDING_APPROVAL -> 1;
            case DISPUTE_FROZEN, SETTLED_RELEASED -> 2;
            default -> 3;
        });
        return mine.stream().min(rank).map(bookingService::mapToTicketDetail);
    }

    @Transactional(readOnly = true)
    public RegistrationDTOs.GuestListResponse guests(User viewer, Long eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Event not found"));
        List<Ticket> going = ticketRepository.findByEventIdAndStatusIn(eventId, TicketStatus.ISSUED);
        boolean isHost = viewer != null && (event.getHost().getId().equals(viewer.getId()) || viewer.getRole() == Role.ROLE_ADMIN);
        boolean isGuest = viewer != null && going.stream().anyMatch(t -> t.getUser().getId().equals(viewer.getId()));
        if (!isHost && !isGuest) {
            boolean pending = viewer != null && ticketRepository.findByEventIdAndUserIdOrderByCreatedAtDesc(eventId, viewer.getId())
                    .stream().anyMatch(t -> t.getStatus() == TicketStatus.PENDING_APPROVAL);
            return new RegistrationDTOs.GuestListResponse(going.size(), false,
                    pending ? "Visible once approved" : "Register to see who's coming", List.of());
        }
        Map<Long, RegistrationDTOs.Guest> unique = new LinkedHashMap<>();
        for (Ticket t : going) {
            if (!Boolean.TRUE.equals(t.getShowProfile()) && !isHost) continue;
            String name = t.getAttendeeName() != null ? t.getAttendeeName() : t.getUser().getFullName();
            unique.putIfAbsent(t.getUser().getId(), new RegistrationDTOs.Guest(name, initials(name), (int) (t.getUser().getId() % 8)));
        }
        return new RegistrationDTOs.GuestListResponse(going.size(), true, null, new ArrayList<>(unique.values()));
    }

    // ------------------------------------------------------------------ host

    @Transactional(readOnly = true)
    public RegistrationDTOs.HostRegistrationsResponse registrationsForHost(User host, Long eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Event not found"));
        assertHostOf(host, event);
        List<RegistrationDTOs.HostRegistrationRow> rows = ticketRepository.findRegistrationsForHost(eventId).stream()
                .map(t -> new RegistrationDTOs.HostRegistrationRow(t.getId(), t.getTicketNumber(), t.getStatus(),
                        t.getUser().getId(),
                        t.getAttendeeName() != null ? t.getAttendeeName() : t.getUser().getFullName(),
                        t.getAttendeeEmail() != null ? t.getAttendeeEmail() : t.getUser().getEmail(),
                        t.getTicketTier().getName(), t.getPurchasePrice(),
                        t.getRegistrationAnswers() == null ? null : registrationQuestions.parse(t.getRegistrationAnswers()),
                        Boolean.TRUE.equals(t.getShowProfile()), t.getCreatedAt(), t.getDecidedAt(), t.getCheckedInAt()))
                .toList();
        long pending = rows.stream().filter(r -> r.status() == TicketStatus.PENDING_APPROVAL).count();
        long going = rows.stream().filter(r -> TicketStatus.ISSUED.contains(r.status())).count();
        return new RegistrationDTOs.HostRegistrationsResponse(eventId, event.getTitle(),
                Boolean.TRUE.equals(event.getRequiresApproval()), pending, going, rows);
    }

    @Transactional
    public CheckoutDTOs.TicketDetailResponse decide(User host, Long ticketId, boolean approve) {
        Ticket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new IllegalArgumentException("Registration not found"));
        Event event = t.getEvent();
        assertHostOf(host, event);
        if (t.getStatus() != TicketStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Registration is not pending (status: " + t.getStatus() + ")");
        }
        t.setDecidedAt(OffsetDateTime.now());
        if (approve) {
            t.setTicketTier(lockAndTakeSeat(t.getTicketTier().getId()));
            t.setStatus(TicketStatus.GOING);
            t = ticketRepository.save(t);
            notifyConfirmed(t.getUser(), t, NotificationType.REGISTRATION_APPROVED);
        } else {
            t.setStatus(TicketStatus.DECLINED);
            t = ticketRepository.save(t);
            notifyDeclined(t);
        }
        log.info("Host {} {} registration {}", host.getEmail(), approve ? "approved" : "declined", t.getTicketNumber());
        return bookingService.mapToTicketDetail(t);
    }

    // ------------------------------------------------------------------ helpers

    private TicketTier resolveFreeTier(Event event, Long tierId) {
        TicketTier tier;
        if (tierId != null) {
            tier = ticketTierRepository.findById(tierId)
                    .orElseThrow(() -> new IllegalArgumentException("Ticket tier not found"));
            if (!tier.getEvent().getId().equals(event.getId())) {
                throw new IllegalArgumentException("Ticket tier does not belong to this event");
            }
        } else {
            tier = event.getTicketTiers().stream().filter(x -> x.getPrice().signum() == 0).findFirst()
                    .orElseThrow(() -> new IllegalStateException("This event has no free RSVP tier. Buy a ticket instead."));
        }
        if (tier.getPrice().signum() > 0) {
            throw new IllegalStateException("'" + tier.getName() + "' is a paid ticket. Complete escrow checkout instead.");
        }
        return tier;
    }

    /** Pessimistic row lock on the tier, then convert one seat to sold (zero overselling). */
    private TicketTier lockAndTakeSeat(Long tierId) {
        TicketTier tier = ticketTierRepository.findByIdForUpdate(tierId)
                .orElseThrow(() -> new IllegalArgumentException("Ticket tier not found"));
        // The tier may already be managed (loaded before the lock): reload its committed counts under the lock.
        entityManager.refresh(tier, LockModeType.PESSIMISTIC_WRITE);
        if (tier.getAvailableSeats() <= 0) {
            throw new IllegalStateException("'" + tier.getName() + "' is full.");
        }
        tier.setSoldCount(tier.getSoldCount() + 1);
        return ticketTierRepository.save(tier);
    }

    private void assertHostOf(User user, Event event) {
        if (!event.getHost().getId().equals(user.getId()) && user.getRole() != Role.ROLE_ADMIN) {
            throw new SecurityException("Only the event host can manage registrations");
        }
    }

    private void notifyConfirmed(User user, Ticket t, NotificationType type) {
        Event e = t.getEvent();
        boolean approved = type == NotificationType.REGISTRATION_APPROVED;
        String rows = EmailTemplates.row("Ticket", EmailTemplates.esc(t.getTicketTier().getName() + " · " + t.getTicketNumber()))
                + EmailTemplates.row("Guest", EmailTemplates.esc(t.getAttendeeName()));
        String buttons = EmailTemplates.button("View ticket", calendarService.ticketUrl(t), true)
                + EmailTemplates.button("Add to Google Calendar", calendarService.googleCalendarUrl(e, t), false);
        String html = EmailTemplates.eventEmail("You're going",
                approved ? "You're in: " + e.getTitle() : "You're registered for " + e.getTitle(),
                approved ? "The host approved your request. Your ticket is ready." : "Your spot is saved. Show the QR code at the door.",
                e, rows, buttons, "We'll remind you 24 hours and 1 hour before it starts.");
        notificationService.notify(user, type,
                approved ? "Approved: " + e.getTitle() : "You're going to " + e.getTitle(),
                approved ? "The host accepted your request. Your ticket is in your wallet." : "Registration confirmed. Your ticket is in your wallet.",
                e.getId(), t.getId(), e.getHost().getId(),
                new NotificationService.EmailContent(
                        approved ? "You're in: " + e.getTitle() : "You're registered: " + e.getTitle(), html,
                        "You're going to " + e.getTitle() + ". " + calendarService.ticketUrl(t),
                        type.name(), type.name() + "-" + t.getId(), t.getAttendeeEmail()));
    }

    private void notifyPending(User user, Ticket t) {
        Event e = t.getEvent();
        String html = EmailTemplates.eventEmail("Request sent", "Request sent: " + e.getTitle(),
                "The host reviews every request for this event. We'll email you as soon as they decide.",
                e, EmailTemplates.row("Guest", EmailTemplates.esc(t.getAttendeeName())),
                EmailTemplates.button("View event", calendarService.eventUrl(e), true), null);
        notificationService.notify(user, NotificationType.REGISTRATION_PENDING,
                "Request sent: " + e.getTitle(), "You'll hear back from the host.",
                e.getId(), t.getId(), e.getHost().getId(),
                new NotificationService.EmailContent("Request received: " + e.getTitle(), html,
                        "Your request to join " + e.getTitle() + " is pending host approval.",
                        "REGISTRATION_PENDING", "REGISTRATION_PENDING-" + t.getId(), t.getAttendeeEmail()));
    }

    private void notifyHostOfRequest(Ticket t) {
        Event e = t.getEvent();
        notificationService.notify(e.getHost(), NotificationType.REGISTRATION_REQUEST,
                "New request: " + e.getTitle(), t.getAttendeeName() + " asked to join. Review it in your host studio.",
                e.getId(), t.getId(), t.getUser().getId(), null);
    }

    private void notifyDeclined(Ticket t) {
        Event e = t.getEvent();
        String html = EmailTemplates.eventEmail(null, "Update on your request",
                "The host couldn't fit you in for " + e.getTitle() + " this time. Thanks for your interest.",
                e, null, EmailTemplates.button("Discover other events", calendarService.discoverUrl(), true), null);
        notificationService.notify(t.getUser(), NotificationType.REGISTRATION_DECLINED,
                "Request declined: " + e.getTitle(), "The host couldn't approve your request this time.",
                e.getId(), t.getId(), e.getHost().getId(),
                new NotificationService.EmailContent("Update on your request: " + e.getTitle(), html,
                        "Your request to join " + e.getTitle() + " was declined.",
                        "REGISTRATION_DECLINED", "REGISTRATION_DECLINED-" + t.getId(), t.getAttendeeEmail()));
    }

    static String initials(String name) {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        String s = parts[0].substring(0, 1) + (parts.length > 1 ? parts[parts.length - 1].substring(0, 1) : "");
        return s.toUpperCase(Locale.ROOT);
    }

    private static boolean notBlank(String s) { return s != null && !s.isBlank(); }
}
