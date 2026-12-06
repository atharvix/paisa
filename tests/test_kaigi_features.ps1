$ErrorActionPreference = "Stop"
$JAVA_URL = "http://localhost:8080"
$PY_URL   = "http://localhost:8000"
$INTERNAL = if ($env:INTERNAL_SERVICE_TOKEN) { $env:INTERNAL_SERVICE_TOKEN } else { "veritix-internal-dev-token" }
$suffix   = Get-Random -Minimum 10000 -Maximum 99999
$env:Path += ";C:\Program Files\PostgreSQL\16\bin"
if (-not $env:PGPASSWORD) { $env:PGPASSWORD = "postgres" }

Write-Host "`n--- [SUITE 4] KAIGI FEATURES: RSVP, APPROVAL, NOTIFICATIONS, FOLLOWS, CALENDAR, WALLET, EMAIL ---" -ForegroundColor Cyan

function Sql($q) { return (psql -U postgres -d antiscam_ticketing -t -A -c $q | Out-String).Trim() }
function Pass($m) { Write-Host "[PASS] $m" -ForegroundColor Green }
function Body-Text($resp) {
    if ($resp.Content -is [byte[]]) { return [System.Text.Encoding]::UTF8.GetString($resp.Content) }
    return [string]$resp.Content
}
function Auth($u) { return @{ Authorization = "Bearer $($u.accessToken)" } }

function Api($method, $path, $user = $null, $body = $null) {
    $p = @{ Uri = "$JAVA_URL$path"; Method = $method; ContentType = "application/json" }
    if ($user) { $p.Headers = Auth $user }
    if ($null -ne $body) { $p.Body = ($body | ConvertTo-Json -Depth 6) }
    try { return Invoke-RestMethod @p }
    catch {
        $detail = $_.ErrorDetails.Message
        throw "$method $path -> $([int]$_.Exception.Response.StatusCode) $detail"
    }
}

# Returns the HTTP status code of a request that is expected to fail.
function Status-Of($method, $path, $user = $null, $body = $null) {
    $p = @{ Uri = "$JAVA_URL$path"; Method = $method; ContentType = "application/json" }
    if ($user) { $p.Headers = Auth $user }
    if ($null -ne $body) { $p.Body = ($body | ConvertTo-Json -Depth 6) }
    try { Invoke-RestMethod @p | Out-Null; return 200 }
    catch { return [int]$_.Exception.Response.StatusCode }
}

function Register-TestUser($email, $name, $role) {
    return (Api Post "/api/auth/register" $null @{
        email = $email; password = "Password123!"; fullName = $name
        phone = "+9197$(Get-Random -Minimum 10000000 -Maximum 99999999)"; role = $role
    }).data
}

$hostU  = Register-TestUser "host_kaigi_$suffix@veritix.io" "Kaigi Host" "ROLE_HOST"
$guestA = Register-TestUser "guest_a_$suffix@veritix.io" "Asha Rao" "ROLE_ATTENDEE"
$guestB = Register-TestUser "guest_b_$suffix@veritix.io" "Bilal Khan" "ROLE_ATTENDEE"
$fan    = Register-TestUser "fan_$suffix@veritix.io" "Follower Fan" "ROLE_ATTENDEE"
# Test-scoped admin: register, promote in SQL, then log in again so the JWT carries ROLE_ADMIN.
$adminSeed = Register-TestUser "admin_kaigi_$suffix@veritix.io" "Kaigi Admin" "ROLE_ATTENDEE"
Sql "UPDATE users SET role = 'ROLE_ADMIN' WHERE id = $($adminSeed.user.id);" | Out-Null
$admin  = (Api Post "/api/auth/login" $null @{ email = "admin_kaigi_$suffix@veritix.io"; password = "Password123!" }).data
$hostId = $hostU.user.id
Sql "UPDATE host_profiles SET kyc_status = 'VERIFIED', razorpay_account_id = 'acc_kaigi_$suffix', business_name = 'Kaigi Collective $suffix' WHERE user_id = $hostId;" | Out-Null

