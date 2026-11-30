import json
from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.db_models import Camera, Event, Detection
from backend.app.services.analytics_service import analytics_service
from backend.app.services.vision_engine import vision_engine

router = APIRouter(prefix="/api", tags=["analytics"])

@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db)):
    summary = analytics_service.get_summary(db)
    # Add camera comparison
    cams = db.query(Camera).all()
    cam_stats = []
    for c in cams:
        cam_stats.append({
            "camera_id": c.id,
            "name": c.name,
            "status": c.status,
            "fps": round(vision_engine.fps if vision_engine.camera_id == c.id and vision_engine.is_running else c.fps, 1)
        })
    summary["camera_comparison"] = cam_stats
    return summary

@router.get("/dashboard/metrics")
def get_dashboard_metrics(db: Session = Depends(get_db)):
    cams = db.query(Camera).all()
    online_count = sum(1 for c in cams if c.status == "online") or (1 if vision_engine.is_running else 0)
    total_events = db.query(Event).count()

    active_tracks = [t.to_dict() for tid, t in vision_engine.tracker.tracks.items() if t.lost_frames == 0]

    return {
        "total_detections": vision_engine.total_detections_count or analytics_service.session_total_detections,
        "active_objects": len(active_tracks),
        "total_events": total_events,
        "cameras_online": online_count,
        "total_cameras": max(1, len(cams)),
        "processing_fps": vision_engine.fps,
        "latency_ms": vision_engine.latency_ms,
        "system_status": "running" if vision_engine.is_running else "idle",
        "is_demo": vision_engine.is_demo,
        "active_camera": vision_engine.camera_id
    }

@router.get("/objects/active")
def get_active_objects():
    active_tracks = [t.to_dict() for tid, t in vision_engine.tracker.tracks.items() if t.lost_frames == 0]
    return active_tracks
