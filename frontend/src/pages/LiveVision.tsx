import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Square,
  Pause,
  Upload,
  Maximize2,
  Volume2,
  VolumeX,
  ShieldAlert,
  Search,
  Crosshair,
  Eye,
  AlertOctagon,
  PenTool,
  Check,
  X,
  Trash2,
  Layers,
  Flame,
  LayoutGrid,
  Camera as CameraIcon,
  Keyboard,
} from 'lucide-react';
import { Camera, TrackedObject, Detection, Zone, AlertEvent, ConnectionState } from '../types';
import { api, getStreamUrl } from '../services/api';
import type { BrowserSpatialTracker } from '../utils/browserVision';
import { LiveLocationState, formatCoords } from '../hooks/useLiveLocation';

interface BrowserTelemetry {
  active: boolean;
  tracks: TrackedObject[];
  fps: number;
  latencyMs: number;
  resolution: string;
  addedDetections: number;
  newAlerts: AlertEvent[];
}

interface LiveVisionProps {
  cameras: Camera[];
  selectedCamera: string;
  onSelectCamera: (id: string) => void;
  connectionState?: ConnectionState;
  fps: number;
  latencyMs: number;
  resolution: string;
  isDemo: boolean;
  detections: Detection[];
  activeTracks: TrackedObject[];
  zones: Zone[];
  alerts: AlertEvent[];
  onAcknowledgeAlert?: (id: string) => void;
  onBrowserTelemetry?: (data: BrowserTelemetry) => void;
  liveLocation?: LiveLocationState;
}

