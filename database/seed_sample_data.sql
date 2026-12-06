-- ==============================================================================
-- Veritix / Kaigi — Rich Realistic Sample Data Seed (Idempotent)
-- All demo users share password: Password123!
--   BCrypt hash: $2a$10$Wkm1qFka/ikkWNPwFadzLuM/P29kPEdCHC.jY5bX5Ou587DsIIBe6
-- Safe to run repeatedly on an initialized database (after schema.sql & seed_settings.sql).
-- ==============================================================================

BEGIN;

-- 1. Ensure Demo Users exist (Admins, Verified Hosts, Pending Host, Attendees)
INSERT INTO users (email, password_hash, full_name, phone, role, is_active)
VALUES
    ('host.design@studioblr.in',   '$2a$10$Wkm1qFka/ikkWNPwFadzLuM/P29kPEdCHC.jY5bX5Ou587DsIIBe6', 'Ananya Rao',    '+919845011223', 'ROLE_HOST', true),
    ('host.founders@indiechai.in', '$2a$10$Wkm1qFka/ikkWNPwFadzLuM/P29kPEdCHC.jY5bX5Ou587DsIIBe6', 'Kabir Verma',   '+919886033445', 'ROLE_HOST', true),
    ('host.pending@newvenue.in',   '$2a$10$Wkm1qFka/ikkWNPwFadzLuM/P29kPEdCHC.jY5bX5Ou587DsIIBe6', 'Meera Iyer',    '+919900155667', 'ROLE_HOST', true),
    ('attendee4@gmail.com',        '$2a$10$Wkm1qFka/ikkWNPwFadzLuM/P29kPEdCHC.jY5bX5Ou587DsIIBe6', 'Diya Kulkarni', '+919123456783', 'ROLE_ATTENDEE', true)
ON CONFLICT (email) DO NOTHING;

-- 2. Enrich Host Profiles (bios, taglines, verified & pending KYC)
UPDATE host_profiles hp
SET tagline = COALESCE(hp.tagline, 'Large-scale engineering summits & systems workshops'),
    bio     = COALESCE(hp.bio, 'TechFest India curates hands-on systems architecture summits across Bengaluru, Mumbai, and Delhi with 100% escrow-protected ticketing.')
FROM users u
WHERE hp.user_id = u.id AND u.email = 'host.verified@techfest.in';

INSERT INTO host_profiles (user_id, pan_number, bank_account_number, bank_ifsc, business_name, business_entity_type, razorpay_account_id, kyc_status, kyc_document_url, tagline, bio)
SELECT u.id, 'AABCS4321K', '50100239481120', 'HDFC0001204', 'Studio BLR Design Collective', 'PARTNERSHIP', 'acc_demo_studioblr_101', 'VERIFIED',
       'https://storage.antiscam.io/kyc/studioblr_pan.pdf',
       'Intimate typography, UI craft & design-systems salons',
       'Hosted in Indiranagar every alternate Thursday. Portfolios reviewed on RSVP so workshops stay hands-on and high-signal.'
FROM users u WHERE u.email = 'host.design@studioblr.in'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO host_profiles (user_id, pan_number, bank_account_number, bank_ifsc, business_name, business_entity_type, razorpay_account_id, kyc_status, kyc_document_url, tagline, bio)
SELECT u.id, 'BBCPK9876M', '00420155839201', 'ICIC0000042', 'Indie Chai Club', 'PROPRIETORSHIP', 'acc_demo_indiechai_202', 'VERIFIED',
       'https://storage.antiscam.io/kyc/indiechai_gst.pdf',
       'Morning walks, founder breakfasts & acoustic nights',
       'Zero-pitch gatherings for early-stage builders, musicians, and creatives in Koramangala & Indiranagar.'
