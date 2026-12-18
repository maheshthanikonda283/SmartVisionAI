import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.db_models import SystemSetting
from backend.app.schemas.schemas import SettingsSchema

router = APIRouter(prefix="/api/settings", tags=["settings"])

@router.get("", response_model=SettingsSchema)
def get_settings(db: Session = Depends(get_db)):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    if not setting:
        setting = SystemSetting(id="default")
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting

@router.put("", response_model=SettingsSchema)
def update_settings(new_settings: SettingsSchema, db: Session = Depends(get_db)):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    if not setting:
        setting = SystemSetting(id="default")
        db.add(setting)

    setting.confidence_threshold = new_settings.confidence_threshold
    setting.model_name = new_settings.model_name
    setting.enabled_classes = new_settings.enabled_classes
    setting.tracking_enabled = new_settings.tracking_enabled
    setting.frame_skipping = new_settings.frame_skipping
    setting.fps_limit = new_settings.fps_limit
    setting.loitering_threshold_sec = new_settings.loitering_threshold_sec
    setting.crowd_threshold = new_settings.crowd_threshold
    setting.alert_sound = new_settings.alert_sound
    setting.alert_notifications = new_settings.alert_notifications
    setting.snapshot_retention_days = new_settings.snapshot_retention_days
    setting.local_processing_only = new_settings.local_processing_only
    if hasattr(new_settings, 'webhook_url'):
        setting.webhook_url = new_settings.webhook_url
    setting.government_access_enabled = new_settings.government_access_enabled
    setting.jurisdiction_location = new_settings.jurisdiction_location
    setting.authority_agency = new_settings.authority_agency
    setting.updated_at = datetime.datetime.utcnow()

    db.commit()
    db.refresh(setting)

    from backend.app.services.vision_engine import vision_engine
    vision_engine.load_settings_from_db()

    return setting

@router.post("/test-webhook")
def test_webhook(db: Session = Depends(get_db)):
    setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
    webhook_url = setting.webhook_url if setting else None

    if not webhook_url or not webhook_url.startswith("http"):
        return {"status": "error", "message": "No valid HTTP/HTTPS Webhook URL configured."}

    from backend.app.services.webhook_dispatcher import dispatch_webhook_alert
    dispatch_webhook_alert(
        webhook_url=webhook_url,
        event_id="TEST-ALERT-001",
        event_type="test_incident_notification",
        severity="warning",
        description="Smart Vision AI webhook integration test message.",
        camera_id="camera_01",
        confidence=0.99,
        object_class="person",
        object_id=999
    )
    return {"status": "dispatched", "message": f"Test alert dispatched to {webhook_url}"}
