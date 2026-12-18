export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export interface Camera {
  id: string;
  name: string;
  source: string;
  source_type: 'webcam' | 'video' | 'rtsp' | 'demo';
  enabled: boolean;
  status: 'online' | 'offline' | 'idle' | 'error';
  fps: number;
  resolution?: string;
  created_at?: string;
  last_connected?: string;
}

export interface Detection {
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number]; // [x, y, w, h]
  xyxy: [number, number, number, number]; // [x1, y1, x2, y2]
  normalized_bbox: [number, number, number, number]; // [0..1]
  center: [number, number];
  normalized_center: [number, number];
}

export interface TrackedObject {
  track_id: number;
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number];
  xyxy: [number, number, number, number];
  center: [number, number];
  normalized_center: [number, number];
  trail: [number, number][]; // normalized [x, y]
  pixel_trail?: [number, number][];
  velocity: [number, number];
  speed: number;
  movement: 'moving' | 'slow' | 'stationary';
  duration: number; // seconds
  first_seen: number;
  last_seen: number;
  zone: string;
}

export interface Zone {
  id: string;
  camera_id?: string;
  name: string;
  zone_type: 'restricted' | 'entry' | 'exit' | 'counting' | 'monitoring';
  polygon: [number, number][]; // normalized [x, y] points
  color?: string;
  enabled: boolean;
}

export interface AlertEvent {
  id: string;
  camera_id: string;
  event_type: 'restricted_zone_entry' | 'loitering' | 'crowd_threshold' | 'unusual_movement' | 'camera_disconnected';
  severity: 'info' | 'warning' | 'critical';
  confidence: number;
  description: string;
  object_id?: number | null;
  object_class?: string | null;
  snapshot_path?: string | null;
  status: 'active' | 'acknowledged' | 'resolved';
  timestamp: string;
}

export interface DashboardMetrics {
  total_detections: number;
  active_objects: number;
  total_events: number;
  cameras_online: number;
  total_cameras: number;
  processing_fps: number;
  latency_ms: number;
  system_status: 'running' | 'idle' | 'degraded' | 'offline';
  is_demo: boolean;
  active_camera: string;
}

export interface AnalyticsSummary {
  total_detections: number;
  category_distribution: { name: string; count: number }[];
  timeline: { timestamp: string; detections: number; fps: number; latency: number }[];
  events_severity: { name: string; value: number; color: string }[];
  total_events: number;
  hourly_activity: { hour: string; count: number }[];
  camera_comparison?: { camera_id: string; name: string; status: string; fps: number }[];
}

export interface SystemStatus {
  cpu_percent: number;
  ram_percent: number;
  gpu_status: string;
  ai_model: string;
  device: string;
  is_demo: boolean;
  active_clients: number;
}

export interface SystemSettings {
  confidence_threshold: number;
  model_name: string;
  enabled_classes: string;
  tracking_enabled: boolean;
  frame_skipping: number;
  fps_limit: number;
  loitering_threshold_sec: number;
  crowd_threshold: number;
  alert_sound: boolean;
  alert_notifications: boolean;
  snapshot_retention_days: number;
  local_processing_only: boolean;
  webhook_url?: string;
  government_access_enabled?: boolean;
  jurisdiction_location?: string;
  authority_agency?: string;
}