FROM users u WHERE u.email = 'host.founders@indiechai.in'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO host_profiles (user_id, pan_number, bank_account_number, bank_ifsc, business_name, business_entity_type, razorpay_account_id, kyc_status, kyc_document_url, tagline, bio)
SELECT u.id, 'CCPMI1122P', '91901004422881', 'UTIB0000194', 'Skylight Live Spaces', 'INDIVIDUAL', NULL, 'PENDING',
       'https://storage.antiscam.io/kyc/skylight_kyc.pdf',
       'Rooftop synth & electronic listening rooms',
       'Curated late-night audiovisual sessions at verified rooftop venues.'
FROM users u WHERE u.email = 'host.pending@newvenue.in'
ON CONFLICT (user_id) DO NOTHING;

-- 3. Refresh Event #1 (if older/settled from test runs) so homepage & load test always have active primary flagship event
UPDATE events
SET start_time          = NOW() + INTERVAL '3 days',
    end_time            = NOW() + INTERVAL '3 days' + INTERVAL '8 hours',
    escrow_release_time = NOW() + INTERVAL '3 days' + INTERVAL '20 hours',
    status              = 'VERIFIED_LIVE',
    category            = COALESCE(category, 'AI'),
    cover_index         = 3,
    cover_template      = COALESCE(cover_template, 'blueprint')
WHERE title = 'Bengaluru AI & Distributed Systems Summit 2026';

UPDATE escrow_transfers et
SET on_hold_until  = e.escrow_release_time,
    status         = 'ON_HOLD',
    dispute_reason = NULL,
    released_at    = NULL
FROM events e
WHERE et.event_id = e.id
  AND e.title = 'Bengaluru AI & Distributed Systems Summit 2026';

-- 4. Insert diverse sample events (Free instant RSVP, Host-approval + custom questions, Paid escrow + custom questions, Music, Pending admin queue, Past archive)
INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Founders & Filter Coffee: Indiranagar Walk',
       E'A brisk 4 km morning walk ending at Third Wave Coffee on 12th Main.\n\n### Format\n- No slide decks or cold pitches\n- Meet 25 builders before 9 AM\n- Fresh filter coffee on arrival',
       '12th Main Park Gate, Indiranagar',
       '100 Feet Road & 12th Main, HAL 2nd Stage, Bengaluru 560038',
       12.9708200, 77.6412100,
       NOW() + INTERVAL '2 days', NOW() + INTERVAL '2 days' + INTERVAL '2 hours', NOW() + INTERVAL '2 days' + INTERVAL '14 hours',
       'VERIFIED_LIVE', 'https://storage.antiscam.io/venues/indiranagar_park_perm.pdf',
       FALSE, 4, 'sunrise', 'Startups', '[]'::jsonb
FROM users u WHERE u.email = 'host.founders@indiechai.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Founders & Filter Coffee: Indiranagar Walk');

INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Design Systems & Typography Critique',
       E'Bring one live component library or editorial layout you are shipping this month.\n\n### What we cover\n- Optical type sizing & vertical rhythm\n- Design tokens across web & mobile\n- Live peer critique in groups of 4',
       'Studio BLR Loft, 80 Feet Road',
       '721, 80 Feet Road, Indiranagar, Bengaluru 560038',
       12.9766100, 77.6384200,
       NOW() + INTERVAL '4 days', NOW() + INTERVAL '4 days' + INTERVAL '3 hours', NOW() + INTERVAL '4 days' + INTERVAL '15 hours',
       'VERIFIED_LIVE', 'https://storage.antiscam.io/venues/studioblr_lease_2026.pdf',
       TRUE, 0, 'editorial', 'Design',
       '[{"id":"q1","type":"one","label":"Primary craft","required":true,"options":["Product Design","Frontend Engineering","Design Systems"]},{"id":"q2","type":"website","label":"Portfolio or GitHub URL","required":true},{"id":"q3","type":"terms","label":"I agree to keep critique feedback constructive","required":true}]'::jsonb
FROM users u WHERE u.email = 'host.design@studioblr.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Design Systems & Typography Critique');

INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Rust & Bare-Metal Systems Workshop',
       E'Deep-dive half-day workshop building zero-allocation lock-free queues and Postgres advisory-lock workers.\n\n> *Escrow Protected*: Ticket funds stay locked until 12 hours after the workshop concludes.',
       'Church Street Tech Hub, Level 3',
       '45 Church Street, Shanthala Nagar, Bengaluru 560001',
       12.9749800, 77.6049500,
       NOW() + INTERVAL '6 days', NOW() + INTERVAL '6 days' + INTERVAL '5 hours', NOW() + INTERVAL '6 days' + INTERVAL '17 hours',
       'VERIFIED_LIVE', 'https://storage.antiscam.io/venues/church_street_hub.pdf',
       FALSE, 1, 'terminal', 'Tech',
       '[{"id":"q1","type":"github","label":"GitHub username","required":true},{"id":"q2","type":"short","label":"What systems project are you hacking on?","required":false}]'::jsonb
FROM users u WHERE u.email = 'host.verified@techfest.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Rust & Bare-Metal Systems Workshop');

INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Koramangala Acoustic & Chai Evening',
       E'Intimate courtyard acoustic sets featuring three indie singer-songwriters.\n\nBring a friend, grab masala chai at the counter, and unwind.',
       'Courtyard Community Cafe, 4th Block',
       '14, 100 Feet Ring Road, Koramangala 4th Block, Bengaluru 560034',
       12.9352400, 77.6244800,
       NOW() + INTERVAL '1 day', NOW() + INTERVAL '1 day' + INTERVAL '3 hours', NOW() + INTERVAL '1 day' + INTERVAL '15 hours',
       'VERIFIED_LIVE', 'https://storage.antiscam.io/venues/courtyard_cafe_booking.pdf',
       FALSE, 5, 'pop', 'Music', '[]'::jsonb
FROM users u WHERE u.email = 'host.founders@indiechai.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Koramangala Acoustic & Chai Evening');

INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Late-Night Synthwave Listening Room',
       E'Quadraphonic analog synth showcase on the 9th-floor terrace.\n\n*Pending compliance check before public listing goes live.*',
       'Terrace 9, MG Road',
       '88 MG Road, Ashok Nagar, Bengaluru 560001',
       12.9755600, 77.6066200,
       NOW() + INTERVAL '9 days', NOW() + INTERVAL '9 days' + INTERVAL '4 hours', NOW() + INTERVAL '9 days' + INTERVAL '16 hours',
       'PENDING_VERIFICATION', 'https://storage.antiscam.io/venues/terrace9_permit.pdf',
       FALSE, 2, 'night', 'Music', '[]'::jsonb
FROM users u WHERE u.email = 'host.design@studioblr.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Late-Night Synthwave Listening Room');

INSERT INTO events (host_id, title, description_markdown, venue_name, venue_address, venue_latitude, venue_longitude, start_time, end_time, escrow_release_time, status, venue_booking_proof_url, requires_approval, cover_index, cover_template, category, registration_questions)
SELECT u.id,
       'Zero-Downtime Postgres Clinic (Archive)',
       E'Archived technical clinic on online index builds, logical replication, and pessimistic row locking.',
       'Nimhans Convention Centre, Hall B',
       'Hosur Main Road, Lakkasandra, Bengaluru 560029',
       12.9392231, 77.5956742,
       NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days' + INTERVAL '4 hours', NOW() - INTERVAL '5 days' - INTERVAL '12 hours',
       'RELEASED_SETTLED', 'https://storage.antiscam.io/venues/nimhans_hallb.pdf',
       FALSE, 6, 'fresh', 'Tech', '[]'::jsonb
FROM users u WHERE u.email = 'host.verified@techfest.in'
  AND NOT EXISTS (SELECT 1 FROM events e WHERE e.title = 'Zero-Downtime Postgres Clinic (Archive)');

