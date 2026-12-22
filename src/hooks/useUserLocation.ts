import { useCallback, useEffect, useState } from 'react';

export interface UserLocation {
  lat: number;
  lon: number;
  accuracy?: number;
  updatedAt: number;
}

export type LocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable';

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMsg('GPS not supported on this device. Tap the map to set your spot.');
      return;
    }

    setStatus('locating');
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: Date.now(),
        });
        setStatus('ready');
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMsg('Location access denied. Tap the map to pick your location.');
        } else {
          setStatus('unavailable');
          setErrorMsg('Unable to lock GPS right now. Tap the map to pick your location.');
        }
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 }
    );
  }, []);

  useEffect(() => {
    requestLocation();
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: Date.now(),
        });
        setStatus('ready');
        setErrorMsg(null);
      },
      () => {
        // Keep last good fix or initial error state silently
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [requestLocation]);

  return { location, status, errorMsg, requestLocation };
}
