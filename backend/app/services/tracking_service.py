import time
import math
from typing import List, Dict, Any, Optional

def calculate_iou(boxA, boxB):
    # box is [x1, y1, x2, y2]
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])

    interArea = max(0, xB - xA) * max(0, yB - yA)
    boxAArea = max(0, boxA[2] - boxA[0]) * max(0, boxA[3] - boxA[1])
    boxBArea = max(0, boxB[2] - boxB[0]) * max(0, boxB[3] - boxB[1])

    iou = interArea / float(boxAArea + boxBArea - interArea + 1e-6)
    return iou

class TrackedObject:
    def __init__(self, track_id: int, class_name: str, confidence: float, xyxy: List[float], center: List[float], normalized_center: List[float]):
        self.track_id = track_id
        self.class_name = class_name
        self.confidence = confidence
        self.xyxy = xyxy
        self.center = center
        self.normalized_center = normalized_center
        self.history: List[List[float]] = [center] # list of [x, y]
        self.normalized_history: List[List[float]] = [normalized_center]
        self.first_seen = time.time()
        self.last_seen = time.time()
        self.lost_frames = 0
        self.velocity = [0.0, 0.0]
        self.speed = 0.0
        self.movement_status = "stationary"
        self.current_zone: Optional[str] = None
        self.zone_enter_time: Optional[float] = None

    def update(self, class_name: str, confidence: float, xyxy: List[float], center: List[float], normalized_center: List[float]):
        self.class_name = class_name
        self.confidence = confidence
        self.xyxy = xyxy

        # Calculate movement & velocity
        dt = max(0.001, time.time() - self.last_seen)
        dx = center[0] - self.center[0]
        dy = center[1] - self.center[1]
        self.velocity = [round(dx / dt, 1), round(dy / dt, 1)]
        distance = math.sqrt(dx * dx + dy * dy)
        self.speed = round(distance / dt, 1)

        if distance > 4.0:
            self.movement_status = "moving"
        elif distance > 1.5:
            self.movement_status = "slow"
        else:
            self.movement_status = "stationary"

        self.center = center
        self.normalized_center = normalized_center
        self.history.append(center)
        self.normalized_history.append(normalized_center)
        if len(self.history) > 30:
            self.history.pop(0)
            self.normalized_history.pop(0)

        self.last_seen = time.time()
        self.lost_frames = 0

    def to_dict(self) -> Dict[str, Any]:
        now = time.time()
        duration = round(now - self.first_seen, 1)
        w = round(self.xyxy[2] - self.xyxy[0], 1)
        h = round(self.xyxy[3] - self.xyxy[1], 1)

        return {
            "track_id": self.track_id,
            "class_name": self.class_name,
            "confidence": round(self.confidence, 3),
            "bbox": [self.xyxy[0], self.xyxy[1], w, h],
            "xyxy": self.xyxy,
            "center": self.center,
            "normalized_center": self.normalized_center,
            "trail": self.normalized_history[-20:], # send normalized trail for frontend canvas
            "pixel_trail": self.history[-20:],
            "velocity": self.velocity,
            "speed": self.speed,
            "movement": self.movement_status,
            "duration": duration,
            "first_seen": self.first_seen,
            "last_seen": self.last_seen,
            "zone": self.current_zone or "Open Area"
        }

class ObjectTracker:
    def __init__(self, max_lost_frames: int = 15, iou_threshold: float = 0.3):
        self.max_lost_frames = max_lost_frames
        self.iou_threshold = iou_threshold
        self.next_track_id = 1
        self.tracks: Dict[int, TrackedObject] = {}
        self.total_tracked_count = 0

    def update(self, detections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        # detections is list of dicts with keys: class_name, confidence, xyxy, center, normalized_center
        matched_track_ids = set()
        unmatched_detections = []

        if len(self.tracks) == 0:
            for det in detections:
                t = TrackedObject(
                    track_id=self.next_track_id,
                    class_name=det["class_name"],
                    confidence=det["confidence"],
                    xyxy=det["xyxy"],
                    center=det["center"],
                    normalized_center=det["normalized_center"]
                )
                self.tracks[self.next_track_id] = t
                self.next_track_id += 1
                self.total_tracked_count += 1
        else:
            # Match existing tracks with detections based on IoU and centroid distance
            track_items = list(self.tracks.items())
            matched_detections = set()

            for track_id, track in track_items:
                best_iou = 0.0
                best_det_idx = -1

                for idx, det in enumerate(detections):
                    if idx in matched_detections:
                        continue
                    # Match only same or compatible class
                    if det["class_name"] != track.class_name and track.class_name not in ["car", "truck", "bus"]:
                        continue

                    iou = calculate_iou(track.xyxy, det["xyxy"])
                    if iou > best_iou:
                        best_iou = iou
                        best_det_idx = idx

                if best_iou >= self.iou_threshold and best_det_idx >= 0:
                    det = detections[best_det_idx]
                    track.update(
                        class_name=det["class_name"],
                        confidence=det["confidence"],
                        xyxy=det["xyxy"],
                        center=det["center"],
                        normalized_center=det["normalized_center"]
                    )
                    matched_track_ids.add(track_id)
                    matched_detections.add(best_det_idx)
                else:
                    # Centroid distance fallback
                    best_dist = float("inf")
                    fallback_idx = -1
                    for idx, det in enumerate(detections):
                        if idx in matched_detections:
                            continue
                        if det["class_name"] != track.class_name:
                            continue
                        dx = det["center"][0] - track.center[0]
                        dy = det["center"][1] - track.center[1]
                        dist = math.sqrt(dx * dx + dy * dy)
                        if dist < 80 and dist < best_dist:
                            best_dist = dist
                            fallback_idx = idx

                    if fallback_idx >= 0:
                        det = detections[fallback_idx]
                        track.update(
                            class_name=det["class_name"],
                            confidence=det["confidence"],
                            xyxy=det["xyxy"],
                            center=det["center"],
                            normalized_center=det["normalized_center"]
                        )
                        matched_track_ids.add(track_id)
                        matched_detections.add(fallback_idx)
                    else:
                        track.lost_frames += 1

            # Create new tracks for unmatched detections
            for idx, det in enumerate(detections):
                if idx not in matched_detections:
                    t = TrackedObject(
                        track_id=self.next_track_id,
                        class_name=det["class_name"],
                        confidence=det["confidence"],
                        xyxy=det["xyxy"],
                        center=det["center"],
                        normalized_center=det["normalized_center"]
                    )
                    self.tracks[self.next_track_id] = t
                    self.next_track_id += 1
                    self.total_tracked_count += 1

        # Remove dead tracks
        dead_ids = [tid for tid, t in self.tracks.items() if t.lost_frames > self.max_lost_frames]
        for tid in dead_ids:
            del self.tracks[tid]

        # Return active tracks
        active_tracks = [t.to_dict() for tid, t in self.tracks.items() if t.lost_frames == 0]
        return active_tracks

    def reset(self):
        self.tracks.clear()
        self.next_track_id = 1
        self.total_tracked_count = 0