-- 5. Ticket Tiers for the new sample events (idempotent)
INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Morning Walk RSVP', 0.00, 80, 0, 2
FROM events e
WHERE e.title = 'Founders & Filter Coffee: Indiranagar Walk'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Morning Walk RSVP');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Studio Seat (Approval)', 0.00, 40, 0, 1
FROM events e
WHERE e.title = 'Design Systems & Typography Critique'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Studio Seat (Approval)');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Developer Pass', 1499.00, 60, 0, 1
FROM events e
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Developer Pass');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Mentor Table Pass', 2999.00, 15, 0, 0
FROM events e
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Mentor Table Pass');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Courtyard RSVP', 0.00, 120, 0, 0
FROM events e
WHERE e.title = 'Koramangala Acoustic & Chai Evening'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Courtyard RSVP');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Terrace Pass', 799.00, 90, 0, 0
FROM events e
WHERE e.title = 'Late-Night Synthwave Listening Room'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Terrace Pass');

INSERT INTO ticket_tiers (event_id, name, price, total_capacity, reserved_count, sold_count)
SELECT e.id, 'Clinic Seat', 0.00, 50, 0, 1
FROM events e
WHERE e.title = 'Zero-Downtime Postgres Clinic (Archive)'
  AND NOT EXISTS (SELECT 1 FROM ticket_tiers t WHERE t.event_id = e.id AND t.name = 'Clinic Seat');

-- 6. Sample Tickets (GOING, PENDING_APPROVAL, PAID_HELD_IN_ESCROW, CHECKED_IN)
-- Attendee 1: Paid Escrow ticket for Flagship AI Summit
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, payment_gateway_order_id, payment_gateway_payment_id, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, show_profile)
SELECT 'TKT-SEED-AI-1001', e.id, tt.id, u.id, 999.00, 'order_seed_ai_1001', 'pay_seed_ai_1001', 'seed_idemp_ai_1001',
       'PAID_HELD_IN_ESCROW', 'sig_seed_ai_1001_hmac_verified', 'Aarav Mehta', 'attendee1@gmail.com', TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Early Bird Pass'
JOIN users u ON u.email = 'attendee1@gmail.com'
WHERE e.title = 'Bengaluru AI & Distributed Systems Summit 2026'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_ai_1001');

-- Attendee 1: Free Instant GOING for Founders Walk
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, show_profile)
SELECT 'RSVP-SEED-WALK-1001', e.id, tt.id, u.id, 0.00, 'seed_idemp_walk_1001',
       'GOING', 'sig_seed_walk_1001_hmac_verified', 'Aarav Mehta', 'attendee1@gmail.com', TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Morning Walk RSVP'
JOIN users u ON u.email = 'attendee1@gmail.com'
WHERE e.title = 'Founders & Filter Coffee: Indiranagar Walk'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_walk_1001');

-- Attendee 3: Free Instant GOING for Founders Walk
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, show_profile)
SELECT 'RSVP-SEED-WALK-1003', e.id, tt.id, u.id, 0.00, 'seed_idemp_walk_1003',
       'GOING', 'sig_seed_walk_1003_hmac_verified', 'Vikram Malhotra', 'attendee3@gmail.com', TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Morning Walk RSVP'
JOIN users u ON u.email = 'attendee3@gmail.com'
WHERE e.title = 'Founders & Filter Coffee: Indiranagar Walk'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_walk_1003');

-- Attendee 1: PENDING_APPROVAL for Design Systems Workshop (with answers)
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, registration_answers, show_profile)
SELECT 'RSVP-SEED-DES-1001', e.id, tt.id, u.id, 0.00, 'seed_idemp_des_1001',
       'PENDING_APPROVAL', 'sig_seed_des_1001_hmac_verified', 'Aarav Mehta', 'attendee1@gmail.com',
       '[{"id":"q1","label":"Primary craft","type":"one","value":"Frontend Engineering"},{"id":"q2","label":"Portfolio or GitHub URL","type":"website","value":"https://github.com/aarav-mehta"},{"id":"q3","label":"I agree to keep critique feedback constructive","type":"terms","value":true}]'::jsonb,
       TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Studio Seat (Approval)'