# ---------------------------------------------------------------- host page + follow
$prof = (Api Put "/api/host/profile" $hostU @{ bio = "Small-batch founder dinners."; tagline = "Dinners for builders" }).data
if ($prof.bio -ne "Small-batch founder dinners.") { throw "Host bio not saved" }
$page = (Invoke-RestMethod -Uri "$JAVA_URL/api/hosts/$hostId").data   # public, anonymous
if ($page.name -ne "Kaigi Collective $suffix" -or -not $page.verified) { throw "Public host page wrong: $($page | ConvertTo-Json -Depth 2)" }
Pass "Public host page /api/hosts/$hostId served anonymously with bio + verified badge."

$f1 = (Api Post "/api/hosts/$hostId/follow" $fan).data
$f2 = (Api Post "/api/hosts/$hostId/follow" $fan).data
if (-not $f2.following -or $f2.followerCount -ne 1) { throw "Follow not idempotent: $($f2 | ConvertTo-Json)" }
if ((Status-Of Post "/api/hosts/$hostId/follow" $hostU) -ne 400) { throw "Self-follow should be rejected" }
if ((Status-Of Post "/api/hosts/$hostId/follow") -notin 401, 403) { throw "Anonymous follow should be rejected" }
$following = (Api Get "/api/hosts/following" $fan).data
if (-not ($following | Where-Object { $_.hostId -eq $hostId })) { throw "Following list missing host" }
Pass "Follow is idempotent (1 follower), self-follow 400, anonymous follow blocked, following list correct."

# ---------------------------------------------------------------- events (free / approval / paid)
$start = (Get-Date).ToUniversalTime().AddHours(20).ToString("yyyy-MM-ddTHH:mm:ssZ")
$end   = (Get-Date).ToUniversalTime().AddHours(23).ToString("yyyy-MM-ddTHH:mm:ssZ")
function New-Event($title, $tiers, $approval, $questions) {
    $e = (Api Post "/api/events" $hostU @{
        title = $title; descriptionMarkdown = "## About`nKaigi test, with commas; and semicolons."
        venueName = "Social, Indiranagar"; venueAddress = "Bengaluru"; venueLatitude = 12.9716; venueLongitude = 77.5946
        startTime = $start; endTime = $end; venueBookingProofUrl = "https://example.com/proof_$suffix.pdf"
        ticketTiers = $tiers; requiresApproval = $approval; coverIndex = 3; coverTemplate = "sticker"; category = "Tech"
        registrationQuestions = $questions
    }).data
    return $e
}
$questions = @(
    @{ type = "short"; label = "What are you building?"; required = $true },
    @{ type = "one"; label = "Role"; options = @("Founder", "Engineer") },
    @{ type = "terms"; required = $true }
)
$free     = New-Event "Kaigi Free Meetup $suffix" @(@{ name = "RSVP"; price = 0; totalCapacity = 2 }) $false $questions
$approval = New-Event "Kaigi Approval Dinner $suffix" @(@{ name = "Seat"; price = 0; totalCapacity = 10 }) $true @()
$paid     = New-Event "Kaigi Paid Summit $suffix" @(@{ name = "General"; price = 499; totalCapacity = 10 }) $false @()
if (-not $approval.requiresApproval -or $free.coverIndex -ne 3 -or $free.registrationQuestions.Count -ne 3) { throw "New event fields not persisted" }

