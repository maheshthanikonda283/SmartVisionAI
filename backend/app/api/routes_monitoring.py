import os
import shutil
import time
from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.app.core.config import UPLOADS_DIR
from backend.app.database.connection import get_db
from backend.app.models.db_models import Camera
from backend.app.schemas.schemas import MonitoringAction
from backend.app.services.vision_engine import vision_engine

router = APIRouter(prefix="/api", tags=["monitoring"])

@router.post("/monitoring/start")
def start_monitoring(action: MonitoringAction, db: Session = Depends(get_db)):
    cam_id = action.camera_id or "camera_01"
    is_demo = (action.source_type == "demo")

    # If camera exists in db, pull its source if not supplied
    cam = db.query(Camera).filter(Camera.id == cam_id).first()
    source = action.source or (cam.source if cam else "0")
    source_type = action.source_type or (cam.source_type if cam else "webcam")

    success = vision_engine.start(
        camera_id=cam_id,
        source=source,
        source_type=source_type,
        is_demo=is_demo
    )

    if cam:
        cam.status = "online"
        cam.last_connected = datetime.datetime.utcnow()
        db.commit()

    return {
        "status": "success" if success else "error",
        "is_running": vision_engine.is_running,
        "is_demo": vision_engine.is_demo,
        "camera_id": cam_id,
        "source": source,
        "source_type": vision_engine.source_type
    }

import datetime

@router.post("/monitoring/stop")
def stop_monitoring(db: Session = Depends(get_db)):
    vision_engine.stop()
    cam = db.query(Camera).filter(Camera.id == vision_engine.camera_id).first()
    if cam:
        cam.status = "offline"
        db.commit()

    return {
        "status": "stopped",
        "is_running": False
    }

@router.post("/monitoring/pause")
def pause_monitoring():
    vision_engine.pause()
    return {"status": "paused", "is_paused": True}

@router.post("/monitoring/resume")
def resume_monitoring():
    vision_engine.resume()
    return {"status": "resumed", "is_paused": False}

@router.get("/monitoring/status")
def get_monitoring_status():
    return {
        "is_running": vision_engine.is_running,
        "is_paused": vision_engine.is_paused,
        "is_demo": vision_engine.is_demo,
        "camera_id": vision_engine.camera_id,
        "source": vision_engine.source,
        "source_type": vision_engine.source_type,
        "fps": vision_engine.fps,
        "latency_ms": vision_engine.latency_ms,
        "resolution": f"{vision_engine.frame_width}x{vision_engine.frame_height}"
    }

def mjpeg_frame_generator():
    while True:
        if vision_engine.is_running and vision_engine.latest_jpeg:
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + vision_engine.latest_jpeg + b'\r\n')
            time.sleep(1.0 / 35.0)
        else:
            time.sleep(0.1)

@router.get("/monitoring/stream/{camera_id}")
def stream_video(camera_id: str):
    return StreamingResponse(
        mjpeg_frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )

@router.post("/video/upload")
async def upload_video(file: UploadFile = File(...), db: Session = Depends(get_db)):
    # Validate extension
    filename = file.filename or "video.mp4"
    ext = os.path.splitext(filename)[1].lower()
    if ext not in [".mp4", ".avi", ".mov", ".mkv", ".webm"]:
        raise HTTPException(status_code=400, detail="Unsupported video format. Allowed: MP4, AVI, MOV, MKV, WEBM")

    safe_name = f"upload_{int(time.time())}_{filename.replace(' ', '_')}"
    save_path = UPLOADS_DIR / safe_name

    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Register as a camera source in database
    cam_id = f"upload_{int(time.time())}"
    new_cam = Camera(
        id=cam_id,
        name=f"Video: {filename}",
        source=str(save_path),
        source_type="video",
        enabled=True,
        status="idle",
        fps=30.0,
        resolution="1280x720",
        created_at=datetime.datetime.utcnow()
    )
    db.add(new_cam)
    db.commit()
    db.refresh(new_cam)

    return {
        "status": "success",
        "camera_id": cam_id,
        "filename": safe_name,
        "file_path": str(save_path),
        "message": "Video successfully uploaded and registered as video source."
    }
