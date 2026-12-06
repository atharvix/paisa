"""
Notifications worker for the Kaigi features.

* drain_email_outbox()  - delivers rows of `email_outbox` over SMTP (or marks them SIMULATED when
                           SMTP_HOST is empty), with retries and SKIP LOCKED so concurrent workers
                           never double-send.
* send_event_reminders() - 24 h and 1 h reminders for confirmed tickets (GOING / PAID_HELD_IN_ESCROW),
                           tracked with tickets.reminder_24h_sent / reminder_1h_sent and honouring
                           user_notification_prefs (reminders toggle, email / in-app channels).
* notify_user()          - in-app notification + optional email, used by escrow jobs.
"""
import html
import logging
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import make_msgid, formatdate
from typing import Optional
from zoneinfo import ZoneInfo

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from config import settings
from database import SessionLocal
from models import EmailOutbox, Event, Notification, Ticket, User, UserNotificationPrefs

logger = logging.getLogger("Notifier")
IST = ZoneInfo("Asia/Kolkata")

ACTIVE_STATUSES = ("GOING", "PAID_HELD_IN_ESCROW")

# Kaigi pastel covers (bg, accent) — same order as the frontend COVERS array
COVERS = [
    ("#ECE7FF", "#C3B4F7"), ("#E1F5EC", "#A9DEC6"), ("#FFEADB", "#F8C7A3"), ("#E3EEFF", "#B3CDF6"),
    ("#FFF5D1", "#F2DC8A"), ("#FDE6EE", "#F3B5CA"), ("#EAF0E3", "#C2D4AE"), ("#F1EFEA", "#D8D3C8"),
]

CATEGORY_FIELD = {
    "REMINDERS": "reminders_enabled",
    "HOST_UPDATES": "host_updates_enabled",
    "NEW_EVENTS": "new_events_enabled",
    "APPROVALS": "approvals_enabled",
    "ESCROW": "escrow_updates_enabled",
}


# ---------------------------------------------------------------------------------- preferences

def prefs_for(db: Session, user_id: int) -> UserNotificationPrefs:
    p = db.get(UserNotificationPrefs, user_id)
    if p is None:
        p = UserNotificationPrefs(user_id=user_id)  # transient defaults (all on)
        for f in list(CATEGORY_FIELD.values()) + ["email_enabled", "in_app_enabled"]:
            setattr(p, f, True)
    return p


def category_allowed(prefs: UserNotificationPrefs, category: Optional[str]) -> bool:
    field = CATEGORY_FIELD.get(category or "")
    return True if field is None else bool(getattr(prefs, field))


# ---------------------------------------------------------------------------------- templates

