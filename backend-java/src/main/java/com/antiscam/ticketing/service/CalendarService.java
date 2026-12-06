package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Event;
import com.antiscam.ticketing.entity.EventStatus;
import com.antiscam.ticketing.entity.Ticket;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/**
 * Google Calendar "TEMPLATE" links and RFC 5545 iCalendar (.ics) exports for events and tickets.
 */
@Service
public class CalendarService {

    private static final DateTimeFormatter UTC_STAMP = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public CalendarService() {}

    /** Visible for tests. */
    public CalendarService(String frontendUrl) { this.frontendUrl = frontendUrl; }

    public String eventUrl(Event e) { return trimSlash(frontendUrl) + "/events/" + e.getId(); }

    public String ticketUrl(Ticket t) { return trimSlash(frontendUrl) + "/tickets/" + t.getId(); }

    public String hostUrl(Long hostId) { return trimSlash(frontendUrl) + "/hosts/" + hostId; }

    public String discoverUrl() { return trimSlash(frontendUrl) + "/discover"; }

    public String location(Event e) { return e.getVenueName() + ", " + e.getVenueAddress(); }

    /** https://calendar.google.com/calendar/render?action=TEMPLATE prefilled with title, UTC times, venue and link. */
    public String googleCalendarUrl(Event e, Ticket ticket) {
        String link = ticket != null ? ticketUrl(ticket) : eventUrl(e);
        String details = plainSummary(e.getDescriptionMarkdown(), 600)
                + "\n\n" + (ticket != null ? "Your ticket (" + ticket.getTicketNumber() + "): " : "Event page: ") + link
                + "\nEscrow protected by Veritix.";
        return "https://calendar.google.com/calendar/render?action=TEMPLATE"
                + "&text=" + enc(e.getTitle())
                + "&dates=" + stamp(e.getStartTime()) + "/" + stamp(e.getEndTime())
                + "&details=" + enc(details)
                + "&location=" + enc(location(e))
                + "&ctz=Asia%2FKolkata";
    }

    /** RFC 5545 VCALENDAR with one VEVENT and a 1-hour display alarm. Lines are CRLF-terminated and folded at 75 octets. */
    public String ics(Event e, Ticket ticket) {
        String link = ticket != null ? ticketUrl(ticket) : eventUrl(e);
        String uid = "veritix-event-" + e.getId() + (ticket != null ? "-ticket-" + ticket.getId() : "") + "@veritix.app";
        String description = plainSummary(e.getDescriptionMarkdown(), 1000)
                + (ticket != null ? "\n\nTicket: " + ticket.getTicketNumber() + " (" + ticket.getTicketTier().getName() + ")" : "")
                + "\n" + link;
        StringBuilder sb = new StringBuilder();
        line(sb, "BEGIN:VCALENDAR");
        line(sb, "VERSION:2.0");
        line(sb, "PRODID:-//Veritix//Escrow Ticketing//EN");
        line(sb, "CALSCALE:GREGORIAN");
        line(sb, "METHOD:PUBLISH");
        line(sb, "BEGIN:VEVENT");
        line(sb, "UID:" + uid);
        line(sb, "DTSTAMP:" + stamp(OffsetDateTime.now()));
        line(sb, "DTSTART:" + stamp(e.getStartTime()));
        line(sb, "DTEND:" + stamp(e.getEndTime()));
        line(sb, "SUMMARY:" + escapeText(e.getTitle()));
        line(sb, "DESCRIPTION:" + escapeText(description));
        line(sb, "LOCATION:" + escapeText(location(e)));
        if (e.getVenueLatitude() != null && e.getVenueLongitude() != null) {
            line(sb, "GEO:" + e.getVenueLatitude().toPlainString() + ";" + e.getVenueLongitude().toPlainString());
        }
        line(sb, "URL:" + link);
        line(sb, "STATUS:" + (e.getStatus() == EventStatus.CANCELED ? "CANCELLED" : "CONFIRMED"));
        line(sb, "BEGIN:VALARM");
        line(sb, "TRIGGER:-PT1H");
        line(sb, "ACTION:DISPLAY");
        line(sb, "DESCRIPTION:" + escapeText(e.getTitle() + " starts in 1 hour"));
        line(sb, "END:VALARM");
        line(sb, "END:VEVENT");
        line(sb, "END:VCALENDAR");
        return sb.toString();
    }

    public static String icsFilename(Event e) {
        String slug = e.getTitle().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        if (slug.isEmpty()) slug = "event";
        if (slug.length() > 60) slug = slug.substring(0, 60);
        return slug + ".ics";
    }

    // ------------------------------------------------------------------ helpers

    static String stamp(OffsetDateTime t) { return UTC_STAMP.format(t.withOffsetSameInstant(ZoneOffset.UTC)); }

    static String enc(String s) { return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8).replace("+", "%20"); }

    /** RFC 5545 §3.3.11 TEXT escaping. */
    static String escapeText(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
                .replace("\r\n", "\\n").replace("\n", "\\n").replace("\r", "\\n");
    }

    /** Appends a content line folded at 75 octets (RFC 5545 §3.1) without splitting UTF-8 sequences. */
    static void line(StringBuilder sb, String content) {
        int octets = 0;
        int limit = 75;
        for (int i = 0; i < content.length(); ) {
            int cp = content.codePointAt(i);
            int len = new String(Character.toChars(cp)).getBytes(StandardCharsets.UTF_8).length;
            if (octets + len > limit) {
                sb.append("\r\n ");
                octets = 1;
                limit = 75;
            }
            sb.appendCodePoint(cp);
            octets += len;
            i += Character.charCount(cp);
        }
        sb.append("\r\n");
    }

    /** Markdown → short plain text for calendar descriptions. */
    static String plainSummary(String md, int max) {
        if (md == null) return "";
        String s = md.replaceAll("!\\[[^]]*]\\([^)]*\\)", "")
                .replaceAll("\\[([^]]+)]\\([^)]*\\)", "$1")
                .replaceAll("(?m)^\\s{0,3}#{1,6}\\s*", "")
                .replaceAll("(?m)^\\s*>\\s?", "")
                .replaceAll("[*_`]", "")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
        return s.length() <= max ? s : s.substring(0, max - 1).trim() + "…";
    }

    private static String trimSlash(String u) { return u.endsWith("/") ? u.substring(0, u.length() - 1) : u; }
}
