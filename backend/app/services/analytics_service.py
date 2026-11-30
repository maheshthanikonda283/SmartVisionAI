import json
import time
import datetime
from typing import Dict, Any, List
from collections import defaultdict
from sqlalchemy.orm import Session
from backend.app.models.db_models import Detection, Event, AnalyticsSnapshot

class AnalyticsService:
    def __init__(self):
        self.session_total_detections = 0
        self.category_counts: Dict[str, int] = defaultdict(int)
        self.timeline_points: List[Dict[str, Any]] = [] # [{"time": "12:00:01", "detections": 4, "fps": 28}]
        self.last_db_snapshot_time = 0

    def record_detections(self, detections: List[Dict[str, Any]], fps: float, latency_ms: float, db: Optional[Session] = None, camera_id: str = "camera_01"):
        now = time.time()
        count = len(detections)
        self.session_total_detections += count

        for d in detections:
            c = d.get("class_name", "unknown")
            self.category_counts[c] += 1

        # Keep rolling timeline (max 60 points)
        time_str = datetime.datetime.utcnow().strftime("%H:%M:%S")
        self.timeline_points.append({
            "timestamp": time_str,
            "detections": count,
            "fps": round(fps, 1),
            "latency": round(latency_ms, 1)
        })
        if len(self.timeline_points) > 60:
            self.timeline_points.pop(0)

        # Snapshot to DB every 30 seconds
        if db and (now - self.last_db_snapshot_time) > 30:
            self.last_db_snapshot_time = now
            try:
                snap = AnalyticsSnapshot(
                    camera_id=camera_id,
                    object_counts_json=json.dumps(dict(self.category_counts)),
                    fps=fps,
                    latency_ms=latency_ms,
                    timestamp=datetime.datetime.utcnow()
                )
                db.add(snap)
                db.commit()
            except Exception:
                db.rollback()

    def get_summary(self, db: Optional[Session] = None) -> Dict[str, Any]:
        # Formulate analytics data structure for frontend charts
        category_data = [{"name": k.capitalize(), "count": v} for k, v in self.category_counts.items()]
        category_data.sort(key=lambda x: x["count"], reverse=True)

        events_severity = {"critical": 0, "warning": 0, "info": 0}
        total_events = 0
        hourly_distribution = [
            {"hour": f"{h:02d}:00", "count": 0} for h in range(24)
        ]

        if db:
            try:
                events = db.query(Event).all()
                total_events = len(events)
                for ev in events:
                    sev = ev.severity.lower() if ev.severity else "info"
                    events_severity[sev] = events_severity.get(sev, 0) + 1
                    if ev.timestamp:
                        h = ev.timestamp.hour
                        if 0 <= h < 24:
                            hourly_distribution[h]["count"] += 1
            except Exception:
                pass

        return {
            "total_detections": self.session_total_detections,
            "category_distribution": category_data[:8],
            "timeline": self.timeline_points[-30:],
            "events_severity": [
                {"name": "Critical", "value": events_severity.get("critical", 0), "color": "#ef4444"},
                {"name": "Warning", "value": events_severity.get("warning", 0), "color": "#f59e0b"},
                {"name": "Info", "value": events_severity.get("info", 0), "color": "#3b82f6"}
            ],
            "total_events": total_events,
            "hourly_activity": hourly_distribution
        }

analytics_service = AnalyticsService()