def _aware(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _when(event: Event) -> str:
    start = _aware(event.start_time).astimezone(IST)
    end = _aware(event.end_time).astimezone(IST)
    return f"{start:%a, %d %b} · {start:%I:%M %p}".replace(" 0", " ") + f" – {end:%I:%M %p}".replace(" 0", " ") + " IST"


def _button(label: str, url: str, primary: bool = True) -> str:
    bg, fg, border = ("#131517", "#FFFFFF", "#131517") if primary else ("#FFFFFF", "#131517", "#DCDDDE")
    return (f'<a href="{html.escape(url)}" style="display:inline-block;margin:4px 8px 4px 0;padding:11px 18px;'
            f'border-radius:10px;background:{bg};color:{fg};border:1px solid {border};font-weight:600;'
            f'font-size:14px;text-decoration:none">{html.escape(label)}</a>')


def event_email(eyebrow: Optional[str], heading: str, intro: str, event: Event, buttons: str,
                footnote: Optional[str] = None) -> str:
    bg, accent = COVERS[(event.cover_index or 0) % len(COVERS)]
    eyebrow_html = (f'<div style="font:700 11px/1 \'Space Mono\',monospace;letter-spacing:.08em;'
                    f'text-transform:uppercase;color:#737577;margin-bottom:10px">{html.escape(eyebrow)}</div>') if eyebrow else ""
    foot = f'<p style="color:#737577;font-size:13px;margin:18px 0 0">{html.escape(footnote)}</p>' if footnote else ""
    return f"""<!doctype html><html><body style="margin:0;background:#F4F5F6;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#131517">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#FFFFFF;border:1px solid #EBECED;border-radius:16px;overflow:hidden">
<tr><td style="background:{bg};padding:28px 24px">
  <div style="width:44px;height:44px;border-radius:22px;background:{accent}"></div>
  <div style="font-weight:800;font-size:22px;line-height:1.15;margin-top:16px;text-transform:uppercase;letter-spacing:-.01em">{html.escape(event.title)}</div>
</td></tr>
<tr><td style="padding:24px">
  {eyebrow_html}
  <h1 style="font-size:20px;line-height:1.3;margin:0 0 8px">{html.escape(heading)}</h1>
  <p style="color:#3a3c3e;font-size:15px;line-height:1.5;margin:0 0 18px">{html.escape(intro)}</p>
  <table role="presentation" width="100%" style="border-top:1px solid #EBECED;font-size:14px">
    <tr><td style="padding:10px 0;color:#737577;width:90px">When</td><td style="padding:10px 0">{html.escape(_when(event))}</td></tr>
    <tr><td style="padding:10px 0;color:#737577;border-top:1px solid #EBECED">Where</td><td style="padding:10px 0;border-top:1px solid #EBECED">{html.escape(event.venue_name)}<br><span style="color:#737577">{html.escape(event.venue_address)}</span></td></tr>
  </table>
  <div style="margin-top:18px">{buttons}</div>
  {foot}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #EBECED;color:#737577;font-size:12px">Veritix · escrow-protected tickets. Manage email preferences in Profile → Notifications.</td></tr>
</table></td></tr></table></body></html>"""


def _base_url() -> str:
    return settings.frontend_url.rstrip("/")


# ---------------------------------------------------------------------------------- delivery

def enqueue_email(db: Session, *, user_id: Optional[int], to: str, subject: str, html_body: str, text_body: str,
                  kind: str, dedupe_key: str, event_id: Optional[int] = None, ticket_id: Optional[int] = None) -> bool:
    """Insert into the outbox; duplicate dedupe keys are ignored. Returns True if a row was added."""
    if db.query(EmailOutbox.id).filter(EmailOutbox.dedupe_key == dedupe_key).first():
        return False
    db.add(EmailOutbox(user_id=user_id, to_email=to, subject=subject[:255], html_body=html_body,
                       text_body=text_body, kind=kind, dedupe_key=dedupe_key[:160], event_id=event_id,
                       ticket_id=ticket_id, status="PENDING", attempts=0))
    return True


def notify_user(db: Session, user: User, *, ntype: str, category: Optional[str], title: str, body: str,
                event: Optional[Event] = None, ticket_id: Optional[int] = None,
                email: Optional[dict] = None) -> bool:
    """In-app row + optional email honouring the user's prefs. Caller commits."""
    if user is None or not user.is_active:
        return False
    prefs = prefs_for(db, user.id)
    if not category_allowed(prefs, category):
        return False
    if prefs.in_app_enabled:
        db.add(Notification(user_id=user.id, type=ntype, title=title[:255], body=body,
                            event_id=event.id if event else None, ticket_id=ticket_id, is_read=False))
    if email and prefs.email_enabled:
        enqueue_email(db, user_id=user.id, to=email.get("to") or user.email, subject=email["subject"],
                      html_body=email["html"], text_body=email.get("text", ""), kind=ntype,
                      dedupe_key=email["dedupe_key"], event_id=event.id if event else None, ticket_id=ticket_id)
    return True


def notify_ticket_holders(db: Session, event: Event, statuses, *, ntype: str, category: str, title: str,
                          body: str, dedupe_prefix: str) -> int:
    """Notify each distinct holder of tickets in `statuses` for this event."""
    holders = (db.query(Ticket.user_id).filter(Ticket.event_id == event.id, Ticket.status.in_(list(statuses)))
               .distinct().all())
    n = 0
    html_body = event_email(None, title, body, event, _button("View event", f"{_base_url()}/events/{event.id}"))
    for (uid,) in holders:
        user = db.get(User, uid)
        if notify_user(db, user, ntype=ntype, category=category, title=title, body=body, event=event,
                       email={"subject": title, "html": html_body, "text": f"{title}\n\n{body}",
                              "dedupe_key": f"{dedupe_prefix}-{event.id}-{uid}"}):
            n += 1
    return n


def _smtp_send(msg: EmailMessage) -> None:
    timeout = 20
    if settings.smtp_use_ssl:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=timeout,
                              context=ssl.create_default_context()) as s:
            if settings.smtp_user:
                s.login(settings.smtp_user, settings.smtp_pass)
            s.send_message(msg)
    else:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=timeout) as s:
            s.ehlo()
            if settings.smtp_use_tls:
                s.starttls(context=ssl.create_default_context())
                s.ehlo()
            if settings.smtp_user:
                s.login(settings.smtp_user, settings.smtp_pass)
            s.send_message(msg)