# Admin approval -> followers notified of the new event (in-app + email outbox)
foreach ($e in @($free, $approval, $paid)) { Api Post "/api/admin/verify-event/$($e.id)?approve=true" $admin | Out-Null }
$fanNotes = (Api Get "/api/notifications" $fan).data
$newEv = $fanNotes.items | Where-Object { $_.type -eq "HOST_NEW_EVENT" -and $_.eventId -eq $free.id }
if (-not $newEv) { throw "Follower did not get HOST_NEW_EVENT notification" }
if ($fanNotes.unreadCount -lt 3) { throw "Expected >=3 unread for follower, got $($fanNotes.unreadCount)" }
$outboxNew = Sql "SELECT count(*) FROM email_outbox WHERE kind='HOST_NEW_EVENT' AND user_id=$($fan.user.id);"
if ([int]$outboxNew -lt 3) { throw "Follower new-event emails not queued ($outboxNew)" }
Pass "Admin publish of 3 events -> follower got $($fanNotes.unreadCount) in-app notifications + $outboxNew emails queued."

# ---------------------------------------------------------------- free RSVP
if ((Status-Of Post "/api/events/$($free.id)/register" $guestA @{ answers = @{ q1 = "Apps" } }) -ne 400) { throw "Missing required answer should 400" }
if ((Status-Of Post "/api/events/$($free.id)/register" $guestA @{ answers = @{ q1 = "Apps"; q2 = "Wizard"; q3 = $true } }) -ne 400) { throw "Invalid choice should 400" }
$rsvp = (Api Post "/api/events/$($free.id)/register" $guestA @{
    attendeeName = "Asha R."; attendeeEmail = "asha.alt_$suffix@example.com"; showProfile = $true
    answers = @{ q1 = "A ticketing app"; q2 = "Founder"; q3 = $true }
}).data
if ($rsvp.status -ne "GOING" -or $rsvp.attendeeName -ne "Asha R.") { throw "Free RSVP should be GOING: $($rsvp | ConvertTo-Json -Depth 3)" }
$again = (Api Post "/api/events/$($free.id)/register" $guestA @{ answers = @{ q1 = "x"; q3 = $true } }).data
if ($again.id -ne $rsvp.id) { throw "Repeat RSVP created a duplicate" }
$sold = Sql "SELECT sold_count FROM ticket_tiers WHERE id = $($free.ticketTiers[0].id);"
if ($sold -ne "1") { throw "Free RSVP should take exactly one seat (sold=$sold)" }
Pass "Free RSVP -> GOING instantly, answers validated (400 on missing/invalid), repeat RSVP idempotent, 1 seat taken."

$confirmMail = Sql "SELECT to_email FROM email_outbox WHERE kind='REGISTRATION_CONFIRMED' AND ticket_id=$($rsvp.id);"
if ($confirmMail -ne "asha.alt_$suffix@example.com") { throw "Confirmation email not queued to RSVP email (got '$confirmMail')" }
Pass "HTML confirmation email queued to the address typed on the registration form."

if ((Status-Of Post "/api/bookings/initiate" $guestB @{ eventId = $free.id; ticketTierId = $free.ticketTiers[0].id; idempotencyKey = [guid]::NewGuid().ToString() }) -ne 409) { throw "Escrow checkout of a free tier should 409" }
if ((Status-Of Post "/api/events/$($paid.id)/register" $guestB @{ ticketTierId = $paid.ticketTiers[0].id }) -ne 409) { throw "RSVP on a paid tier should 409" }
Pass "Free tiers refuse escrow checkout and paid tiers refuse RSVP (409 each)."

# Guests list: visible to GOING guest, locked for outsiders
$gA = (Api Get "/api/events/$($free.id)/guests" $guestA).data
$gAnon = (Invoke-RestMethod -Uri "$JAVA_URL/api/events/$($free.id)/guests").data
if (-not $gA.visible -or $gA.guests.Count -ne 1 -or $gAnon.visible -or $gAnon.goingCount -ne 1) { throw "Guest list visibility wrong" }
Pass "Who's coming: visible to confirmed guests, count-only for anonymous visitors."

