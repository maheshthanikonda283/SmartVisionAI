import os
import time
import uuid
import datetime
import logging
from typing import List, Dict, Any, Optional
import cv2
import numpy as np
from sqlalchemy.orm import Session
from backend.app.core.config import SNAPSHOTS_DIR
from backend.app.models.db_models import Event

logger = logging.getLogger("event_service")

class EventService:
    def __init__(self, alert_cooldown_sec: float = 5.0):
        self.alert_cooldown_sec = alert_cooldown_sec
        # (camera_id, event_type, object_id) -> last_fired_timestamp
        self.last_alerts: Dict[str, float] = {}

    def should_fire_alert(self, camera_id: str, event_type: str, object_id: Optional[int]) -> bool:
        key = f"{camera_id}_{event_type}_{object_id or 'none'}"
        now = time.time()
        last = self.last_alerts.get(key, 0)
        if now - last < self.alert_cooldown_sec:
            return False
        self.last_alerts[key] = now
        return True

    def create_event(
        self,
        db: Session,
        camera_id: str,
        event_type: str,
        severity: str,
        description: str,
        object_id: Optional[int] = None,
        object_class: Optional[str] = None,
        confidence: float = 1.0,
        frame: Optional[np.ndarray] = None,
        bbox: Optional[List[float]] = None
    ) -> Optional[Event]:
        if not self.should_fire_alert(camera_id, event_type, object_id):
            return None

        event_id = f"EVT-{uuid.uuid4().hex[:8].upper()}"
        snapshot_filename = None

        if frame is not None and frame.size > 0:
            try:
                # Save snapshot with annotated box and watermark
                annotated = frame.copy()
                h, w = annotated.shape[:2]

                if bbox and len(bbox) == 4:
                    x, y, bw, bh = [int(v) for v in bbox]
                    cv2.rectangle(annotated, (x, y), (x + bw, y + bh), (0, 0, 255) if severity == "critical" else (0, 165, 255), 2)
                    cv2.putText(
                        annotated,
                        f"{object_class or 'Object'} #{object_id or ''}",
                        (x, max(20, y - 8)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        (255, 255, 255),
                        2
                    )

                # Watermark banner
                cv2.rectangle(annotated, (0, h - 30), (w, h), (15, 23, 42), -1)
                cv2.putText(
                    annotated,
                    f"SMART VISION AI | {camera_id.upper()} | {datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')} | {event_type.upper()}",
                    (10, h - 10),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.4,
                    (255, 255, 255),
                    1
                )

                snapshot_filename = f"{event_id}.jpg"
                save_path = SNAPSHOTS_DIR / snapshot_filename
                cv2.imwrite(str(save_path), annotated)
            except Exception as e:
                logger.error(f"Failed to generate event snapshot: {e}")

        event = Event(
            id=event_id,
            camera_id=camera_id,
            event_type=event_type,
            severity=severity,
            confidence=confidence,
            description=description,
            object_id=object_id,
            object_class=object_class,
            snapshot_path=f"/snapshots/{snapshot_filename}" if snapshot_filename else None,
            status="active",
            timestamp=datetime.datetime.utcnow()
        )
        try:
            db.add(event)
            db.commit()
            db.refresh(event)

            # Trigger asynchronous external webhook dispatch
            try:
                from backend.app.models.db_models import SystemSetting
                from backend.app.services.webhook_dispatcher import dispatch_webhook_alert
                setting = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
                if setting and setting.webhook_url:
                    dispatch_webhook_alert(
                        webhook_url=setting.webhook_url,
                        event_id=event.id,
                        event_type=event.event_type,
                        severity=event.severity,
                        description=event.description,
                        camera_id=event.camera_id,
                        confidence=event.confidence,
                        object_class=event.object_class,
                        object_id=event.object_id,
                        snapshot_path=event.snapshot_path
                    )
            except Exception as we:
                logger.debug(f"Webhook dispatch error: {we}")

            return event
        except Exception as e:
            db.rollback()
            logger.error(f"Failed to save event to database: {e}")
            return None

    def get_events(
        self,
        db: Session,
        camera_id: Optional[str] = None,
        severity: Optional[str] = None,
        event_type: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 100
    ) -> List[Event]:
        query = db.query(Event)
        if camera_id:
            query = query.filter(Event.camera_id == camera_id)
        if severity:
            query = query.filter(Event.severity == severity)
        if event_type:
            query = query.filter(Event.event_type == event_type)
        if status:
            query = query.filter(Event.status == status)

        return query.order_by(Event.timestamp.desc()).limit(limit).all()

    def update_status(self, db: Session, event_id: str, new_status: str) -> Optional[Event]:
        event = db.query(Event).filter(Event.id == event_id).first()
        if event:
            event.status = new_status
            db.commit()
            db.refresh(event)
        return event

event_service = EventService()
