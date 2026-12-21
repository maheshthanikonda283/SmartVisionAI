import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { Overview } from './pages/Overview';
import { LiveVision } from './pages/LiveVision';
import { CameraManagement } from './pages/CameraManagement';
import { DetectionEvents } from './pages/DetectionEvents';
import { Analytics } from './pages/Analytics';
import { AiInsights } from './pages/AiInsights';
import { Settings } from './pages/Settings';
import { NotificationToast } from './components/shared/NotificationToast';
import { useVisionWebSocket } from './hooks/useVisionWebSocket';
import { useLiveLocation } from './hooks/useLiveLocation';
import { Camera, DashboardMetrics, TrackedObject, AlertEvent, Zone, AnalyticsSummary } from './types';
import { api } from './services/api';

const DEFAULT_FALLBACK_CAMERAS: Camera[] = [
  {
    id: 'camera_01',
    name: 'Main Entrance & Hallway (Edge AI)',
    source: '0',
    source_type: 'webcam',
    enabled: true,
    status: 'online',
    fps: 30,
    resolution: '1280x720',
  },
  {
    id: 'camera_02',
    name: 'Perimeter & Loading Bay',
    source: 'demo',
    source_type: 'demo',
    enabled: true,
    status: 'online',
    fps: 30,
    resolution: '1280x720',
  },
  {
    id: 'camera_03',
    name: 'Pre-recorded Perimeter Corridor',
    source: 'data/sample_surveillance.mp4',
    source_type: 'video',
    enabled: true,
    status: 'online',
    fps: 30,
    resolution: '1280x720',
  },
];