# ---------------------------------------------------------------- approval flow
$req = (Api Post "/api/events/$($approval.id)/register" $guestB @{ attendeeName = "Bilal" }).data
if ($req.status -ne "PENDING_APPROVAL") { throw "Approval event should give PENDING_APPROVAL" }
$soldA = Sql "SELECT sold_count FROM ticket_tiers WHERE id = $($approval.ticketTiers[0].id);"
if ($soldA -ne "0") { throw "Pending request must not take a seat" }
$hostNotes = (Api Get "/api/notifications" $hostU).data
if (-not ($hostNotes.items | Where-Object { $_.type -eq "REGISTRATION_REQUEST" -and $_.ticketId -eq $req.id })) { throw "Host not told about request" }
if ((Status-Of Post "/api/host/registrations/$($req.id)/approve" $guestA) -ne 403) { throw "Attendee approved a registration" }
$regs = (Api Get "/api/host/events/$($approval.id)/registrations" $hostU).data
if ($regs.pendingCount -ne 1) { throw "Host registrations list wrong" }
$ok = (Api Post "/api/host/registrations/$($req.id)/approve" $hostU).data
if ($ok.status -ne "GOING" -or -not $ok.decidedAt) { throw "Approve failed" }
if ((Status-Of Post "/api/host/registrations/$($req.id)/decline" $hostU) -ne 409) { throw "Deciding twice should 409" }
$bNotes = (Api Get "/api/notifications" $guestB).data
if (-not ($bNotes.items | Where-Object { $_.type -eq "REGISTRATION_APPROVED" })) { throw "Guest not told about approval" }
Pass "Approval: PENDING_APPROVAL (no seat) -> host notified -> attendee 403 -> host approves -> GOING + guest notified; double decision 409."

$req2 = (Api Post "/api/events/$($approval.id)/register" $fan @{}).data
$no = (Api Post "/api/host/registrations/$($req2.id)/decline" $hostU).data
if ($no.status -ne "DECLINED") { throw "Decline failed" }
if ((Status-Of Post "/api/events/$($approval.id)/register" $fan @{}) -ne 409) { throw "Declined guest re-requested" }
Pass "Decline -> DECLINED; declined guest cannot re-request (409)."

# ---------------------------------------------------------------- paid escrow purchase with tier + answers
$key = [guid]::NewGuid().ToString()
$init = (Api Post "/api/bookings/initiate" $guestB @{ eventId = $paid.id; ticketTierId = $paid.ticketTiers[0].id; idempotencyKey = $key }).data
$pt = (Api Post "/api/bookings/verify" $guestB @{
    razorpayOrderId = $init.razorpayOrderId; razorpayPaymentId = "pay_k_$suffix"; razorpaySignature = "sig_k_$suffix"
    idempotencyKey = $key; ticketTierId = $paid.ticketTiers[0].id; eventId = $paid.id; attendeeName = "Bilal K"
}).data
if ($pt.status -ne "PAID_HELD_IN_ESCROW" -or $pt.eventId -ne $paid.id) { throw "Paid ticket wrong: $($pt | ConvertTo-Json -Depth 2)" }
if (-not (Sql "SELECT 1 FROM email_outbox WHERE kind='TICKET_PURCHASED' AND ticket_id=$($pt.id);")) { throw "Purchase email missing" }
Pass "Paid escrow ticket issued on the exact tier sent by the app + purchase email queued."

