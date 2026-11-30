# SMART VISION AI — Real-Time Intelligent Vision & Monitoring Platform

**Smart Vision AI** is an enterprise-grade, end-to-end computer vision and intelligent surveillance platform built from scratch. It integrates real-time webcam and video stream ingestion, actual Ultralytics YOLOv8 object detection, spatial ByteTrack-compatible tracking with persistent object IDs and trajectory trails, rule-based perimeter containment zones, live WebSocket telemetry streaming, automated operational AI insights, and permanent SQLite audit event history.

---

## 🌟 Key Features

### 1. High-Performance Computer Vision Engine
- **Ultralytics YOLOv8 Integration**: Employs pretrained lightweight `yolov8n.pt` for high-throughput real-time inference on edge and laptops (up to 30+ FPS).
- **Multi-Class Detection**: Detects persons, vehicles (cars, buses, trucks, motorcycles), bicycles, and animals with confidence scoring.
- **Spatio-Temporal Object Tracking**: Assigns stable unique integer IDs (`#1`, `#2`...) with trajectory movement trails, directional velocity, speed status (`moving`, `slow`, `stationary`), and dwell timers.

### 2. Intelligent Perimeter Containment & Rule Engine
- **Configurable Polygonal Zones**: Define `restricted`, `entry`, `exit`, `counting`, and `monitoring` zones using normalized ray-casting polygon algorithms.
- **Interactive On-Screen Polygon Drawing**: Click directly onto the live video feed to place vertices and create custom security perimeters with custom labels and colors.
- **Automated Rule Breaches**:
  - **Restricted Zone Entry**: Instant critical alert when unauthorized targets cross restricted perimeters.
  - **Loitering Violations**: Warning alert when an object remains stationary inside a designated sector longer than the threshold.
  - **Crowd Density Surges**: Alert when active headcount exceeds safe occupancy limits.
- **Forensic Snapshot Generation**: Automatically annotates and stores forensic JPEG evidence with target bounding boxes, confidence tags, and security watermarks into `snapshots/`.
- **Spatio-Temporal Motion Density Heatmap**: Toggle an accumulated density matrix overlay to highlight persistent traffic bottlenecks and motion hot zones.

### 3. Persistent Bi-Directional WebSocket Streaming
- Single persistent connection at `/ws/live` broadcasting:
  - `detection_update`: Bounding box coordinates, normalized centers, active tracks, trails, FPS, and latencies.
  - `metrics_update`: Active objects, session total detections, and camera states.
  - `new_alert`: Live security infractions with forensic evidence paths.
  - `analytics_update`: Real-time category distributions and timeline points.
  - `system_status`: Hardware CPU load, RAM utilization, GPU state, and client connection counts.
- **Resilient Client Architecture**: Automatic reconnection with exponential backoff, heartbeat pings, and stale data indicators.

### 4. Interactive Command & Control Dashboard
- **Live Vision Console**: High-definition video player with HTML5 Canvas overlay for real AI bounding boxes, class labels, tracking IDs, trails, directional velocity vectors, and zone polygons. Includes playback controls, MP4 video file upload, camera switcher, timeline loop scrubber, and fullscreen mode.
- **1-Click Forensic Viewport Capture (<kbd>S</kbd>)**: Export instant, watermarked composite PNG evidence with live bounding boxes, active tracks, camera metadata, and UTC legal stamps.
- **2x2 Multi-Camera Matrix View (<kbd>G</kbd>)**: Monitor all registered video sources simultaneously in a synchronized multi-stream grid.
- **VMS Tactical Keyboard Shortcuts (<kbd>?</kbd>)**: Fast keyboard operations for security personnel (<kbd>Space</kbd> Pause/Resume, <kbd>B</kbd> Boxes, <kbd>T</kbd> Trails, <kbd>Z</kbd> Zones, <kbd>H</kbd> Heatmap, <kbd>G</kbd> Grid, <kbd>S</kbd> Snapshot, <kbd>M</kbd> Mute, <kbd>F</kbd> Fullscreen).
- **Live Tracked Objects Table**: Searchable, class-filterable real-time inventory with click-to-focus crosshairs on the live canvas.
- **Live Alert Feed**: Instant toast notifications, audio chimes, and snapshot inspection modals.
- **Camera Management**: Add, configure, test, and switch between Webcams, Local Video files, and RTSP IP streams.
- **Detection Events Audit Log**: Filterable security log with evidence thumbnails, Acknowledge/Resolve state management, 1-click CSV export, and Print/PDF-ready **Executive Security Audit Reports**.
- **Analytics & Trends**: Dynamic Recharts visualizations for detection volume over time, COCO class breakdown, 24-hour temporal patterns, and threat severity distributions.
- **Automated AI Insights & Tactical Copilot**: Grounded diagnostic summaries and an interactive security operations copilot answering questions using live telemetry.
- **Persistent Settings**: Configurable confidence thresholds, model selections, active class filters, FPS limits, loitering limits, and privacy settings stored in SQLite.
- **Dual Mode (Hardware Live & Synthetic Demo)**: Switch between physical camera/video streams and synthetic surveillance simulation at any time.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React Icons, Recharts |
| **Backend** | Python 3.10+, FastAPI, Uvicorn, WebSockets, SQLAlchemy, SQLite, Pydantic |
| **AI & Computer Vision** | OpenCV 5, Ultralytics YOLOv8, PyTorch, NumPy |
| **Architecture** | Single-Port Unified Hosting & Standalone Dev Server with Hot Module Replacement |

