import React, { useState, useEffect } from 'react';
import { ShieldAlert, AlertTriangle, X, Eye, ExternalLink } from 'lucide-react';
import { AlertEvent } from '../../types';

interface NotificationToastProps {
  alerts: AlertEvent[];
  onViewEvent?: (alert: AlertEvent) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({ alerts, onViewEvent }) => {
  const [activeToast, setActiveToast] = useState<AlertEvent | null>(null);
  const [lastAlertId, setLastAlertId] = useState<string | null>(null);

  useEffect(() => {
    if (alerts.length > 0) {
      const latest = alerts[0];
      if (latest && latest.id !== lastAlertId) {
        setLastAlertId(latest.id);
        setActiveToast(latest);

        const timer = setTimeout(() => {
          setActiveToast(null);
        }, 6000);

        return () => clearTimeout(timer);
      }
    }
  }, [alerts, lastAlertId]);

  if (!activeToast) return null;

  const isCritical = activeToast.severity === 'critical';

  return (
    <div className="fixed top-20 right-6 z-50 max-w-sm w-full animate-in slide-in-from-top-4 duration-300">
      <div
        className={`bg-slate-900/95 backdrop-blur-md border rounded-2xl p-4 shadow-2xl space-y-3 ${
          isCritical
            ? 'border-rose-500/50 shadow-rose-500/10'
            : 'border-amber-500/50 shadow-amber-500/10'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                isCritical ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {isCritical ? <ShieldAlert className="w-5 h-5 animate-pulse" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-xs uppercase tracking-wide">
                  {activeToast.event_type.replace(/_/g, ' ')}
                </span>
                <span
                  className={`text-[9px] uppercase font-bold px-1.5 py-0.2 rounded ${
                    isCritical ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                  }`}
                >
                  {activeToast.severity}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Sensor: {activeToast.camera_id} •{' '}
                {new Date(activeToast.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>

          <button
            onClick={() => setActiveToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">{activeToast.description}</p>

        {activeToast.snapshot_path && (
          <div className="w-full h-24 rounded-lg overflow-hidden bg-black border border-slate-800">
            <img src={activeToast.snapshot_path} alt="Evidence" className="w-full h-full object-cover" />
          </div>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-xs">
          <span className="text-[10px] text-slate-500">Live Alert Stream</span>
          {onViewEvent && (
            <button
              onClick={() => {
                onViewEvent(activeToast);
                setActiveToast(null);
              }}
              className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" /> Inspect Incident
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