# ---------------------------------------------------------------- calendar + wallet
$gcal = (Invoke-RestMethod -Uri "$JAVA_URL/api/events/$($free.id)/google-calendar").data.url
if ($gcal -notmatch "^https://calendar\.google\.com/calendar/render\?action=TEMPLATE" -or $gcal -notmatch "&dates=\d{8}T\d{6}Z/\d{8}T\d{6}Z") { throw "Bad Google Calendar URL: $gcal" }
$icsResp = Invoke-WebRequest -Uri "$JAVA_URL/api/events/$($free.id)/calendar.ics" -UseBasicParsing
$ics = Body-Text $icsResp
if ($icsResp.Headers["Content-Type"] -notmatch "text/calendar" -or $ics -notmatch "BEGIN:VEVENT" -or $ics -notmatch "SUMMARY:Kaigi Free Meetup") { throw "Bad event ICS" }
$tIcs = Invoke-WebRequest -Uri "$JAVA_URL/api/tickets/$($rsvp.id)/calendar.ics" -Headers (Auth $guestA) -UseBasicParsing
if ((Body-Text $tIcs) -notmatch "veritix-event-$($free.id)-ticket-$($rsvp.id)") { throw "Ticket ICS UID wrong" }
if ((Status-Of Get "/api/tickets/$($rsvp.id)/calendar.ics" $guestB) -ne 403) { throw "Other user read ticket ICS" }
Pass "Google Calendar TEMPLATE link + public event .ics + owner-only ticket .ics (403 for others)."

$aw = Api Get "/api/tickets/$($rsvp.id)/apple-wallet" $guestA
if ($aw.data.configured -ne $false -or $aw.data.pass.barcodes[0].format -ne "PKBarcodeFormatQR" -or $aw.data.pass.barcodes[0].message -notmatch "^VTX1\|") { throw "Apple Wallet fallback wrong" }
$awIcs = Invoke-WebRequest -Uri "$JAVA_URL/api/tickets/$($rsvp.id)/apple-wallet?fallback=ics" -Headers (Auth $guestA) -UseBasicParsing
if ($awIcs.Headers["Content-Type"] -notmatch "text/calendar") { throw "Apple Wallet ics fallback wrong" }
$gw = (Api Get "/api/tickets/$($pt.id)/google-wallet" $guestB).data
if ($gw.configured -ne $false -or $gw.payload.eventTicketObjects[0].barcode.type -ne "QR_CODE") { throw "Google Wallet fallback wrong" }
if ((Status-Of Get "/api/tickets/$($no.id)/apple-wallet" $fan) -ne 409) { throw "Declined ticket got a wallet pass" }
Pass "Apple Wallet JSON + ICS fallback (no certs), Google Wallet fallback payload, no pass for declined tickets (409)."

# ---------------------------------------------------------------- announcements
$ann = (Api Post "/api/host/announcements" $hostU @{ title = "Venue update"; body = "Doors open at 6:15."; eventId = $free.id }).data
$annFan = (Api Get "/api/notifications" $fan).data.items | Where-Object { $_.type -eq "HOST_ANNOUNCEMENT" }
$annA   = (Api Get "/api/notifications" $guestA).data.items | Where-Object { $_.type -eq "HOST_ANNOUNCEMENT" }
if (-not $annFan -or -not $annA) { throw "Announcement not fanned out to follower + ticket holder" }
if ((Status-Of Post "/api/host/announcements" $hostU @{ title = "x"; body = "y"; eventId = 1 }) -notin 403, 400) { throw "Announcement on someone else's event allowed" }
Pass "Announcement reached follower and ticket holder; announcing on another host's event blocked."

# ---------------------------------------------------------------- preferences + read-all
Api Put "/api/notifications/preferences" $fan @{ hostUpdatesEnabled = $false } | Out-Null
$before = (Api Get "/api/notifications" $fan).data.items.Count
Api Post "/api/host/announcements" $hostU @{ title = "Muted check"; body = "Should not reach the fan." } | Out-Null
$after = (Api Get "/api/notifications" $fan).data.items.Count
if ($after -ne $before) { throw "Muted host updates still delivered" }
Pass "Preference toggle (host updates off) suppresses announcements for that user."

$cnt = (Api Get "/api/notifications/unread-count" $fan).data.unreadCount
if ($cnt -lt 1) { throw "Expected unread notifications" }
Api Patch "/api/notifications/read-all" $fan | Out-Null
if ((Api Get "/api/notifications/unread-count" $fan).data.unreadCount -ne 0) { throw "read-all did not clear badge" }
Pass "Unread badge count $cnt -> PATCH /api/notifications/read-all -> 0."