JOIN users u ON u.email = 'attendee1@gmail.com'
WHERE e.title = 'Design Systems & Typography Critique'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_des_1001');

-- Attendee 3: PENDING_APPROVAL for Design Systems Workshop
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, registration_answers, show_profile)
SELECT 'RSVP-SEED-DES-1003', e.id, tt.id, u.id, 0.00, 'seed_idemp_des_1003',
       'PENDING_APPROVAL', 'sig_seed_des_1003_hmac_verified', 'Vikram Malhotra', 'attendee3@gmail.com',
       '[{"id":"q1","label":"Primary craft","type":"one","value":"Product Design"},{"id":"q2","label":"Portfolio or GitHub URL","type":"website","value":"https://vikram.design"},{"id":"q3","label":"I agree to keep critique feedback constructive","type":"terms","value":true}]'::jsonb,
       TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Studio Seat (Approval)'
JOIN users u ON u.email = 'attendee3@gmail.com'
WHERE e.title = 'Design Systems & Typography Critique'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_des_1003');

-- Attendee 2: Approved GOING for Design Systems Workshop
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, registration_answers, show_profile, decided_at)
SELECT 'RSVP-SEED-DES-1002', e.id, tt.id, u.id, 0.00, 'seed_idemp_des_1002',
       'GOING', 'sig_seed_des_1002_hmac_verified', 'Priya Nair', 'attendee2@gmail.com',
       '[{"id":"q1","label":"Primary craft","type":"one","value":"Design Systems"},{"id":"q2","label":"Portfolio or GitHub URL","type":"website","value":"https://priyanair.studio"},{"id":"q3","label":"I agree to keep critique feedback constructive","type":"terms","value":true}]'::jsonb,
       TRUE, NOW() - INTERVAL '3 hours'
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Studio Seat (Approval)'
JOIN users u ON u.email = 'attendee2@gmail.com'
WHERE e.title = 'Design Systems & Typography Critique'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_des_1002');

-- Attendee 2: PAID_HELD_IN_ESCROW for Rust Workshop
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, payment_gateway_order_id, payment_gateway_payment_id, idempotency_key, status, qr_code_signature, attendee_name, attendee_email, registration_answers, show_profile)
SELECT 'TKT-SEED-RUST-1002', e.id, tt.id, u.id, 1499.00, 'order_seed_rust_1002', 'pay_seed_rust_1002', 'seed_idemp_rust_1002',
       'PAID_HELD_IN_ESCROW', 'sig_seed_rust_1002_hmac_verified', 'Priya Nair', 'attendee2@gmail.com',
       '[{"id":"q1","type":"github","label":"GitHub username","value":"priyanair-dev"},{"id":"q2","type":"short","label":"What systems project are you hacking on?","value":"Async WAL writer"}]'::jsonb,
       TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Developer Pass'
JOIN users u ON u.email = 'attendee2@gmail.com'
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_rust_1002');

-- Attendee 1: Past attended event ticket (CHECKED_IN)
INSERT INTO tickets (ticket_number, event_id, ticket_tier_id, user_id, purchase_price, idempotency_key, status, qr_code_signature, checked_in_at, check_in_latitude, check_in_longitude, attendee_name, attendee_email, show_profile)
SELECT 'RSVP-SEED-PG-1001', e.id, tt.id, u.id, 0.00, 'seed_idemp_pg_1001',
       'CHECKED_IN', 'sig_seed_pg_1001_hmac_verified', NOW() - INTERVAL '6 days', 12.9392231, 77.5956742, 'Aarav Mehta', 'attendee1@gmail.com', TRUE
FROM events e
JOIN ticket_tiers tt ON tt.event_id = e.id AND tt.name = 'Clinic Seat'
JOIN users u ON u.email = 'attendee1@gmail.com'
WHERE e.title = 'Zero-Downtime Postgres Clinic (Archive)'
  AND NOT EXISTS (SELECT 1 FROM tickets tk WHERE tk.idempotency_key = 'seed_idemp_pg_1001');

