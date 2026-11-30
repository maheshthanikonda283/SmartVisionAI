import os
import time
import logging
from typing import List, Dict, Any, Optional
import numpy as np
from ultralytics import YOLO
from backend.app.core.config import MODELS_DIR, DEFAULT_MODEL, CONFIDENCE_THRESHOLD

logger = logging.getLogger("detection_service")

class DetectionService:
    def __init__(self, model_name: str = DEFAULT_MODEL):
        self.model_name = model_name
        self.model: Optional[YOLO] = None
        self.is_loaded = False
        self.device = "cpu"
        self._load_model()

    def _load_model(self):
        try:
            logger.info(f"Loading YOLO model '{self.model_name}'...")
            import torch
            if torch.cuda.is_available():
                self.device = "cuda"
            else:
                self.device = "cpu"

            # Check if model exists locally or download
            model_path = MODELS_DIR / self.model_name
            target = str(model_path) if model_path.exists() else self.model_name
            self.model = YOLO(target)
            self.is_loaded = True
            logger.info(f"YOLO model successfully loaded on {self.device}")
        except Exception as e:
            logger.error(f"Failed to load YOLO model: {e}", exc_info=True)
            self.is_loaded = False

    def detect(self, frame: np.ndarray, conf_threshold: float = CONFIDENCE_THRESHOLD, allowed_classes: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        """
        Runs YOLO object detection on a frame (BGR numpy array).
        Returns list of detection dictionaries:
        [
          {
            "class_name": "person",
            "confidence": 0.89,
            "bbox": [x1, y1, x2, y2], # absolute pixels
            "normalized_bbox": [nx1, ny1, nx2, ny2], # 0..1
            "center": [cx, cy]
          }
        ]
        """
        if not self.is_loaded or self.model is None or frame is None:
            return []

        h, w = frame.shape[:2]
        if h == 0 or w == 0:
            return []

        try:
            results = self.model.predict(
                source=frame,
                conf=conf_threshold,
                device=self.device,
                verbose=False
            )

            detections = []
            if not results or len(results) == 0:
                return []

            r = results[0]
            boxes = r.boxes
            if boxes is None or len(boxes) == 0:
                return []

            for i in range(len(boxes)):
                box = boxes[i]
                conf = float(box.conf[0].cpu().item())
                cls_id = int(box.cls[0].cpu().item())
                class_name = self.model.names.get(cls_id, f"class_{cls_id}")

                if allowed_classes and class_name.lower() not in [c.lower() for c in allowed_classes]:
                    continue

                xyxy = box.xyxy[0].cpu().tolist()
                x1, y1, x2, y2 = xyxy

                # Clamp to frame bounds
                x1 = max(0, min(w, x1))
                y1 = max(0, min(h, y1))
                x2 = max(0, min(w, x2))
                y2 = max(0, min(h, y2))

                cx = (x1 + x2) / 2.0
                cy = (y1 + y2) / 2.0

                detections.append({
                    "class_name": class_name,
                    "confidence": round(conf, 3),
                    "bbox": [round(x1, 1), round(y1, 1), round(round(x2, 1) - round(x1, 1), 1), round(round(y2, 1) - round(y1, 1), 1)], # [x, y, w, h]
                    "xyxy": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                    "normalized_bbox": [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)],
                    "center": [round(cx, 1), round(cy, 1)],
                    "normalized_center": [round(cx / w, 4), round(cy / h, 4)]
                })

            return detections
        except Exception as e:
            logger.error(f"Error during YOLO inference: {e}")
            return []

detection_service = DetectionService()
