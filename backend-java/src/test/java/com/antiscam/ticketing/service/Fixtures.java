package com.antiscam.ticketing.service;

import com.antiscam.ticketing.entity.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

final class Fixtures {
    private Fixtures() {}

    static Event event() {
        User host = new User();
        host.setId(7L);
        host.setFullName("Indie Hub");
        host.setEmail("host@example.com");
        Event e = new Event();
        e.setId(42L);
        e.setHost(host);
        e.setTitle("Founders, Coffee; & Code");
        e.setDescriptionMarkdown("## Agenda\n**Talks** and [demo](https://x.io), plus networking.");
        e.setVenueName("Social, Indiranagar");
        e.setVenueAddress("12th Main, Bengaluru");
        e.setVenueLatitude(new BigDecimal("12.9716"));
        e.setVenueLongitude(new BigDecimal("77.5946"));
        e.setStartTime(OffsetDateTime.of(2027, 1, 15, 18, 30, 0, 0, ZoneOffset.ofHoursMinutes(5, 30)));
        e.setEndTime(OffsetDateTime.of(2027, 1, 15, 21, 0, 0, 0, ZoneOffset.ofHoursMinutes(5, 30)));
        e.setStatus(EventStatus.VERIFIED_LIVE);
        e.setCoverIndex((short) 2);
        return e;
    }

    static Ticket ticket(Event e) {
        User u = new User();
        u.setId(99L);
        u.setFullName("Asha Rao");
        u.setEmail("asha@example.com");
        TicketTier tier = new TicketTier();
        tier.setId(5L);
        tier.setName("General");
        tier.setPrice(new BigDecimal("499.00"));
        tier.setEvent(e);
        Ticket t = new Ticket();
        t.setId(1001L);
        t.setEvent(e);
        t.setUser(u);
        t.setTicketTier(tier);
        t.setTicketNumber("TKT-EVT42-ABCD1234");
        t.setQrCodeSignature("deadbeef");
        t.setStatus(TicketStatus.PAID_HELD_IN_ESCROW);
        t.setPurchasePrice(new BigDecimal("499.00"));
        t.setAttendeeName("Asha Rao");
        return t;
    }
}
