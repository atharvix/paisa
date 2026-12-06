package com.antiscam.ticketing.service;

import com.antiscam.ticketing.dto.NotificationDTOs;
import com.antiscam.ticketing.entity.*;
import com.antiscam.ticketing.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Central fan-out for in-app notifications and transactional emails.
 * Every delivery honours {@link UserNotificationPrefs}: category toggles gate both channels,
 * the email / in-app toggles gate each channel. Emails are written to the {@code email_outbox}
 * table and delivered by the Python APScheduler worker (nudged right after commit).
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    /** Rendered email; {@code to} overrides the account email (e.g. email typed on the RSVP form). */
    public record EmailContent(String subject, String html, String text, String kind, String dedupeKey, String to) {
        public EmailContent(String subject, String html, String text, String kind, String dedupeKey) {
            this(subject, html, text, kind, dedupeKey, null);
        }
    }

    private final NotificationRepository notificationRepository;
    private final UserNotificationPrefsRepository prefsRepository;
    private final EmailOutboxRepository outboxRepository;
    private final UserRepository userRepository;
    private final InternalServiceClient internalServiceClient;
    private final TicketRepository ticketRepository;
    private final CalendarService calendarService;

    public NotificationService(NotificationRepository notificationRepository,
                               UserNotificationPrefsRepository prefsRepository,
                               EmailOutboxRepository outboxRepository,
                               UserRepository userRepository,
                               InternalServiceClient internalServiceClient,
                               TicketRepository ticketRepository,
                               CalendarService calendarService) {
        this.ticketRepository = ticketRepository;
        this.calendarService = calendarService;
        this.notificationRepository = notificationRepository;
        this.prefsRepository = prefsRepository;
        this.outboxRepository = outboxRepository;
        this.userRepository = userRepository;
        this.internalServiceClient = internalServiceClient;
    }

    // ------------------------------------------------------------------ delivery

    @Transactional
    public void notify(User recipient, NotificationType type, String title, String body,
                       Long eventId, Long ticketId, Long actorUserId, EmailContent email) {
        if (recipient == null) return;
        deliver(recipient, prefsFor(recipient.getId()), type, title, body, eventId, ticketId, actorUserId, email);
    }

    /**
     * Fan-out to many users (followers, ticket holders). The email factory is called per
     * recipient so each email can carry a per-user dedupe key.
     */
    @Transactional
    public int notifyUsers(Collection<Long> userIds, NotificationType type, String title, String body,
                           Long eventId, Long actorUserId, Function<User, EmailContent> emailFactory) {
        if (userIds == null || userIds.isEmpty()) return 0;
        Set<Long> unique = new LinkedHashSet<>(userIds);
        Map<Long, UserNotificationPrefs> prefs = prefsRepository.findByUserIdIn(unique).stream()
                .collect(Collectors.toMap(UserNotificationPrefs::getUserId, p -> p));
        int delivered = 0;
        for (User u : userRepository.findAllById(unique)) {
            if (!Boolean.TRUE.equals(u.getIsActive())) continue;
            UserNotificationPrefs p = prefs.getOrDefault(u.getId(), new UserNotificationPrefs(u.getId()));
            if (deliver(u, p, type, title, body, eventId, null, actorUserId,
                    emailFactory == null ? null : emailFactory.apply(u))) {
                delivered++;
            }
        }
        return delivered;
    }

    /** Notifies everyone holding a confirmed / paid ticket (cancellations, escrow freezes, disputes). */
    @Transactional
    public int notifyTicketHolders(Event event, NotificationType type, String title, String body) {
        List<Long> holders = ticketRepository.findHolderIds(event.getId(),
                List.of(TicketStatus.PAID_HELD_IN_ESCROW, TicketStatus.GOING, TicketStatus.CHECKED_IN,
                        TicketStatus.DISPUTE_FROZEN, TicketStatus.PENDING_APPROVAL));
        String html = EmailTemplates.eventEmail(null, title, body, event, null,
                EmailTemplates.button("View event", calendarService.eventUrl(event), true), null);
        long stamp = System.currentTimeMillis() / 60000; // one email per holder per minute per type
        return notifyUsers(holders, type, title, body, event.getId(), event.getHost().getId(),
                u -> new EmailContent(title, html, title + "\n\n" + body + "\n" + calendarService.eventUrl(event),
                        type.name(), type.name() + "-" + event.getId() + "-" + u.getId() + "-" + stamp));
    }

    private boolean deliver(User recipient, UserNotificationPrefs prefs, NotificationType type, String title, String body,
                            Long eventId, Long ticketId, Long actorUserId, EmailContent email) {
        if (!prefs.allows(type.getCategory())) {
            log.debug("User {} muted {} notifications", recipient.getId(), type.getCategory());
            return false;
        }
        if (Boolean.TRUE.equals(prefs.getInAppEnabled())) {
            Notification n = new Notification();
            n.setUserId(recipient.getId());
            n.setType(type);
            n.setTitle(truncate(title, 255));
            n.setBody(body);
            n.setEventId(eventId);
            n.setTicketId(ticketId);
            n.setActorUserId(actorUserId);
            notificationRepository.save(n);
        }
        if (email != null && Boolean.TRUE.equals(prefs.getEmailEnabled())) {
            String to = email.to() != null && !email.to().isBlank() ? email.to() : recipient.getEmail();
            enqueueEmail(recipient.getId(), to, email, eventId, ticketId);
        }
        return true;
    }

    @Transactional
    public void enqueueEmail(Long userId, String to, EmailContent email, Long eventId, Long ticketId) {
        if (to == null || to.isBlank()) return;
        if (email.dedupeKey() != null && outboxRepository.existsByDedupeKey(email.dedupeKey())) return;
        EmailOutbox row = new EmailOutbox();
        row.setUserId(userId);
        row.setToEmail(to.trim());
        row.setSubject(truncate(email.subject(), 255));
        row.setHtmlBody(email.html());
        row.setTextBody(email.text());
        row.setKind(email.kind());
        row.setEventId(eventId);
        row.setTicketId(ticketId);
        row.setDedupeKey(email.dedupeKey());
        outboxRepository.save(row);
        scheduleOutboxFlush();
    }

    private void scheduleOutboxFlush() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            // Register one flush per transaction, executed only once the outbox rows are committed.
            if (!TransactionSynchronizationManager.hasResource(this)) {
                TransactionSynchronizationManager.bindResource(this, Boolean.TRUE);
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        TransactionSynchronizationManager.unbindResourceIfPossible(NotificationService.this);
                        if (status == STATUS_COMMITTED) internalServiceClient.flushEmailOutboxAsync();
                    }
                });
            }
        } else {
            internalServiceClient.flushEmailOutboxAsync();
        }
    }

    // ------------------------------------------------------------------ inbox

    @Transactional(readOnly = true)
    public NotificationDTOs.NotificationListResponse list(User user, int limit) {
        List<NotificationDTOs.NotificationResponse> items = notificationRepository
                .findByUserIdOrderByCreatedAtDescIdDesc(user.getId(), PageRequest.of(0, Math.max(1, Math.min(limit, 100))))
                .stream().map(NotificationDTOs.NotificationResponse::from).toList();
        return new NotificationDTOs.NotificationListResponse(items, notificationRepository.countByUserIdAndIsReadFalse(user.getId()));
    }

    @Transactional(readOnly = true)
    public long unreadCount(User user) {
        return notificationRepository.countByUserIdAndIsReadFalse(user.getId());
    }

    @Transactional
    public int markAllRead(User user) {
        return notificationRepository.markAllRead(user.getId());
    }

    @Transactional
    public void markRead(User user, Long id) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found"));
        if (!n.getUserId().equals(user.getId())) throw new SecurityException("Not your notification");
        n.setIsRead(true);
        notificationRepository.save(n);
    }

    // ------------------------------------------------------------------ preferences

    @Transactional(readOnly = true)
    public UserNotificationPrefs prefsFor(Long userId) {
        return prefsRepository.findById(userId).orElseGet(() -> new UserNotificationPrefs(userId));
    }

    @Transactional
    public UserNotificationPrefs updatePrefs(User user, NotificationDTOs.PrefsDTO dto) {
        UserNotificationPrefs p = prefsRepository.findById(user.getId()).orElseGet(() -> new UserNotificationPrefs(user.getId()));
        if (dto.getRemindersEnabled() != null) p.setRemindersEnabled(dto.getRemindersEnabled());
        if (dto.getHostUpdatesEnabled() != null) p.setHostUpdatesEnabled(dto.getHostUpdatesEnabled());
        if (dto.getNewEventsEnabled() != null) p.setNewEventsEnabled(dto.getNewEventsEnabled());
        if (dto.getApprovalsEnabled() != null) p.setApprovalsEnabled(dto.getApprovalsEnabled());
        if (dto.getEscrowUpdatesEnabled() != null) p.setEscrowUpdatesEnabled(dto.getEscrowUpdatesEnabled());
        if (dto.getEmailEnabled() != null) p.setEmailEnabled(dto.getEmailEnabled());
        if (dto.getInAppEnabled() != null) p.setInAppEnabled(dto.getInAppEnabled());
        return prefsRepository.save(p);
    }

    private static String truncate(String s, int max) {
        return s == null ? "" : (s.length() <= max ? s : s.substring(0, max - 1) + "…");
    }
}