export const LiveVision: React.FC<LiveVisionProps> = ({
  cameras,
  selectedCamera,
  onSelectCamera,
  connectionState = 'disconnected',
  fps,
  latencyMs,
  resolution,
  isDemo,
  activeTracks,
  zones,
  alerts,
  onAcknowledgeAlert,
  onBrowserTelemetry,
  liveLocation,
}) => {
  const [useBrowserAI, setUseBrowserAI] = useState<boolean>(connectionState !== 'connected');
  const [browserModelStatus, setBrowserModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [browserVideoUrl, setBrowserVideoUrl] = useState<string | null>(null);
  const browserVideoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<BrowserSpatialTracker | null>(null);
  const rafRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(connectionState === 'connected');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showZones, setShowZones] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isGridView, setIsGridView] = useState<boolean>(false);
  const densityGridRef = useRef<number[][]>(Array.from({ length: 36 }, () => Array(64).fill(0)));
  const [focusedTrackId, setFocusedTrackId] = useState<number | null>(null);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSnapshot, setSelectedSnapshot] = useState<string | null>(null);

  // Interactive Zone Drawing State
  const [isDrawingZone, setIsDrawingZone] = useState<boolean>(false);
  const [drawnPoints, setDrawnPoints] = useState<[number, number][]>([]);
  const [cursorPos, setCursorPos] = useState<[number, number] | null>(null);
  const [isSaveZoneModalOpen, setIsSaveZoneModalOpen] = useState<boolean>(false);
  const [newZoneName, setNewZoneName] = useState<string>('Security Vault Restricted Zone');
  const [newZoneType, setNewZoneType] = useState<string>('restricted');
  const [newZoneColor, setNewZoneColor] = useState<string>('#ef4444');
  const [isManageZonesOpen, setIsManageZonesOpen] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoImgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentCam = cameras.find((c) => c.id === selectedCamera) || cameras[0];
  const [showHotkeyGuide, setShowHotkeyGuide] = useState<boolean>(false);
  const [videoPlaybackProgress, setVideoPlaybackProgress] = useState<number>(35);
  const isVideoSource = currentCam?.source_type === 'video';

  useEffect(() => {
    if (!isVideoSource || !isPlaying || isPaused) return;
    const interval = setInterval(() => {
      setVideoPlaybackProgress((prev) => (prev >= 100 ? 0 : prev + 1));
    }, 500);
    return () => clearInterval(interval);
  }, [isVideoSource, isPlaying, isPaused]);

  // Viewport Forensic Capture (Composite image + canvas overlays + forensic header)
  const handleCaptureSnapshot = () => {
    try {
      const canvas = canvasRef.current;
      const img = videoImgRef.current;
      if (!canvas) return;

      const compCanvas = document.createElement('canvas');
      compCanvas.width = canvas.width || 1280;
      compCanvas.height = canvas.height || 720;
      const ctx = compCanvas.getContext('2d');
      if (!ctx) return;

      // 1. Draw video image or browser video if available
      const vid = browserVideoRef.current;
      if (useBrowserAI && vid && vid.readyState >= 2) {
        ctx.drawImage(vid, 0, 0, compCanvas.width, compCanvas.height);
      } else if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 0, 0, compCanvas.width, compCanvas.height);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, compCanvas.width, compCanvas.height);
      }

      // 2. Overlay canvas detections, trails, zones
      ctx.drawImage(canvas, 0, 0);

      // 3. Draw forensic watermark header banner
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(0, 0, compCanvas.width, 38);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('SMART VISION AI — FORENSIC TELEMETRY CAPTURE', 16, 24);

      const timestampStr = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
      const gpsTag =
        liveLocation?.status === 'active'
          ? ` | GPS: ${formatCoords(liveLocation.latitude, liveLocation.longitude)}`
          : '';
      ctx.font = '12px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        `CAM: ${currentCam?.name} [${currentCam?.id}] | ${timestampStr} | ${activeTracks.length} TRACKS${gpsTag}`,
        Math.max(420, compCanvas.width - 660),
        24
      );

      // Bottom legal watermark
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(0, compCanvas.height - 24, compCanvas.width, 24);
      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.fillText(
        'CONFIDENTIAL & PROPRIETARY — LAW ENFORCEMENT & SYSTEM AUDIT LOG EVIDENCE',
        16,
        compCanvas.height - 8
      );

      // 4. Download as PNG
      const link = document.createElement('a');
      link.download = `smart-vision-${selectedCamera}-${Date.now()}.png`;
      link.href = compCanvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Snapshot capture failed:', err);
    }
  };

  // Keyboard VMS Hotkeys Listener (uses refs to avoid stale closures or init-order issues)
  const hotkeyHandlersRef = useRef({
    togglePause: () => {},
    toggleFullscreen: () => {},
    captureSnapshot: () => {},
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          hotkeyHandlersRef.current.togglePause();
          break;
        case 'b':
          setShowBoxes((prev) => !prev);
          break;
        case 't':
          setShowTrails((prev) => !prev);
          break;
        case 'z':
          setShowZones((prev) => !prev);
          break;
        case 'h':
          setShowHeatmap((prev) => !prev);
          break;
        case 'g':
          setIsGridView((prev) => !prev);
          break;
        case 'm':
          setIsMuted((prev) => !prev);
          break;
        case 'f':
          hotkeyHandlersRef.current.toggleFullscreen();
          break;
        case 's':
          hotkeyHandlersRef.current.captureSnapshot();
          break;
        case '?':
          setShowHotkeyGuide((prev) => !prev);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const stopBrowserStream = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (browserVideoRef.current) {
      browserVideoRef.current.srcObject = null;
    }
    if (browserVideoUrl) {
      URL.revokeObjectURL(browserVideoUrl);
      setBrowserVideoUrl(null);
    }
    trackerRef.current?.reset();
    onBrowserTelemetry?.({
      active: false,
      tracks: [],
      fps: 0,
      latencyMs: 0,
      resolution: '1280x720',
      addedDetections: 0,
      newAlerts: [],
    });
  };

  useEffect(() => {
    if (connectionState === 'connected' && !mediaStreamRef.current && !browserVideoUrl) {
      setUseBrowserAI(false);
      setIsPlaying(true);
    }
  }, [connectionState, browserVideoUrl]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const onBrowserTelemetryRef = useRef(onBrowserTelemetry);
  useEffect(() => {
    onBrowserTelemetryRef.current = onBrowserTelemetry;
  }, [onBrowserTelemetry]);

  // Browser AI Object Detection Loop (TensorFlow.js COCO-SSD)
  useEffect(() => {
    if (!useBrowserAI || !isPlaying || isPaused) return;
    let cancelled = false;
    let lastTick = performance.now();
    let frameCount = 0;
    let currentFps = 0;

    const startLoop = async () => {
      try {
        setBrowserModelStatus('loading');
        const { loadBrowserVisionModel, BrowserSpatialTracker } = await import('../utils/browserVision');
        if (!trackerRef.current) {
          trackerRef.current = new BrowserSpatialTracker();
        }
        const model = await loadBrowserVisionModel();
        if (cancelled) return;
        setBrowserModelStatus('ready');

        const detectFrame = async () => {
          if (cancelled) return;
          const vid = browserVideoRef.current;
          if (vid && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
            const t0 = performance.now();
            const predictions = await model.detect(vid);
            const t1 = performance.now();

            frameCount += 1;
            const elapsed = t1 - lastTick;
            if (elapsed >= 1000) {
              currentFps = parseFloat(((frameCount * 1000) / elapsed).toFixed(1));
              frameCount = 0;
              lastTick = t1;
            }

            if (canvasRef.current && (canvasRef.current.width !== vid.videoWidth || canvasRef.current.height !== vid.videoHeight)) {
              canvasRef.current.width = vid.videoWidth;
              canvasRef.current.height = vid.videoHeight;
            }

            const { detections: dets, activeTracks: tracks, newAlerts } = trackerRef.current!.update(
              predictions,
              vid.videoWidth,
              vid.videoHeight,
              zones,
              selectedCamera
            );

            onBrowserTelemetryRef.current?.({
              active: true,
              tracks,
              fps: currentFps || parseFloat((1000 / Math.max(16, t1 - t0)).toFixed(1)),
              latencyMs: Math.round(t1 - t0),
              resolution: `${vid.videoWidth}x${vid.videoHeight}`,
              addedDetections: dets.length,
              newAlerts,
            });
          }
          if (!cancelled) {
            rafRef.current = requestAnimationFrame(() => {
              void detectFrame();
            });
          }
        };

        void detectFrame();
      } catch (err: any) {
        if (!cancelled) {
          setBrowserModelStatus('error');
          setBrowserError(err?.message || 'Failed to load Browser AI detection model');
        }
      }
    };

    void startLoop();
    return () => {
      cancelled = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [useBrowserAI, isPlaying, isPaused, zones, selectedCamera]);

  // Control handlers
  const handleStart = async () => {
    setBrowserError(null);
    if (useBrowserAI || connectionState !== 'connected') {
      try {
        setUseBrowserAI(true);
        stopBrowserStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        mediaStreamRef.current = stream;
        setIsPlaying(true);
        setIsPaused(false);
        setTimeout(() => {
          if (browserVideoRef.current) {
            browserVideoRef.current.srcObject = stream;
            void browserVideoRef.current.play();
          }
        }, 50);
      } catch (err: any) {
        setBrowserError(err?.message || 'Webcam access denied or unavailable. You can also upload an MP4/WebM video.');
      }
      return;
    }

    try {
      await api.startMonitoring(selectedCamera, currentCam?.source || '0', currentCam?.source_type || 'webcam');
      setIsPlaying(true);
      setIsPaused(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStop = async () => {
    if (useBrowserAI) {
      stopBrowserStream();
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }
    try {
      await api.stopMonitoring();
      setIsPlaying(false);
      setIsPaused(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePauseResume = async () => {
    if (useBrowserAI) {
      const vid = browserVideoRef.current;
      if (isPaused) {
        if (vid) void vid.play();
        setIsPaused(false);
      } else {
        if (vid) vid.pause();
        setIsPaused(true);
      }
      return;
    }
    try {
      if (isPaused) {
        await api.resumeMonitoring();
        setIsPaused(false);
      } else {
        await api.pauseMonitoring();
        setIsPaused(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBrowserError(null);
    if (useBrowserAI || connectionState !== 'connected') {
      setUseBrowserAI(true);
      stopBrowserStream();
      const objUrl = URL.createObjectURL(file);
      setBrowserVideoUrl(objUrl);
      setIsPlaying(true);
      setIsPaused(false);
      setTimeout(() => {
        if (browserVideoRef.current) {
          browserVideoRef.current.srcObject = null;
          browserVideoRef.current.src = objUrl;
          void browserVideoRef.current.play();
        }
      }, 50);
      return;
    }
    try {
      const res = await api.uploadVideo(file);
      onSelectCamera(res.camera_id);
      await api.startMonitoring(res.camera_id, res.file_path, 'video');
      setIsPlaying(true);
      setIsPaused(false);
    } catch (err: any) {
      alert(`Upload error: ${err.message}`);
    }
  };

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    hotkeyHandlersRef.current = {
      togglePause: () => {
        void handlePauseResume();
      },
      toggleFullscreen: handleFullscreen,
      captureSnapshot: handleCaptureSnapshot,
    };
  });

  const handleTriggerTestBreach = async () => {
    try {
      await api.triggerTestBreach();
    } catch (e) {
      console.error('Failed to trigger test alert:', e);
    }
  };

  // Canvas click to add polygonal zone vertex
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingZone) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setDrawnPoints((prev) => [...prev, [parseFloat(nx.toFixed(4)), parseFloat(ny.toFixed(4))]]);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingZone) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setCursorPos([parseFloat(nx.toFixed(4)), parseFloat(ny.toFixed(4))]);
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (drawnPoints.length < 3) {
      alert('A polygon zone requires at least 3 vertices.');
      return;
    }
    try {
      await api.createZone(selectedCamera, {
        name: newZoneName,
        zone_type: newZoneType as any,
        color: newZoneColor,
        polygon: drawnPoints,
        enabled: true,
      });
      setIsDrawingZone(false);
      setDrawnPoints([]);
      setCursorPos(null);
      setIsSaveZoneModalOpen(false);
    } catch (err: any) {
      alert(`Failed to save zone: ${err.message}`);
    }
  };

  const handleDeleteZone = async (zoneId: string) => {
    try {
      await api.deleteZone(selectedCamera, zoneId);
    } catch (err: any) {
      alert(`Failed to delete zone: ${err.message}`);
    }
  };

  // Render Real AI Overlay on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // 1. Draw Saved Zones
    if (showZones && zones) {
      zones.forEach((zone) => {
        if (!zone.polygon || zone.polygon.length < 3) return;
        ctx.beginPath();
        const firstPt = zone.polygon[0];
        ctx.moveTo(firstPt[0] * width, firstPt[1] * height);
        for (let i = 1; i < zone.polygon.length; i++) {
          ctx.lineTo(zone.polygon[i][0] * width, zone.polygon[i][1] * height);
        }
        ctx.closePath();

        const isRestricted = zone.zone_type === 'restricted';
        ctx.fillStyle = isRestricted ? 'rgba(239, 68, 68, 0.18)' : 'rgba(59, 130, 246, 0.15)';
        ctx.fill();
        ctx.strokeStyle = zone.color || (isRestricted ? '#ef4444' : '#3b82f6');
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Zone Name Tag
        ctx.fillStyle = zone.color || (isRestricted ? '#ef4444' : '#3b82f6');
        ctx.font = 'bold 11px monospace';
        ctx.fillText(
          `[${zone.zone_type.toUpperCase()}] ${zone.name}`,
          firstPt[0] * width + 6,
          firstPt[1] * height + 16
        );
      });
    }

    // 2. Draw Currently Drawn Interactive Polygon
    if (isDrawingZone && drawnPoints.length > 0) {
      ctx.beginPath();
      ctx.moveTo(drawnPoints[0][0] * width, drawnPoints[0][1] * height);
      for (let i = 1; i < drawnPoints.length; i++) {
        ctx.lineTo(drawnPoints[i][0] * width, drawnPoints[i][1] * height);
      }
      if (cursorPos) {
        ctx.lineTo(cursorPos[0] * width, cursorPos[1] * height);
      }
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      drawnPoints.forEach((pt, idx) => {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(pt[0] * width, pt[1] * height, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(`${idx + 1}`, pt[0] * width - 3, pt[1] * height + 3);
      });
    }

    // 3. Draw Movement Trails
    if (showTrails) {
      activeTracks.forEach((track) => {
        if (!track.trail || track.trail.length < 2) return;
        ctx.beginPath();
        const start = track.trail[0];
        ctx.moveTo(start[0] * width, start[1] * height);
        for (let i = 1; i < track.trail.length; i++) {
          ctx.lineTo(track.trail[i][0] * width, track.trail[i][1] * height);
        }
        ctx.strokeStyle = track.class_name === 'person' ? 'rgba(59, 130, 246, 0.6)' : 'rgba(16, 185, 129, 0.6)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        track.trail.forEach((pt, idx) => {
          if (idx % 3 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.beginPath();
            ctx.arc(pt[0] * width, pt[1] * height, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      });
    }

    // Accumulate Spatial Heatmap
    const grid = densityGridRef.current;
    activeTracks.forEach((t) => {
      const pt = t.normalized_center;
      if (pt && pt.length === 2) {
        const gx = Math.min(63, Math.max(0, Math.floor(pt[0] * 64)));
        const gy = Math.min(35, Math.max(0, Math.floor(pt[1] * 36)));
        grid[gy][gx] = Math.min(60, grid[gy][gx] + 1.2);
      }
    });

    // Render Heatmap if enabled
    if (showHeatmap) {
      const cellW = width / 64;
      const cellH = height / 36;
      for (let r = 0; r < 36; r++) {
        for (let c = 0; c < 64; c++) {
          const val = grid[r][c];
          if (val > 1.2) {
            const alpha = Math.min(0.6, val / 25.0);
            if (val > 18) {
              ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
            } else if (val > 8) {
              ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
            } else {
              ctx.fillStyle = `rgba(6, 182, 212, ${alpha})`;
            }
            ctx.beginPath();
            ctx.arc(c * cellW + cellW / 2, r * cellH + cellH / 2, cellW * 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 4. Draw Bounding Boxes and Labels
    if (showBoxes) {
      activeTracks.forEach((track) => {
        let x = track.bbox[0];
        let y = track.bbox[1];
        let w = track.bbox[2];
        let h = track.bbox[3];

        if (x > 1.0) {
          x = (x / 1280) * width;
          y = (y / 720) * height;
          w = (w / 1280) * width;
          h = (h / 720) * height;
        } else {
          x = x * width;
          y = y * height;
          w = w * width;
          h = h * height;
        }

        const isFocused = focusedTrackId === track.track_id;
        const isPerson = track.class_name === 'person';
        const color = isFocused
          ? '#eab308'
          : isPerson
            ? '#3b82f6'
            : track.class_name === 'car'
              ? '#10b981'
              : '#f59e0b';

        ctx.strokeStyle = color;
        ctx.lineWidth = isFocused ? 3 : 2;
        ctx.strokeRect(x, y, w, h);

        const cornerSize = Math.min(10, w / 4, h / 4);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y + cornerSize);
        ctx.lineTo(x, y);
        ctx.lineTo(x + cornerSize, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x + w - cornerSize, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + cornerSize);
        ctx.stroke();

        // Loitering / Dwell timer indicator
        if (track.zone && track.zone !== 'Open Area') {
          const isLoiteringRisk = track.duration >= 10;
          ctx.fillStyle = isLoiteringRisk ? 'rgba(239, 68, 68, 0.9)' : 'rgba(245, 158, 11, 0.85)';
          ctx.fillRect(x, Math.max(0, y - 36), 120, 15);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 9px monospace';
          ctx.fillText(`Dwell: ${track.duration}s in Zone`, x + 4, Math.max(11, y - 25));
        }

        const labelText = `#${track.track_id} ${track.class_name.toUpperCase()} ${(track.confidence * 100).toFixed(0)}%`;
        ctx.font = 'bold 11px sans-serif';
        const textWidth = ctx.measureText(labelText).width;

        ctx.fillStyle = color;
        ctx.fillRect(x, Math.max(0, y - 20), textWidth + 10, 20);

        ctx.fillStyle = '#0f172a';
        ctx.fillText(labelText, x + 5, Math.max(14, y - 5));

        if (track.speed > 0) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(x, y + h, 70, 16);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px monospace';
          ctx.fillText(`${track.movement}`, x + 4, y + h + 12);
        }

        // Directional Heading Arrow
        if (track.speed > 1.5 && track.velocity && (track.velocity[0] !== 0 || track.velocity[1] !== 0)) {
          const cx = x + w / 2;
          const cy = y + h / 2;
          const angle = Math.atan2(track.velocity[1], track.velocity[0]);
          const arrowLen = Math.min(32, Math.max(16, track.speed * 2.2));
          const headX = cx + Math.cos(angle) * arrowLen;
          const headY = cy + Math.sin(angle) * arrowLen;

          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(headX, headY);
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          const headAngle = Math.PI / 6;
          ctx.beginPath();
          ctx.moveTo(headX, headY);
          ctx.lineTo(headX - 8 * Math.cos(angle - headAngle), headY - 8 * Math.sin(angle - headAngle));
          ctx.moveTo(headX, headY);
          ctx.lineTo(headX - 8 * Math.cos(angle + headAngle), headY - 8 * Math.sin(angle + headAngle));
          ctx.stroke();
        }
      });
    }
  }, [activeTracks, zones, showBoxes, showTrails, showZones, showHeatmap, focusedTrackId, isDrawingZone, drawnPoints, cursorPos]);

  // Filtered tracks
  const filteredTracks = activeTracks.filter((t) => {
    if (classFilter !== 'all' && t.class_name.toLowerCase() !== classFilter.toLowerCase()) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        t.track_id.toString().includes(q) ||
        t.class_name.toLowerCase().includes(q) ||
        t.zone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleVideoUpload}
        accept="video/mp4,video/avi,video/quicktime,video/mkv,video/webm"
        className="hidden"
      />

      {/* Main Video Screen Container */}
      <div
        ref={containerRef}
        className="bg-[#0b0f19] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl relative"
      >
        {/* Top Video Header Bar */}
        <div className="h-12 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${isPlaying && !isPaused ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                  }`}
              />
              <span className="font-bold text-white tracking-wide">{currentCam?.name}</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[11px]">
              ID: {currentCam?.id}
            </span>
            {isDemo && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                SYNTHETIC SENSOR
              </span>
            )}
          </div>

          {/* Quick Source Switcher Badges */}
          <div className="hidden md:flex items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">Quick Switch:</span>
            {cameras.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectCamera(c.id)}
                className={`px-2 py-0.5 rounded font-medium transition-all ${selectedCamera === c.id
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
              >
                {c.name.split(' ')[0]} ({c.source_type})
              </button>
            ))}
          </div>

          {/* Performance & Model Telemetry */}
          <div className="flex items-center gap-4 text-slate-400">
            <span className="font-mono text-slate-300">{resolution}</span>
            <span className="font-mono text-cyan-400 font-semibold">{fps.toFixed(1)} FPS</span>
            <span className="font-mono text-blue-400">{latencyMs}ms Latency</span>
            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[11px]">
              {useBrowserAI
                ? browserModelStatus === 'loading'
                  ? 'Loading COCO-SSD...'
                  : 'Browser AI (COCO-SSD)'
                : 'YOLOv8 Nano'}
            </span>
            <span className="text-emerald-400 font-mono font-bold">
              {activeTracks.length} Active Tracks
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-bold text-[11px]">
              {activeTracks.filter((t) => ['car', 'motorcycle', 'bus', 'truck', 'bicycle'].includes(t.class_name.toLowerCase())).length} Vehicles
            </span>
          </div>
        </div>

        {/* Video Viewport Area */}
        {isGridView ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-2 bg-slate-950 aspect-video overflow-hidden">
            {cameras.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  onSelectCamera(c.id);
                  setIsGridView(false);
                }}
                className={`relative rounded-xl overflow-hidden border bg-black cursor-pointer group transition-all ${selectedCamera === c.id
                    ? 'border-blue-500 shadow-md shadow-blue-500/20'
                    : 'border-slate-800 hover:border-slate-600'
                  }`}
              >
                <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 bg-slate-900/80 px-2 py-0.5 rounded text-[10px] font-mono text-white">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${c.status === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                      }`}
                  />
                  {c.name}
                </div>
                <div className="absolute top-2 right-2 z-10 text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 uppercase">
                  {c.source_type}
                </div>
                <img
                  src={getStreamUrl(c.id)}
                  alt={c.name}
                  className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                />
                <div className="absolute inset-0 bg-blue-500/0 group-hover:bg-blue-500/10 flex items-center justify-center transition-all">
                  <span className="opacity-0 group-hover:opacity-100 px-3 py-1 bg-slate-900/90 text-white text-xs rounded-lg font-semibold flex items-center gap-1 shadow-lg">
                    <Maximize2 className="w-3 h-3" /> Focus Stream
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            onClick={handleCanvasClick}
            onMouseMove={handleCanvasMouseMove}
            className={`relative aspect-video bg-black flex items-center justify-center overflow-hidden ${isDrawingZone ? 'cursor-crosshair' : 'cursor-default'
              }`}
          >
            {isPlaying ? (
              useBrowserAI ? (
                <video
                  ref={browserVideoRef}
                  autoPlay
                  playsInline
                  muted
                  loop
                  className="w-full h-full object-contain select-none pointer-events-none"
                />
              ) : (
                <img
                  ref={videoImgRef}
                  src={getStreamUrl(selectedCamera)}
                  alt="Live Video Stream"
                  className="w-full h-full object-contain select-none pointer-events-none"
                />
              )
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-500 space-y-3 px-6 text-center">
                <Crosshair className="w-12 h-12 text-slate-700 animate-pulse" />
                <p className="text-sm text-slate-300">
                  {browserError
                    ? browserError
                    : useBrowserAI
                      ? "Browser AI Ready. Click 'Start' for live webcam detection or 'Upload Video' to detect objects in an MP4/WebM file."
                      : "Video Feed Offline. Click 'Start' to activate sensor."}
                </p>
              </div>
            )}

            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />

            {/* Interactive Zone Drawing Helper Banner */}
            {isDrawingZone && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900/90 border border-amber-500/50 px-4 py-2 rounded-xl text-xs text-amber-300 shadow-xl flex items-center gap-3">
                <PenTool className="w-4 h-4 animate-bounce text-amber-400" />
                <span>Click on the video stream to place polygon zone vertices ({drawnPoints.length} points placed).</span>
                {drawnPoints.length >= 3 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsSaveZoneModalOpen(true);
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Finish & Save
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsDrawingZone(false);
                    setDrawnPoints([]);
                  }}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                  title="Cancel Drawing"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {isPaused && (
              <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center">
                <span className="px-4 py-2 rounded-xl bg-slate-900/90 border border-amber-500/40 text-amber-400 font-bold text-sm flex items-center gap-2">
                  <Pause className="w-4 h-4" /> MONITORING PAUSED
                </span>
              </div>
            )}
          </div>
        )}

        {/* Video Scrubber & Playback Timeline Bar */}
        {isVideoSource && (
          <div className="h-8 bg-slate-950/80 border-t border-slate-800/80 px-4 flex items-center gap-3 text-[11px] font-mono">
            <span className="text-blue-400 font-bold shrink-0">REC PLAYBACK:</span>
            <input
              type="range"
              min="0"
              max="100"
              value={videoPlaybackProgress}
              onChange={(e) => setVideoPlaybackProgress(Number(e.target.value))}
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <span className="text-slate-400 shrink-0">
              00:{String(Math.floor((videoPlaybackProgress * 0.6))).padStart(2, '0')} / 01:00
            </span>
            <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] shrink-0">
              LOOP
            </span>
          </div>
        )}

        {/* Video Controls Toolbar */}
        <div className="h-14 bg-slate-900/95 border-t border-slate-800 px-4 flex items-center justify-between text-xs">
          {/* Playback Controls */}
          <div className="flex items-center gap-2">
            {!isPlaying ? (
              <button
                onClick={handleStart}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Start
              </button>
            ) : (
              <button
                onClick={handleStop}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-rose-600/20"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Stop
              </button>
            )}

            <button
              onClick={handlePauseResume}
              disabled={!isPlaying}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors"
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5 transition-colors"
              title="Upload MP4 / Video File"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Video
            </button>
          </div>

          {/* AI Layer & Interactive Zone Drawing Toggles */}
          <div className="flex items-center gap-2 bg-slate-800/60 p-1 rounded-xl border border-slate-700/60">
            <button
              onClick={() => setShowBoxes(!showBoxes)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${showBoxes ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              Boxes
            </button>

            <button
              onClick={() => setShowTrails(!showTrails)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${showTrails ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              Trails
            </button>

            <button
              onClick={() => setShowZones(!showZones)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${showZones ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              Zones
            </button>

            <button
              onClick={() => setShowHeatmap(!showHeatmap)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${showHeatmap
                  ? 'bg-rose-500 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
              title="Toggle Spatio-Temporal Motion Density Heatmap"
            >
              <Flame className="w-3.5 h-3.5 text-rose-400" /> Heatmap
            </button>

            <button
              onClick={() => {
                setIsDrawingZone(!isDrawingZone);
                setDrawnPoints([]);
                setCursorPos(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${isDrawingZone
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'text-amber-400 hover:bg-amber-500/10'
                }`}
              title="Draw customized polygonal perimeter zone by clicking on the stream"
            >
              <PenTool className="w-3.5 h-3.5" /> Draw Zone
            </button>

            <button
              onClick={() => setIsManageZonesOpen(true)}
              className="p-1 rounded-lg text-slate-400 hover:text-white"
              title="Manage Camera Zones"
            >
              <Layers className="w-4 h-4" />
            </button>
          </div>

          {/* Extra Utilities */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerTestBreach}
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-1 transition-all"
              title="Trigger simulated security breach for demonstration and test alerts"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Sim Alert
            </button>

            {/* Snapshot Forensic Capture */}
            <button
              onClick={handleCaptureSnapshot}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 text-xs font-semibold flex items-center gap-1 transition-all"
              title="Forensic Viewport Snapshot (Hotkey: S)"
            >
              <CameraIcon className="w-3.5 h-3.5 text-cyan-400" /> Snapshot
            </button>

            <button
              onClick={() => setIsGridView(!isGridView)}
              className={`p-2 rounded-lg text-xs font-semibold transition-all ${isGridView
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              title={isGridView ? 'Switch to Single Camera' : 'Switch to 2x2 Multi-Camera Matrix (Hotkey: G)'}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              title={isMuted ? 'Unmute Audio Alerts (Hotkey: M)' : 'Mute Audio Alerts (Hotkey: M)'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Keyboard Shortcuts Guide */}
            <button
              onClick={() => setShowHotkeyGuide(true)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              title="Keyboard VMS Hotkeys Guide (Hotkey: ?)"
            >
              <Keyboard className="w-4 h-4 text-slate-300" />
            </button>

            <button
              onClick={handleFullscreen}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              title="Fullscreen (Hotkey: F)"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Live Tracked Objects Table & Live Alert Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Tracked Objects Table */}
        <div className="lg:col-span-2 bg-[#111726] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-blue-400" /> Live Tracked Objects
                </h3>
                <p className="text-xs text-slate-400">
                  Real-time spatial coordinate mapping and duration analytics
                </p>
              </div>

              {/* Search & Class Filter */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search ID, class, zone..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="all">All Classes</option>
                  <option value="person">Person</option>
                  <option value="car">Car</option>
                  <option value="motorcycle">Motorcycle</option>
                  <option value="bus">Bus</option>
                  <option value="truck">Truck</option>
                  <option value="bicycle">Bicycle</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                    <th className="pb-3 px-2">Track ID</th>
                    <th className="pb-3 px-2">Class</th>
                    <th className="pb-3 px-2">Confidence</th>
                    <th className="pb-3 px-2">Current Zone</th>
                    <th className="pb-3 px-2">Movement</th>
                    <th className="pb-3 px-2">Dwell Time</th>
                    <th className="pb-3 px-2 text-right">Focus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {filteredTracks.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 font-sans">
                        No active tracks detected in current frame.
                      </td>
                    </tr>
                  ) : (
                    filteredTracks.map((t) => {
                      const isFocused = focusedTrackId === t.track_id;
                      return (
                        <tr
                          key={t.track_id}
                          className={`hover:bg-slate-800/40 transition-colors ${isFocused ? 'bg-amber-500/10' : ''
                            }`}
                        >
                          <td className="py-2.5 px-2 font-bold text-white">#{t.track_id}</td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-sans font-semibold uppercase ${t.class_name === 'person'
                                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                                  : t.class_name === 'car'
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                }`}
                            >
                              {t.class_name}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-slate-300">
                            {(t.confidence * 100).toFixed(0)}%
                          </td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`text-[11px] font-sans ${t.zone.includes('Vault') || t.zone.includes('Restricted')
                                  ? 'text-rose-400 font-bold'
                                  : 'text-slate-300'
                                }`}
                            >
                              {t.zone}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 font-sans capitalize text-slate-400">
                            {t.movement}
                          </td>
                          <td className="py-2.5 px-2 text-slate-400">{t.duration}s</td>
                          <td className="py-2.5 px-2 text-right">
                            <button
                              onClick={() =>
                                setFocusedTrackId(isFocused ? null : t.track_id)
                              }
                              className={`p-1.5 rounded-lg border text-xs transition-colors ${isFocused
                                  ? 'bg-amber-500 text-slate-900 border-amber-400'
                                  : 'bg-slate-800 text-slate-400 hover:text-white border-slate-700'
                                }`}
                              title="Focus track on live video overlay"
                            >
                              <Crosshair className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Live Alert Feed Side Panel */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-500" /> Real-Time Alerts
                </h3>
                <p className="text-xs text-slate-400">Live security infractions</p>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 font-bold font-mono">
                {alerts.filter((a) => a.status === 'active').length} Active
              </span>
            </div>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {alerts.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  Perimeter secure. No active alert triggers.
                </div>
              ) : (
                alerts.slice(0, 8).map((al) => (
                  <div
                    key={al.id}
                    className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-xl p-3 text-xs space-y-2 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${al.severity === 'critical'
                              ? 'bg-rose-500 animate-ping'
                              : 'bg-amber-400'
                            }`}
                        />
                        <span className="font-bold text-white uppercase text-[11px] tracking-wide">
                          {al.event_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {new Date(al.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-slate-300 text-xs leading-relaxed">{al.description}</p>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      {al.snapshot_path ? (
                        <button
                          onClick={() => setSelectedSnapshot(al.snapshot_path!)}
                          className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                        >
                          <Eye className="w-3 h-3" /> Snapshot Evidence
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500">No snapshot</span>
                      )}

                      {al.status === 'active' && onAcknowledgeAlert && (
                        <button
                          onClick={() => onAcknowledgeAlert(al.id)}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold transition-colors"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Save Custom Drawn Zone Modal */}
      {isSaveZoneModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <PenTool className="w-4 h-4 text-amber-400" /> Save Configured Perimeter Zone
              </h4>
              <button
                onClick={() => setIsSaveZoneModalOpen(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 bg-slate-800 rounded"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveZone} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Zone Friendly Name</label>
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Zone Rule Category</label>
                <select
                  value={newZoneType}
                  onChange={(e) => setNewZoneType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="restricted">Restricted Area (Instant Critical Breach Alert)</option>
                  <option value="monitoring">Loitering Sector (Dwell Time Threshold Alert)</option>
                  <option value="entry">Entry Portal (Inbound Crossing Counter)</option>
                  <option value="exit">Exit Portal (Outbound Crossing Counter)</option>
                  <option value="counting">Counting Line (Bidirectional Traffic)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Perimeter Highlight Color</label>
                <div className="flex items-center gap-3">
                  {['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#a855f7'].map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setNewZoneColor(c)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${newZoneColor === c ? 'scale-110 border-white' : 'border-transparent opacity-80'
                        }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
                Polygon contains {drawnPoints.length} vertices captured from live video coordinates.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveZoneModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Save & Apply Zone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Existing Zones Modal */}
      {isManageZonesOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-400" /> Active Camera Zones
              </h4>
              <button
                onClick={() => setIsManageZonesOpen(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 bg-slate-800 rounded"
              >
                Close
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {zones.length === 0 ? (
                <div className="py-6 text-center text-slate-500">No zones defined for this camera.</div>
              ) : (
                zones.map((z) => (
                  <div
                    key={z.id}
                    className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: z.color || '#ef4444' }} />
                      <div>
                        <span className="font-bold text-white block">{z.name}</span>
                        <span className="text-[10px] uppercase font-mono text-slate-500">
                          Type: {z.zone_type} | {z.polygon?.length || 0} vertices
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteZone(z.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Delete Zone"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Evidence Modal */}
      {selectedSnapshot && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <AlertOctagon className="w-5 h-5 text-rose-500" /> Evidence Snapshot
              </h4>
              <button
                onClick={() => setSelectedSnapshot(null)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800"
              >
                Close
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-black">
              <img
                src={selectedSnapshot}
                alt="Event Evidence"
                className="w-full max-h-[500px] object-contain"
              />
            </div>
            <p className="text-xs text-slate-400">
              Captured automatically by Smart Vision AI Rule Engine at time of perimeter breach.
            </p>
          </div>
        </div>
      )}

      {/* VMS Keyboard Hotkeys Modal */}
      {showHotkeyGuide && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-blue-400" /> VMS Tactical Keyboard Shortcuts
              </h4>
              <button
                onClick={() => setShowHotkeyGuide(false)}
                className="text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800 text-xs"
              >
                Close
              </button>
            </div>

            <div className="space-y-2 font-mono">
              {[
                { key: 'Space', desc: 'Pause / Resume Live Ingestion' },
                { key: 'B', desc: 'Toggle YOLO Detection Bounding Boxes' },
                { key: 'T', desc: 'Toggle ByteTrack Spatial Trails' },
                { key: 'Z', desc: 'Toggle Configured Perimeter Zones' },
                { key: 'H', desc: 'Toggle Spatio-Temporal Motion Heatmap' },
                { key: 'G', desc: 'Toggle 2x2 Multi-Camera Matrix View' },
                { key: 'S', desc: 'Instant Forensic Viewport Snapshot (PNG)' },
                { key: 'M', desc: 'Mute / Unmute Security Alert Audio' },
                { key: 'F', desc: 'Toggle Fullscreen Viewport Mode' },
                { key: '?', desc: 'Toggle This Tactical Hotkeys Guide' },
              ].map((hk) => (
                <div key={hk.key} className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="font-sans text-slate-300">{hk.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-blue-400 font-bold text-xs shadow-inner">
                    {hk.key}
                  </kbd>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 font-sans text-center pt-2">
              Hotkeys operate globally within the Live Vision screen when no form field is active.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
