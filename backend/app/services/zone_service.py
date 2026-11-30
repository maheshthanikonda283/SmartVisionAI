import json
import time
from typing import List, Dict, Any, Optional, Tuple

def point_in_polygon(point: List[float], polygon: List[List[float]]) -> bool:
    """
    Ray casting algorithm to determine if point [x, y] is inside polygon [[x1, y1], [x2, y2], ...]
    Works for convex and concave polygons.
    """
    x, y = point[0], point[1]
    inside = False
    n = len(polygon)
    if n < 3:
        return False

    p1x, p1y = polygon[0]
    for i in range(1, n + 1):
        p2x, p2y = polygon[i % n]
        if y > min(p1y, p2y):
            if y <= max(p1y, p2y):
                if x <= max(p1x, p2x):
                    if p1y != p2y:
                        xints = (y - p1y) * (p2x - p1x) / (p2y - p1y) + p1x
                    if p1x == p2x or x <= xints:
                        inside = not inside
        p1x, p1y = p2x, p2y

    return inside

class ZoneManager:
    def __init__(self):
        # camera_id -> list of zones
        self.camera_zones: Dict[str, List[Dict[str, Any]]] = {}
        # track_id -> {zone_id: enter_timestamp}
        self.track_zone_dwell: Dict[int, Dict[str, float]] = {}
        # zone_id -> { "in_count": int, "out_count": int }
        self.counters: Dict[str, Dict[str, int]] = {}
        # track_id -> previous zone
        self.track_prev_zones: Dict[int, str] = {}

    def set_zones(self, camera_id: str, zones: List[Dict[str, Any]]):
        self.camera_zones[camera_id] = zones
        for z in zones:
            zid = z.get("id", "")
            if zid not in self.counters:
                self.counters[zid] = {"in_count": 0, "out_count": 0}

    def evaluate_tracks(self, camera_id: str, active_tracks: List[Dict[str, Any]], loitering_threshold: int = 15, crowd_threshold: int = 8) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        """
        Evaluates active tracks against defined zones for camera_id.
        Returns:
            updated_tracks: tracks with assigned zone names and dwell times
            zone_events: list of triggered event dicts
        """
        zones = self.camera_zones.get(camera_id, [])
        now = time.time()
        triggered_events = []
        zone_occupancy: Dict[str, int] = {z.get("id"): 0 for z in zones}

        for track in active_tracks:
            tid = track["track_id"]
            # track["normalized_center"] is [nx, ny] in [0..1]
            # fallback to [cx/w, cy/h]
            pt = track.get("normalized_center", [0.5, 0.5])
            if tid not in self.track_zone_dwell:
                self.track_zone_dwell[tid] = {}

            current_matched_zone = None

            for zone in zones:
                if not zone.get("enabled", True):
                    continue

                poly = zone.get("polygon", [])
                zid = zone.get("id", "")
                zname = zone.get("name", "Zone")
                ztype = zone.get("zone_type", "monitoring")

                if len(poly) >= 3 and point_in_polygon(pt, poly):
                    current_matched_zone = zname
                    zone_occupancy[zid] = zone_occupancy.get(zid, 0) + 1

                    # Check dwell
                    if zid not in self.track_zone_dwell[tid]:
                        self.track_zone_dwell[tid][zid] = now

                        # Trigger Restricted Zone Entry
                        if ztype == "restricted":
                            triggered_events.append({
                                "event_type": "restricted_zone_entry",
                                "severity": "critical",
                                "camera_id": camera_id,
                                "object_id": tid,
                                "object_class": track.get("class_name", "object"),
                                "confidence": track.get("confidence", 0.9),
                                "description": f"Target #{tid} ({track.get('class_name')}) breached restricted area '{zname}'."
                            })
                        elif ztype == "entry":
                            self.counters[zid]["in_count"] = self.counters[zid].get("in_count", 0) + 1
                    else:
                        dwell_sec = now - self.track_zone_dwell[tid][zid]
                        if dwell_sec > loitering_threshold and dwell_sec < (loitering_threshold + 3):
                            # Loitering event (fired once near threshold)
                            triggered_events.append({
                                "event_type": "loitering",
                                "severity": "warning",
                                "camera_id": camera_id,
                                "object_id": tid,
                                "object_class": track.get("class_name", "object"),
                                "confidence": track.get("confidence", 0.85),
                                "description": f"Object #{tid} has been loitering in '{zname}' for {int(dwell_sec)}s (exceeded {loitering_threshold}s limit)."
                            })
                else:
                    # If previously in this zone, remove dwell
                    if zid in self.track_zone_dwell[tid]:
                        if ztype == "exit":
                            self.counters[zid]["out_count"] = self.counters[zid].get("out_count", 0) + 1
                        del self.track_zone_dwell[tid][zid]

            track["zone"] = current_matched_zone or "Open Area"

        # Check crowd thresholds across zones
        for zone in zones:
            zid = zone.get("id")
            zname = zone.get("name")
            count = zone_occupancy.get(zid, 0)
            if count >= crowd_threshold:
                triggered_events.append({
                    "event_type": "crowd_threshold",
                    "severity": "warning",
                    "camera_id": camera_id,
                    "object_id": None,
                    "object_class": "crowd",
                    "confidence": 0.95,
                    "description": f"High density alert: {count} objects detected in zone '{zname}' (Threshold: {crowd_threshold})."
                })

        # Clean up stale track dwell records
        active_tids = {t["track_id"] for t in active_tracks}
        stale_tids = [tid for tid in self.track_zone_dwell if tid not in active_tids]
        for tid in stale_tids:
            del self.track_zone_dwell[tid]

        return active_tracks, triggered_events

zone_manager = ZoneManager()
