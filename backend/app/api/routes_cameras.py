import json
import uuid
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.db_models import Camera, Zone
from backend.app.schemas.schemas import CameraCreate, CameraUpdate, CameraResponse, ZoneCreate, ZoneResponse

router = APIRouter(prefix="/api/cameras", tags=["cameras"])

@router.post("/activate-all", response_model=List[CameraResponse])
def activate_all_sensors(db: Session = Depends(get_db)):
    cams = db.query(Camera).all()
    now = datetime.datetime.utcnow()
    for cam in cams:
        cam.enabled = True
        cam.status = "online"
        cam.last_connected = now
    db.commit()
    for cam in cams:
        db.refresh(cam)

    from backend.app.services.vision_engine import vision_engine
    if not vision_engine.is_running and cams:
        primary = cams[0]
        try:
            vision_engine.start(camera_id=primary.id, source=primary.source, source_type=primary.source_type)
        except Exception:
            vision_engine.start(camera_id=primary.id, source="demo", source_type="demo")

    return cams

@router.get("", response_model=List[CameraResponse])
def get_cameras(db: Session = Depends(get_db)):
    cams = db.query(Camera).all()
    if not cams:
        # Seed default camera if none exist
        default_cam = Camera(
            id="camera_01",
            name="Primary Webcam / Gateway 01",
            source="0",
            source_type="webcam",
            enabled=True,
            status="idle",
            fps=30.0,
            resolution="1280x720",
            created_at=datetime.datetime.utcnow()
        )
        db.add(default_cam)
        db.commit()
        db.refresh(default_cam)
        cams = [default_cam]
    return cams

@router.post("", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def create_camera(cam: CameraCreate, db: Session = Depends(get_db)):
    cam_id = cam.id or f"cam_{uuid.uuid4().hex[:6]}"
    existing = db.query(Camera).filter(Camera.id == cam_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Camera ID already exists")

    new_cam = Camera(
        id=cam_id,
        name=cam.name,
        source=cam.source,
        source_type=cam.source_type,
        enabled=cam.enabled,
        status="idle",
        fps=30.0,
        resolution=cam.resolution or "1280x720",
        created_at=datetime.datetime.utcnow()
    )
    db.add(new_cam)
    db.commit()
    db.refresh(new_cam)
    return new_cam

@router.put("/{id}", response_model=CameraResponse)
def update_camera(id: str, update: CameraUpdate, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    if update.name is not None:
        cam.name = update.name
    if update.source is not None:
        cam.source = update.source
    if update.source_type is not None:
        cam.source_type = update.source_type
    if update.enabled is not None:
        cam.enabled = update.enabled
    if update.status is not None:
        cam.status = update.status
    if update.resolution is not None:
        cam.resolution = update.resolution

    db.commit()
    db.refresh(cam)
    return cam

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera(id: str, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")
    db.delete(cam)
    db.commit()
    return None

@router.post("/{id}/test")
def test_camera(id: str, db: Session = Depends(get_db)):
    cam = db.query(Camera).filter(Camera.id == id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    import cv2
    target = cam.source
    if cam.source_type == "webcam":
        try:
            target = int(cam.source)
        except ValueError:
            target = 0

    cap = cv2.VideoCapture(target)
    accessible = cap.isOpened()
    if accessible:
        ret, frame = cap.read()
        accessible = ret and frame is not None
        cap.release()

    return {
        "camera_id": id,
        "source": cam.source,
        "source_type": cam.source_type,
        "accessible": bool(accessible),
        "message": "Stream operational" if accessible else "Cannot establish connection to video source"
    }

# Zones management
@router.get("/{id}/zones")
def get_camera_zones(id: str, db: Session = Depends(get_db)):
    zones = db.query(Zone).filter(Zone.camera_id == id).all()
    res = []
    for z in zones:
        try:
            poly = json.loads(z.polygon_json)
        except Exception:
            poly = []
        res.append({
            "id": z.id,
            "camera_id": z.camera_id,
            "name": z.name,
            "zone_type": z.zone_type,
            "polygon": poly,
            "color": z.color,
            "enabled": z.enabled,
            "created_at": z.created_at
        })
    return res

@router.post("/{id}/zones")
def create_camera_zone(id: str, zone_in: ZoneCreate, db: Session = Depends(get_db)):
    zid = zone_in.id or f"zone_{uuid.uuid4().hex[:6]}"
    zone_obj = Zone(
        id=zid,
        camera_id=id,
        name=zone_in.name,
        zone_type=zone_in.zone_type,
        polygon_json=json.dumps(zone_in.polygon),
        color=zone_in.color or "#ef4444",
        enabled=zone_in.enabled,
        created_at=datetime.datetime.utcnow()
    )
    db.add(zone_obj)
    db.commit()
    db.refresh(zone_obj)

    from backend.app.services.vision_engine import vision_engine
    vision_engine.load_zones_from_db()

    return {
        "id": zone_obj.id,
        "camera_id": zone_obj.camera_id,
        "name": zone_obj.name,
        "zone_type": zone_obj.zone_type,
        "polygon": zone_in.polygon,
        "color": zone_obj.color,
        "enabled": zone_obj.enabled
    }

@router.delete("/{id}/zones/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera_zone(id: str, zone_id: str, db: Session = Depends(get_db)):
    zone = db.query(Zone).filter(Zone.id == zone_id, Zone.camera_id == id).first()
    if zone:
        db.delete(zone)
        db.commit()
        from backend.app.services.vision_engine import vision_engine
        vision_engine.load_zones_from_db()
    return None
