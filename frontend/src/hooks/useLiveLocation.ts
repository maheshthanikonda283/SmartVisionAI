import { useState, useEffect, useRef, useCallback } from 'react';

export type LocationStatus = 'idle' | 'locating' | 'active' | 'denied' | 'unavailable';

export interface LiveLocationState {
  status: LocationStatus;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  updatedAt: string | null;
  error: string | null;
}

export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'Not acquired';
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
}

export function useLiveLocation() {
  const [location, setLocation] = useState<LiveLocationState>({
    status: 'idle',
    latitude: null,
    longitude: null,
    accuracy: null,
    heading: null,
    speed: null,
    updatedAt: null,
    error: null,
  });

  const watchIdRef = useRef<number | null>(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setLocation((prev) => ({ ...prev, status: 'idle', error: null }));
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocation((prev) => ({
        ...prev,
        status: 'unavailable',
        error: 'Geolocation is not supported by this browser.',
      }));
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setLocation((prev) => ({ ...prev, status: 'locating', error: null }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({
          status: 'active',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          updatedAt: new Date(pos.timestamp).toLocaleTimeString(),
          error: null,
        });
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setLocation((prev) => ({
          ...prev,
          status: denied ? 'denied' : 'unavailable',
          error: err.message || 'Unable to retrieve live GPS location.',
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    location,
    startTracking,
    stopTracking,
  };
}
