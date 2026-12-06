package com.antiscam.ticketing.dto;

import com.antiscam.ticketing.entity.TicketStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import com.fasterxml.jackson.databind.JsonNode;

public class CheckoutDTOs {

    public static class CheckoutInitiateRequest {
        @NotNull(message = "Event ID is required")
        private Long eventId;

        @NotNull(message = "Ticket tier ID is required")
        private Long ticketTierId;

        @NotBlank(message = "Idempotency key is required")
        private String idempotencyKey;

        public CheckoutInitiateRequest() {}

        public Long getEventId() { return eventId; }
        public void setEventId(Long eventId) { this.eventId = eventId; }
        public Long getTicketTierId() { return ticketTierId; }
        public void setTicketTierId(Long ticketTierId) { this.ticketTierId = ticketTierId; }
        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

        // Optional registration-sheet details (name, email, host questions, profile visibility)
        private String attendeeName;
        private String attendeeEmail;
        private Map<String, Object> answers;
        private Boolean showProfile;

        public String getAttendeeName() { return attendeeName; }
        public void setAttendeeName(String attendeeName) { this.attendeeName = attendeeName; }
        public String getAttendeeEmail() { return attendeeEmail; }
        public void setAttendeeEmail(String attendeeEmail) { this.attendeeEmail = attendeeEmail; }
        public Map<String, Object> getAnswers() { return answers; }
        public void setAnswers(Map<String, Object> answers) { this.answers = answers; }
        public Boolean getShowProfile() { return showProfile; }
        public void setShowProfile(Boolean showProfile) { this.showProfile = showProfile; }
    }

    public static class OrderInitiateResponse {
        private String razorpayOrderId;
        private BigDecimal amount;
        private String currency;
        private String keyId;
        private String idempotencyKey;
        private Long ticketTierId;
        private String tierName;
        private String eventTitle;

        public OrderInitiateResponse() {}

