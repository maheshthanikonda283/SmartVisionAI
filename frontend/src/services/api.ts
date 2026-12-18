import { Camera, AlertEvent, DashboardMetrics, AnalyticsSummary, SystemSettings, Zone } from '../types';

const API_BASE = (import.meta as any).env?.VITE_API_URL
  ? `${(import.meta as any).env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

async function safeJson<T>(res: Response, errMsg: string): Promise<T> {
  if (!res.ok) throw new Error(errMsg);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error('Backend API unavailable in static preview');
  }
  return res.json();
}

export const api = {
  // Cameras
  async getCameras(): Promise<Camera[]> {
    const res = await fetch(`${API_BASE}/cameras`);
    return safeJson<Camera[]>(res, 'Failed to fetch cameras');
  },

  async createCamera(data: Partial<Camera>): Promise<Camera> {
    const res = await fetch(`${API_BASE}/cameras`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create camera');
    return res.json();
  },

  async updateCamera(id: string, data: Partial<Camera>): Promise<Camera> {
    const res = await fetch(`${API_BASE}/cameras/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update camera');
    return res.json();
  },

  async deleteCamera(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/cameras/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete camera');
  },

  async testCamera(id: string): Promise<{ accessible: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/cameras/${id}/test`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to test camera');
    return res.json();
  },

  // Zones
  async getZones(cameraId: string): Promise<Zone[]> {
    const res = await fetch(`${API_BASE}/cameras/${cameraId}/zones`);
    if (!res.ok) throw new Error('Failed to fetch zones');
    return res.json();
  },

  async createZone(cameraId: string, zone: Partial<Zone>): Promise<Zone> {
    const res = await fetch(`${API_BASE}/cameras/${cameraId}/zones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...zone, camera_id: cameraId }),
    });
    if (!res.ok) throw new Error('Failed to create zone');
    return res.json();
  },

  async deleteZone(cameraId: string, zoneId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/cameras/${cameraId}/zones/${zoneId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete zone');
  },

  // Monitoring
  async startMonitoring(cameraId: string, source: string, sourceType: string): Promise<any> {
    const res = await fetch(`${API_BASE}/monitoring/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ camera_id: cameraId, source, source_type: sourceType }),
    });
    if (!res.ok) throw new Error('Failed to start monitoring');
    return res.json();
  },

  async stopMonitoring(): Promise<any> {
    const res = await fetch(`${API_BASE}/monitoring/stop`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to stop monitoring');
    return res.json();
  },

  async pauseMonitoring(): Promise<any> {
    const res = await fetch(`${API_BASE}/monitoring/pause`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to pause monitoring');
    return res.json();
  },

  async resumeMonitoring(): Promise<any> {
    const res = await fetch(`${API_BASE}/monitoring/resume`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to resume monitoring');
    return res.json();
  },

  async getMonitoringStatus(): Promise<any> {
    const res = await fetch(`${API_BASE}/monitoring/status`);
    if (!res.ok) throw new Error('Failed to get monitoring status');
    return res.json();
  },

  async uploadVideo(file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/video/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to upload video');
    }
    return res.json();
  },

  // Events
  async getEvents(filters?: { camera_id?: string; severity?: string; event_type?: string; status?: string }): Promise<AlertEvent[]> {
    const params = new URLSearchParams();
    if (filters?.camera_id) params.set('camera_id', filters.camera_id);
    if (filters?.severity) params.set('severity', filters.severity);
    if (filters?.event_type) params.set('event_type', filters.event_type);
    if (filters?.status) params.set('status', filters.status);
    params.set('limit', '100');

    const res = await fetch(`${API_BASE}/events?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch events');
    return res.json();
  },

  async updateEventStatus(id: string, status: 'acknowledged' | 'resolved'): Promise<AlertEvent> {
    const res = await fetch(`${API_BASE}/events/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update event status');
    return res.json();
  },

  exportCsvUrl(): string {
    return `${API_BASE}/events/export/csv`;
  },

  async triggerTestBreach(): Promise<any> {
    const res = await fetch(`${API_BASE}/events/test-breach`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to trigger test breach');
    return res.json();
  },

  async clearEvents(): Promise<void> {
    const res = await fetch(`${API_BASE}/events`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to clear events');
  },

  // Dashboard & Analytics
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const res = await fetch(`${API_BASE}/dashboard/metrics`);
    return safeJson<DashboardMetrics>(res, 'Failed to fetch dashboard metrics');
  },

  async getAnalytics(): Promise<AnalyticsSummary> {
    const res = await fetch(`${API_BASE}/analytics`);
    return safeJson<AnalyticsSummary>(res, 'Failed to fetch analytics');
  },

  // Settings
  async getSettings(): Promise<SystemSettings> {
    const res = await fetch(`${API_BASE}/settings`);
    return safeJson<SystemSettings>(res, 'Failed to fetch settings');
  },

  async updateSettings(settings: SystemSettings): Promise<SystemSettings> {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!res.ok) throw new Error('Failed to update settings');
    return res.json();
  },

  async testWebhook(): Promise<any> {
    const res = await fetch(`${API_BASE}/settings/test-webhook`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error('Failed to dispatch test webhook');
    return res.json();
  },
};
