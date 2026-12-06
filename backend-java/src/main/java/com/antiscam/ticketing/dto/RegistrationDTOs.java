package com.antiscam.ticketing.dto;

import com.antiscam.ticketing.entity.TicketStatus;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

public class RegistrationDTOs {

    /** Registration sheet payload: shared by free RSVP, approval requests and paid escrow checkout. */
    public static class RegistrationRequest {
        private Long ticketTierId;

        @Size(max = 120, message = "Name is too long")
        private String attendeeName;

        @Email(message = "Enter a valid email")
        @Size(max = 255)
        private String attendeeEmail;

        /** questionId -> answer (string, string[] or boolean). */
        private Map<String, Object> answers;

        private Boolean showProfile;

        @Size(max = 128)
        private String idempotencyKey;

        public RegistrationRequest() {}

        public Long getTicketTierId() { return ticketTierId; }
        public void setTicketTierId(Long ticketTierId) { this.ticketTierId = ticketTierId; }
        public String getAttendeeName() { return attendeeName; }
        public void setAttendeeName(String attendeeName) { this.attendeeName = attendeeName; }
        public String getAttendeeEmail() { return attendeeEmail; }
        public void setAttendeeEmail(String attendeeEmail) { this.attendeeEmail = attendeeEmail; }
        public Map<String, Object> getAnswers() { return answers; }
        public void setAnswers(Map<String, Object> answers) { this.answers = answers; }
        public Boolean getShowProfile() { return showProfile; }
        public void setShowProfile(Boolean showProfile) { this.showProfile = showProfile; }
        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    }

    public record HostRegistrationRow(Long ticketId, String ticketNumber, TicketStatus status, Long userId,
                                      String attendeeName, String attendeeEmail, String tierName, BigDecimal price,
                                      JsonNode answers, boolean showProfile, OffsetDateTime createdAt,
                                      OffsetDateTime decidedAt, OffsetDateTime checkedInAt) {}

    public record HostRegistrationsResponse(Long eventId, String eventTitle, boolean requiresApproval,
                                            long pendingCount, long goingCount, List<HostRegistrationRow> registrations) {}

    public record Guest(String name, String initials, int colorIndex) {}

    /** "Who's coming": visible to confirmed guests and the host; others see a count + lock reason. */
    public record GuestListResponse(long goingCount, boolean visible, String lockedReason, List<Guest> guests) {}
}