        public String getRazorpayOrderId() { return razorpayOrderId; }
        public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }
        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public String getCurrency() { return currency; }
        public void setCurrency(String currency) { this.currency = currency; }
        public String getKeyId() { return keyId; }
        public void setKeyId(String keyId) { this.keyId = keyId; }
        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
        public Long getTicketTierId() { return ticketTierId; }
        public void setTicketTierId(Long ticketTierId) { this.ticketTierId = ticketTierId; }
        public String getTierName() { return tierName; }
        public void setTierName(String tierName) { this.tierName = tierName; }
        public String getEventTitle() { return eventTitle; }
        public void setEventTitle(String eventTitle) { this.eventTitle = eventTitle; }
    }

    public static class PaymentVerifyRequest {
        @NotBlank(message = "Razorpay order ID is required")
        private String razorpayOrderId;

        @NotBlank(message = "Razorpay payment ID is required")
        private String razorpayPaymentId;

        private String razorpaySignature;

        @NotBlank(message = "Idempotency key is required")
        private String idempotencyKey;

        public PaymentVerifyRequest() {}

        public String getRazorpayOrderId() { return razorpayOrderId; }
        public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }
        public String getRazorpayPaymentId() { return razorpayPaymentId; }
        public void setRazorpayPaymentId(String razorpayPaymentId) { this.razorpayPaymentId = razorpayPaymentId; }
        public String getRazorpaySignature() { return razorpaySignature; }
        public void setRazorpaySignature(String razorpaySignature) { this.razorpaySignature = razorpaySignature; }
        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

        /** Tier the seat was reserved on (sent by the app; older clients fall back to the reservation lookup). */
        private Long ticketTierId;
        private Long eventId;

        public Long getTicketTierId() { return ticketTierId; }
        public void setTicketTierId(Long ticketTierId) { this.ticketTierId = ticketTierId; }
        public Long getEventId() { return eventId; }
        public void setEventId(Long eventId) { this.eventId = eventId; }

        // Optional registration-sheet details (name, email, host questions, profile visibility)
        private String attendeeName;
        private String attendeeEmail;
        private Map<String, Object> answers;
        private Boolean showProfile;

        public String getAttendeeName() { return attendeeName; }
        public void setAttendeeName(String attendeeName) { this.attendeeName = attendeeName; }
        public String getAttendeeEmail() { return attendeeEmail; }
        public void setAttendeeEmail(String attendeeEmail) { this.attendeeEmail = attendeeEmail; }
        public Map<String, Object> getAnswers() { return answers; }
        public void setAnswers(Map<String, Object> answers) { this.answers = answers; }
        public Boolean getShowProfile() { return showProfile; }
        public void setShowProfile(Boolean showProfile) { this.showProfile = showProfile; }
    }

    public static class TicketDetailResponse {
        private Long id;
        private String ticketNumber;
        private Long eventId;
        private String eventTitle;
        private String venueName;
        private String venueAddress;
        private BigDecimal venueLatitude;
        private BigDecimal venueLongitude;
        private OffsetDateTime startTime;
        private OffsetDateTime endTime;
        private String tierName;
        private BigDecimal purchasePrice;
        private TicketStatus status;
        private String qrCodeSignature;
        private OffsetDateTime checkedInAt;
        private OffsetDateTime escrowReleaseTime;
        private String idempotencyKey;
        private Long hostId;
        private String hostName;
        private String eventStatus;
        private String escrowStatus;
        private Integer coverIndex;
        private String coverTemplate;
        private Boolean requiresApproval;
        private String attendeeName;
        private String attendeeEmail;
        private Boolean showProfile;
        private JsonNode registrationAnswers;
        private OffsetDateTime createdAt;
        private OffsetDateTime decidedAt;

        public TicketDetailResponse() {}

        public Long getHostId() { return hostId; }
        public void setHostId(Long hostId) { this.hostId = hostId; }
        public String getHostName() { return hostName; }
        public void setHostName(String hostName) { this.hostName = hostName; }
        public String getEventStatus() { return eventStatus; }
        public void setEventStatus(String eventStatus) { this.eventStatus = eventStatus; }
        public String getEscrowStatus() { return escrowStatus; }
        public void setEscrowStatus(String escrowStatus) { this.escrowStatus = escrowStatus; }
        public Integer getCoverIndex() { return coverIndex; }
        public void setCoverIndex(Integer coverIndex) { this.coverIndex = coverIndex; }
        public String getCoverTemplate() { return coverTemplate; }
        public void setCoverTemplate(String coverTemplate) { this.coverTemplate = coverTemplate; }
        public Boolean getRequiresApproval() { return requiresApproval; }
        public void setRequiresApproval(Boolean requiresApproval) { this.requiresApproval = requiresApproval; }
        public String getAttendeeName() { return attendeeName; }
        public void setAttendeeName(String attendeeName) { this.attendeeName = attendeeName; }
        public String getAttendeeEmail() { return attendeeEmail; }
        public void setAttendeeEmail(String attendeeEmail) { this.attendeeEmail = attendeeEmail; }
        public Boolean getShowProfile() { return showProfile; }
        public void setShowProfile(Boolean showProfile) { this.showProfile = showProfile; }
        public JsonNode getRegistrationAnswers() { return registrationAnswers; }
        public void setRegistrationAnswers(JsonNode registrationAnswers) { this.registrationAnswers = registrationAnswers; }
        public OffsetDateTime getCreatedAt() { return createdAt; }
        public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
        public OffsetDateTime getDecidedAt() { return decidedAt; }
        public void setDecidedAt(OffsetDateTime decidedAt) { this.decidedAt = decidedAt; }

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getTicketNumber() { return ticketNumber; }
        public void setTicketNumber(String ticketNumber) { this.ticketNumber = ticketNumber; }
        public Long getEventId() { return eventId; }
        public void setEventId(Long eventId) { this.eventId = eventId; }
        public String getEventTitle() { return eventTitle; }
        public void setEventTitle(String eventTitle) { this.eventTitle = eventTitle; }
        public String getVenueName() { return venueName; }
        public void setVenueName(String venueName) { this.venueName = venueName; }
        public String getVenueAddress() { return venueAddress; }
        public void setVenueAddress(String venueAddress) { this.venueAddress = venueAddress; }
        public BigDecimal getVenueLatitude() { return venueLatitude; }
        public void setVenueLatitude(BigDecimal venueLatitude) { this.venueLatitude = venueLatitude; }
        public BigDecimal getVenueLongitude() { return venueLongitude; }
        public void setVenueLongitude(BigDecimal venueLongitude) { this.venueLongitude = venueLongitude; }
        public OffsetDateTime getStartTime() { return startTime; }
        public void setStartTime(OffsetDateTime startTime) { this.startTime = startTime; }
        public OffsetDateTime getEndTime() { return endTime; }
        public void setEndTime(OffsetDateTime endTime) { this.endTime = endTime; }
        public String getTierName() { return tierName; }
        public void setTierName(String tierName) { this.tierName = tierName; }
        public BigDecimal getPurchasePrice() { return purchasePrice; }
        public void setPurchasePrice(BigDecimal purchasePrice) { this.purchasePrice = purchasePrice; }
        public TicketStatus getStatus() { return status; }
        public void setStatus(TicketStatus status) { this.status = status; }
        public String getQrCodeSignature() { return qrCodeSignature; }
        public void setQrCodeSignature(String qrCodeSignature) { this.qrCodeSignature = qrCodeSignature; }
        public OffsetDateTime getCheckedInAt() { return checkedInAt; }
        public void setCheckedInAt(OffsetDateTime checkedInAt) { this.checkedInAt = checkedInAt; }
        public OffsetDateTime getEscrowReleaseTime() { return escrowReleaseTime; }
        public void setEscrowReleaseTime(OffsetDateTime escrowReleaseTime) { this.escrowReleaseTime = escrowReleaseTime; }
        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    }
}
