import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text
from backend.app.database.connection import Base

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(String(50), primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    source = Column(String(255), nullable=False) # '0', file path, or rtsp URL
    source_type = Column(String(20), nullable=False, default="webcam") # webcam, video, rtsp
    enabled = Column(Boolean, default=True)
    status = Column(String(20), default="offline") # online, offline, idle, error
    fps = Column(Float, default=0.0)
    resolution = Column(String(30), default="1280x720")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    last_connected = Column(DateTime, nullable=True)

class Detection(Base):
    __tablename__ = "detections"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    camera_id = Column(String(50), index=True)
    track_id = Column(Integer, index=True)
    class_name = Column(String(50), index=True)
    confidence = Column(Float)
    bbox_x1 = Column(Float)
    bbox_y1 = Column(Float)
    bbox_x2 = Column(Float)
    bbox_y2 = Column(Float)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)

class Event(Base):
    __tablename__ = "events"

    id = Column(String(50), primary_key=True, index=True)
    camera_id = Column(String(50), index=True)
    event_type = Column(String(50), index=True) # restricted_zone_entry, loitering, crowd_threshold, unusual_movement, camera_disconnected
    severity = Column(String(20), index=True) # info, warning, critical
    confidence = Column(Float, default=1.0)
    description = Column(Text)
    object_id = Column(Integer, nullable=True)
    object_class = Column(String(50), nullable=True)
    snapshot_path = Column(String(255), nullable=True)
    status = Column(String(20), default="active", index=True) # active, acknowledged, resolved
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)

class Zone(Base):
    __tablename__ = "zones"

    id = Column(String(50), primary_key=True, index=True)
    camera_id = Column(String(50), index=True)
    name = Column(String(100), nullable=False)
    zone_type = Column(String(30), nullable=False, default="restricted") # restricted, entry, exit, counting, monitoring
    polygon_json = Column(Text, nullable=False) # JSON list of [x, y] normalized coordinates [0..1]
    color = Column(String(20), default="#ef4444")
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class SystemSetting(Base):
    __tablename__ = "settings"

    id = Column(String(50), primary_key=True, default="default")
    confidence_threshold = Column(Float, default=0.45)
    model_name = Column(String(50), default="yolov8n.pt")
    enabled_classes = Column(Text, default="person,car,bicycle,motorcycle,bus,truck,dog,cat")
    tracking_enabled = Column(Boolean, default=True)
    frame_skipping = Column(Integer, default=0) # 0 = process every frame, 1 = skip 1
    fps_limit = Column(Integer, default=30)
    loitering_threshold_sec = Column(Integer, default=15)
    crowd_threshold = Column(Integer, default=8)
    alert_sound = Column(Boolean, default=True)
    alert_notifications = Column(Boolean, default=True)
    snapshot_retention_days = Column(Integer, default=7)
    local_processing_only = Column(Boolean, default=True)
    webhook_url = Column(String(500), nullable=True, default="")
    government_access_enabled = Column(Boolean, default=True)
    jurisdiction_location = Column(String(200), default="Hyderabad, Telangana, India")
    authority_agency = Column(String(200), default="Hyderabad City Police / TG-ICCC Command")
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class AnalyticsSnapshot(Base):
    __tablename__ = "analytics_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    camera_id = Column(String(50), index=True)
    object_counts_json = Column(Text) # JSON: {"person": 3, "car": 1}
    fps = Column(Float, default=0.0)
    latency_ms = Column(Float, default=0.0)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
