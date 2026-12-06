package com.antiscam.ticketing.entity;

/**
 * In-app / email notification categories. Each maps to a user preference toggle so
 * attendees can mute a category without losing transactional messages.
 */
public enum NotificationType {
    REGISTRATION_CONFIRMED(Category.TRANSACTIONAL),
    REGISTRATION_PENDING(Category.TRANSACTIONAL),
    REGISTRATION_APPROVED(Category.APPROVALS),
    REGISTRATION_DECLINED(Category.APPROVALS),
    REGISTRATION_REQUEST(Category.APPROVALS),
    TICKET_PURCHASED(Category.TRANSACTIONAL),
    EVENT_REMINDER(Category.REMINDERS),
    EVENT_UPDATE(Category.HOST_UPDATES),
    ESCROW_STATUS(Category.ESCROW),
    HOST_NEW_EVENT(Category.NEW_EVENTS),
    HOST_ANNOUNCEMENT(Category.HOST_UPDATES);

    public enum Category { TRANSACTIONAL, APPROVALS, REMINDERS, HOST_UPDATES, NEW_EVENTS, ESCROW }

    private final Category category;

    NotificationType(Category category) { this.category = category; }

    public Category getCategory() { return category; }
}