-- 7. Matching Escrow Transfers & Double-Entry Ledger rows for seeded Paid tickets (preserves invariants)
INSERT INTO escrow_transfers (event_id, host_account_id, gross_amount, platform_fee_percent, platform_fee_amount, gateway_fee_amount, net_payout_amount, status, on_hold_until)
SELECT e.id, 'acc_demo_techfest_9918', 1499.00, 10.0, 149.90, 29.98, 1319.12, 'ON_HOLD', e.escrow_release_time
FROM events e
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
  AND NOT EXISTS (SELECT 1 FROM escrow_transfers et WHERE et.event_id = e.id);

INSERT INTO ledger_entries (transaction_id, idempotency_key, account_from, account_to, amount, currency, entry_type, metadata_json)
SELECT 'pay_seed_rust_1002', 'LEDGER_SALE_seed_idemp_rust_1002', 'USER_WALLET_' || u.id, 'ESCROW_POOL_EVENT_' || e.id, 1499.00, 'INR', 'TICKET_SALE_HELD',
       jsonb_build_object('ticketNumber', 'TKT-SEED-RUST-1002', 'eventId', e.id)
FROM events e JOIN users u ON u.email = 'attendee2@gmail.com'
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
ON CONFLICT (idempotency_key) DO NOTHING;

INSERT INTO ledger_entries (transaction_id, idempotency_key, account_from, account_to, amount, currency, entry_type, metadata_json)
SELECT 'pay_seed_rust_1002', 'LEDGER_PLATFORM_FEE_seed_idemp_rust_1002', 'ESCROW_POOL_EVENT_' || e.id, 'PLATFORM_REVENUE', 149.90, 'INR', 'PLATFORM_COMMISSION', '{"commissionPercent":10.0}'::jsonb
FROM events e
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
ON CONFLICT (idempotency_key) DO NOTHING;

INSERT INTO ledger_entries (transaction_id, idempotency_key, account_from, account_to, amount, currency, entry_type, metadata_json)
SELECT 'pay_seed_rust_1002', 'LEDGER_GATEWAY_FEE_seed_idemp_rust_1002', 'ESCROW_POOL_EVENT_' || e.id, 'GATEWAY_FEES_RETAINED', 29.98, 'INR', 'GATEWAY_PROCESSING_FEE', '{"gatewayFeePercent":2.0}'::jsonb
FROM events e
WHERE e.title = 'Rust & Bare-Metal Systems Workshop'
ON CONFLICT (idempotency_key) DO NOTHING;

-- 8. Host Follows
INSERT INTO host_follows (follower_user_id, host_user_id)
SELECT f.id, h.id
FROM users f JOIN users h ON h.email IN ('host.verified@techfest.in', 'host.design@studioblr.in')
WHERE f.email = 'attendee1@gmail.com'
ON CONFLICT (follower_user_id, host_user_id) DO NOTHING;

INSERT INTO host_follows (follower_user_id, host_user_id)
SELECT f.id, h.id
FROM users f JOIN users h ON h.email IN ('host.design@studioblr.in', 'host.founders@indiechai.in')
WHERE f.email = 'attendee2@gmail.com'
ON CONFLICT (follower_user_id, host_user_id) DO NOTHING;

INSERT INTO host_follows (follower_user_id, host_user_id)
SELECT f.id, h.id
FROM users f JOIN users h ON h.email IN ('host.founders@indiechai.in')
WHERE f.email = 'attendee4@gmail.com'
ON CONFLICT (follower_user_id, host_user_id) DO NOTHING;

