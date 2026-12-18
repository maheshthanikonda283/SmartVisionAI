import React, { useState, useEffect } from 'react';
import {
  Bell,
  Clock,
  Sparkles,
  Wifi,
  WifiOff,
  Radio,
  AlertTriangle,
  Globe,
  CheckCircle2,
  X,
  RefreshCw,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { ConnectionState, Camera, AlertEvent } from '../../types';
import { api, getBackendBaseUrl, setBackendBaseUrl } from '../../services/api';

interface HeaderProps {
  activeTab: string;
  connectionState: ConnectionState;
  isStale: boolean;
  isDemo: boolean;
  onToggleDemo: () => void;
  cameras: Camera[];
  selectedCamera: string;
  onSelectCamera: (cameraId: string) => void;
  alerts: AlertEvent[];
  onOpenAlerts: () => void;
  onReconnect: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  connectionState,
  isStale,
  isDemo,
  onToggleDemo,
  cameras,
  selectedCamera,
  onSelectCamera,
  alerts,
  onOpenAlerts,
  onReconnect,
}) => {
  const [timeStr, setTimeStr] = useState<string>('');
  const [isNetworkModalOpen, setIsNetworkModalOpen] = useState<boolean>(false);
  const [networkUrl, setNetworkUrl] = useState<string>(() => getBackendBaseUrl());
  const [testResult, setTestResult] = useState<{ ok: boolean; detail: string } | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const handleTestNetwork = async () => {
    setIsTesting(true);
    setTestResult(null);
    const res = await api.testBackendConnection(networkUrl);
    setTestResult(res);
    setIsTesting(false);
  };

  const handleSaveNetwork = (e: React.FormEvent) => {
    e.preventDefault();
    setBackendBaseUrl(networkUrl);
    setIsNetworkModalOpen(false);
  };

  const handleUseBrowserMode = () => {
    setNetworkUrl('');
    setBackendBaseUrl('');
    setTestResult(null);
    setIsNetworkModalOpen(false);
  };

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const getPageTitle = (tab: string) => {
    switch (tab) {
      case 'overview':
        return 'Overview Dashboard';
      case 'live':
        return 'Live Computer Vision & Tracking';
      case 'cameras':
        return 'Camera Management';
      case 'events':
        return 'Detection & Security Events';
      case 'analytics':
        return 'Visual Analytics & Intelligence';
      case 'insights':
        return 'Automated AI Insights';
      case 'settings':
        return 'System & AI Engine Settings';
      default:
        return 'Smart Vision AI';
    }
  };

  const unreadAlertsCount = alerts.filter((a) => a.status === 'active').length;

  return (
    <header className="h-16 bg-[#0e131f]/90 backdrop-blur-md border-b border-slate-800/80 px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Page Title & Status */}
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-lg font-bold text-white tracking-wide flex items-center gap-2">
            {getPageTitle(activeTab)}
            {isDemo && (
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30">
                Demo Mode
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-400 hidden sm:block">
            Real-Time Intelligent Vision & Monitoring Operations
          </p>
        </div>
      </div>

      {/* Header Actions & Controls */}
      <div className="flex items-center gap-3">
        {/* Camera Selector */}
        <div className="relative">
          <select
            value={selectedCamera}
            onChange={(e) => onSelectCamera(e.target.value)}
            className="bg-slate-800/80 border border-slate-700 hover:border-slate-600 text-xs text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
          >
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.source_type.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Demo Mode Toggle Button */}
        <button
          onClick={onToggleDemo}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 border ${
            isDemo
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
              : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:border-slate-600'
          }`}
          title="Switch between Real Webcam/Video Input and Simulated High-Fidelity Demo Stream"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>{isDemo ? 'Demo Mode Active' : 'Switch to Demo'}</span>
        </button>

        {/* Government Jurisdiction Access Badge */}
        <div
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
          title="Authorized Government Command Access: Hyderabad, Telangana, India (TG-ICCC)"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <MapPin className="w-3 h-3 text-emerald-400" />
          <span>GOV ACCESS: HYDERABAD</span>
        </div>

        {/* Network Backend Connection Button */}
        <button
          onClick={() => {
            setNetworkUrl(getBackendBaseUrl());
            setTestResult(null);
            setIsNetworkModalOpen(true);
          }}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
            getBackendBaseUrl()
              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30 hover:bg-blue-500/25'
              : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:border-slate-600'
          }`}
          title="Configure Remote / Local AI Network Backend URL"
        >
          <Globe className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden md:inline">{getBackendBaseUrl() ? 'Network Linked' : 'Network'}</span>
        </button>

        {/* WebSocket Connection Badge */}
        <div
          onClick={connectionState === 'disconnected' ? onReconnect : undefined}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border cursor-default select-none ${
            connectionState === 'connected'
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : connectionState === 'reconnecting'
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse'
              : 'bg-rose-500/10 text-rose-400 border-rose-500/30 cursor-pointer hover:bg-rose-500/20'
          }`}
          title={
            connectionState === 'connected'
              ? 'WebSocket Live: Real-Time Streaming Operational'
              : connectionState === 'reconnecting'
              ? 'Reconnecting WebSocket...'
              : 'WebSocket Disconnected (Click to reconnect)'
          }
        >
          {connectionState === 'connected' && <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />}
          {connectionState === 'reconnecting' && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
          {connectionState === 'disconnected' && <WifiOff className="w-3.5 h-3.5 text-rose-400" />}
          <span className="capitalize">{connectionState}</span>
        </div>

        {/* Stale data warning */}
        {isStale && (
          <span className="hidden md:inline-flex text-[11px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
            Last Known State
          </span>
        )}

        {/* Live Clock */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-400 font-mono bg-slate-800/40 border border-slate-800 px-2.5 py-1 rounded-lg">
          <Clock className="w-3.5 h-3.5 text-blue-400" />
          <span>{timeStr}</span>
        </div>

        {/* Notification Bell */}
        <button
          onClick={onOpenAlerts}
          className="relative p-2 rounded-lg bg-slate-800/60 border border-slate-700/60 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
          title="Security & System Alerts"
        >
          <Bell className="w-4 h-4" />
          {unreadAlertsCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center animate-bounce">
              {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
            </span>
          )}
        </button>

        {/* User Profile Avatar */}
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 border border-blue-400/30 flex items-center justify-center text-xs font-bold text-white shadow-sm">
          SV
        </div>
      </div>

      {/* Network Backend Connection Modal */}
      {isNetworkModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-cyan-400" /> Network AI Backend Connection
              </h4>
              <button
                onClick={() => setIsNetworkModalOpen(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-400 leading-relaxed">
              Connect this dashboard to a running Smart Vision AI Python/YOLOv8 server over your local network or HTTPS tunnel (e.g. <code className="text-cyan-300">http://127.0.0.1:8000</code> or <code className="text-cyan-300">https://your-tunnel.ngrok-free.app</code>), or leave empty to run <strong>Browser AI (COCO-SSD)</strong> directly on your device.
            </p>

            <form onSubmit={handleSaveNetwork} className="space-y-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Backend Server URL</label>
                <input
                  type="url"
                  placeholder="http://127.0.0.1:8000 or https://xxxx.ngrok-free.app"
                  value={networkUrl}
                  onChange={(e) => setNetworkUrl(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              {testResult && (
                <div
                  className={`p-2.5 rounded-lg border flex items-center gap-2 ${
                    testResult.ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{testResult.detail}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleUseBrowserMode}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                >
                  Use Browser AI Only
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestNetwork}
                    disabled={isTesting || !networkUrl.trim()}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-semibold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} /> Test
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                  >
                    Save & Connect
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
