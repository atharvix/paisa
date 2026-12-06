"""Internal endpoints called by the Java backend (and tests). Guarded by X-Internal-Token."""
import hmac
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Header, HTTPException

from config import settings
from notifier import drain_email_outbox, send_event_reminders

router = APIRouter(prefix="/api/notify", tags=["Notifications worker"])


def _check(token: Optional[str]) -> None:
    if not token or not hmac.compare_digest(token, settings.internal_service_token):
        raise HTTPException(status_code=401, detail="Invalid internal token")


@router.post("/flush-outbox")
def flush_outbox(x_internal_token: Optional[str] = Header(None)):
    _check(x_internal_token)
    return {"success": True, **drain_email_outbox()}


@router.post("/run-reminders")
def run_reminders(x_internal_token: Optional[str] = Header(None), now: Optional[datetime] = None):
    """Runs the reminder sweep immediately. `now` (ISO-8601) lets tests simulate the clock."""
    _check(x_internal_token)
    stats = send_event_reminders(now)
    return {"success": True, **stats, "outbox": drain_email_outbox()}