---

## 📁 Project Directory Structure

```
smart-vision-ai/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes_cameras.py      # Camera CRUD, test, and zone management
│   │   │   ├── routes_monitoring.py   # Start, stop, pause, resume, video upload, MJPEG stream
│   │   │   ├── routes_events.py       # Event querying, status updates, CSV export
│   │   │   ├── routes_analytics.py    # Spatio-temporal telemetry and dashboard metrics
│   │   │   └── routes_settings.py     # System configuration persistence
│   │   ├── core/
│   │   │   └── config.py              # Environment configuration and paths
│   │   ├── database/
│   │   │   └── connection.py          # SQLAlchemy SQLite connection and session maker
│   │   ├── models/
│   │   │   └── db_models.py           # Camera, Detection, Event, Zone, Settings models
│   │   ├── schemas/
│   │   │   └── schemas.py             # Pydantic validation schemas
│   │   ├── services/
│   │   │   ├── detection_service.py   # Ultralytics YOLOv8 inference wrapper
│   │   │   ├── tracking_service.py    # Spatial IoU & centroid tracker with trajectory history
│   │   │   ├── zone_service.py        # Ray-casting polygonal containment and dwell rules
│   │   │   ├── event_service.py       # Deduplicated incident creator and snapshot renderer
│   │   │   ├── video_source.py        # Thread-safe bounded-queue OpenCV VideoCapture
│   │   │   ├── analytics_service.py   # Aggregated time-series counters and distributions
│   │   │   ├── websocket_manager.py   # WebSocket broadcast connection hub
│   │   │   └── vision_engine.py       # Core pipeline orchestrator and synthetic demo generator
│   │   └── main.py                    # FastAPI application entrypoint with SPA mounting
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── layout/
│   │   │       ├── Header.tsx         # Top navigation, status indicator, demo switch, clock
│   │   │       └── Sidebar.tsx        # Collapsible navigation sidebar with system status
│   │   ├── pages/
│   │   │   ├── Overview.tsx           # KPI cards, real-time activity charts, recent alerts
│   │   │   ├── LiveVision.tsx         # Video player, Canvas overlay, active tracks, alert feed
│   │   │   ├── CameraManagement.tsx   # Camera cards, Add modal, test connection
│   │   │   ├── DetectionEvents.tsx    # Event table, snapshot viewer, CSV export
│   │   │   ├── Analytics.tsx          # 24h charts, category distribution, severity breakdown
│   │   │   ├── AiInsights.tsx         # Grounded rule-based automated diagnostic cards
│   │   │   └── Settings.tsx           # Model, confidence, tracking, and alert settings
│   │   ├── hooks/
│   │   │   └── useVisionWebSocket.ts  # Reusable hook with reconnect backoff & audio chime
│   │   ├── services/
│   │   │   └── api.ts                 # Typed REST client
│   │   ├── types/
│   │   │   └── index.ts               # Shared TypeScript interfaces
│   │   ├── App.tsx                    # Master layout and page routing
│   │   ├── index.css                  # Modern dark theme styles
│   │   └── main.tsx                   # React root mount
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
├── data/                              # SQLite database (smart_vision.db)
├── snapshots/                         # Auto-saved event evidence snapshots with annotations
├── uploads/                           # Uploaded video files
├── models/                            # Cached neural network weights (yolov8n.pt)
└── README.md
```

---

## 🚀 Installation & Running

### Prerequisites
- **Python**: Version 3.10, 3.11, 3.12, 3.13, or 3.14
- **Node.js**: Version 18+ and `npm`

---

### Step 1: Install Python Backend Dependencies

```bash
# In the project root:
pip install -r backend/requirements.txt
```

*(Note: Ultralytics will automatically download the lightweight `yolov8n.pt` model weights on first execution).*

---

### Step 2: Build the Frontend (or Run in Dev Mode)

