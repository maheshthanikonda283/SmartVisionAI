import React from 'react';
import {
  Activity,
  Box,
  AlertTriangle,
  Camera as CameraIcon,
  Zap,
  CheckCircle2,
  TrendingUp,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { DashboardMetrics, AnalyticsSummary, AlertEvent } from '../types';

interface OverviewProps {
  metrics: DashboardMetrics;
  analytics: AnalyticsSummary | null;
  alerts: AlertEvent[];
  onNavigateToLive: () => void;
  onNavigateToEvents: () => void;
}

const SEVERITY_COLORS: { [key: string]: string } = {
  critical: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

export const Overview: React.FC<OverviewProps> = ({
  metrics,
  analytics,
  alerts,
  onNavigateToLive,
  onNavigateToEvents,
}) => {
  // Safe defaults if analytics points not populated yet
  const timelineData = analytics?.timeline?.length
    ? analytics.timeline
    : [
        { timestamp: '00:00', detections: 2, fps: 29.5 },
        { timestamp: '00:05', detections: 4, fps: 30.1 },
        { timestamp: '00:10', detections: 3, fps: 28.8 },
        { timestamp: '00:15', detections: 6, fps: 29.9 },
        { timestamp: '00:20', detections: 5, fps: 30.0 },
      ];

  const categoryData = analytics?.category_distribution?.length
    ? analytics.category_distribution
    : [
        { name: 'Person', count: 12 },
        { name: 'Car', count: 8 },
        { name: 'Bicycle', count: 3 },
        { name: 'Truck', count: 2 },
      ];

  const severityData = analytics?.events_severity?.length
    ? analytics.events_severity
    : [
        { name: 'Critical', value: 2, color: '#ef4444' },
        { name: 'Warning', value: 5, color: '#f59e0b' },
        { name: 'Info', value: 8, color: '#3b82f6' },
      ];

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-blue-950/40 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-semibold tracking-wider uppercase text-emerald-400">
              AI Vision Engine Operational
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-white mt-1">Smart Surveillance Dashboard</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Live edge computer vision monitoring with YOLO object detection, ByteTrack spatial tracking,
            rule-based perimeter containment, and real-time telemetry.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onNavigateToLive}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs tracking-wide shadow-lg shadow-blue-600/25 flex items-center gap-2 transition-all"
          >
            <Activity className="w-4 h-4" />
            Launch Live Vision
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Total Detections */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Detections</span>
            <Box className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">
              {metrics.total_detections.toLocaleString()}
            </span>
          </div>
          <span className="text-[11px] text-blue-400/90 flex items-center gap-1 mt-1">
            <TrendingUp className="w-3 h-3" /> Cumulative session
          </span>
        </div>

        {/* Active Objects */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Tracks</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-400 font-mono">
              {metrics.active_objects}
            </span>
            <span className="text-xs text-slate-400">tracked</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Live in frame</span>
        </div>

        {/* Events */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Security Events</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-400 font-mono">
              {metrics.total_events}
            </span>
            <span className="text-xs text-slate-400">logged</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Rule infractions</span>
        </div>

        {/* Cameras Online */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Cameras Online</span>
            <CameraIcon className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">
              {metrics.cameras_online} / {metrics.total_cameras}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Sensors connected</span>
        </div>

        {/* Processing FPS */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Inference Speed</span>
            <Zap className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-cyan-400 font-mono">
              {metrics.processing_fps.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">FPS</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {metrics.latency_ms > 0 ? `${metrics.latency_ms}ms latency` : 'Real-time'}
          </span>
        </div>

        {/* System Status */}
        <div className="bg-[#111726] border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Engine State</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span
              className={`text-lg font-bold capitalize font-mono ${
                metrics.system_status === 'running' ? 'text-emerald-400' : 'text-slate-300'
              }`}
            >
              {metrics.system_status}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {metrics.is_demo ? 'Mode: Synthetic Demo' : 'Mode: Hardware Live'}
          </span>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Detection Activity Timeline */}
        <div className="lg:col-span-2 bg-[#111726] border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">Detection Activity Timeline</h3>
              <p className="text-xs text-slate-400">Real-time object detections and frame rates</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-blue-400">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Detections
              </span>
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> FPS
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData}>
                <defs>
                  <linearGradient id="colorDetections" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="timestamp" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="detections" stroke="#3b82f6" strokeWidth={2} fill="url(#colorDetections)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Object Category Distribution */}
        <div className="bg-[#111726] border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">Class Breakdown</h3>
              <p className="text-xs text-slate-400">Detected target categories</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical">
                <XAxis type="number" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis dataKey="name" type="category" stroke="#475569" fontSize={11} tickLine={false} width={65} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Row: Recent Alerts + Severity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Alerts Feed */}
        <div className="lg:col-span-2 bg-[#111726] border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">Recent Security Alerts</h3>
              <p className="text-xs text-slate-400">Perimeter infractions and anomalies</p>
            </div>
            <button
              onClick={onNavigateToEvents}
              className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {alerts.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                No alerts logged yet. Perimeter secure.
              </div>
            ) : (
              alerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        alert.severity === 'critical'
                          ? 'bg-rose-500 animate-ping'
                          : alert.severity === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-blue-400'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                          {alert.event_type.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded ${
                            alert.severity === 'critical'
                              ? 'bg-rose-500/20 text-rose-400'
                              : alert.severity === 'warning'
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-blue-500/20 text-blue-400'
                          }`}
                        >
                          {alert.severity}
                        </span>
                      </div>
                      <p className="text-slate-400 text-xs mt-0.5">{alert.description}</p>
                    </div>
                  </div>

                  <div className="text-right text-[11px] text-slate-500 shrink-0 font-mono">
                    {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Severity Distribution Donut */}
        <div className="bg-[#111726] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">Event Severity Distribution</h3>
            <p className="text-xs text-slate-400">Classified danger levels</p>
          </div>
          <div className="h-48 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || '#3b82f6'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-around text-xs text-slate-300 pt-2 border-t border-slate-800/80">
            {severityData.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.name}: {s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
