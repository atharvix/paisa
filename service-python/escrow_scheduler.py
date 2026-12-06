import logging
import uuid
from datetime import datetime, timezone
from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session
from database import SessionLocal
from models import Event, EscrowTransfer, Ticket, LedgerEntry, SystemSetting
from config import settings
from notifier import drain_email_outbox, send_event_reminders, notify_ticket_holders, notify_user, event_email, _button, _base_url
from models import User

logger = logging.getLogger("EscrowScheduler")

def release_mature_escrow_holds():
    """
    Scans for events past their escrow hold period (event_end_time + 12 hours)
    with zero unaddressed disputes, and releases the payout.
    """
    db: Session = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        transfers = db.query(EscrowTransfer).filter(
            EscrowTransfer.status == "ON_HOLD",
            EscrowTransfer.on_hold_until <= now
        ).all()

        for transfer in transfers:
            event = db.query(Event).filter(Event.id == transfer.event_id).first()
            if not event:
                continue

            # Check if event was frozen or canceled
            if event.status in ("FROZEN_DISPUTE", "CANCELED"):
                logger.warning(f"Event {event.id} is in {event.status}. Skipping automated payout release.")
                continue

            logger.info(f"Releasing Escrow Payout for Event {event.id} ('{event.title}'). Net: {transfer.net_payout_amount} INR")

            transfer.status = "RELEASED"
            transfer.released_at = now
            event.status = "RELEASED_SETTLED"

            host = db.get(User, event.host_id)
            notify_user(db, host, ntype="ESCROW_STATUS", category="ESCROW",
                        title=f"Payout released: {event.title}",
                        body=f"₹{transfer.net_payout_amount} was released from escrow to your linked account.",
                        event=event,
                        email={"subject": f"Payout released: {event.title}",
                               "html": event_email("Escrow released", "Your payout is on its way",
                                                   f"₹{transfer.net_payout_amount} (net of fees) was released from the escrow pool.",
                                                   event, _button("Host studio", f"{_base_url()}/host/events")),
                               "text": f"Payout of INR {transfer.net_payout_amount} released for {event.title}.",
                               "dedupe_key": f"ESCROW_RELEASED-{event.id}"})

            # Record in double-entry audit ledger
            release_key = f"LEDGER_RELEASE_{event.id}_{transfer.id}"
            if float(transfer.net_payout_amount or 0) > 0 and not db.query(LedgerEntry.id).filter(
                LedgerEntry.idempotency_key == release_key
            ).first():
                ledger_entry = LedgerEntry(
                    entry_id=uuid.uuid4(),
                    transaction_id=f"REL_EVT_{event.id}_{int(now.timestamp())}",
                    idempotency_key=release_key,
                    account_from=f"ESCROW_POOL_EVENT_{event.id}",
                    account_to=f"HOST_LINKED_ACCOUNT_{transfer.host_account_id}",
                    amount=transfer.net_payout_amount,
                    currency="INR",
                    entry_type="ESCROW_RELEASE",
                    metadata_json={"eventId": event.id, "hostAccount": transfer.host_account_id, "gross": float(transfer.gross_amount)},
                    created_at=now
                )
                db.add(ledger_entry)

        db.commit()
    except Exception as e:
        logger.error(f"Error in release_mature_escrow_holds: {e}")
        db.rollback()
    finally:
        db.close()

def process_batch_refunds_for_frozen_events():
    """
    Scans for events marked 'CANCELED' or 'FROZEN_DISPUTE' and automatically
    processes full refunds to attendees' original payment source.
    """
    db: Session = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        flagged_events = db.query(Event).filter(
            Event.status.in_(["CANCELED", "FROZEN_DISPUTE"])
        ).all()

        for event in flagged_events:
            tickets_to_refund = db.query(Ticket).filter(
                Ticket.event_id == event.id,
                Ticket.status.in_(["PAID_HELD_IN_ESCROW", "DISPUTE_FROZEN"])
            ).all()

            if tickets_to_refund:
                notify_ticket_holders(db, event, ("PAID_HELD_IN_ESCROW", "DISPUTE_FROZEN"),
                                      ntype="ESCROW_STATUS", category="ESCROW",
                                      title=f"Refund issued: {event.title}",
                                      body="Your payment was returned from escrow to your original payment method.",
                                      dedupe_prefix="ESCROW_REFUND")

            for ticket in tickets_to_refund:
                logger.info(f"Refunding Ticket {ticket.ticket_number} for flagged Event {event.id}. Amount: {ticket.purchase_price} INR")
                ticket.status = "AUTO_REFUNDED"

                refund_key = f"LEDGER_REFUND_{ticket.id}_{ticket.ticket_number}"
                if float(ticket.purchase_price or 0) > 0 and not db.query(LedgerEntry.id).filter(
                    LedgerEntry.idempotency_key == refund_key
                ).first():
                    # Record in double-entry audit ledger
                    ledger_entry = LedgerEntry(
                        entry_id=uuid.uuid4(),
                        transaction_id=f"RFD_{ticket.id}_{int(now.timestamp())}",
                        idempotency_key=refund_key,
                        account_from=f"ESCROW_POOL_EVENT_{event.id}",
                        account_to=f"USER_REFUND_WALLET_{ticket.user_id}",
                        amount=ticket.purchase_price,
                        currency="INR",
                        entry_type="AUTO_REFUND",
                        metadata_json={
                            "ticketId": ticket.id,
                            "ticketNumber": ticket.ticket_number,
                            "reason": f"Event status is {event.status}"
                        },
                        created_at=now
                    )
                    db.add(ledger_entry)

        db.commit()
    except Exception as e:
        logger.error(f"Error in process_batch_refunds_for_frozen_events: {e}")
        db.rollback()
    finally:
        db.close()

def init_scheduler() -> BackgroundScheduler:
    scheduler = BackgroundScheduler(timezone="UTC")
    interval = settings.scheduler_interval_seconds
    scheduler.add_job(release_mature_escrow_holds, "interval", seconds=interval, id="escrow_release_job")
    scheduler.add_job(process_batch_refunds_for_frozen_events, "interval", seconds=interval, id="batch_refund_job")
    scheduler.add_job(send_event_reminders, "interval", seconds=settings.reminder_interval_seconds,
                      id="event_reminder_job", max_instances=1, coalesce=True)
    scheduler.add_job(drain_email_outbox, "interval", seconds=settings.email_outbox_interval_seconds,
                      id="email_outbox_job", max_instances=1, coalesce=True)
    return scheduler