#### Option A: Unified Production Build (Recommended)
Compile the React frontend into static assets served directly by FastAPI:

```bash
cd frontend
npm install
npm run build
cd ..
```

#### Option B: Standalone Frontend Dev Server (With Hot Reload)
```bash
cd frontend
npm run dev
# The dev server runs at http://localhost:5173 with auto-proxy to port 8000
```

---

### Step 3: Start the Backend Server

```bash
# From the project root:
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Open your browser and navigate to:
👉 **`http://127.0.0.1:8000`**

The unified platform will load immediately with the live dark AI operations center!

---

## 🎯 How to Use the Platform

1. **Overview Dashboard**: Observe live KPI metrics (Total Detections, Active Objects, Security Events, Online Cameras, Inference FPS).
2. **Live Vision**:
   - Click **Start** to initiate video capture from your local webcam (Index `0`).
   - Use the **Upload Video** button to process an existing `.mp4` file, and use the interactive timeline loop scrubber.
   - Toggle **Bounding Boxes (<kbd>B</kbd>)**, **Motion Trails (<kbd>T</kbd>)**, and **Security Zones (<kbd>Z</kbd>)** dynamically.
   - Press <kbd>S</kbd> or click **Snapshot** to capture high-resolution forensic composite PNG files.
   - Press <kbd>G</kbd> to toggle the **2x2 Multi-Camera Matrix Wall View**.
   - Press <kbd>?</kbd> to open the **VMS Tactical Hotkeys Guide HUD**.
   - Click **Draw Zone** to place polygon vertices directly on the stream and configure restricted perimeter rules.
   - Click any tracked object in the bottom table to highlight and focus it on the live video stream.
3. **Demo Mode**:
   - If no physical webcam is attached, simply click the **Switch to Demo** button in the header. The engine transitions immediately to synthetic multi-target surveillance simulation with full tracking, trajectory trails, and security alerts.
4. **Camera Management**:
   - Add new cameras or RTSP video streams (`rtsp://username:password@ip:554/stream`).
   - Test camera connectivity with the **Test** button.
5. **Detection Events & Audit Reports**:
   - Review incidents logged to the SQLite database.
   - Click **Snapshot Evidence** to view high-resolution evidence captures with watermarks.
   - Click **Export CSV Log** to download the audit trail for external compliance.
   - Click **Security Audit Report** to generate and print formal, publication-ready PDF audit briefs.
6. **AI Insights & Tactical Copilot**:
   - Review rule-grounded automated summaries of camera activity and threat vectors.
   - Chat with the interactive **Tactical Vision Copilot** to query live metrics, loitering risks, and breach timelines.
7. **Settings**:
   - Adjust the confidence threshold slider, toggle COCO classes (e.g. Person, Car, Bicycle), modify loitering dwell limits, and click **Save Configuration** to persist changes.

---

## 📡 REST API & WebSocket Reference

### Core Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | System health check and vision engine status |
| `GET` | `/api/dashboard/metrics` | Real-time session KPI counters and performance |
| `GET` | `/api/cameras` | List configured cameras and sensors |
| `POST` | `/api/cameras` | Register a new camera or RTSP stream |
| `POST` | `/api/cameras/{id}/test` | Test video source connectivity |
| `POST` | `/api/monitoring/start` | Start live AI inference on a camera source |
| `POST` | `/api/monitoring/stop` | Stop monitoring and release hardware sensors |
| `POST` | `/api/monitoring/pause` | Pause processing loop |
| `POST` | `/api/monitoring/resume` | Resume processing loop |
| `POST` | `/api/video/upload` | Upload video file for batch vision analysis |
| `GET` | `/api/monitoring/stream/{id}` | High-performance MJPEG live video stream |
| `GET` | `/api/events` | Query event history with severity and category filters |
| `PATCH` | `/api/events/{id}` | Acknowledge or resolve security incidents |
| `GET` | `/api/events/export/csv` | Download complete audit trail as CSV |
| `GET` | `/api/analytics` | Aggregated spatio-temporal trends and distributions |
| `GET` | `/api/settings` | Retrieve active AI engine thresholds |
| `PUT` | `/api/settings` | Persist updated engine configuration |
| `WS` | `/ws/live` | Real-time WebSocket telemetry and alert broadcast |

---

## 🛡️ Forensic Snapshot Watermarking
Every security infraction captured by the rule engine is saved to `snapshots/` with the following forensic standard:
- Target bounding box annotated in red (critical) or amber (warning)
- Object ID and class tag
- Timestamp watermark: `SMART VISION AI | CAMERA_01 | YYYY-MM-DD HH:MM:SS UTC | RESTRICTED_ZONE_ENTRY`