-- 9. Host Announcements
INSERT INTO host_announcements (host_user_id, event_id, title, body)
SELECT h.id, e.id, 'Check-in gates open at 8:45 AM', 'Bring a charged phone for instant Haversine GPS check-in within 300m of Auditorium A.'
FROM users h JOIN events e ON e.host_id = h.id AND e.title = 'Bengaluru AI & Distributed Systems Summit 2026'
WHERE h.email = 'host.verified@techfest.in'
  AND NOT EXISTS (SELECT 1 FROM host_announcements a WHERE a.host_user_id = h.id AND a.title = 'Check-in gates open at 8:45 AM');

INSERT INTO host_announcements (host_user_id, event_id, title, body)
SELECT h.id, e.id, 'First batch of invites approved', 'We review portfolio links every evening at 7 PM. Stay tuned for Round 2.'
FROM users h JOIN events e ON e.host_id = h.id AND e.title = 'Design Systems & Typography Critique'
WHERE h.email = 'host.design@studioblr.in'
  AND NOT EXISTS (SELECT 1 FROM host_announcements a WHERE a.host_user_id = h.id AND a.title = 'First batch of invites approved');

-- 10. In-App Notifications (mix of read & unread)
INSERT INTO notifications (user_id, type, title, body, event_id, ticket_id, actor_user_id, is_read, created_at)
SELECT u.id, 'TICKET_PURCHASED', 'Ticket confirmed: Bengaluru AI & Distributed Systems Summit 2026',
       'Early Bird Pass · ₹999 held in escrow until 12h after the event.', e.id, t.id, e.host_id, TRUE, NOW() - INTERVAL '18 hours'
FROM users u
JOIN events e ON e.title = 'Bengaluru AI & Distributed Systems Summit 2026'
JOIN tickets t ON t.idempotency_key = 'seed_idemp_ai_1001'
WHERE u.email = 'attendee1@gmail.com'
  AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.ticket_id = t.id AND n.type = 'TICKET_PURCHASED');

INSERT INTO notifications (user_id, type, title, body, event_id, ticket_id, actor_user_id, is_read, created_at)
SELECT u.id, 'REGISTRATION_PENDING', 'Request sent: Design Systems & Typography Critique',
       'Ananya Rao is reviewing your portfolio RSVP request.', e.id, t.id, e.host_id, FALSE, NOW() - INTERVAL '2 hours'
FROM users u
JOIN events e ON e.title = 'Design Systems & Typography Critique'
JOIN tickets t ON t.idempotency_key = 'seed_idemp_des_1001'
WHERE u.email = 'attendee1@gmail.com'
  AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.ticket_id = t.id AND n.type = 'REGISTRATION_PENDING');

INSERT INTO notifications (user_id, type, title, body, event_id, actor_user_id, is_read, created_at)
SELECT u.id, 'HOST_ANNOUNCEMENT', 'TechFest India Events LLP: Check-in gates open at 8:45 AM',
       'Bring a charged phone for instant Haversine GPS check-in within 300m of Auditorium A.', e.id, e.host_id, FALSE, NOW() - INTERVAL '35 minutes'
FROM users u
JOIN events e ON e.title = 'Bengaluru AI & Distributed Systems Summit 2026'
WHERE u.email = 'attendee1@gmail.com'
  AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.event_id = e.id AND n.type = 'HOST_ANNOUNCEMENT');

INSERT INTO notifications (user_id, type, title, body, event_id, ticket_id, actor_user_id, is_read, created_at)
SELECT h.id, 'REGISTRATION_REQUEST', 'New request: Design Systems & Typography Critique',
       'Aarav Mehta asked to join. Review it in your host studio.', e.id, t.id, t.user_id, FALSE, NOW() - INTERVAL '2 hours'
FROM users h
JOIN events e ON e.title = 'Design Systems & Typography Critique' AND e.host_id = h.id
JOIN tickets t ON t.idempotency_key = 'seed_idemp_des_1001'
WHERE h.email = 'host.design@studioblr.in'
  AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = h.id AND n.ticket_id = t.id AND n.type = 'REGISTRATION_REQUEST');

COMMIT;
