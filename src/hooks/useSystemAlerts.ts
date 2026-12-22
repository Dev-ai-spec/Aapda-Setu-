import { useCallback, useEffect, useRef, useState } from 'react';
import type { AlertRecord, DisasterRecord } from '../types.ts';

export type NotificationPermState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface LiveAlertSignal {
  id: string;
  title: string;
  body: string;
  level: 'Red' | 'Orange' | 'Yellow' | 'Safe';
  region: string;
  timestamp: string;
  read: boolean;
}

function playGentleAlertChime(level: 'Red' | 'Orange' | 'Yellow' | 'Safe') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f1 = level === 'Red' ? 740 : level === 'Orange' ? 620 : 520;
    const f2 = level === 'Red' ? 560 : 480;
    osc.frequency.setValueAtTime(f1, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    osc.onended = () => void ctx.close();
  } catch {
    // Ignore audio context restrictions
  }
}

async function fireSystemNotification(title: string, body: string, tag: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          vibrate: [140, 60, 140],
          requireInteraction: false,
        } as NotificationOptions);
        return;
      }
    }
    new Notification(title, { body, tag, icon: '/icons/icon-192.png' });
  } catch {
    // Silently skip if browser blocks background notification
  }
}

export function useSystemAlerts(alerts: AlertRecord[], disasters: DisasterRecord[]) {
  const [permission, setPermission] = useState<NotificationPermState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission as NotificationPermState;
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('aapada_setu_alert_sound') === '1';
    } catch {
      return false;
    }
  });

  const [signals, setSignals] = useState<LiveAlertSignal[]>([]);
  const [bannerSignal, setBannerSignal] = useState<LiveAlertSignal | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('aapada_setu_alert_sound', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const emitSignal = useCallback(
    (sig: Omit<LiveAlertSignal, 'timestamp' | 'read'>, triggerSystem = true) => {
      const full: LiveAlertSignal = {
        ...sig,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      setSignals((prev) => [full, ...prev].slice(0, 20));
      setBannerSignal(full);
      if (soundEnabled) playGentleAlertChime(full.level);
      if (triggerSystem) {
        void fireSystemNotification(`Aapada Setu • ${full.title}`, full.body, full.id);
      }
    },
    [soundEnabled]
  );

  // Hydrate initial alert signals cleanly without spamming notifications on first load
  useEffect(() => {
    if (alerts.length === 0 && disasters.length === 0) return;

    const activeAlerts = alerts.filter((a) => a.is_active);
    if (!initializedRef.current) {
      const seed: LiveAlertSignal[] = activeAlerts.slice(0, 6).map((a) => ({
        id: `alert-${a.alert_id}`,
        title: `${a.agency} ${a.level} Advisory`,
        body: a.message,
        level: a.level,
        region: a.state_name || 'All India',
        timestamp: new Date(a.issued_at || Date.now()).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        read: true,
      }));
      seed.forEach((s) => seenIdsRef.current.add(s.id));
      disasters.forEach((d) => seenIdsRef.current.add(`dis-${d.disaster_id}`));
      setSignals(seed);
      initializedRef.current = true;
      return;
    }

    // Check for newly arrived alerts
    for (const a of activeAlerts) {
      const id = `alert-${a.alert_id}`;
      if (!seenIdsRef.current.has(id)) {
        seenIdsRef.current.add(id);
        emitSignal({
          id,
          title: `${a.agency} ${a.level} Advisory`,
          body: a.message,
          level: a.level,
          region: a.state_name || 'All India',
        });
      }
    }

    // Check for newly created critical incidents (e.g., SOS dispatches)
    for (const d of disasters) {
      if (d.status !== 'Active' || d.severity !== 'Critical') continue;
      const id = `dis-${d.disaster_id}`;
      if (!seenIdsRef.current.has(id)) {
        seenIdsRef.current.add(id);
        emitSignal({
          id,
          title: `Critical Alert: ${d.disaster_type}`,
          body: `${d.title} reported in ${d.district}${d.state_name ? `, ${d.state_name}` : ''}.`,
          level: 'Red',
          region: d.state_name || 'India',
        });
      }
    }
  }, [alerts, disasters, emitSignal]);

  // Auto-dismiss transient live signal banner after 6.5s
  useEffect(() => {
    if (!bannerSignal) return;
    const t = window.setTimeout(() => setBannerSignal(null), 6500);
    return () => window.clearTimeout(t);
  }, [bannerSignal]);

  const enableNotifications = useCallback(async (): Promise<NotificationPermState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = (await Notification.requestPermission()) as NotificationPermState;
      setPermission(result);
      if (result === 'granted') {
        emitSignal(
          {
            id: `perm-${Date.now()}`,
            title: 'Live Alert Signals Enabled',
            body: 'You will now receive instant mobile and system notifications for nearby critical alerts.',
            level: 'Safe',
            region: 'All India',
          },
          true
        );
      }
      return result;
    } catch {
      return permission;
    }
  }, [emitSignal, permission]);

  const sendTestSignal = useCallback(() => {
    emitSignal(
      {
        id: `test-${Date.now()}`,
        title: 'Odisha Cyclone Watch — Test Signal',
        body: 'Coastal advisory drill: check nearest open shelter route and keep battery-saver mode ready.',
        level: 'Orange',
        region: 'Odisha Coast',
      },
      true
    );
  }, [emitSignal]);

  const markAllRead = useCallback(() => {
    setSignals((prev) => prev.map((s) => ({ ...s, read: true })));
  }, []);

  const clearBanner = useCallback(() => setBannerSignal(null), []);

  const unreadCount = signals.filter((s) => !s.read).length;

  return {
    permission,
    soundEnabled,
    signals,
    bannerSignal,
    unreadCount,
    enableNotifications,
    toggleSound,
    sendTestSignal,
    markAllRead,
    clearBanner,
  };
}