const DEFAULT_FALLBACK_ZONES: Zone[] = [
  {
    id: 'zone_restricted_01',
    camera_id: 'camera_01',
    name: 'Security Vault Perimeter',
    zone_type: 'restricted',
    polygon: [[0.6, 0.45], [0.95, 0.45], [0.95, 0.88], [0.6, 0.88]],
    color: '#ef4444',
    enabled: true,
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('camera_01');
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    total_detections: 0,
    active_objects: 0,
    total_events: 0,
    cameras_online: 1,
    total_cameras: 1,
    processing_fps: 0,
    latency_ms: 0,
    system_status: 'running',
    is_demo: false,
    active_camera: 'camera_01',
  });

  const {
    connectionState,
    isStale,
    fps,
    latencyMs,
    resolution,
    isDemo,
    activeCamera,
    detections,
    activeTracks,
    zones,
    alerts,
    analytics,
    systemStatus,
    totalSessionDetections,
    reconnect,
  } = useVisionWebSocket();

  const { location: liveLocation, startTracking: startLiveLocation, stopTracking: stopLiveLocation } = useLiveLocation();

  const [browserTracks, setBrowserTracks] = useState<TrackedObject[]>([]);
  const [browserFps, setBrowserFps] = useState<number>(0);
  const [browserLatency, setBrowserLatency] = useState<number>(0);
  const [browserResolution, setBrowserResolution] = useState<string>('1280x720');
  const [browserDetectionsCount, setBrowserDetectionsCount] = useState<number>(0);
  const [browserAlerts, setBrowserAlerts] = useState<AlertEvent[]>([]);
  const [browserActive, setBrowserActive] = useState<boolean>(false);
  const [browserAnalytics, setBrowserAnalytics] = useState<AnalyticsSummary | null>(null);

  const handleBrowserTelemetry = useCallback((data: {
    active: boolean;
    tracks: TrackedObject[];
    fps: number;
    latencyMs: number;
    resolution: string;
    addedDetections: number;
    newAlerts: AlertEvent[];
  }) => {
    setBrowserActive(data.active);
    setBrowserTracks(data.tracks);
    setBrowserFps(data.fps);
    setBrowserLatency(data.latencyMs);
    setBrowserResolution(data.resolution);
    if (data.addedDetections > 0) {
      setBrowserDetectionsCount((prev) => prev + data.addedDetections);
    }
    if (data.newAlerts.length > 0) {
      setBrowserAlerts((prev) => [...data.newAlerts, ...prev].slice(0, 100));
    }
    if (data.active) {
      const nowLabel = new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' });
      const classCounts: Record<string, number> = {};
      data.tracks.forEach((t) => {
        const key = t.class_name.charAt(0).toUpperCase() + t.class_name.slice(1);
        classCounts[key] = (classCounts[key] || 0) + 1;
      });
      setBrowserAnalytics((prev) => {
        const timeline = [
          ...(prev?.timeline || []),
          { timestamp: nowLabel, detections: data.tracks.length, fps: data.fps, latency: data.latencyMs },
        ].slice(-20);
        const category_distribution = Object.entries(classCounts).map(([name, count]) => ({ name, count }));
        const totalDet = (prev?.total_detections || 0) + data.addedDetections;
        const totalEv = (prev?.total_events || 0) + data.newAlerts.length;
        return {
          timeline,
          category_distribution: category_distribution.length > 0 ? category_distribution : (prev?.category_distribution || []),
          events_severity: prev?.events_severity || [
            { name: 'Critical', value: data.newAlerts.length, color: '#ef4444' },
            { name: 'Warning', value: 0, color: '#f59e0b' },
            { name: 'Info', value: data.tracks.length, color: '#3b82f6' },
          ],
          hourly_activity: prev?.hourly_activity || [{ hour: `${new Date().getHours()}:00`, count: data.tracks.length }],
          camera_comparison: [{ camera_id: 'camera_01', name: 'Browser Edge AI', status: 'online', fps: data.fps }],
          total_detections: totalDet,
          total_events: totalEv,
        };
      });
    }
  }, []);

  // Load cameras list
  const loadCameras = useCallback(async () => {
    try {
      const data = await api.getCameras();
      setCameras(data.length > 0 ? data : DEFAULT_FALLBACK_CAMERAS);
      if (data.length > 0 && !selectedCameraId) {
        setSelectedCameraId(data[0].id);
      }
    } catch {
      setCameras((prev) => (prev.length > 0 ? prev : DEFAULT_FALLBACK_CAMERAS));
    }
  }, [selectedCameraId]);

  // Load dashboard metrics
  const loadMetrics = useCallback(async () => {
    try {
      const data = await api.getDashboardMetrics();
      setMetrics((prev) => ({
        ...prev,
        ...data,
        total_detections: totalSessionDetections || data.total_detections,
        processing_fps: fps || data.processing_fps,
        latency_ms: latencyMs || data.latency_ms,
        active_objects: activeTracks.length,
      }));
    } catch (err) {
      console.error('Failed to load metrics:', err);
    }
  }, [fps, latencyMs, activeTracks.length, totalSessionDetections]);

  useEffect(() => {
    loadCameras();
    loadMetrics();
    const interval = setInterval(loadMetrics, 4000);
    const onBackendChanged = () => {
      loadCameras();
      loadMetrics();
    };
    window.addEventListener('sv-backend-changed', onBackendChanged);
    return () => {
      clearInterval(interval);
      window.removeEventListener('sv-backend-changed', onBackendChanged);
    };
  }, [loadCameras, loadMetrics]);

  // Toggle between live and demo mode
  const handleToggleDemo = async () => {
    try {
      const newDemoState = !isDemo;
      const targetSource = newDemoState ? 'demo' : '0';
      const targetType = newDemoState ? 'demo' : 'webcam';
      await api.startMonitoring(selectedCameraId, targetSource, targetType);
      loadMetrics();
    } catch (err: any) {
      console.error('Failed to toggle demo mode:', err);
    }
  };

  const handleAcknowledgeAlert = async (id: string) => {
    try {
      await api.updateEventStatus(id, 'acknowledged');
      loadMetrics();
    } catch (err) {
      console.error(err);
    }
  };

  const handleActivateAllSensors = async () => {
    try {
      const updated = await api.activateAllSensors();
      setCameras(updated);
      loadMetrics();
    } catch {
      // Static / Browser AI fallback: mark all sensors online in UI
      setCameras((prev) =>
        (prev.length > 0 ? prev : DEFAULT_FALLBACK_CAMERAS).map((c) => ({
          ...c,
          enabled: true,
          status: 'online',
          last_connected: new Date().toISOString(),
        }))
      );
      setMetrics((prev) => ({
        ...prev,
        cameras_online: cameras.length || DEFAULT_FALLBACK_CAMERAS.length,
        total_cameras: cameras.length || DEFAULT_FALLBACK_CAMERAS.length,
        system_status: 'running',
      }));
    }
  };

  const effectiveTracks = connectionState === 'connected' ? activeTracks : browserTracks;
  const effectiveFps = connectionState === 'connected' ? fps : browserFps;
  const effectiveLatency = connectionState === 'connected' ? latencyMs : browserLatency;
  const effectiveResolution = connectionState === 'connected' ? resolution : browserResolution;
  const effectiveZones = zones.length > 0 ? zones : DEFAULT_FALLBACK_ZONES;
  const effectiveAlerts = connectionState === 'connected' ? alerts : browserAlerts;
  const effectiveAnalytics = connectionState === 'connected' ? analytics : (browserAnalytics || analytics);
  const effectiveTotalDetections =
    connectionState === 'connected'
      ? totalSessionDetections || metrics.total_detections
      : browserDetectionsCount || metrics.total_detections;
  const effectiveMetrics: DashboardMetrics = {
    ...metrics,
    total_detections: effectiveTotalDetections,
    active_objects: effectiveTracks.length,
    total_events: effectiveAlerts.length || metrics.total_events,
    processing_fps: effectiveFps || metrics.processing_fps,
    latency_ms: effectiveLatency || metrics.latency_ms,
    system_status: browserActive || connectionState === 'connected' ? 'running' : metrics.system_status,
    is_demo: isDemo,
  };

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex">
      {/* Fixed Collapsible Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        systemStatus={systemStatus}
        isLive={connectionState === 'connected' || browserActive}
        isDemo={isDemo}
      />

      {/* Floating Real-Time Incident Toast Stack */}
      <NotificationToast
        alerts={effectiveAlerts}
        onViewEvent={() => setActiveTab('events')}
      />

      {/* Main App Content Area */}
      <div
        className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${isCollapsed ? 'ml-20' : 'ml-64'
          }`}
      >
        {/* Top Header */}
        <Header
          activeTab={activeTab}
          connectionState={connectionState}
          isStale={isStale && !browserActive}
          isDemo={isDemo}
          onToggleDemo={handleToggleDemo}
          cameras={cameras}
          selectedCamera={selectedCameraId}
          onSelectCamera={(id) => {
            setSelectedCameraId(id);
          }}
          alerts={effectiveAlerts}
          onOpenAlerts={() => setActiveTab('events')}
          onReconnect={reconnect}
          liveLocation={liveLocation}
          onStartLocation={startLiveLocation}
          onStopLocation={stopLiveLocation}
        />

        {/* Page Content Body */}
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <Overview
              metrics={effectiveMetrics}
              analytics={effectiveAnalytics}
              alerts={effectiveAlerts}
              onNavigateToLive={() => setActiveTab('live')}
              onNavigateToEvents={() => setActiveTab('events')}
            />
          )}

          {activeTab === 'live' && (
            <LiveVision
              cameras={cameras}
              selectedCamera={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              connectionState={connectionState}
              fps={effectiveFps}
              latencyMs={effectiveLatency}
              resolution={effectiveResolution}
              isDemo={isDemo}
              detections={detections}
              activeTracks={effectiveTracks}
              zones={effectiveZones}
              alerts={effectiveAlerts}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onBrowserTelemetry={handleBrowserTelemetry}
              liveLocation={liveLocation}
            />
          )}

          {activeTab === 'cameras' && (
            <CameraManagement
              cameras={cameras}
              activeCameraId={selectedCameraId}
              onRefreshCameras={loadCameras}
              onSelectCamera={setSelectedCameraId}
              onActivateAll={handleActivateAllSensors}
            />
          )}

          {activeTab === 'events' && (
            <DetectionEvents
              fallbackEvents={effectiveAlerts}
              fallbackMetrics={effectiveMetrics}
            />
          )}

          {activeTab === 'analytics' && <Analytics analytics={effectiveAnalytics} />}

          {activeTab === 'insights' && (
            <AiInsights
              metrics={effectiveMetrics}
              analytics={effectiveAnalytics}
              alerts={effectiveAlerts}
            />
          )}

          {activeTab === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}

export default App;
