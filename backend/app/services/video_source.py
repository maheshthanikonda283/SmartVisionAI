import cv2
import time
import queue
import threading
import logging
from typing import Optional, Tuple
import numpy as np

logger = logging.getLogger("video_source")

class VideoSource:
    def __init__(self, source: str, source_type: str = "webcam", fps_limit: int = 30):
        self.source = source
        self.source_type = source_type
        self.fps_limit = max(1, min(60, fps_limit))
        self.cap: Optional[cv2.VideoCapture] = None
        self.is_running = False
        self.is_paused = False
        self.frame_queue: queue.Queue = queue.Queue(maxsize=3)
        self.thread: Optional[threading.Thread] = None
        self.width = 1280
        self.height = 720
        self.measured_fps = 0.0
        self._last_frame: Optional[np.ndarray] = None
        self._lock = threading.RLock()

    def start(self) -> bool:
        with self._lock:
            if self.is_running:
                return True

            logger.info(f"Opening video source: '{self.source}' (type={self.source_type})")
            # Parse integer for webcam index, or keep as string for file/rtsp
            target = self.source
            if self.source_type == "webcam":
                try:
                    target = int(self.source)
                except ValueError:
                    target = 0

            # On Windows, try cv2.CAP_DSHOW for webcam if index
            if isinstance(target, int):
                self.cap = cv2.VideoCapture(target, cv2.CAP_DSHOW)
                if not self.cap.isOpened():
                    self.cap = cv2.VideoCapture(target)
            else:
                self.cap = cv2.VideoCapture(target)

            if not self.cap or not self.cap.isOpened():
                logger.error(f"Failed to open video source: {self.source}")
                return False

            self.width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1280
            self.height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 720
            self.is_running = True
            self.is_paused = False

            # Start background reader thread
            self.thread = threading.Thread(target=self._capture_loop, daemon=True)
            self.thread.start()
            logger.info(f"Video source started successfully ({self.width}x{self.height})")
            return True

    def _capture_loop(self):
        fps_interval = 1.0 / self.fps_limit
        last_time = time.time()
        frame_counter = 0
        fps_timer = time.time()

        while self.is_running:
            if self.is_paused:
                time.sleep(0.05)
                continue

            start_t = time.time()
            if self.cap is None or not self.cap.isOpened():
                break

            ret, frame = self.cap.read()
            if not ret or frame is None:
                # If it's a video file, loop back to start
                if self.source_type == "video":
                    self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    time.sleep(0.05)
                    continue
                else:
                    logger.warning("Frame read returned False, attempting to reconnect...")
                    time.sleep(0.5)
                    continue

            # Update measured FPS
            frame_counter += 1
            if time.time() - fps_timer >= 1.0:
                self.measured_fps = round(frame_counter / (time.time() - fps_timer), 1)
                frame_counter = 0
                fps_timer = time.time()

            # Store last frame and push to bounded queue (discard older if full)
            self._last_frame = frame
            try:
                if self.frame_queue.full():
                    try:
                        self.frame_queue.get_nowait()
                    except queue.Empty:
                        pass
                self.frame_queue.put_nowait(frame)
            except Exception:
                pass

            # Pace according to fps_limit
            elapsed = time.time() - start_t
            sleep_time = max(0.001, fps_interval - elapsed)
            time.sleep(sleep_time)

    def read(self, timeout: float = 0.5) -> Tuple[bool, Optional[np.ndarray]]:
        if not self.is_running:
            return False, None
        try:
            frame = self.frame_queue.get(timeout=timeout)
            return True, frame
        except queue.Empty:
            return self._last_frame is not None, self._last_frame

    def pause(self):
        self.is_paused = True

    def resume(self):
        self.is_paused = False

    def stop(self):
        with self._lock:
            self.is_running = False
            self.is_paused = False
            if self.cap:
                try:
                    self.cap.release()
                except Exception:
                    pass
                self.cap = None
            # Clear queue
            while not self.frame_queue.empty():
                try:
                    self.frame_queue.get_nowait()
                except queue.Empty:
                    break
            logger.info(f"Video source '{self.source}' stopped and released.")
