import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Radio,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LiveAlertSignal, NotificationPermState } from '../hooks/useSystemAlerts.ts';

interface AlertSignalsDrawerProps {
  open: boolean;
  onClose: () => void;
  oledMode: boolean;
  permission: NotificationPermState;
  soundEnabled: boolean;
  signals: LiveAlertSignal[];
  onEnableNotifications: () => void;
  onToggleSound: () => void;
  onSendTestSignal: () => void;
  onFocusRegion: (regionName: string) => void;
}

const CIVIC_SPRING = { type: 'spring' as const, stiffness: 260, damping: 28 };

export default function AlertSignalsDrawer({
  open,
  onClose,
  oledMode,
  permission,
  soundEnabled,
  signals,
  onEnableNotifications,
  onToggleSound,
  onSendTestSignal,
  onFocusRegion,
}: AlertSignalsDrawerProps) {
  const surface = oledMode
    ? 'border-[#1E1E22] bg-[#0B0B0D] text-[#F5F5F7]'
    : 'border-[#E5E7EB] bg-white text-[#0F172A] civic-shadow-lg';
  const well = oledMode
    ? 'border-[#1E1E22] bg-black'
    : 'border-[#E5E7EB] bg-[#F4F6F8]';
  const muted = oledMode ? 'text-[#8E8E93]' : 'text-[#475569]';
  const divider = oledMode ? 'border-[#1E1E22]' : 'border-[#E5E7EB]';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={`fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-start sm:justify-end sm:p-5 ${
            oledMode ? 'bg-black/80' : 'bg-slate-900/35 backdrop-blur-sm'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Live alert signals"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: 28, y: 18, opacity: 0, scale: 0.985 }}
            animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            exit={{ x: 24, y: 12, opacity: 0, scale: 0.985 }}
            transition={CIVIC_SPRING}
            onClick={(e) => e.stopPropagation()}
            className={`flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border sm:mt-16 sm:rounded-3xl ${surface}`}
          >
            <div
              className="h-1 shrink-0 bg-gradient-to-r from-[#DC2626] via-[#F59E0B] to-[#0F766E]"
              aria-hidden="true"
            />

            <div className={`flex items-center justify-between gap-2 border-b px-5 py-4 ${divider}`}>
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full ${
                    oledMode ? 'bg-[#EA580C]/20 text-orange-400' : 'bg-[#FFF7ED] text-[#EA580C]'
                  }`}
                >
                  <BellRing className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold tracking-tight">Live Alert Signals</h2>
                  <p className={`text-[11px] ${muted}`}>
                    Mobile &amp; system emergency notifications
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  oledMode
                    ? 'border-[#1E1E22] text-[#8E8E93] hover:text-white'
                    : 'border-[#E5E7EB] text-[#475569] hover:bg-[#F4F6F8] hover:text-[#0F172A]'
                }`}
                aria-label="Close alerts drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Notification Controls */}
            <div className={`border-b p-4 ${divider} ${well}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {permission === 'granted' ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      oledMode
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : 'bg-[#E6F4F1] text-[#065F46]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    System Alerts Active
                  </span>
                ) : permission === 'denied' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-[#DC2626]">
                    Blocked in Browser Settings
                  </span>
                ) : permission === 'unsupported' ? (
                  <span className={`text-xs font-medium ${muted}`}>
                    In-app alert signals active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onEnableNotifications}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                      oledMode
                        ? 'bg-[#10B981] text-black hover:bg-emerald-400'
                        : 'bg-[#0F766E] hover:bg-[#0D625C]'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Enable Device Alerts
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleSound}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                      soundEnabled
                        ? oledMode
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                          : 'border-[#0F766E] bg-[#E6F4F1] text-[#0F766E]'
                        : oledMode
                          ? 'border-[#1E1E22] bg-[#0B0B0D] text-[#8E8E93]'
                          : 'border-[#E5E7EB] bg-white text-[#64748B]'
                    }`}
                    title={soundEnabled ? 'Mute alert chime' : 'Enable subtle alert chime'}
                    aria-label={soundEnabled ? 'Mute alert chime' : 'Enable subtle alert chime'}
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onSendTestSignal}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                      oledMode
                        ? 'border-[#1E1E22] bg-[#0B0B0D] text-[#F5F5F7] hover:border-[#F59E0B]'
                        : 'border-[#E5E7EB] bg-white text-[#0F172A] hover:border-[#EA580C] hover:text-[#EA580C]'
                    }`}
                  >
                    <Radio className="h-3 w-3 text-[#EA580C]" />
                    Test Signal
                  </button>
                </div>
              </div>
            </div>

            {/* Signal Feed */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {signals.length === 0 ? (
                <div className={`rounded-2xl border p-6 text-center text-xs ${well} ${muted}`}>
                  No active emergency signals right now. We will notify you here immediately when an
                  advisory is issued.
                </div>
              ) : (
                signals.map((sig) => {
                  const badgeCls =
                    sig.level === 'Red'
                      ? oledMode
                        ? 'bg-[#DC2626]/20 text-red-400'
                        : 'bg-red-50 text-[#DC2626]'
                      : sig.level === 'Orange'
                        ? oledMode
                          ? 'bg-[#EA580C]/20 text-orange-300'
                          : 'bg-[#FFF7ED] text-[#C2410C]'
                        : sig.level === 'Safe'
                          ? oledMode
                            ? 'bg-[#10B981]/20 text-[#10B981]'
                            : 'bg-[#E6F4F1] text-[#065F46]'
                          : oledMode
                            ? 'bg-[#F59E0B]/20 text-amber-300'
                            : 'bg-amber-50 text-amber-800';
                  return (
                    <button
                      key={sig.id}
                      type="button"
                      onClick={() => {
                        onFocusRegion(sig.region);
                        onClose();
                      }}
                      className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                        oledMode
                          ? 'border-[#1E1E22] bg-black hover:border-[#10B981]'
                          : 'border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#0F766E]/50 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          {sig.level === 'Safe' ? 'System' : sig.level}
                        </span>
                        <span className={`font-mono text-[10px] ${muted}`}>{sig.timestamp}</span>
                      </div>
                      <div className="mt-2 text-xs font-bold">{sig.title}</div>
                      <div className={`mt-1 text-[11px] leading-relaxed ${muted}`}>{sig.body}</div>
                      <div className={`mt-1.5 text-[10px] font-semibold ${oledMode ? 'text-[#10B981]' : 'text-[#0F766E]'}`}>
                        {sig.region} →
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
