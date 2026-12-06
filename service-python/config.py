import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    python_port: int = 8000
    python_db_url: str = "postgresql://postgres:postgres@localhost:5432/antiscam_ticketing"
    scheduler_interval_seconds: int = 60
    scheduler_enabled: bool = True

    # Fallback default values
    default_platform_commission_percent: float = 10.0
    default_escrow_hold_duration_seconds: int = 43200
    default_geofence_radius_meters: float = 300.0
    default_gps_accuracy_ceiling_meters: float = 150.0
    default_dispute_threshold_ratio: float = 0.25
    default_min_dispute_reporters: int = 3
    default_max_checkin_ratio_for_dispute: float = 0.30

    razorpay_key_id: str = "rzp_test_antiscam_key_id"
    razorpay_key_secret: str = "rzp_test_antiscam_secret_val"
    razorpay_simulation_mode: bool = True

    # --- Email (SMTP). Empty smtp_host = simulation mode: emails are marked SIMULATED, never sent.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_pass: str = ""
    smtp_from: str = "Veritix <no-reply@veritix.local>"
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    frontend_url: str = "http://localhost:5173"
    # Shared secret for Java -> Python internal endpoints (/api/notify/*)
    internal_service_token: str = "veritix-internal-dev-token"
    email_outbox_interval_seconds: int = 30
    reminder_interval_seconds: int = 300
    email_max_attempts: int = 5

    class Config:
        env_file = ("../.env", ".env")
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