def drain_email_outbox(batch_size: int = 50) -> dict:
    """Deliver pending outbox rows. Safe to run concurrently (FOR UPDATE SKIP LOCKED)."""
    db: Session = SessionLocal()
    result = {"sent": 0, "simulated": 0, "failed": 0, "retrying": 0}
    try:
        rows = (db.query(EmailOutbox)
                .filter(EmailOutbox.status == "PENDING", EmailOutbox.attempts < settings.email_max_attempts)
                .order_by(EmailOutbox.created_at)
                .limit(batch_size)
                .with_for_update(skip_locked=True)
                .all())
        simulate = not settings.smtp_host.strip()
        for row in rows:
            row.attempts = (row.attempts or 0) + 1
            if simulate:
                row.status = "SIMULATED"
                row.sent_at = datetime.now(timezone.utc)
                result["simulated"] += 1
                logger.info(f"[email simulated] to={row.to_email} subject={row.subject!r}")
                continue
            msg = EmailMessage()
            msg["From"] = settings.smtp_from
            msg["To"] = row.to_email
            msg["Subject"] = row.subject
            msg["Date"] = formatdate(localtime=False)
            msg["Message-ID"] = make_msgid(domain="veritix.local")
            msg.set_content(row.text_body or "Open this email in an HTML-capable client.")
            msg.add_alternative(row.html_body, subtype="html")
            try:
                _smtp_send(msg)
                row.status = "SENT"
                row.sent_at = datetime.now(timezone.utc)
                row.last_error = None
                result["sent"] += 1
            except Exception as e:  # network / auth errors -> retry later
                row.last_error = str(e)[:1000]
                if row.attempts >= settings.email_max_attempts:
                    row.status = "FAILED"
                    result["failed"] += 1
                else:
                    result["retrying"] += 1
                logger.warning(f"SMTP send failed for outbox {row.id} (attempt {row.attempts}): {e}")
        db.commit()
    except Exception as e:
        logger.error(f"Error draining email outbox: {e}")
        db.rollback()
    finally:
        db.close()
    return result


# ---------------------------------------------------------------------------------- reminders

def _reminder_email(event: Event, ticket: Ticket, window: str) -> dict:
    lead = "tomorrow" if window == "24h" else "in about an hour"
    ticket_url = f"{_base_url()}/tickets/{ticket.id}"
    maps = f"https://www.google.com/maps/search/?api=1&query={event.venue_latitude},{event.venue_longitude}"
    html_body = event_email(f"Reminder · {window}", f"{event.title} starts {lead}",
                            "Keep your QR ticket handy. Check in at the venue to confirm you made it.",
                            event, _button("Open ticket", ticket_url) + _button("Directions", maps, False),
                            "Paid tickets stay in escrow until 12 hours after the event ends.")
    return {
        "subject": f"{'Tomorrow' if window == '24h' else 'Starting soon'}: {event.title}",
        "html": html_body,
        "text": f"{event.title} starts {lead} ({_when(event)}) at {event.venue_name}. Ticket: {ticket_url}",
        "dedupe_key": f"REMINDER_{window.upper()}-{ticket.id}",
        "to": ticket.attendee_email or None,
    }


def send_event_reminders(now: Optional[datetime] = None) -> dict:
    """
    24 h window: start in (1 h, 24 h]  -> send 24h reminder (once).
    1 h window : start in (0, 1 h]     -> send 1h reminder (once); a 24h reminder that was never
                                          sent is marked done so guests don't get two at once.
    Flags are always set when a window is processed, even if the user muted reminders.
    """
    now = _aware(now) if now is not None else datetime.now(timezone.utc)
    db: Session = SessionLocal()
    stats = {"sent_24h": 0, "sent_1h": 0, "muted": 0}
    try:
        candidates = (db.query(Ticket)
                      .join(Event, Event.id == Ticket.event_id)
                      .filter(Ticket.status.in_(ACTIVE_STATUSES),
                              Event.status == "VERIFIED_LIVE",
                              Event.start_time > now,
                              Event.start_time <= now + timedelta(hours=24),
                              (Ticket.reminder_24h_sent.is_(False)) | (Ticket.reminder_1h_sent.is_(False)))
                      .with_for_update(of=Ticket, skip_locked=True)
                      .all())
        for t in candidates:
            event = db.get(Event, t.event_id)
            user = db.get(User, t.user_id)
            to_start = _aware(event.start_time) - now
            window = None
            if to_start <= timedelta(hours=1):
                if not t.reminder_1h_sent:
                    window = "1h"
                t.reminder_1h_sent = True
                t.reminder_24h_sent = True
            elif not t.reminder_24h_sent:
                window = "24h"
                t.reminder_24h_sent = True
            if window is None:
                continue
            title = f"{event.title} starts {'tomorrow' if window == '24h' else 'in 1 hour'}"
            delivered = notify_user(db, user, ntype="EVENT_REMINDER", category="REMINDERS", title=title,
                                    body=f"{_when(event)} · {event.venue_name}", event=event, ticket_id=t.id,
                                    email=_reminder_email(event, t, window))
            if delivered:
                stats["sent_" + window] += 1
            else:
                stats["muted"] += 1
        db.commit()
    except Exception as e:
        logger.error(f"Error sending event reminders: {e}")
        db.rollback()
    finally:
        db.close()
    if stats["sent_24h"] or stats["sent_1h"]:
        logger.info(f"Event reminders queued: {stats}")
        drain_email_outbox()
    return stats
