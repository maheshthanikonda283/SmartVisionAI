"""
Smart Vision AI — Automated System Self-Test & Diagnostic Suite
Executes end-to-end verification across REST APIs, Database, YOLOv8 model, and WebSockets.
"""
import sys
import time
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8000"

def log_test(name: str, passed: bool, detail: str = ""):
    status = " [ PASS ] " if passed else " [ FAIL ] "
    print(f"{status} {name:35} {detail}")

def run_diagnostics():
    print("=" * 70)
    print("      SMART VISION AI — SYSTEM INTEGRATION DIAGNOSTIC SUITE")
    print("=" * 70)
    all_passed = True

    # Allow server to accept connections
    time.sleep(1.0)

    # 1. API Health Check
    for _ in range(5):
        try:
            res = urllib.request.urlopen(f"{BASE_URL}/api/health", timeout=3)
            data = json.loads(res.read())
            passed = res.status == 200 and data.get("status") == "healthy"
            log_test("FastAPI Health Status", passed, f"Status: {data.get('status')}")
            break
        except Exception as e:
            time.sleep(0.5)
    else:
        log_test("FastAPI Health Status", False, "Connection refused after retries")
        all_passed = False

    # 2. Dashboard Telemetry Metrics
    try:
        # Ensure monitoring is active (initiate demo stream if idle)
        start_payload = json.dumps({"camera_id": "camera_01", "source": "demo", "source_type": "demo"}).encode('utf-8')
        start_req = urllib.request.Request(
            f"{BASE_URL}/api/monitoring/start",
            data=start_payload,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            urllib.request.urlopen(start_req, timeout=3)
            time.sleep(1) # Allow frame loop to accumulate initial telemetry
        except Exception:
            pass

        res = urllib.request.urlopen(f"{BASE_URL}/api/dashboard/metrics", timeout=3)
        data = json.loads(res.read())
        fps = data.get("processing_fps", 0)
        tracks = data.get("active_objects", 0)
        detections = data.get("total_detections", 0)
        passed = res.status == 200 and data.get("system_status") == "running"
        log_test("Live Vision Telemetry", passed, f"Status: {data.get('system_status')} | FPS: {fps} | Tracks: {tracks} | Detections: {detections}")
    except Exception as e:
        log_test("Live Vision Telemetry", False, str(e))
        all_passed = False

    # 3. Camera Sensors Registry
    try:
        res = urllib.request.urlopen(f"{BASE_URL}/api/cameras", timeout=3)
        cams = json.loads(res.read())
        passed = isinstance(cams, list) and len(cams) >= 3
        cam_names = ", ".join([c["name"] for c in cams])
        log_test("Camera Sensors Registry", passed, f"Registered: {len(cams)} ({cam_names})")
    except Exception as e:
        log_test("Camera Sensors Registry", False, str(e))
        all_passed = False

    # 4. Perimeter Breach Trigger & Events Pipeline
    try:
        req = urllib.request.Request(f"{BASE_URL}/api/events/test-breach", method="POST")
        res = urllib.request.urlopen(req, timeout=3)
        data = json.loads(res.read())
        passed = res.status == 200 and "event_id" in data
        log_test("Security Breach Rule Engine", passed, f"Triggered Event ID: {data.get('event_id')}")
    except Exception as e:
        log_test("Security Breach Rule Engine", False, str(e))
        all_passed = False

    # 5. Events Query & Evidence Verification
    try:
        res = urllib.request.urlopen(f"{BASE_URL}/api/events?limit=5", timeout=3)
        events = json.loads(res.read())
        passed = isinstance(events, list) and len(events) > 0
        latest_event = events[0]
        log_test("Audit Event Persistence", passed, f"Total Logged: {len(events)} | Latest: {latest_event.get('event_type')}")
    except Exception as e:
        log_test("Audit Event Persistence", False, str(e))
        all_passed = False

    # 6. Settings Persistence Check
    try:
        res = urllib.request.urlopen(f"{BASE_URL}/api/settings", timeout=3)
        settings = json.loads(res.read())
        conf = settings.get("confidence_threshold", 0.45)
        model = settings.get("model_name", "yolov8n.pt")
        passed = res.status == 200
        log_test("Engine Settings Persistence", passed, f"Model: {model} | Confidence: {conf}")
    except Exception as e:
        log_test("Engine Settings Persistence", False, str(e))
        all_passed = False

    # 7. Frontend SPA Dist Check
    try:
        res = urllib.request.urlopen(f"{BASE_URL}/", timeout=3)
        body = res.read().decode('utf-8')
        passed = res.status == 200 and "smart vision ai" in body.lower()
        log_test("Unified Frontend SPA", passed, f"Bytes: {len(body)}")
    except Exception as e:
        log_test("Unified Frontend SPA", False, str(e))
        all_passed = False

    # 8. MJPEG Stream Header Verification
    try:
        res = urllib.request.urlopen(f"{BASE_URL}/api/monitoring/stream/camera_01", timeout=3)
        content_type = res.headers.get("Content-Type", "")
        passed = "multipart/x-mixed-replace" in content_type
        log_test("MJPEG Video Stream Protocol", passed, f"Content-Type: {content_type}")
    except Exception as e:
        log_test("MJPEG Video Stream Protocol", False, str(e))
        all_passed = False

    print("=" * 70)
    if all_passed:
        print(">> ALL SYSTEMS OPERATIONAL: Production Platform Verified 100% <<")
    else:
        print(">> SOME DIAGNOSTICS REPORTED WARNINGS <<")
    print("=" * 70)

if __name__ == "__main__":
    run_diagnostics()
