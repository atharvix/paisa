-- ==============================================================================
-- Migration 002: Kaigi redesign features
--   * RSVP / host-approval registration flow (ticket statuses + attendee details)
--   * Event cover art, approval toggle and custom registration questions
--   * Followable host pages (bio, follows, announcements)
--   * In-app notifications, per-user notification preferences
--   * Transactional email outbox + 24h / 1h reminder flags
--
-- Idempotent: safe to run repeatedly against an existing antiscam_ticketing DB.
--   psql -U postgres -d antiscam_ticketing -f database/migrations/002_kaigi_rsvp_notifications_follows.sql
-- ==============================================================================

BEGIN;

-- ---------------------------------------------------------------- events
ALTER TABLE events ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cover_index SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cover_template VARCHAR(40);
ALTER TABLE events ADD COLUMN IF NOT EXISTS category VARCHAR(40);
ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_questions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Give existing events a varied pastel cover instead of all-lavender
UPDATE events SET cover_index = (id % 8) WHERE cover_index = 0 AND id % 8 <> 0;

-- ---------------------------------------------------------- host profiles
ALTER TABLE host_profiles ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE host_profiles ADD COLUMN IF NOT EXISTS tagline VARCHAR(160);
ALTER TABLE host_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- ---------------------------------------------------------------- tickets
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS attendee_name VARCHAR(255);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS attendee_email VARCHAR(255);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS registration_answers JSONB;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS show_profile BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS decided_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS reminder_24h_sent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS reminder_1h_sent BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_status_check;
ALTER TABLE tickets ADD CONSTRAINT tickets_status_check CHECK (status IN (
    'PAID_HELD_IN_ESCROW', 'CHECKED_IN', 'DISPUTE_FROZEN', 'AUTO_REFUNDED', 'SETTLED_RELEASED',
    'PENDING_APPROVAL', 'GOING', 'DECLINED'
));

-- One live RSVP (pending or going) per attendee per event. Paid escrow tickets are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tickets_active_rsvp
    ON tickets(event_id, user_id) WHERE status IN ('PENDING_APPROVAL', 'GOING');
CREATE INDEX IF NOT EXISTS idx_tickets_reminders_pending
    ON tickets(event_id) WHERE reminder_24h_sent = FALSE OR reminder_1h_sent = FALSE;

-- ----------------------------------------------------------- host follows
CREATE TABLE IF NOT EXISTS host_follows (
    id BIGSERIAL PRIMARY KEY,
    follower_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    host_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_host_follow UNIQUE (follower_user_id, host_user_id),
    CONSTRAINT chk_no_self_follow CHECK (follower_user_id <> host_user_id)
);
CREATE INDEX IF NOT EXISTS idx_host_follows_host ON host_follows(host_user_id);
CREATE INDEX IF NOT EXISTS idx_host_follows_follower ON host_follows(follower_user_id);

-- ------------------------------------------------------ host announcements
CREATE TABLE IF NOT EXISTS host_announcements (
    id BIGSERIAL PRIMARY KEY,
    host_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id BIGINT REFERENCES events(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_host_announcements_host ON host_announcements(host_user_id, created_at DESC);

-- ------------------------------------------------------------ notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN (
        'REGISTRATION_CONFIRMED', 'REGISTRATION_PENDING', 'REGISTRATION_APPROVED', 'REGISTRATION_DECLINED',
        'REGISTRATION_REQUEST', 'TICKET_PURCHASED', 'EVENT_REMINDER', 'EVENT_UPDATE',
        'ESCROW_STATUS', 'HOST_NEW_EVENT', 'HOST_ANNOUNCEMENT'
    )),
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    event_id BIGINT REFERENCES events(id) ON DELETE SET NULL,
    ticket_id BIGINT REFERENCES tickets(id) ON DELETE SET NULL,
    actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id) WHERE is_read = FALSE;

-- ------------------------------------------------- notification preferences
CREATE TABLE IF NOT EXISTS user_notification_prefs (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,      -- 24h / 1h event reminders
    host_updates_enabled BOOLEAN NOT NULL DEFAULT TRUE,   -- announcements, event changes
    new_events_enabled BOOLEAN NOT NULL DEFAULT TRUE,     -- new events from followed hosts
    approvals_enabled BOOLEAN NOT NULL DEFAULT TRUE,      -- host accepted / declined
    escrow_updates_enabled BOOLEAN NOT NULL DEFAULT TRUE, -- freeze / refund / payout changes
    email_enabled BOOLEAN NOT NULL DEFAULT TRUE,          -- channel: email
    in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,         -- channel: in-app bell
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------- email outbox
-- Java (and Python) enqueue rendered emails here; the Python APScheduler outbox
-- worker delivers them over SMTP (or marks them SIMULATED when SMTP is unset).
CREATE TABLE IF NOT EXISTS email_outbox (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    to_email VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    html_body TEXT NOT NULL,
    text_body TEXT,
    kind VARCHAR(50) NOT NULL,
    event_id BIGINT REFERENCES events(id) ON DELETE SET NULL,
    ticket_id BIGINT REFERENCES tickets(id) ON DELETE SET NULL,
    dedupe_key VARCHAR(160) UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'SIMULATED', 'FAILED')),
    attempts INT NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_email_outbox_pending ON email_outbox(created_at) WHERE status = 'PENDING';

COMMIT;
