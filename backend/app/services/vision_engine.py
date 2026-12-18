import asyncio
import base64
import cv2
import json
import logging
import math
import numpy as np
import threading
import time
from typing import Optional, Dict, Any, List
import psutil

from backend.app.database.connection import SessionLocal
from backend.app.models.db_models import Camera, SystemSetting, Zone, Event
from backend.app.services.video_source import VideoSource
from backend.app.services.detection_service import detection_service
from backend.app.services.tracking_service import ObjectTracker
from backend.app.services.zone_service import zone_manager
from backend.app.services.event_service import event_service
from backend.app.services.analytics_service import analytics_service
from backend.app.services.websocket_manager import ws_manager

logger = logging.getLogger("vision_engine")

class VisionEngine:
    def __init__(self):
        self.camera_id = "camera_01"
        self.source = "0"
        self.source_type = "webcam" # webcam, video, rtsp, demo
        self.is_running = False
        self.is_paused = False
        self.is_demo = False

        self.video_source: Optional[VideoSource] = None
        self.tracker = ObjectTracker(max_lost_frames=12, iou_threshold=0.3)
        self.worker_thread: Optional[threading.Thread] = None
        self._lock = threading.RLock()

        # Cached latest processed frame (for MJPEG stream)
        self.latest_jpeg: Optional[bytes] = None
        self.latest_raw_frame: Optional[np.ndarray] = None
        self.frame_width = 1280
        self.frame_height = 720

        # Performance stats
        self.fps = 0.0
        self.latency_ms = 0.0
        self.frame_count = 0
        self.total_detections_count = 0

        # Async event loop reference for WebSocket broadcast
        self.loop: Optional[asyncio.AbstractEventLoop] = None

        # Demo simulation state
        self._demo_objects = [
            {"id": 101, "class": "person", "x": 0.2, "y": 0.5, "vx": 0.003, "vy": 0.001, "w": 0.06, "h": 0.16, "conf": 0.94},
            {"id": 102, "class": "person", "x": 0.65, "y": 0.4, "vx": -0.002, "vy": 0.002, "w": 0.05, "h": 0.14, "conf": 0.91},
            {"id": 103, "class": "car", "x": 0.45, "y": 0.75, "vx": 0.004, "vy": 0.0, "w": 0.15, "h": 0.12, "conf": 0.88},
            {"id": 104, "class": "bicycle", "x": 0.3, "y": 0.6, "vx": -0.003, "vy": -0.001, "w": 0.07, "h": 0.09, "conf": 0.82}
        ]

        # KPHB Colony Road No. 3 live vehicle traffic state
        self._kphb_vehicles = [
            {"id": 201, "class": "car", "x": 0.10, "y": 0.50, "vx": 0.0055, "vy": 0.0, "w": 0.13, "h": 0.10, "conf": 0.95},
            {"id": 202, "class": "motorcycle", "x": 0.35, "y": 0.55, "vx": 0.0075, "vy": 0.0005, "w": 0.06, "h": 0.08, "conf": 0.91},
            {"id": 203, "class": "bus", "x": 0.72, "y": 0.62, "vx": -0.0040, "vy": 0.0, "w": 0.21, "h": 0.15, "conf": 0.96},
            {"id": 204, "class": "car", "x": 0.55, "y": 0.68, "vx": -0.0060, "vy": 0.0, "w": 0.13, "h": 0.10, "conf": 0.93},
            {"id": 205, "class": "truck", "x": 0.20, "y": 0.58, "vx": 0.0035, "vy": 0.0, "w": 0.18, "h": 0.14, "conf": 0.89},
            {"id": 206, "class": "motorcycle", "x": 0.82, "y": 0.72, "vx": -0.0080, "vy": -0.0004, "w": 0.06, "h": 0.08, "conf": 0.88}
        ]

        # Engine Config defaults
        self.confidence_threshold = 0.45
        self.fps_limit = 30
        self.frame_skipping = 0
        self.loitering_threshold = 15
        self.crowd_threshold = 8
        self.enabled_classes = ["person", "car", "bicycle", "motorcycle", "bus", "truck", "dog", "cat"]

    def load_settings_from_db(self):
        db = SessionLocal()
        try:
            sett = db.query(SystemSetting).filter(SystemSetting.id == "default").first()
            if sett:
                self.confidence_threshold = sett.confidence_threshold or 0.45
                self.fps_limit = sett.fps_limit or 30
                self.frame_skipping = sett.frame_skipping or 0
                self.loitering_threshold = sett.loitering_threshold_sec or 15
                self.crowd_threshold = sett.crowd_threshold or 8
                if sett.enabled_classes:
                    self.enabled_classes = [c.strip().lower() for c in sett.enabled_classes.split(",") if c.strip()]
                logger.info(f"Vision Engine reloaded settings: conf={self.confidence_threshold}, fps={self.fps_limit}, loiter={self.loitering_threshold}s")
        except Exception as e:
            logger.error(f"Error loading settings in vision engine: {e}")
        finally:
            db.close()

    def set_event_loop(self, loop: asyncio.AbstractEventLoop):
        self.loop = loop

    def load_zones_from_db(self):
        db = SessionLocal()
        try:
            zones = db.query(Zone).filter(Zone.camera_id == self.camera_id, Zone.enabled == True).all()
            zone_list = []
            for z in zones:
                try:
                    poly = json.loads(z.polygon_json)
                except Exception:
                    poly = []
                zone_list.append({
                    "id": z.id,
                    "name": z.name,
                    "zone_type": z.zone_type,
                    "polygon": poly,
                    "color": z.color,
                    "enabled": z.enabled
                })
            zone_manager.set_zones(self.camera_id, zone_list)
        except Exception as e:
            logger.error(f"Error loading zones from DB: {e}")
        finally:
            db.close()

    def start(self, camera_id: str = "camera_01", source: str = "0", source_type: str = "webcam", is_demo: bool = False) -> bool:
        with self._lock:
            if self.is_running:
                self.stop()

            self.camera_id = camera_id
            self.source = source
            self.source_type = source_type
            self.is_demo = is_demo
            self.is_paused = False
            self.tracker.reset()
            self.load_zones_from_db()
            self.load_settings_from_db()

            if not self.is_demo:
                self.video_source = VideoSource(source=self.source, source_type=self.source_type, fps_limit=30)
                opened = self.video_source.start()
                if not opened:
                    logger.warning(f"Could not open hardware camera '{source}'. Falling back to Demo Mode.")
                    self.is_demo = True
                    self.source_type = "demo"

            self.is_running = True
            self.worker_thread = threading.Thread(target=self._processing_loop, daemon=True)
            self.worker_thread.start()

            self._broadcast_camera_status("online")
            return True

    def stop(self):
        with self._lock:
            self.is_running = False
            self.is_paused = False
            if self.video_source:
                self.video_source.stop()
                self.video_source = None
            self._broadcast_camera_status("offline")
            logger.info("Vision engine stopped.")

    def pause(self):
        self.is_paused = True
        if self.video_source:
            self.video_source.pause()

    def resume(self):
        self.is_paused = False
        if self.video_source:
            self.video_source.resume()

    def _broadcast_camera_status(self, status: str):
        if self.loop and self.loop.is_running():
            msg = {
                "type": "camera_status",
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "camera_id": self.camera_id,
                "data": {
                    "status": status,
                    "source": self.source,
                    "source_type": self.source_type,
                    "is_demo": self.is_demo
                }
            }
            asyncio.run_coroutine_threadsafe(ws_manager.broadcast(msg), self.loop)

    def _processing_loop(self):
        fps_counter = 0
        fps_timer = time.time()
        analytics_broadcast_timer = time.time()
        system_stats_timer = time.time()
        db = SessionLocal()

        logger.info(f"Vision processing loop started (mode={'DEMO' if self.is_demo else 'LIVE'})")

        while self.is_running:
            if self.is_paused:
                time.sleep(0.05)
                continue

            loop_start = time.time()
            frame = None

            if self.is_demo:
                frame, detections = self._generate_demo_frame()
                self.frame_width, self.frame_height = 1280, 720
            else:
                success, frame = self.video_source.read(timeout=0.3)
                if not success or frame is None:
                    time.sleep(0.01)
                    continue

                self.frame_height, self.frame_width = frame.shape[:2]

                # Run Real YOLO Detection
                t0 = time.time()
                detections = detection_service.detect(
                    frame,
                    conf_threshold=self.confidence_threshold,
                    allowed_classes=self.enabled_classes
                )
                self.latency_ms = round((time.time() - t0) * 1000, 1)

            # Update Object Tracker
            active_tracks = self.tracker.update(detections)

            # Evaluate Zone Rules
            updated_tracks, triggered_events = zone_manager.evaluate_tracks(
                camera_id=self.camera_id,
                active_tracks=active_tracks,
                loitering_threshold=self.loitering_threshold,
                crowd_threshold=self.crowd_threshold
            )

            # Handle Triggered Events
            for ev in triggered_events:
                # Find matching track bbox if any
                target_bbox = None
                for t in active_tracks:
                    if t["track_id"] == ev.get("object_id"):
                        target_bbox = t.get("bbox")
                        break

                new_event = event_service.create_event(
                    db=db,
                    camera_id=self.camera_id,
                    event_type=ev["event_type"],
                    severity=ev["severity"],
                    description=ev["description"],
                    object_id=ev.get("object_id"),
                    object_class=ev.get("object_class"),
                    confidence=ev.get("confidence", 0.9),
                    frame=frame,
                    bbox=target_bbox
                )

                if new_event and self.loop and self.loop.is_running():
                    alert_payload = {
                        "type": "new_alert",
                        "timestamp": new_event.timestamp.isoformat(),
                        "camera_id": self.camera_id,
                        "data": {
                            "id": new_event.id,
                            "event_type": new_event.event_type,
                            "severity": new_event.severity,
                            "description": new_event.description,
                            "object_id": new_event.object_id,
                            "object_class": new_event.object_class,
                            "confidence": new_event.confidence,
                            "snapshot_path": new_event.snapshot_path,
                            "status": new_event.status
                        }
                    }
                    asyncio.run_coroutine_threadsafe(ws_manager.broadcast(alert_payload), self.loop)

            # Record Analytics
            self.total_detections_count += len(detections)
            analytics_service.record_detections(
                detections=detections,
                fps=self.fps,
                latency_ms=self.latency_ms,
                db=db,
                camera_id=self.camera_id
            )

            # Calculate FPS
            fps_counter += 1
            if time.time() - fps_timer >= 1.0:
                self.fps = round(fps_counter / (time.time() - fps_timer), 1)
                fps_counter = 0
                fps_timer = time.time()

            # Encode frame to JPEG for MJPEG stream
            try:
                ret, jpeg_buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 75])
                if ret:
                    self.latest_jpeg = jpeg_buffer.tobytes()
                    self.latest_raw_frame = frame
            except Exception as e:
                logger.error(f"Error encoding frame: {e}")

            # Broadcast WebSocket Detection Update
            if self.loop and self.loop.is_running():
                # Count categories
                person_count = sum(1 for d in detections if d.get("class_name") == "person")
                vehicle_count = sum(1 for d in detections if d.get("class_name") in ["car", "bus", "truck", "motorcycle"])

                # Get zones for this camera
                cam_zones = zone_manager.camera_zones.get(self.camera_id, [])

                det_msg = {
                    "type": "detection_update",
                    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                    "camera_id": self.camera_id,
                    "data": {
                        "fps": self.fps,
                        "latency_ms": self.latency_ms,
                        "resolution": f"{self.frame_width}x{self.frame_height}",
                        "is_demo": self.is_demo,
                        "object_count": len(detections),
                        "person_count": person_count,
                        "vehicle_count": vehicle_count,
                        "active_tracks_count": len(updated_tracks),
                        "total_session_detections": self.total_detections_count,
                        "detections": detections,
                        "active_tracks": updated_tracks,
                        "zones": cam_zones
                    }
                }
                asyncio.run_coroutine_threadsafe(ws_manager.broadcast(det_msg), self.loop)

            # Broadcast Analytics Update every 2 seconds
            if time.time() - analytics_broadcast_timer >= 2.0:
                analytics_broadcast_timer = time.time()
                if self.loop and self.loop.is_running():
                    summary = analytics_service.get_summary(db)
                    analytics_msg = {
                        "type": "analytics_update",
                        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                        "camera_id": self.camera_id,
                        "data": summary
                    }
                    asyncio.run_coroutine_threadsafe(ws_manager.broadcast(analytics_msg), self.loop)

            # Broadcast System Status every 4 seconds
            if time.time() - system_stats_timer >= 4.0:
                system_stats_timer = time.time()
                if self.loop and self.loop.is_running():
                    try:
                        cpu_percent = psutil.cpu_percent(interval=None)
                        ram_percent = psutil.virtual_memory().percent
                    except Exception:
                        cpu_percent, ram_percent = 15.0, 42.0

                    import torch
                    gpu_available = torch.cuda.is_available()
                    gpu_name = torch.cuda.get_device_name(0) if gpu_available else "CPU Execution"

                    status_msg = {
                        "type": "system_status",
                        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                        "data": {
                            "cpu_percent": cpu_percent,
                            "ram_percent": ram_percent,
                            "gpu_status": gpu_name,
                            "ai_model": detection_service.model_name,
                            "device": detection_service.device,
                            "is_demo": self.is_demo,
                            "active_clients": len(ws_manager.active_connections)
                        }
                    }
                    asyncio.run_coroutine_threadsafe(ws_manager.broadcast(status_msg), self.loop)

            # Pace loop to ~30 FPS
            elapsed = time.time() - loop_start
            sleep_target = max(0.005, (1.0 / 30.0) - elapsed)
            time.sleep(sleep_target)

        db.close()

    def _generate_demo_frame(self) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """
        Creates a synthetic, cinematic dark smart-surveillance frame with dynamic animated objects.
        Clearly labeled with DEMO MODE watermark.
        """
        w, h = 1280, 720
        is_kphb = self.camera_id == "camera_kphb_03"
        # Dark slate facility background
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        frame[:] = (22, 26, 32) if is_kphb else (18, 22, 28)

        if is_kphb:
            # Road surface and lane markings for KPHB Colony Road No. 3, Hyderabad
            cv2.rectangle(frame, (0, int(h * 0.45)), (w, int(h * 0.92)), (30, 34, 42), -1)
            cv2.line(frame, (0, int(h * 0.45)), (w, int(h * 0.45)), (71, 85, 105), 2)
            for dx in range(0, w, 90):
                cv2.line(frame, (dx, int(h * 0.62)), (dx + 45, int(h * 0.62)), (234, 179, 8), 3)
            cv2.line(frame, (0, int(h * 0.80)), (w, int(h * 0.80)), (239, 68, 68), 2)
            cv2.putText(frame, "KPHB COLONY ROAD NO. 3 - VEHICLE TRAFFIC LANES (HYDERABAD)", (24, int(h * 0.43)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (148, 163, 184), 1)
            cv2.putText(frame, "NO-PARKING SHOULDER (RESTRICTED)", (24, int(h * 0.84)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (239, 68, 68), 1)
        else:
            # Draw grid lines & surveillance perspective
            cv2.line(frame, (0, int(h * 0.45)), (w, int(h * 0.45)), (30, 41, 59), 2)
            cv2.line(frame, (int(w * 0.5), int(h * 0.45)), (0, h), (30, 41, 59), 1)
            cv2.line(frame, (int(w * 0.5), int(h * 0.45)), (w, h), (30, 41, 59), 1)
            cv2.line(frame, (int(w * 0.5), int(h * 0.45)), (int(w * 0.3), h), (26, 35, 50), 1)
            cv2.line(frame, (int(w * 0.5), int(h * 0.45)), (int(w * 0.7), h), (26, 35, 50), 1)

            # Parking bays / corridor zones
            cv2.rectangle(frame, (int(w * 0.1), int(h * 0.55)), (int(w * 0.4), int(h * 0.85)), (25, 33, 46), -1)
            cv2.putText(frame, "ZONE A - LOADING BAY", (int(w * 0.12), int(h * 0.59)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (71, 85, 105), 1)

            cv2.rectangle(frame, (int(w * 0.6), int(h * 0.5)), (int(w * 0.9), int(h * 0.85)), (36, 25, 25), -1)
            cv2.putText(frame, "RESTRICTED SECURITY SECTOR", (int(w * 0.62), int(h * 0.54)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (185, 28, 28), 1)

        detections = []
        active_pool = self._kphb_vehicles if is_kphb else self._demo_objects

        # Animate demo objects
        for obj in active_pool:
            obj["x"] += obj["vx"]
            obj["y"] += obj["vy"]

            if is_kphb:
                if obj["x"] > 1.02:
                    obj["x"] = -0.18
                elif obj["x"] < -0.22:
                    obj["x"] = 1.01
                if obj["y"] < 0.47 or obj["y"] > 0.76:
                    obj["vy"] *= -1
            else:
                # Bounce off edges
                if obj["x"] < 0.1 or obj["x"] > 0.85:
                    obj["vx"] *= -1
                if obj["y"] < 0.46 or obj["y"] > 0.82:
                    obj["vy"] *= -1

            ox = int(obj["x"] * w)
            oy = int(obj["y"] * h)
            bw = int(obj["w"] * w)
            bh = int(obj["h"] * h)

            # Draw stylized object silhouette
            color = (59, 130, 246) if obj["class"] == "person" else ((16, 185, 129) if obj["class"] == "car" else (245, 158, 11))
            cv2.rectangle(frame, (ox, oy), (ox + bw, oy + bh), color, 2)
            cv2.circle(frame, (ox + bw // 2, oy + bh // 2), 4, color, -1)

            cx = ox + bw / 2.0
            cy = oy + bh / 2.0

            detections.append({
                "class_name": obj["class"],
                "confidence": obj["conf"],
                "bbox": [ox, oy, bw, bh],
                "xyxy": [ox, oy, ox + bw, oy + bh],
                "normalized_bbox": [round(ox / w, 4), round(oy / h, 4), round((ox + bw) / w, 4), round((oy + bh) / h, 4)],
                "center": [cx, cy],
                "normalized_center": [round(cx / w, 4), round(cy / h, 4)]
            })

        # Top banner: DEMO SIMULATION MODE
        cv2.rectangle(frame, (0, 0), (w, 36), (15, 23, 42), -1)
        cv2.putText(frame, "[DEMO SIMULATION MODE] SMART VISION AI - SIMULATED SENSOR STREAM", (16, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (245, 158, 11), 2)
        cv2.putText(frame, time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()), (w - 240, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (148, 163, 184), 1)

        return frame, detections

vision_engine = VisionEngine()
