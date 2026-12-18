import { Camera, AlertEvent, DashboardMetrics, AnalyticsSummary, SystemSettings, Zone } from '../types';

const STORAGE_KEY = 'sv_backend_url';

export function getBackendBaseUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/$/, '');
    }
  } catch {
    // ignore storage errors
  }
  const envUrl = (import.meta as any).env?.VITE_API_URL as string | undefined;
  return envUrl ? envUrl.trim().replace(/\/$/, '') : '';
}

export function setBackendBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/$/, '');
    if (cleaned) {
      localStorage.setItem(STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent('sv-backend-changed', { detail: cleaned }));
  } catch {
    // ignore
  }
}

export function getApiBase(): string {
  const base = getBackendBaseUrl();
  return base ? `${base}/api` : '/api';
}

export function getStreamUrl(cameraId: string): string {
  const base = getBackendBaseUrl();
  const prefix = base ? `${base}/api` : '/api';
  return `${prefix}/monitoring/stream/${cameraId}?t=${Date.now()}`;
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  headers.set('ngrok-skip-browser-warning', 'true');
  return fetch(`${getApiBase()}${path}`, { ...init, headers });
}

async function safeJson<T>(res: Response, errMsg: string): Promise<T> {
  if (!res.ok) throw new Error(errMsg);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error('Backend API unavailable in static preview');
  }
  return res.json();
}

export const api = {
  async testBackendConnection(baseUrl: string): Promise<{ ok: boolean; detail: string }> {
    try {
      const cleaned = baseUrl.trim().replace(/\/$/, '');
      if (!cleaned) return { ok: false, detail: 'Please enter a valid URL (e.g. http://127.0.0.1:8000)' };
      const res = await fetch(`${cleaned}/api/health`, {
        headers: { 'ngrok-skip-browser-warning': 'true' },
      });
      if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
      const data = await res.json();
      if (data?.status === 'healthy') {
        return { ok: true, detail: `Connected to ${data.service || 'Smart Vision AI'} v${data.version || '1.0'}` };
      }
      return { ok: false, detail: 'Unexpected health response' };
    } catch (err: any) {
      return { ok: false, detail: err?.message || 'Connection failed (check CORS / HTTPS / server)' };
    }
  },

  // Cameras
  async getCameras(): Promise<Camera[]> {
    const res = await apiFetch('/cameras');
    return safeJson<Camera[]>(res, 'Failed to fetch cameras');
  },

  async createCamera(data: Partial<Camera>): Promise<Camera> {
    const res = await apiFetch('/cameras', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return safeJson<Camera>(res, 'Failed to create camera');
  },

  async updateCamera(id: string, data: Partial<Camera>): Promise<Camera> {
    const res = await apiFetch(`/cameras/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return safeJson<Camera>(res, 'Failed to update camera');
  },

  async deleteCamera(id: string): Promise<void> {
    const res = await apiFetch(`/cameras/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete camera');
  },

  async testCamera(id: string): Promise<{ accessible: boolean; message: string }> {
    const res = await apiFetch(`/cameras/${id}/test`, { method: 'POST' });
    return safeJson<{ accessible: boolean; message: string }>(res, 'Failed to test camera');
  },

  async activateAllSensors(): Promise<Camera[]> {
    const res = await apiFetch('/cameras/activate-all', { method: 'POST' });
    return safeJson<Camera[]>(res, 'Failed to activate all sensors');
  },

  // Zones
  async getZones(cameraId: string): Promise<Zone[]> {
    const res = await apiFetch(`/cameras/${cameraId}/zones`);
    return safeJson<Zone[]>(res, 'Failed to fetch zones');
  },

  async createZone(cameraId: string, zone: Partial<Zone>): Promise<Zone> {
    const res = await apiFetch(`/cameras/${cameraId}/zones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...zone, camera_id: cameraId }),
    });
    return safeJson<Zone>(res, 'Failed to create zone');
  },

  async deleteZone(cameraId: string, zoneId: string): Promise<void> {
    const res = await apiFetch(`/cameras/${cameraId}/zones/${zoneId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete zone');
  },

  // Monitoring
  async startMonitoring(cameraId: string, source: string, sourceType: string): Promise<any> {
    const res = await apiFetch('/monitoring/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ camera_id: cameraId, source, source_type: sourceType }),
    });
    return safeJson<any>(res, 'Failed to start monitoring');
  },

  async stopMonitoring(): Promise<any> {
    const res = await apiFetch('/monitoring/stop', { method: 'POST' });
    return safeJson<any>(res, 'Failed to stop monitoring');
  },

  async pauseMonitoring(): Promise<any> {
    const res = await apiFetch('/monitoring/pause', { method: 'POST' });
    return safeJson<any>(res, 'Failed to pause monitoring');
  },

  async resumeMonitoring(): Promise<any> {
    const res = await apiFetch('/monitoring/resume', { method: 'POST' });
    return safeJson<any>(res, 'Failed to resume monitoring');
  },

  async getMonitoringStatus(): Promise<any> {
    const res = await apiFetch('/monitoring/status');
    return safeJson<any>(res, 'Failed to get monitoring status');
  },

  async uploadVideo(file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiFetch('/video/upload', {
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

    const res = await apiFetch(`/events?${params.toString()}`);
    return safeJson<AlertEvent[]>(res, 'Failed to fetch events');
  },

  async updateEventStatus(id: string, status: 'acknowledged' | 'resolved'): Promise<AlertEvent> {
    const res = await apiFetch(`/events/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return safeJson<AlertEvent>(res, 'Failed to update event status');
  },

  exportCsvUrl(): string {
    return `${getApiBase()}/events/export/csv`;
  },

  async triggerTestBreach(): Promise<any> {
    const res = await apiFetch('/events/test-breach', { method: 'POST' });
    return safeJson<any>(res, 'Failed to trigger test breach');
  },

  async clearEvents(): Promise<void> {
    const res = await apiFetch('/events', { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to clear events');
  },

  // Dashboard & Analytics
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const res = await apiFetch('/dashboard/metrics');
    return safeJson<DashboardMetrics>(res, 'Failed to fetch dashboard metrics');
  },

  async getAnalytics(): Promise<AnalyticsSummary> {
    const res = await apiFetch('/analytics');
    return safeJson<AnalyticsSummary>(res, 'Failed to fetch analytics');
  },

  // Settings
  async getSettings(): Promise<SystemSettings> {
    const res = await apiFetch('/settings');
    return safeJson<SystemSettings>(res, 'Failed to fetch settings');
  },

  async updateSettings(settings: SystemSettings): Promise<SystemSettings> {
    const res = await apiFetch('/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    return safeJson<SystemSettings>(res, 'Failed to update settings');
  },

  async testWebhook(): Promise<any> {
    const res = await apiFetch('/settings/test-webhook', {
      method: 'POST',
    });
    return safeJson<any>(res, 'Failed to dispatch test webhook');
  },
};
