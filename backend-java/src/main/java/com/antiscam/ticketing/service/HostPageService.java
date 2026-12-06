package com.antiscam.ticketing.service;

import com.antiscam.ticketing.dto.EventResponses;
import com.antiscam.ticketing.dto.HostDTOs;
import com.antiscam.ticketing.entity.*;
import com.antiscam.ticketing.repository.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * Public host / calendar pages (Kaigi {@code openHost()}), follow / unfollow, and host announcements
 * that fan out to followers (in-app + email, honouring each follower's preferences).
 */
@Service
public class HostPageService {

    private static final List<EventStatus> PUBLIC_STATUSES = List.of(
            EventStatus.VERIFIED_LIVE, EventStatus.COMPLETED, EventStatus.RELEASED_SETTLED, EventStatus.FROZEN_DISPUTE);

    private final UserRepository userRepository;
    private final HostProfileRepository hostProfileRepository;
    private final HostFollowRepository followRepository;
    private final HostAnnouncementRepository announcementRepository;
    private final EventRepository eventRepository;
    private final TicketRepository ticketRepository;
    private final EventService eventService;
    private final NotificationService notificationService;
    private final CalendarService calendarService;

    public HostPageService(UserRepository userRepository,
                           HostProfileRepository hostProfileRepository,
                           HostFollowRepository followRepository,
                           HostAnnouncementRepository announcementRepository,
                           EventRepository eventRepository,
                           TicketRepository ticketRepository,
                           EventService eventService,
                           NotificationService notificationService,
                           CalendarService calendarService) {
        this.userRepository = userRepository;
        this.hostProfileRepository = hostProfileRepository;
        this.followRepository = followRepository;
        this.announcementRepository = announcementRepository;
        this.eventRepository = eventRepository;
        this.ticketRepository = ticketRepository;
        this.eventService = eventService;
        this.notificationService = notificationService;
        this.calendarService = calendarService;
    }

    // ------------------------------------------------------------------ reads

    /** Discover "Calendars": KYC-verified hosts. */
    @Transactional(readOnly = true)
    public List<HostDTOs.HostSummary> listHosts(User viewer) {
        OffsetDateTime now = OffsetDateTime.now();
        return hostProfileRepository.findAll().stream()
                .filter(p -> p.getKycStatus() == KycStatus.VERIFIED)
                .map(p -> summary(p, viewer, now))
                .sorted(Comparator.comparingLong(HostDTOs.HostSummary::upcomingCount).reversed()
                        .thenComparing(HostDTOs.HostSummary::name))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<HostDTOs.HostSummary> following(User viewer) {
        OffsetDateTime now = OffsetDateTime.now();
        return followRepository.findByFollowerUserId(viewer.getId()).stream()
                .map(f -> hostProfileRepository.findByUserId(f.getHostUserId()).orElse(null))
                .filter(Objects::nonNull)
                .map(p -> summary(p, viewer, now))
                .toList();
    }

    @Transactional(readOnly = true)
    public HostDTOs.HostPageResponse hostPage(Long hostId, User viewer) {
        User host = requireHost(hostId);
        HostProfile profile = hostProfileRepository.findByUserId(hostId).orElse(null);
        OffsetDateTime now = OffsetDateTime.now();

        List<Event> events = eventRepository.findByHostId(hostId).stream()
                .filter(e -> PUBLIC_STATUSES.contains(e.getStatus()))
                .toList();
        List<EventResponses.EventDetailResponse> upcoming = events.stream()
                .filter(e -> e.getStatus() == EventStatus.VERIFIED_LIVE && e.getEndTime().isAfter(now))
                .sorted(Comparator.comparing(Event::getStartTime))
                .map(eventService::mapToDetailResponse).toList();
        List<EventResponses.EventDetailResponse> past = events.stream()
                .filter(e -> !(e.getStatus() == EventStatus.VERIFIED_LIVE && e.getEndTime().isAfter(now)))
                .sorted(Comparator.comparing(Event::getStartTime).reversed())
                .limit(24)
                .map(eventService::mapToDetailResponse).toList();

        List<HostDTOs.AnnouncementDTO> announcements = announcementRepository.findTop10ByHostUserIdOrderByCreatedAtDesc(hostId)
                .stream().map(this::toDto).toList();

        String name = displayName(host, profile);
        return new HostDTOs.HostPageResponse(hostId, name,
                profile != null ? profile.getTagline() : null,
                profile != null ? profile.getBio() : null,
                profile != null ? profile.getAvatarUrl() : null,
                RegistrationService.initials(name), colorIndex(hostId),
                profile != null && profile.getKycStatus() == KycStatus.VERIFIED,
                host.getCreatedAt(),
                followRepository.countByHostUserId(hostId),
                viewer != null && followRepository.existsByFollowerUserIdAndHostUserId(viewer.getId(), hostId),
                viewer != null && viewer.getId().equals(hostId),
                upcoming, past, announcements);
    }

    // ------------------------------------------------------------------ follow

    @Transactional
    public HostDTOs.FollowResponse follow(User viewer, Long hostId) {
        requireHost(hostId);
        if (viewer.getId().equals(hostId)) throw new IllegalArgumentException("You can't follow yourself");
        if (!followRepository.existsByFollowerUserIdAndHostUserId(viewer.getId(), hostId)) {
            try {
                followRepository.saveAndFlush(new HostFollow(viewer.getId(), hostId));
            } catch (DataIntegrityViolationException alreadyFollowing) {
                // concurrent double-tap: the unique constraint already guarantees a single follow row
            }
        }
        return new HostDTOs.FollowResponse(hostId, true, followRepository.countByHostUserId(hostId));
    }

    @Transactional
    public HostDTOs.FollowResponse unfollow(User viewer, Long hostId) {
        followRepository.findByFollowerUserIdAndHostUserId(viewer.getId(), hostId).ifPresent(followRepository::delete);
        followRepository.flush();
        return new HostDTOs.FollowResponse(hostId, false, followRepository.countByHostUserId(hostId));
    }

    // ------------------------------------------------------------------ host actions

    @Transactional
    public HostDTOs.HostPageResponse updateProfile(User host, HostDTOs.HostProfileUpdateRequest req) {
        HostProfile profile = hostProfileRepository.findByUserId(host.getId())
                .orElseThrow(() -> new IllegalStateException("Host profile not found. Complete KYC onboarding first."));
        if (req.getBio() != null) profile.setBio(req.getBio().trim());
        if (req.getTagline() != null) profile.setTagline(req.getTagline().trim());
        if (req.getAvatarUrl() != null) {
            String url = req.getAvatarUrl().trim();
            if (!url.isEmpty() && !url.matches("(?i)^https://\\S+$")) throw new IllegalArgumentException("Avatar URL must be https");
            profile.setAvatarUrl(url.isEmpty() ? null : url);
        }
        hostProfileRepository.save(profile);
        return hostPage(host.getId(), host);
    }

    /** Posts an announcement and notifies followers (and ticket holders of the linked event). */
    @Transactional
    public HostDTOs.AnnouncementDTO postAnnouncement(User host, HostDTOs.AnnouncementRequest req) {
        Event event = null;
        if (req.getEventId() != null) {
            event = eventRepository.findById(req.getEventId())
                    .orElseThrow(() -> new IllegalArgumentException("Event not found"));
            if (!event.getHost().getId().equals(host.getId()) && host.getRole() != Role.ROLE_ADMIN) {
                throw new SecurityException("You can only post updates for your own events");
            }
        }
        HostAnnouncement a = new HostAnnouncement();
        a.setHostUserId(host.getId());
        a.setEventId(event != null ? event.getId() : null);
        a.setTitle(req.getTitle().trim());
        a.setBody(req.getBody().trim());
        a = announcementRepository.save(a);

        Set<Long> recipients = new LinkedHashSet<>(followRepository.findFollowerIds(host.getId()));
        if (event != null) recipients.addAll(ticketRepository.findHolderIds(event.getId(), TicketStatus.ISSUED));
        recipients.remove(host.getId());

        String hostName = displayName(host, hostProfileRepository.findByUserId(host.getId()).orElse(null));
        final Event linked = event;
        final Long announcementId = a.getId();
        final String title = req.getTitle().trim();
        final String body = req.getBody().trim();
        String hostUrl = calendarService.hostUrl(host.getId());
        notificationService.notifyUsers(recipients, NotificationType.HOST_ANNOUNCEMENT,
                hostName + ": " + title, body, linked != null ? linked.getId() : null, host.getId(),
                u -> new NotificationService.EmailContent(hostName + ": " + title,
                        linked != null
                                ? EmailTemplates.eventEmail("Update from " + hostName, title, body, linked, null,
                                    EmailTemplates.button("View event", calendarService.eventUrl(linked), true), null)
                                : EmailTemplates.simpleEmail(title, body, EmailTemplates.button("Open " + hostName, hostUrl, true)),
                        hostName + ": " + title + "\n\n" + body,
                        "HOST_ANNOUNCEMENT", "HOST_ANNOUNCEMENT-" + announcementId + "-" + u.getId()));
        return toDto(a);
    }

    /** Called when an event goes live: tell everyone who follows the host. */
    @Transactional
    public int notifyFollowersOfNewEvent(Long eventId) {
        Event event = eventRepository.findById(eventId).orElseThrow(() -> new IllegalArgumentException("Event not found"));
        List<Long> followers = followRepository.findFollowerIds(event.getHost().getId());
        if (followers.isEmpty()) return 0;
        String hostName = displayName(event.getHost(), hostProfileRepository.findByUserId(event.getHost().getId()).orElse(null));
        String html = EmailTemplates.eventEmail("New from " + hostName, event.getTitle(),
                hostName + " just published a new event. Spots can go fast.", event, null,
                EmailTemplates.button("View event", calendarService.eventUrl(event), true)
                        + EmailTemplates.button("Add to Google Calendar", calendarService.googleCalendarUrl(event, null), false),
                "You're getting this because you follow " + hostName + ".");
        return notificationService.notifyUsers(followers, NotificationType.HOST_NEW_EVENT,
                "New event from " + hostName, event.getTitle() + " · " + EmailTemplates.when(event),
                event.getId(), event.getHost().getId(),
                u -> new NotificationService.EmailContent("New event from " + hostName + ": " + event.getTitle(), html,
                        hostName + " published " + event.getTitle() + ". " + calendarService.eventUrl(event),
                        "HOST_NEW_EVENT", "HOST_NEW_EVENT-" + event.getId() + "-" + u.getId()));
    }

    // ------------------------------------------------------------------ helpers

    private HostDTOs.HostSummary summary(HostProfile p, User viewer, OffsetDateTime now) {
        User u = p.getUser();
        String name = displayName(u, p);
        long upcoming = eventRepository.findByHostId(u.getId()).stream()
                .filter(e -> e.getStatus() == EventStatus.VERIFIED_LIVE && e.getEndTime().isAfter(now)).count();
        return new HostDTOs.HostSummary(u.getId(), name, p.getTagline(), RegistrationService.initials(name),
                colorIndex(u.getId()), p.getKycStatus() == KycStatus.VERIFIED,
                followRepository.countByHostUserId(u.getId()), upcoming,
                viewer != null && followRepository.existsByFollowerUserIdAndHostUserId(viewer.getId(), u.getId()));
    }

    private HostDTOs.AnnouncementDTO toDto(HostAnnouncement a) {
        String eventTitle = a.getEventId() == null ? null
                : eventRepository.findById(a.getEventId()).map(Event::getTitle).orElse(null);
        return new HostDTOs.AnnouncementDTO(a.getId(), a.getTitle(), a.getBody(), a.getEventId(), eventTitle, a.getCreatedAt());
    }

    private User requireHost(Long hostId) {
        User host = userRepository.findById(hostId).orElseThrow(() -> new IllegalArgumentException("Host not found"));
        if (host.getRole() != Role.ROLE_HOST && host.getRole() != Role.ROLE_ADMIN) {
            throw new IllegalArgumentException("Host not found");
        }
        return host;
    }

    static String displayName(User u, HostProfile p) {
        if (p != null && p.getBusinessName() != null && !p.getBusinessName().isBlank()) return p.getBusinessName();
        return u.getFullName();
    }

    static int colorIndex(Long id) { return (int) Math.floorMod(id, 8L); }
}
