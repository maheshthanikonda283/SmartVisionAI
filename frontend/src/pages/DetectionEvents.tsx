import React, { useState, useEffect } from 'react';
import {
  BellRing,
  Download,
  Eye,
  AlertOctagon,
  RefreshCw,
  Search,
  FileText,
  Trash2,
} from 'lucide-react';
import { AlertEvent, DashboardMetrics } from '../types';
import { api } from '../services/api';
import { SecurityReportModal } from '../components/shared/SecurityReportModal';

interface DetectionEventsProps {
  onRefreshEvents?: () => void;
  fallbackEvents?: AlertEvent[];
  fallbackMetrics?: DashboardMetrics;
}

export const DetectionEvents: React.FC<DetectionEventsProps> = ({
  fallbackEvents = [],
  fallbackMetrics,
}) => {
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedSnapshot, setSelectedSnapshot] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<DashboardMetrics>(
    fallbackMetrics || {
      total_detections: 0,
      active_objects: 0,
      total_events: 0,
      cameras_online: 1,
      total_cameras: 1,
      processing_fps: 30,
      latency_ms: 0,
      system_status: 'running',
      is_demo: false,
      active_camera: 'camera_01',
    }
  );

  // Filters
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    api.getDashboardMetrics().then(setMetrics).catch(() => {
      if (fallbackMetrics) setMetrics(fallbackMetrics);
    });
  }, [fallbackMetrics]);

  const handleClearEvents = async () => {
    if (!confirm('Are you sure you want to permanently clear all security event logs?')) return;
    try {
      await api.clearEvents();
      setEvents([]);
    } catch {
      setEvents([]);
    }
  };

  const loadEvents = async () => {
    setIsLoading(true);
    try {
      const data = await api.getEvents({
        severity: severityFilter !== 'all' ? severityFilter : undefined,
        event_type: eventTypeFilter !== 'all' ? eventTypeFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setEvents(data);
    } catch {
      setEvents(fallbackEvents);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [severityFilter, eventTypeFilter, statusFilter]);

  const handleUpdateStatus = async (id: string, newStatus: 'acknowledged' | 'resolved') => {
    try {
      const updated = await api.updateEventStatus(id, newStatus);
      setEvents((prev) => prev.map((ev) => (ev.id === id ? updated : ev)));
    } catch {
      setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, status: newStatus } : ev)));
    }
  };

  const filteredEvents = events.filter((ev) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      ev.id.toLowerCase().includes(q) ||
      ev.description.toLowerCase().includes(q) ||
      ev.camera_id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[#111726] border border-slate-800 rounded-2xl p-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
            <BellRing className="w-5 h-5 text-amber-400" /> Detection Events Audit Log
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Permanent event database of perimeter rule breaches, loitering incidents, and crowd surges.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsReportModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/25"
          >
            <FileText className="w-4 h-4" /> Executive Audit Report
          </button>
          <button
            onClick={loadEvents}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Refresh Events"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <a
            href={api.exportCsvUrl()}
            download="smart_vision_events.csv"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-lg shadow-blue-600/25"
          >
            <Download className="w-4 h-4" /> Export CSV Log
          </a>
          <button
            onClick={handleClearEvents}
            className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-slate-700 transition-colors"
            title="Clear all recorded events"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#111726] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search event ID, camera..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Severity */}
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>

          {/* Event Type */}
          <select
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">All Event Types</option>
            <option value="restricted_zone_entry">Restricted Zone Entry</option>
            <option value="loitering">Loitering Violation</option>
            <option value="crowd_threshold">Crowd Threshold</option>
            <option value="camera_disconnected">Sensor Disconnect</option>
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <span className="text-slate-400 font-mono text-[11px]">
          {filteredEvents.length} events matching
        </span>
      </div>

      {/* Events Table */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 font-semibold">
              <th className="pb-3 px-3">Evidence</th>
              <th className="pb-3 px-3">Event ID</th>
              <th className="pb-3 px-3">Category</th>
              <th className="pb-3 px-3">Severity</th>
              <th className="pb-3 px-3">Sensor</th>
              <th className="pb-3 px-3">Target Details</th>
              <th className="pb-3 px-3">Timestamp (UTC)</th>
              <th className="pb-3 px-3">Status</th>
              <th className="pb-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {filteredEvents.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500 font-sans">
                  No detection events recorded for the selected filters.
                </td>
              </tr>
            ) : (
              filteredEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-800/30 transition-colors">
                  {/* Thumbnail */}
                  <td className="py-3 px-3">
                    {ev.snapshot_path ? (
                      <div
                        onClick={() => setSelectedSnapshot(ev.snapshot_path!)}
                        className="w-12 h-9 rounded-lg overflow-hidden bg-black border border-slate-700 cursor-pointer hover:border-blue-400 transition-colors shrink-0"
                        title="Click to view full evidence snapshot"
                      >
                        <img
                          src={ev.snapshot_path}
                          alt="Snapshot"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-slate-600 font-sans">
                        N/A
                      </div>
                    )}
                  </td>

                  {/* ID */}
                  <td className="py-3 px-3 font-bold text-white">{ev.id}</td>

                  {/* Category */}
                  <td className="py-3 px-3 font-sans font-semibold text-slate-200">
                    {ev.event_type.replace(/_/g, ' ').toUpperCase()}
                  </td>

                  {/* Severity */}
                  <td className="py-3 px-3 font-sans">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        ev.severity === 'critical'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : ev.severity === 'warning'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      }`}
                    >
                      {ev.severity}
                    </span>
                  </td>

                  {/* Camera */}
                  <td className="py-3 px-3 text-slate-300">{ev.camera_id}</td>

                  {/* Target Details */}
                  <td className="py-3 px-3 font-sans text-slate-300">
                    {ev.object_id ? (
                      <span>
                        Target #{ev.object_id} ({ev.object_class || 'object'})
                      </span>
                    ) : (
                      <span className="text-slate-500">{ev.description}</span>
                    )}
                  </td>

                  {/* Timestamp */}
                  <td className="py-3 px-3 text-slate-400">
                    {new Date(ev.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: false,
                    })}
                  </td>

                  {/* Status */}
                  <td className="py-3 px-3 font-sans">
                    <span
                      className={`capitalize text-xs font-semibold ${
                        ev.status === 'active'
                          ? 'text-rose-400'
                          : ev.status === 'acknowledged'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {ev.status}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-3 text-right font-sans">
                    <div className="flex items-center justify-end gap-1.5">
                      {ev.snapshot_path && (
                        <button
                          onClick={() => setSelectedSnapshot(ev.snapshot_path!)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700"
                          title="View Snapshot"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {ev.status === 'active' && (
                        <button
                          onClick={() => handleUpdateStatus(ev.id, 'acknowledged')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                        >
                          Ack
                        </button>
                      )}
                      {ev.status !== 'resolved' && (
                        <button
                          onClick={() => handleUpdateStatus(ev.id, 'resolved')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Snapshot Modal */}
      {selectedSnapshot && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <AlertOctagon className="w-5 h-5 text-rose-500" /> Evidence Snapshot
              </h4>
              <button
                onClick={() => setSelectedSnapshot(null)}
                className="text-slate-400 hover:text-white text-xs px-2.5 py-1 rounded bg-slate-800"
              >
                Close
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-black">
              <img
                src={selectedSnapshot}
                alt="Event Evidence"
                className="w-full max-h-[500px] object-contain"
              />
            </div>
            <p className="text-xs text-slate-400">
              High-resolution frame capture recorded by Smart Vision AI Engine with forensic watermark.
            </p>
          </div>
        </div>
      )}

      {/* Executive Security Report Modal */}
      <SecurityReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        metrics={metrics}
        events={events}
      />
    </div>
  );
};
