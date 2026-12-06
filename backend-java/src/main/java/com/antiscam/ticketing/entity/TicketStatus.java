package com.antiscam.ticketing.entity;

public enum TicketStatus {
    PAID_HELD_IN_ESCROW,
    CHECKED_IN,
    DISPUTE_FROZEN,
    AUTO_REFUNDED,
    SETTLED_RELEASED,
    // Free RSVP / host-approval registration lifecycle
    PENDING_APPROVAL,
    GOING,
    DECLINED;

    /** Statuses that represent a seat actually held by an attendee (counted as sold / going). */
    public static final java.util.List<TicketStatus> ISSUED = java.util.List.of(
            PAID_HELD_IN_ESCROW, CHECKED_IN, DISPUTE_FROZEN, SETTLED_RELEASED, GOING);

    /** Statuses whose holder should receive reminders and may check in. */
    public static final java.util.List<TicketStatus> ACTIVE = java.util.List.of(PAID_HELD_IN_ESCROW, GOING);
}