# ---------------------------------------------------------------- email worker + reminders (Python)
$flush = Invoke-RestMethod -Uri "$PY_URL/api/notify/flush-outbox" -Method Post -Headers @{ "X-Internal-Token" = $INTERNAL }
try { Invoke-RestMethod -Uri "$PY_URL/api/notify/flush-outbox" -Method Post -Headers @{ "X-Internal-Token" = "wrong" } | Out-Null; throw "bad token accepted" }
catch { if ([int]$_.Exception.Response.StatusCode -ne 401) { throw } }
$pending = Sql "SELECT count(*) FROM email_outbox WHERE ticket_id=$($rsvp.id) AND status='PENDING';"
if ($pending -ne "0") { throw "Outbox not drained ($pending pending)" }
Pass "Python outbox worker drained emails (SIMULATED without SMTP); bad internal token 401."

# Event starts in ~20h -> 24h reminder window. guestB muted? no. Mute reminders for guestA to verify flag-only.
Api Put "/api/notifications/preferences" $guestA @{ remindersEnabled = $false } | Out-Null
$r1 = Invoke-RestMethod -Uri "$PY_URL/api/notify/run-reminders" -Method Post -Headers @{ "X-Internal-Token" = $INTERNAL }
$flagsA = Sql "SELECT reminder_24h_sent::text || ',' || reminder_1h_sent::text FROM tickets WHERE id=$($rsvp.id);"
$flagsB = Sql "SELECT reminder_24h_sent::text || ',' || reminder_1h_sent::text FROM tickets WHERE id=$($ok.id);"
if ($flagsA -ne "true,false" -or $flagsB -ne "true,false") { throw "24h flags wrong A=$flagsA B=$flagsB" }
$remB = Sql "SELECT count(*) FROM email_outbox WHERE kind='EVENT_REMINDER' AND ticket_id=$($ok.id);"
$remA = Sql "SELECT count(*) FROM email_outbox WHERE kind='EVENT_REMINDER' AND ticket_id=$($rsvp.id);"
if ($remB -ne "1" -or $remA -ne "0") { throw "Reminder emails wrong A=$remA B=$remB (A muted)" }
$r2 = Invoke-RestMethod -Uri "$PY_URL/api/notify/run-reminders" -Method Post -Headers @{ "X-Internal-Token" = $INTERNAL }
if ((Sql "SELECT count(*) FROM email_outbox WHERE kind='EVENT_REMINDER' AND ticket_id=$($ok.id);") -ne "1") { throw "24h reminder sent twice" }
Pass "24h reminder: flags set, email to subscribed guest only (muted guest flagged, not emailed), no duplicates on rerun."

# Simulate the clock 30 minutes before start -> 1h reminder
$nowSim = [uri]::EscapeDataString((Get-Date).ToUniversalTime().AddHours(19.5).ToString("yyyy-MM-ddTHH:mm:ssZ"))
Invoke-RestMethod -Uri "$PY_URL/api/notify/run-reminders?now=$nowSim" -Method Post -Headers @{ "X-Internal-Token" = $INTERNAL } | Out-Null
$flags1h = Sql "SELECT reminder_1h_sent::text FROM tickets WHERE id=$($ok.id);"
$rem1h = Sql "SELECT count(*) FROM email_outbox WHERE dedupe_key='REMINDER_1H-$($ok.id)';"
if ($flags1h -ne "true" -or $rem1h -ne "1") { throw "1h reminder not sent (flag=$flags1h rows=$rem1h)" }
Pass "1h reminder sent at T-30min (simulated clock) with reminder_1h_sent=true."

Write-Host "[SUITE 4] Kaigi feature checks passed." -ForegroundColor Green
