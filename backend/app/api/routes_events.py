import csv
import io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.db_models import Event
from backend.app.schemas.schemas import EventResponse, EventStatusUpdate
from backend.app.services.event_service import event_service

router = APIRouter(prefix="/api/events", tags=["events"])

@router.get("", response_model=List[EventResponse])
def get_events(
    camera_id: Optional[str] = None,
    severity: Optional[str] = None,
    event_type: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db)
):
    return event_service.get_events(
        db=db,
        camera_id=camera_id,
        severity=severity,
        event_type=event_type,
        status=status,
        limit=limit
    )

@router.get("/export/csv")
def export_events_csv(db: Session = Depends(get_db)):
    events = db.query(Event).order_by(Event.timestamp.desc()).all()
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Event ID", "Camera ID", "Event Type", "Severity", "Confidence", "Object ID", "Object Class", "Description", "Status", "Timestamp UTC"])

    for ev in events:
        writer.writerow([
            ev.id,
            ev.camera_id,
            ev.event_type,
            ev.severity,
            ev.confidence,
            ev.object_id or "",
            ev.object_class or "",
            ev.description,
            ev.status,
            ev.timestamp.isoformat() if ev.timestamp else ""
        ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=smart_vision_events.csv"}
    )

@router.get("/{id}", response_model=EventResponse)
def get_event(id: str, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event

@router.patch("/{id}", response_model=EventResponse)
def update_event_status(id: str, update: EventStatusUpdate, db: Session = Depends(get_db)):
    event = event_service.update_status(db, id, update.status)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event

@router.delete("", status_code=204)
def clear_events(db: Session = Depends(get_db)):
    db.query(Event).delete()
    db.commit()
    return None

@router.post("/test-breach")
def trigger_test_breach(db: Session = Depends(get_db)):
    from backend.app.services.vision_engine import vision_engine
    cam_id = vision_engine.camera_id or "camera_01"
    event = event_service.create_event(
        db=db,
        camera_id=cam_id,
        event_type="restricted_zone_entry",
        severity="critical",
        description=f"CRITICAL DEMO ALERT: Target #99 (person) breached restricted Security Vault Perimeter.",
        object_id=99,
        object_class="person",
        confidence=0.98,
        frame=vision_engine.latest_raw_frame,
        bbox=[200, 200, 150, 250]
    )
    if event and vision_engine.loop and vision_engine.loop.is_running():
        import asyncio
        from backend.app.services.websocket_manager import ws_manager
        alert_payload = {
            "type": "new_alert",
            "timestamp": event.timestamp.isoformat(),
            "camera_id": cam_id,
            "data": {
                "id": event.id,
                "event_type": event.event_type,
                "severity": event.severity,
                "description": event.description,
                "object_id": event.object_id,
                "object_class": event.object_class,
                "confidence": event.confidence,
                "snapshot_path": event.snapshot_path,
                "status": event.status
            }
        }
        asyncio.run_coroutine_threadsafe(ws_manager.broadcast(alert_payload), vision_engine.loop)
    return {
        "status": "triggered",
        "event_id": event.id if event else "throttled"
    }
