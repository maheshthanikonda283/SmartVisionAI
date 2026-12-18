from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import datetime

class CameraBase(BaseModel):
    name: str
    source: str
    source_type: str = "webcam" # webcam, video, rtsp
    enabled: bool = True
    resolution: Optional[str] = "1280x720"

class CameraCreate(CameraBase):
    id: Optional[str] = None

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    source: Optional[str] = None
    source_type: Optional[str] = None
    enabled: Optional[bool] = None
    status: Optional[str] = None
    resolution: Optional[str] = None

class CameraResponse(CameraBase):
    id: str
    status: str
    fps: float
    created_at: Optional[datetime.datetime] = None
    last_connected: Optional[datetime.datetime] = None

    class Config:
        from_attributes = True

class ZoneBase(BaseModel):
    name: str
    zone_type: str = "restricted" # restricted, entry, exit, counting, monitoring
    polygon: List[List[float]] # [[x1, y1], [x2, y2], ...] in [0..1]
    color: Optional[str] = "#ef4444"
    enabled: bool = True

class ZoneCreate(ZoneBase):
    id: Optional[str] = None
    camera_id: Optional[str] = None

class ZoneResponse(ZoneBase):
    id: str
    camera_id: str
    created_at: Optional[datetime.datetime] = None

    class Config:
        from_attributes = True

class EventResponse(BaseModel):
    id: str
    camera_id: str
    event_type: str
    severity: str
    confidence: float
    description: str
    object_id: Optional[int] = None
    object_class: Optional[str] = None
    snapshot_path: Optional[str] = None
    status: str
    timestamp: datetime.datetime

    class Config:
        from_attributes = True

class EventStatusUpdate(BaseModel):
    status: str # acknowledged, resolved

class SettingsSchema(BaseModel):
    confidence_threshold: float = 0.45
    model_name: str = "yolov8n.pt"
    enabled_classes: str = "person,car,bicycle,motorcycle,bus,truck,dog,cat"
    tracking_enabled: bool = True
    frame_skipping: int = 0
    fps_limit: int = 30
    loitering_threshold_sec: int = 15
    crowd_threshold: int = 8
    alert_sound: bool = True
    alert_notifications: bool = True
    snapshot_retention_days: int = 7
    local_processing_only: bool = True
    webhook_url: Optional[str] = ""
    government_access_enabled: bool = True
    jurisdiction_location: str = "Hyderabad, Telangana, India"
    authority_agency: str = "Hyderabad City Police / TG-ICCC Command"

    class Config:
        from_attributes = True

class MonitoringAction(BaseModel):
    camera_id: Optional[str] = "camera_01"
    source: Optional[str] = "0"
    source_type: Optional[str] = "webcam" # webcam, video, demo
