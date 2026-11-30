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
import { Camera, DashboardMetrics } from './types';
import { api } from './services/api';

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

  // Load cameras list
  const loadCameras = useCallback(async () => {
    try {
      const data = await api.getCameras();
      setCameras(data);
      if (data.length > 0 && !selectedCameraId) {
        setSelectedCameraId(data[0].id);
      }
    } catch (err) {
      console.error('Failed to load cameras:', err);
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
    return () => clearInterval(interval);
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

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex">
      {/* Fixed Collapsible Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        systemStatus={systemStatus}
        isLive={connectionState === 'connected'}
        isDemo={isDemo}
      />

      {/* Floating Real-Time Incident Toast Stack */}
      <NotificationToast
        alerts={alerts}
        onViewEvent={() => setActiveTab('events')}
      />

      {/* Main App Content Area */}
      <div
        className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${
          isCollapsed ? 'ml-20' : 'ml-64'
        }`}
      >
        {/* Top Header */}
        <Header
          activeTab={activeTab}
          connectionState={connectionState}
          isStale={isStale}
          isDemo={isDemo}
          onToggleDemo={handleToggleDemo}
          cameras={cameras}
          selectedCamera={selectedCameraId}
          onSelectCamera={(id) => {
            setSelectedCameraId(id);
          }}
          alerts={alerts}
          onOpenAlerts={() => setActiveTab('events')}
          onReconnect={reconnect}
        />

        {/* Page Content Body */}
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <Overview
              metrics={{
                ...metrics,
                total_detections: totalSessionDetections || metrics.total_detections,
                active_objects: activeTracks.length,
                processing_fps: fps || metrics.processing_fps,
                latency_ms: latencyMs || metrics.latency_ms,
                is_demo: isDemo,
              }}
              analytics={analytics}
              alerts={alerts}
              onNavigateToLive={() => setActiveTab('live')}
              onNavigateToEvents={() => setActiveTab('events')}
            />
          )}

          {activeTab === 'live' && (
            <LiveVision
              cameras={cameras}
              selectedCamera={selectedCameraId}
              onSelectCamera={setSelectedCameraId}
              fps={fps}
              latencyMs={latencyMs}
              resolution={resolution}
              isDemo={isDemo}
              detections={detections}
              activeTracks={activeTracks}
              zones={zones}
              alerts={alerts}
              onAcknowledgeAlert={handleAcknowledgeAlert}
            />
          )}

          {activeTab === 'cameras' && (
            <CameraManagement
              cameras={cameras}
              activeCameraId={selectedCameraId}
              onRefreshCameras={loadCameras}
              onSelectCamera={setSelectedCameraId}
            />
          )}

          {activeTab === 'events' && <DetectionEvents />}

          {activeTab === 'analytics' && <Analytics analytics={analytics} />}

          {activeTab === 'insights' && (
            <AiInsights
              metrics={{
                ...metrics,
                total_detections: totalSessionDetections || metrics.total_detections,
                active_objects: activeTracks.length,
                processing_fps: fps || metrics.processing_fps,
                latency_ms: latencyMs || metrics.latency_ms,
                is_demo: isDemo,
              }}
              analytics={analytics}
              alerts={alerts}
            />
          )}

          {activeTab === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}

export default App;
