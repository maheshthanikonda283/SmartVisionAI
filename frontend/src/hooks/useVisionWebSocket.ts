import { useState, useEffect, useRef, useCallback } from 'react';
import { ConnectionState, Detection, TrackedObject, Zone, AlertEvent, AnalyticsSummary, SystemStatus } from '../types';
import { getBackendBaseUrl } from '../services/api';

export interface VisionLiveState {
  connectionState: ConnectionState;
  isStale: boolean;
  fps: number;
  latencyMs: number;
  resolution: string;
  isDemo: boolean;
  activeCamera: string;
  detections: Detection[];
  activeTracks: TrackedObject[];
  zones: Zone[];
  objectCount: number;
  personCount: number;
  vehicleCount: number;
  totalSessionDetections: number;
  alerts: AlertEvent[];
  analytics: AnalyticsSummary | null;
  systemStatus: SystemStatus | null;
}

export function useVisionWebSocket() {
  const [liveState, setLiveState] = useState<VisionLiveState>({
    connectionState: 'disconnected',
    isStale: false,
    fps: 0,
    latencyMs: 0,
    resolution: '1280x720',
    isDemo: false,
    activeCamera: 'camera_01',
    detections: [],
    activeTracks: [],
    zones: [],
    objectCount: 0,
    personCount: 0,
    vehicleCount: 0,
    totalSessionDetections: 0,
    alerts: [],
    analytics: null,
    systemStatus: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimeoutRef = useRef<any>(null);
  const pingIntervalRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Play subtle futuristic alert audio chime
  const playAlertSound = useCallback(() => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Audio not permitted without initial user interaction
    }
  }, []);

  const connectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    setLiveState((prev) => ({
      ...prev,
      connectionState: reconnectAttempts.current > 0 ? 'reconnecting' : 'disconnected',
      isStale: prev.connectionState !== 'connected',
    }));

    const backendBase = getBackendBaseUrl();
    let wsUrl: string;
    if (backendBase) {
      const parsed = new URL(backendBase);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${wsProto}//${parsed.host}/ws/live`;
    } else {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocol}//${window.location.host}/ws/live`;
    }

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttempts.current = 0;
      setLiveState((prev) => ({
        ...prev,
        connectionState: 'connected',
        isStale: false,
      }));

      // Setup ping heartbeat every 15s
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ action: 'ping' }));
        }
      }, 15000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const { type, data, camera_id } = msg;

        if (type === 'detection_update') {
          setLiveState((prev) => ({
            ...prev,
            isStale: false,
            fps: data.fps ?? prev.fps,
            latencyMs: data.latency_ms ?? prev.latencyMs,
            resolution: data.resolution ?? prev.resolution,
            isDemo: data.is_demo ?? prev.isDemo,
            activeCamera: camera_id ?? prev.activeCamera,
            detections: data.detections || [],
            activeTracks: data.active_tracks || [],
            zones: data.zones || prev.zones,
            objectCount: data.object_count ?? 0,
            personCount: data.person_count ?? 0,
            vehicleCount: data.vehicle_count ?? 0,
            totalSessionDetections: data.total_session_detections ?? prev.totalSessionDetections,
          }));
        } else if (type === 'new_alert') {
          playAlertSound();
          setLiveState((prev) => ({
            ...prev,
            alerts: [data, ...prev.alerts].slice(0, 100),
          }));
        } else if (type === 'analytics_update') {
          setLiveState((prev) => ({
            ...prev,
            analytics: data,
          }));
        } else if (type === 'system_status') {
          setLiveState((prev) => ({
            ...prev,
            systemStatus: data,
            isDemo: data.is_demo ?? prev.isDemo,
          }));
        } else if (type === 'camera_status') {
          setLiveState((prev) => ({
            ...prev,
            isDemo: data.is_demo ?? prev.isDemo,
            activeCamera: camera_id ?? prev.activeCamera,
          }));
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    ws.onclose = () => {
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      setLiveState((prev) => ({
        ...prev,
        connectionState: 'disconnected',
        isStale: true,
      }));

      // Exponential backoff reconnect: 1s, 2s, 4s, up to 10s
      const delay = Math.min(10000, 1000 * Math.pow(1.5, reconnectAttempts.current));
      reconnectAttempts.current += 1;
      reconnectTimeoutRef.current = setTimeout(() => {
        connectRef.current();
      }, delay);
    };

    ws.onerror = (error) => {
      console.warn('WebSocket encountered error:', error);
      ws.close();
    };
  }, [playAlertSound]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    connect();
    const handleBackendChange = () => {
      reconnectAttempts.current = 0;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
      setTimeout(() => connect(), 150);
    };
    window.addEventListener('sv-backend-changed', handleBackendChange);
    return () => {
      window.removeEventListener('sv-backend-changed', handleBackendChange);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const clearAlerts = useCallback(() => {
    setLiveState((prev) => ({ ...prev, alerts: [] }));
  }, []);

  return {
    ...liveState,
    reconnect: connect,
    clearAlerts,
  };
}
