import React, { useState, useEffect } from 'react';
import {
  Bell,
  Clock,
  Sparkles,
  WifiOff,
  Radio,
  AlertTriangle,
  ShieldCheck,
  MapPin,
  Navigation,
  X,
  ExternalLink,
} from 'lucide-react';
import { ConnectionState, Camera, AlertEvent } from '../../types';
import { LiveLocationState, formatCoords } from '../../hooks/useLiveLocation';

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
  liveLocation: LiveLocationState;
  onStartLocation: () => void;
  onStopLocation: () => void;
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
  liveLocation,
  onStartLocation,
  onStopLocation,
}) => {
  const [timeStr, setTimeStr] = useState<string>('');
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);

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

        {/* Live GPS Location Button */}
        <button
          onClick={() => {
            if (liveLocation.status === 'idle') {
              onStartLocation();
            }
            setIsLocationModalOpen(true);
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            liveLocation.status === 'active'
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
              : liveLocation.status === 'locating'
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 animate-pulse'
              : liveLocation.status === 'denied' || liveLocation.status === 'unavailable'
              ? 'bg-rose-500/10 text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
              : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:border-slate-600'
          }`}
          title="Live GPS Location Telemetry"
        >
          <Navigation className={`w-3.5 h-3.5 ${liveLocation.status === 'active' ? 'text-emerald-400' : 'text-cyan-400'}`} />
          <span className="hidden md:inline font-mono">
            {liveLocation.status === 'active'
              ? formatCoords(liveLocation.latitude, liveLocation.longitude)
              : liveLocation.status === 'locating'
              ? 'Locating...'
              : 'Live Location'}
          </span>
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

      {/* Live Location Telemetry Modal */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Navigation className="w-4 h-4 text-emerald-400" /> Live GPS Location Telemetry
              </h4>
              <button
                onClick={() => setIsLocationModalOpen(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Status:</span>
                <span
                  className={`font-bold uppercase ${
                    liveLocation.status === 'active'
                      ? 'text-emerald-400'
                      : liveLocation.status === 'locating'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {liveLocation.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Coordinates:</span>
                <span className="text-white font-semibold">
                  {formatCoords(liveLocation.latitude, liveLocation.longitude)}
                </span>
              </div>
              {liveLocation.accuracy !== null && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">GPS Accuracy:</span>
                  <span className="text-cyan-300">±{liveLocation.accuracy} m</span>
                </div>
              )}
              {liveLocation.updatedAt && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-sans">Last Fix:</span>
                  <span className="text-slate-300">{liveLocation.updatedAt}</span>
                </div>
              )}
            </div>

            {liveLocation.error && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">
                {liveLocation.error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {liveLocation.latitude !== null && liveLocation.longitude !== null ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${liveLocation.latitude}&mlon=${liveLocation.longitude}#map=16/${liveLocation.latitude}/${liveLocation.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> View on Map
                </a>
              ) : (
                <span className="text-slate-500">Allow browser location permission to stream GPS.</span>
              )}

              <div className="flex items-center gap-2">
                {liveLocation.status === 'active' || liveLocation.status === 'locating' ? (
                  <button
                    onClick={onStopLocation}
                    className="px-3 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 font-semibold"
                  >
                    Stop GPS
                  </button>
                ) : (
                  <button
                    onClick={onStartLocation}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    Enable Live GPS
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
