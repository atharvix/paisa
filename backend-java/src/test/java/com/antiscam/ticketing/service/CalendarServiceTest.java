package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.Event;
import com.antiscam.ticketing.entity.EventStatus;
import com.antiscam.ticketing.entity.Ticket;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class CalendarServiceTest {

    private final CalendarService cal = new CalendarService("https://app.veritix.test/");

    @Test
    void googleCalendarLinkUsesUtcTemplate() {
        Event e = Fixtures.event();
        String url = cal.googleCalendarUrl(e, null);
        assertTrue(url.startsWith("https://calendar.google.com/calendar/render?action=TEMPLATE"));
        // 18:30 IST = 13:00Z
        assertTrue(url.contains("&dates=20270115T130000Z/20270115T153000Z"), url);
        assertTrue(url.contains("&text=Founders%2C%20Coffee%3B%20%26%20Code"), url);
        assertTrue(url.contains("ctz=Asia%2FKolkata"));
        assertTrue(url.contains(CalendarService.enc("https://app.veritix.test/events/42")));
    }

    @Test
    void icsIsRfc5545Shaped() {
        Event e = Fixtures.event();
        Ticket t = Fixtures.ticket(e);
        String ics = cal.ics(e, t);
        assertTrue(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
        assertTrue(ics.endsWith("END:VCALENDAR\r\n"));
        assertTrue(ics.contains("DTSTART:20270115T130000Z\r\n"));
        assertTrue(ics.contains("SUMMARY:Founders\\, Coffee\\; & Code\r\n"));
        assertTrue(ics.contains("GEO:12.9716;77.5946"));
        assertTrue(ics.contains("TRIGGER:-PT1H"));
        assertTrue(ics.contains("UID:veritix-event-42-ticket-1001@veritix.app"));
        for (String line : ics.split("\r\n")) {
            assertTrue(line.getBytes(StandardCharsets.UTF_8).length <= 75, "line too long: " + line);
            assertFalse(line.contains("\n"));
        }
    }

    @Test
    void canceledEventsAreMarkedCancelled() {
        Event e = Fixtures.event();
        e.setStatus(EventStatus.CANCELED);
        assertTrue(cal.ics(e, null).contains("STATUS:CANCELLED"));
    }

    @Test
    void foldingKeepsMultibyteCharactersIntact() {
        StringBuilder sb = new StringBuilder();
        CalendarService.line(sb, "DESCRIPTION:" + "₹".repeat(60));
        String unfolded = sb.toString().replace("\r\n ", "");
        assertEquals("DESCRIPTION:" + "₹".repeat(60) + "\r\n", unfolded);
    }

    @Test
    void filenameIsSlugged() {
        assertEquals("founders-coffee-code.ics", CalendarService.icsFilename(Fixtures.event()));
    }
}
