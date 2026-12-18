import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { Detection, TrackedObject, Zone, AlertEvent } from '../types';

let modelPromise: Promise<cocoSsd.ObjectDetection> | null = null;

export async function loadBrowserVisionModel(): Promise<cocoSsd.ObjectDetection> {
  if (!modelPromise) {
    modelPromise = (async () => {
      await tf.ready();
      return cocoSsd.load({ base: 'lite_mobilenet_v2' });
    })();
  }
  return modelPromise;
}

export function pointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  if (!polygon || polygon.length < 3) return false;
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface InternalTrack {
  track_id: number;
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number];
  xyxy: [number, number, number, number];
  center: [number, number];
  normalized_center: [number, number];
  trail: [number, number][];
  velocity: [number, number];
  speed: number;
  first_seen: number;
  last_seen: number;
  missed: number;
  zone: string;
}

export class BrowserSpatialTracker {
  private nextId = 1;
  private tracks: Map<number, InternalTrack> = new Map();
  private lastAlertTime: Map<string, number> = new Map();

  reset() {
    this.tracks.clear();
    this.nextId = 1;
  }

  update(
    predictions: cocoSsd.DetectedObject[],
    videoWidth: number,
    videoHeight: number,
    zones: Zone[],
    cameraId: string,
    confidenceThreshold = 0.45
  ): { detections: Detection[]; activeTracks: TrackedObject[]; newAlerts: AlertEvent[] } {
    const now = Date.now() / 1000;
    const w = Math.max(1, videoWidth);
    const h = Math.max(1, videoHeight);

    const detections: Detection[] = predictions
      .filter((p) => p.score >= confidenceThreshold)
      .map((p) => {
        const [bx, by, bw, bh] = p.bbox;
        const cx = bx + bw / 2;
        const cy = by + bh / 2;
        return {
          class_name: p.class,
          confidence: p.score,
          bbox: [bx, by, bw, bh],
          xyxy: [bx, by, bx + bw, by + bh],
          normalized_bbox: [bx / w, by / h, bw / w, bh / h],
          center: [cx, cy],
          normalized_center: [cx / w, cy / h],
        };
      });

    // Simple nearest-centroid matching per class
    const unmatchedDetIdx = new Set(detections.map((_, i) => i));
    const updatedTrackIds = new Set<number>();

    for (const [id, tr] of this.tracks.entries()) {
      let bestIdx = -1;
      let bestDist = 0.14; // normalized distance threshold
      for (const idx of unmatchedDetIdx) {
        const det = detections[idx];
        if (det.class_name !== tr.class_name) continue;
        const dx = det.normalized_center[0] - tr.normalized_center[0];
        const dy = det.normalized_center[1] - tr.normalized_center[1];
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      }

      if (bestIdx !== -1) {
        const det = detections[bestIdx];
        unmatchedDetIdx.delete(bestIdx);
        updatedTrackIds.add(id);

        const dt = Math.max(0.03, now - tr.last_seen);
        const vx = ((det.normalized_center[0] - tr.normalized_center[0]) * w) / dt / 15;
        const vy = ((det.normalized_center[1] - tr.normalized_center[1]) * h) / dt / 15;
        const speed = Math.hypot(vx, vy);

        tr.confidence = det.confidence;
        tr.bbox = det.bbox;
        tr.xyxy = det.xyxy;
        tr.center = det.center;
        tr.normalized_center = det.normalized_center;
        tr.velocity = [vx, vy];
        tr.speed = speed;
        tr.last_seen = now;
        tr.missed = 0;
        tr.trail.push(det.normalized_center);
        if (tr.trail.length > 30) tr.trail.shift();
      } else {
        tr.missed += 1;
        if (tr.missed > 10) {
          this.tracks.delete(id);
        }
      }
    }

    // Create new tracks for unmatched detections
    for (const idx of unmatchedDetIdx) {
      const det = detections[idx];
      const id = this.nextId++;
      this.tracks.set(id, {
        track_id: id,
        class_name: det.class_name,
        confidence: det.confidence,
        bbox: det.bbox,
        xyxy: det.xyxy,
        center: det.center,
        normalized_center: det.normalized_center,
        trail: [det.normalized_center],
        velocity: [0, 0],
        speed: 0,
        first_seen: now,
        last_seen: now,
        missed: 0,
        zone: 'Open Area',
      });
    }

    const newAlerts: AlertEvent[] = [];
    const activeTracks: TrackedObject[] = [];

    for (const tr of this.tracks.values()) {
      let zoneName = 'Open Area';
      for (const z of zones) {
        if (z.enabled && pointInPolygon(tr.normalized_center, z.polygon)) {
          zoneName = z.name;
          if (z.zone_type === 'restricted') {
            const alertKey = `${z.id}_${tr.track_id}`;
            const lastAlert = this.lastAlertTime.get(alertKey) || 0;
            if (now - lastAlert > 8) {
              this.lastAlertTime.set(alertKey, now);
              newAlerts.push({
                id: `BRW-${Date.now().toString(36).toUpperCase()}-${tr.track_id}`,
                camera_id: cameraId,
                event_type: 'restricted_zone_entry',
                severity: 'critical',
                confidence: tr.confidence,
                description: `${tr.class_name.toUpperCase()} #${tr.track_id} entered restricted zone "${z.name}"`,
                object_id: tr.track_id,
                object_class: tr.class_name,
                status: 'active',
                timestamp: new Date().toISOString(),
              });
            }
          }
          break;
        }
      }
      tr.zone = zoneName;

      const movement: 'moving' | 'slow' | 'stationary' =
        tr.speed > 2.2 ? 'moving' : tr.speed > 0.6 ? 'slow' : 'stationary';

      activeTracks.push({
        track_id: tr.track_id,
        class_name: tr.class_name,
        confidence: tr.confidence,
        bbox: tr.bbox,
        xyxy: tr.xyxy,
        center: tr.center,
        normalized_center: tr.normalized_center,
        trail: [...tr.trail],
        velocity: tr.velocity,
        speed: tr.speed,
        movement,
        duration: Math.round(now - tr.first_seen),
        first_seen: tr.first_seen,
        last_seen: tr.last_seen,
        zone: tr.zone,
      });
    }

    return { detections, activeTracks, newAlerts };
  }
}
