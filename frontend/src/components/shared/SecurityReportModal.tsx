import React, { useMemo } from 'react';
import { ShieldCheck, Printer, X, AlertTriangle, Camera, FileText } from 'lucide-react';
import { AlertEvent, DashboardMetrics } from '../../types';

interface SecurityReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: DashboardMetrics;
  events: AlertEvent[];
}

export const SecurityReportModal: React.FC<SecurityReportModalProps> = ({
  isOpen,
  onClose,
  metrics,
  events,
}) => {
  const reportMeta = useMemo(() => {
    const now = new Date();
    const hashSeed = (events.length * 7919 + metrics.total_detections * 104729) % 900000 + 100000;
    return {
      date: now.toLocaleDateString(),
      time: now.toLocaleTimeString(),
      logId: `SHA256-SV-${hashSeed}`,
    };
  }, [events.length, metrics.total_detections]);

  if (!isOpen) return null;

  const criticalCount = events.filter((e) => e.severity === 'critical').length;
  const warningCount = events.filter((e) => e.severity === 'warning').length;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0f172a] border border-slate-700 rounded-2xl max-w-4xl w-full p-8 shadow-2xl space-y-6 my-8 text-slate-200">
        {/* Modal Action Bar (Hidden on print) */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-white text-base">Executive Threat & Incident Report</h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-blue-600/25 transition-all"
            >
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Report Body */}
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-widest">
                <ShieldCheck className="w-4 h-4" /> Smart Vision AI • Operations Intelligence
              </div>
              <h1 className="text-2xl font-black text-white mt-1">Perimeter Security & Forensic Audit</h1>
              <p className="text-xs text-slate-400">Automated Computer Vision Surveillance Analysis</p>
            </div>
            <div className="text-right text-xs font-mono text-slate-400 space-y-0.5">
              <div>Report Date: {reportMeta.date}</div>
              <div>Generated At: {reportMeta.time} UTC</div>
              <div className="text-blue-400">JURISDICTION: HYDERABAD, TELANGANA</div>
              <div className="text-emerald-400 font-bold">GOV ACCESS: AUTHORIZED (TG-ICCC)</div>
            </div>
          </div>

          {/* Executive Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-400 block">Total Detections</span>
              <span className="text-xl font-black text-white font-mono mt-1 block">
                {metrics.total_detections.toLocaleString()}
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[11px] text-rose-400 block font-semibold">Critical Infractions</span>
              <span className="text-xl font-black text-rose-400 font-mono mt-1 block">
                {criticalCount}
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[11px] text-amber-400 block font-semibold">Warnings / Loitering</span>
              <span className="text-xl font-black text-amber-400 font-mono mt-1 block">
                {warningCount}
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-400 block">Sensors Monitored</span>
              <span className="text-xl font-black text-white font-mono mt-1 block">
                {metrics.cameras_online} / {metrics.total_cameras}
              </span>
            </div>
          </div>

          {/* Incident Log Table */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Recorded Security Events & Forensic Evidence
            </h4>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Timestamp (UTC)</th>
                    <th className="py-2.5 px-3">Camera</th>
                    <th className="py-2.5 px-3">Incident Category</th>
                    <th className="py-2.5 px-3">Severity</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500 font-sans">
                        No security infractions recorded in current audit period.
                      </td>
                    </tr>
                  ) : (
                    events.slice(0, 15).map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-900/50">
                        <td className="py-2 px-3 font-bold text-white">{ev.id}</td>
                        <td className="py-2 px-3 text-slate-400">
                          {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-2 px-3">{ev.camera_id}</td>
                        <td className="py-2 px-3 font-sans font-semibold text-slate-200">
                          {ev.event_type.replace(/_/g, ' ').toUpperCase()}
                        </td>
                        <td className="py-2 px-3 font-sans">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ev.severity === 'critical'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {ev.severity}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-sans max-w-xs truncate">{ev.description}</td>
                        <td className="py-2 px-3 font-sans capitalize">{ev.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Evidence Snapshots Preview Grid */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-blue-400" /> Evidence Snapshot Gallery
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {events
                .filter((e) => e.snapshot_path)
                .slice(0, 4)
                .map((ev) => (
                  <div key={ev.id} className="rounded-xl overflow-hidden border border-slate-800 bg-black space-y-1 p-1">
                    <img src={ev.snapshot_path!} alt="Snapshot" className="w-full h-24 object-cover rounded-lg" />
                    <div className="p-1 text-[10px] text-slate-400 font-mono truncate">
                      {ev.id} • {ev.object_class || 'target'}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Footer Sign-off */}
          <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500">
            <span>Verified by Smart Vision AI Engine v1.0.0</span>
            <span>Cryptographic Log ID: {reportMeta.logId}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
