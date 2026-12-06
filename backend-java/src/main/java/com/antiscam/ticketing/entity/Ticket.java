package com.antiscam.ticketing.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "tickets")
public class Ticket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ticket_number", nullable = false, unique = true, length = 64)
    private String ticketNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ticket_tier_id", nullable = false)
    private TicketTier ticketTier;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "purchase_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal purchasePrice;

    @Column(name = "payment_gateway_order_id", length = 128)
    private String paymentGatewayOrderId;

    @Column(name = "payment_gateway_payment_id", length = 128)
    private String paymentGatewayPaymentId;

    @Column(name = "idempotency_key", nullable = false, unique = true, length = 128)
    private String idempotencyKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private TicketStatus status = TicketStatus.PAID_HELD_IN_ESCROW;

    @Column(name = "qr_code_signature", nullable = false, columnDefinition = "TEXT")
    private String qrCodeSignature;

    @Column(name = "checked_in_at")
    private OffsetDateTime checkedInAt;

    @Column(name = "check_in_latitude", precision = 10, scale = 7)
    private BigDecimal checkInLatitude;

    @Column(name = "check_in_longitude", precision = 10, scale = 7)
    private BigDecimal checkInLongitude;

    @Column(name = "attendee_name")
    private String attendeeName;

    @Column(name = "attendee_email")
    private String attendeeEmail;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "registration_answers", columnDefinition = "jsonb")
    private String registrationAnswers;

    @Column(name = "show_profile", nullable = false)
    private Boolean showProfile = true;

    @Column(name = "decided_at")
    private OffsetDateTime decidedAt;

    @Column(name = "reminder_24h_sent", nullable = false)
    private Boolean reminder24hSent = false;

    @Column(name = "reminder_1h_sent", nullable = false)
    private Boolean reminder1hSent = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public Ticket() {}

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTicketNumber() { return ticketNumber; }
    public void setTicketNumber(String ticketNumber) { this.ticketNumber = ticketNumber; }
    public Event getEvent() { return event; }
    public void setEvent(Event event) { this.event = event; }
    public TicketTier getTicketTier() { return ticketTier; }
    public void setTicketTier(TicketTier ticketTier) { this.ticketTier = ticketTier; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public BigDecimal getPurchasePrice() { return purchasePrice; }
    public void setPurchasePrice(BigDecimal purchasePrice) { this.purchasePrice = purchasePrice; }
    public String getPaymentGatewayOrderId() { return paymentGatewayOrderId; }
    public void setPaymentGatewayOrderId(String paymentGatewayOrderId) { this.paymentGatewayOrderId = paymentGatewayOrderId; }
    public String getPaymentGatewayPaymentId() { return paymentGatewayPaymentId; }
    public void setPaymentGatewayPaymentId(String paymentGatewayPaymentId) { this.paymentGatewayPaymentId = paymentGatewayPaymentId; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public TicketStatus getStatus() { return status; }
    public void setStatus(TicketStatus status) { this.status = status; }
    public String getQrCodeSignature() { return qrCodeSignature; }
    public void setQrCodeSignature(String qrCodeSignature) { this.qrCodeSignature = qrCodeSignature; }
    public OffsetDateTime getCheckedInAt() { return checkedInAt; }
    public void setCheckedInAt(OffsetDateTime checkedInAt) { this.checkedInAt = checkedInAt; }
    public BigDecimal getCheckInLatitude() { return checkInLatitude; }
    public void setCheckInLatitude(BigDecimal checkInLatitude) { this.checkInLatitude = checkInLatitude; }
    public BigDecimal getCheckInLongitude() { return checkInLongitude; }
    public void setCheckInLongitude(BigDecimal checkInLongitude) { this.checkInLongitude = checkInLongitude; }
    public String getAttendeeName() { return attendeeName; }
    public void setAttendeeName(String attendeeName) { this.attendeeName = attendeeName; }
    public String getAttendeeEmail() { return attendeeEmail; }
    public void setAttendeeEmail(String attendeeEmail) { this.attendeeEmail = attendeeEmail; }
    public String getRegistrationAnswers() { return registrationAnswers; }
    public void setRegistrationAnswers(String registrationAnswers) { this.registrationAnswers = registrationAnswers; }
    public Boolean getShowProfile() { return showProfile; }
    public void setShowProfile(Boolean showProfile) { this.showProfile = showProfile; }
    public OffsetDateTime getDecidedAt() { return decidedAt; }
    public void setDecidedAt(OffsetDateTime decidedAt) { this.decidedAt = decidedAt; }
    public Boolean getReminder24hSent() { return reminder24hSent; }
    public void setReminder24hSent(Boolean reminder24hSent) { this.reminder24hSent = reminder24hSent; }
    public Boolean getReminder1hSent() { return reminder1hSent; }
    public void setReminder1hSent(Boolean reminder1hSent) { this.reminder1hSent = reminder1hSent; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
