package com.antiscam.ticketing.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;

public class HostDTOs {

    public record HostSummary(Long hostId, String name, String tagline, String initials, int colorIndex,
                              boolean verified, long followerCount, long upcomingCount, boolean following) {}

    public record AnnouncementDTO(Long id, String title, String body, Long eventId, String eventTitle,
                                  OffsetDateTime createdAt) {}

    public record HostPageResponse(Long hostId, String name, String tagline, String bio, String avatarUrl,
                                   String initials, int colorIndex, boolean verified, OffsetDateTime memberSince,
                                   long followerCount, boolean following, boolean isMe,
                                   List<EventResponses.EventDetailResponse> upcoming,
                                   List<EventResponses.EventDetailResponse> past,
                                   List<AnnouncementDTO> announcements) {}

    public record FollowResponse(Long hostId, boolean following, long followerCount) {}

    public static class AnnouncementRequest {
        @NotBlank(message = "Title is required")
        @Size(max = 200)
        private String title;

        @NotBlank(message = "Message is required")
        @Size(max = 4000)
        private String body;

        private Long eventId;

        public AnnouncementRequest() {}

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getBody() { return body; }
        public void setBody(String body) { this.body = body; }
        public Long getEventId() { return eventId; }
        public void setEventId(Long eventId) { this.eventId = eventId; }
    }

    public static class HostProfileUpdateRequest {
        @Size(max = 2000)
        private String bio;

        @Size(max = 160)
        private String tagline;

        @Size(max = 500)
        private String avatarUrl;

        public HostProfileUpdateRequest() {}

        public String getBio() { return bio; }
        public void setBio(String bio) { this.bio = bio; }
        public String getTagline() { return tagline; }
        public void setTagline(String tagline) { this.tagline = tagline; }
        public String getAvatarUrl() { return avatarUrl; }
        public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    }
}
