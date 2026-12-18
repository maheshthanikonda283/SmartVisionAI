import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.app.core.config import SNAPSHOTS_DIR, UPLOADS_DIR
from backend.app.database.connection import engine, Base, SessionLocal
from backend.app.models.db_models import Camera, Zone, SystemSetting, Event
from backend.app.services.websocket_manager import ws_manager
from backend.app.services.vision_engine import vision_engine
from backend.app.api.routes_cameras import router as cameras_router
from backend.app.api.routes_monitoring import router as monitoring_router
from backend.app.api.routes_events import router as events_router
from backend.app.api.routes_analytics import router as analytics_router
from backend.app.api.routes_settings import router as settings_router

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("smart_vision_main")

def init_db_seeds():
    Base.metadata.create_all(bind=engine)
    # Check SQLite migrations for added columns
    from sqlalchemy import text
    with engine.connect() as conn:
        for stmt in [
            "ALTER TABLE settings ADD COLUMN webhook_url VARCHAR(500) DEFAULT ''",
            "ALTER TABLE settings ADD COLUMN government_access_enabled BOOLEAN DEFAULT 1",
            "ALTER TABLE settings ADD COLUMN jurisdiction_location VARCHAR(200) DEFAULT 'Hyderabad, Telangana, India'",
            "ALTER TABLE settings ADD COLUMN authority_agency VARCHAR(200) DEFAULT 'Hyderabad City Police / TG-ICCC Command'",
        ]:
            try:
                conn.execute(text(stmt))
                conn.commit()
            except Exception:
                pass
    db = SessionLocal()
    try:
        # Check camera
        cam = db.query(Camera).filter(Camera.id == "camera_01").first()
        if not cam:
            cam = Camera(
                id="camera_01",
                name="Main Entrance & Hallway",
                source="0",
                source_type="webcam",
                enabled=True,
                status="idle",
                fps=30.0,
                resolution="1280x720"
            )
            db.add(cam)

        cam2 = db.query(Camera).filter(Camera.id == "camera_02").first()
        if not cam2:
            cam2 = Camera(
                id="camera_02",
                name="Perimeter & Loading Bay",
                source="demo",
                source_type="demo",
                enabled=True,
                status="idle",
                fps=30.0,
                resolution="1280x720"
            )
            db.add(cam2)

        cam3 = db.query(Camera).filter(Camera.id == "camera_03").first()
        if not cam3:
            sample_vid_path = os.path.abspath("data/sample_surveillance.mp4")
            cam3 = Camera(
                id="camera_03",
                name="Pre-recorded Perimeter Corridor",
                source=sample_vid_path,
                source_type="video",
                enabled=True,
                status="idle",
                fps=30.0,
                resolution="1280x720"
            )
            db.add(cam3)

        cam4 = db.query(Camera).filter(Camera.id == "camera_kphb_03").first()
        if not cam4:
            cam4 = Camera(
                id="camera_kphb_03",
                name="KPHB Colony Road No. 3 — Live Vehicles",
                source="demo",
                source_type="demo",
                enabled=True,
                status="online",
                fps=30.0,
                resolution="1280x720"
            )
            db.add(cam4)

        # Check default zones for camera_kphb_03
        kphb_zones = db.query(Zone).filter(Zone.camera_id == "camera_kphb_03").all()
        if not kphb_zones:
            kz1 = Zone(
                id="zone_kphb_lane_01",
                camera_id="camera_kphb_03",
                name="KPHB Road No. 3 Vehicle Lane",
                zone_type="counting",
                polygon_json=json.dumps([[0.05, 0.48], [0.95, 0.48], [0.95, 0.78], [0.05, 0.78]]),
                color="#10b981",
                enabled=True
            )
            kz2 = Zone(
                id="zone_kphb_noparking_01",
                camera_id="camera_kphb_03",
                name="KPHB Road No. 3 No-Parking Shoulder",
                zone_type="restricted",
                polygon_json=json.dumps([[0.05, 0.80], [0.95, 0.80], [0.95, 0.94], [0.05, 0.94]]),
                color="#ef4444",
                enabled=True
            )
            db.add(kz1)
            db.add(kz2)

        # Check default zones for camera_01
        zones = db.query(Zone).filter(Zone.camera_id == "camera_01").all()
        if not zones:
            z1 = Zone(
                id="zone_restricted_01",
                camera_id="camera_01",
                name="Security Vault Perimeter",
                zone_type="restricted",
                polygon_json=json.dumps([[0.6, 0.45], [0.95, 0.45], [0.95, 0.88], [0.6, 0.88]]),
                color="#ef4444",
                enabled=True
            )
            z2 = Zone(
                id="zone_entry_01",
                camera_id="camera_01",
                name="Public Access Hall",
                zone_type="monitoring",
                polygon_json=json.dumps([[0.05, 0.45], [0.45, 0.45], [0.45, 0.85], [0.05, 0.85]]),
                color="#3b82f6",
                enabled=True
            )
            db.add(z1)
            db.add(z2)

        # Check settings
        sett = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
        if not sett:
            sett = SystemSetting(id="default")
            db.add(sett)

        db.commit()
    except Exception as e:
        logger.error(f"Database initialization error: {e}")
        db.rollback()
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database schema and default seeds...")
    init_db_seeds()
    loop = asyncio.get_running_loop()
    vision_engine.set_event_loop(loop)
    vision_engine.load_zones_from_db()
    logger.info("Smart Vision AI Backend started successfully.")
    yield
    logger.info("Shutting down Smart Vision AI Backend...")
    vision_engine.stop()

app = FastAPI(
    title="Smart Vision AI Platform",
    description="Real-Time Intelligent Computer Vision, Tracking & Event Analytics Backend",
    version="1.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static folders for snapshot evidence and video uploads
app.mount("/snapshots", StaticFiles(directory=str(SNAPSHOTS_DIR)), name="snapshots")
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

# Include Routers
app.include_router(cameras_router)
app.include_router(monitoring_router)
app.include_router(events_router)
app.include_router(analytics_router)
app.include_router(settings_router)

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Smart Vision AI",
        "version": "1.0.0",
        "engine_running": vision_engine.is_running,
        "is_demo": vision_engine.is_demo,
        "active_clients": len(ws_manager.active_connections)
    }

@app.websocket("/ws/live")
async def websocket_live_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        # Send immediate initial state
        initial_msg = {
            "type": "system_status",
            "timestamp": time_iso(),
            "data": {
                "message": "Connected to Smart Vision AI WebSocket",
                "engine_running": vision_engine.is_running,
                "is_demo": vision_engine.is_demo,
                "active_camera": vision_engine.camera_id
            }
        }
        await websocket.send_text(json.dumps(initial_msg))

        while True:
            # Keep receiving pings or client control actions
            data = await websocket.receive_text()
            try:
                action = json.loads(data)
                action_type = action.get("action")
                if action_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong", "timestamp": time_iso()}))
            except Exception:
                pass
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.warning(f"WebSocket connection error: {e}")
        ws_manager.disconnect(websocket)

def time_iso():
    import datetime
    return datetime.datetime.utcnow().isoformat() + "Z"

# Mount frontend build if available
FRONTEND_DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend", "dist")
if os.path.exists(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")

