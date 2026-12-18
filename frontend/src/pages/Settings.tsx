import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Sliders,
  Cpu,
  Bell,
  Lock,
  Save,
  CheckCircle2,
  Trash2,
  Globe,
  Send,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { SystemSettings } from '../types';
import { api } from '../services/api';

export const Settings: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettings>({
    confidence_threshold: 0.45,
    model_name: 'yolov8n.pt',
    enabled_classes: 'person,car,bicycle,motorcycle,bus,truck,dog,cat',
    tracking_enabled: true,
    frame_skipping: 0,
    fps_limit: 30,
    loitering_threshold_sec: 15,
    crowd_threshold: 8,
    alert_sound: true,
    alert_notifications: true,
    snapshot_retention_days: 7,
    local_processing_only: true,
    webhook_url: '',
    government_access_enabled: true,
    jurisdiction_location: 'Hyderabad, Telangana, India',
    authority_agency: 'Hyderabad City Police / TG-ICCC Command',
  });

  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    api.getSettings().then((data) => {
      if (data) setSettings(data);
    }).catch(console.error);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (err: any) {
      alert(`Failed to save settings: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const [testingWebhook, setTestingWebhook] = useState<boolean>(false);
  const [webhookMessage, setWebhookMessage] = useState<string | null>(null);

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    setWebhookMessage(null);
    try {
      const res = await api.testWebhook();
      setWebhookMessage(res.message);
    } catch (err: any) {
      setWebhookMessage(err.message);
    } finally {
      setTestingWebhook(false);
      setTimeout(() => setWebhookMessage(null), 4000);
    }
  };

  const handleClassToggle = (cls: string) => {
    const list = settings.enabled_classes.split(',').map((c) => c.trim().toLowerCase());
    const exists = list.includes(cls.toLowerCase());
    const updated = exists ? list.filter((c) => c !== cls.toLowerCase()) : [...list, cls.toLowerCase()];
    setSettings({ ...settings, enabled_classes: updated.join(',') });
  };

  const activeClasses = settings.enabled_classes.split(',').map((c) => c.trim().toLowerCase());
  const allAvailableClasses = ['person', 'car', 'bicycle', 'motorcycle', 'bus', 'truck', 'dog', 'cat'];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-blue-400" /> Platform & Engine Configuration
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Tune neural network thresholds, spatial tracking parameters, alert rules, and data retention.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-lg shadow-blue-600/25 disabled:opacity-50"
        >
          {isSaved ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          {isSaved ? 'Settings Saved' : isSaving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        {/* Detection & AI Model Settings */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Sliders className="w-4 h-4 text-blue-400" /> Neural Detection & Model
          </div>

          {/* Model selection */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">Active AI Model</label>
            <select
              value={settings.model_name}
              onChange={(e) => setSettings({ ...settings, model_name: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="yolov8n.pt">YOLOv8 Nano (Pretrained COCO - Lightweight Edge Optimized)</option>
              <option value="yolov8s.pt">YOLOv8 Small (Higher Precision Balanced)</option>
              <option value="yolov8m.pt">YOLOv8 Medium (Max Accuracy Server-Grade)</option>
            </select>
          </div>

          {/* Confidence Slider */}
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400 font-semibold">Confidence Threshold</span>
              <span className="text-blue-400 font-mono font-bold">
                {(settings.confidence_threshold * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0.10"
              max="0.95"
              step="0.05"
              value={settings.confidence_threshold}
              onChange={(e) =>
                setSettings({ ...settings, confidence_threshold: parseFloat(e.target.value) })
              }
              className="w-full accent-blue-500"
            />
            <span className="text-[11px] text-slate-500 block">
              Detections with confidence below this threshold are discarded.
            </span>
          </div>

          {/* Target Classes Filter */}
          <div className="space-y-2">
            <label className="block text-slate-400 font-semibold">Target Detection Classes</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {allAvailableClasses.map((cls) => {
                const isChecked = activeClasses.includes(cls);
                return (
                  <button
                    type="button"
                    key={cls}
                    onClick={() => handleClassToggle(cls)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold uppercase tracking-wide transition-all ${
                      isChecked
                        ? 'bg-blue-600/20 text-blue-300 border-blue-500/40 shadow-sm'
                        : 'bg-slate-900 text-slate-500 border-slate-800'
                    }`}
                  >
                    {cls}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tracking toggle */}
          <div className="flex items-center justify-between pt-2">
            <div>
              <span className="text-slate-300 font-semibold block">ByteTrack Object Tracking</span>
              <span className="text-[11px] text-slate-500">
                Maintains continuous trajectory trails and persistent IDs.
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.tracking_enabled}
              onChange={(e) => setSettings({ ...settings, tracking_enabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* Performance & Execution Settings */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Cpu className="w-4 h-4 text-cyan-400" /> Performance & Engine Throughput
          </div>

          {/* FPS Limit */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">Frame Rate Limit (FPS)</label>
            <select
              value={settings.fps_limit}
              onChange={(e) => setSettings({ ...settings, fps_limit: parseInt(e.target.value) })}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="15">15 FPS (Power Saver / Lower Laptop Heat)</option>
              <option value="30">30 FPS (Standard Real-Time Video - Recommended)</option>
              <option value="60">60 FPS (Ultra-High Speed Surveillance)</option>
            </select>
          </div>

          {/* Frame Skipping */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">Frame Skipping Interval</label>
            <select
              value={settings.frame_skipping}
              onChange={(e) => setSettings({ ...settings, frame_skipping: parseInt(e.target.value) })}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="0">Process Every Frame (0 Skipping)</option>
              <option value="1">Skip 1 Frame (50% Compute Reduction)</option>
              <option value="2">Skip 2 Frames (66% Compute Reduction)</option>
            </select>
          </div>

          {/* Alert Thresholds */}
          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">
              Loitering Dwell Time Threshold (seconds)
            </label>
            <input
              type="number"
              min="5"
              max="120"
              value={settings.loitering_threshold_sec}
              onChange={(e) =>
                setSettings({ ...settings, loitering_threshold_sec: parseInt(e.target.value) || 15 })
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">
              Crowd Density Surge Threshold (headcount)
            </label>
            <input
              type="number"
              min="2"
              max="50"
              value={settings.crowd_threshold}
              onChange={(e) =>
                setSettings({ ...settings, crowd_threshold: parseInt(e.target.value) || 8 })
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>
        </div>

        {/* Security & Alerts Settings */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Bell className="w-4 h-4 text-amber-400" /> Alerts & Incident Rules
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-slate-300 font-semibold block">Alert Audio Chime</span>
              <span className="text-[11px] text-slate-500">Play tone on perimeter infractions</span>
            </div>
            <input
              type="checkbox"
              checked={settings.alert_sound}
              onChange={(e) => setSettings({ ...settings, alert_sound: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-slate-300 font-semibold block">Browser Push Notifications</span>
              <span className="text-[11px] text-slate-500">Display desktop alert banners</span>
            </div>
            <input
              type="checkbox"
              checked={settings.alert_notifications}
              onChange={(e) => setSettings({ ...settings, alert_notifications: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* Privacy & Retention */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Lock className="w-4 h-4 text-rose-400" /> Privacy & Evidence Storage
          </div>

          <div className="space-y-1.5">
            <label className="block text-slate-400 font-semibold">Snapshot Retention (Days)</label>
            <input
              type="number"
              min="1"
              max="90"
              value={settings.snapshot_retention_days}
              onChange={(e) =>
                setSettings({ ...settings, snapshot_retention_days: parseInt(e.target.value) || 7 })
              }
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-slate-300 font-semibold block">Local Edge Processing Only</span>
              <span className="text-[11px] text-slate-500">
                Never transmit video frames or snapshots to external third-party cloud.
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.local_processing_only}
              onChange={(e) =>
                setSettings({ ...settings, local_processing_only: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* Government Access & Jurisdiction Authorization */}
        <div className="bg-[#111726] border border-emerald-500/30 rounded-2xl p-6 space-y-4 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Government Access &amp; Jurisdiction Authorization
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                settings.government_access_enabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {settings.government_access_enabled ? 'GOV ACCESS GRANTED' : 'GOV ACCESS RESTRICTED'} — {settings.jurisdiction_location || 'Hyderabad, Telangana, India'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-slate-400 font-semibold">Authorized Jurisdiction Location</label>
              <input
                type="text"
                value={settings.jurisdiction_location || ''}
                onChange={(e) => setSettings({ ...settings, jurisdiction_location: e.target.value })}
                placeholder="Hyderabad, Telangana, India"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-slate-400 font-semibold">Authorized Government Command Agency</label>
              <input
                type="text"
                value={settings.authority_agency || ''}
                onChange={(e) => setSettings({ ...settings, authority_agency: e.target.value })}
                placeholder="Hyderabad City Police / TG-ICCC Command"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <span className="text-slate-300 font-semibold block">Enable Authorized Government Command Access</span>
              <span className="text-[11px] text-slate-500">
                Permits designated municipal &amp; law-enforcement authorities in {settings.jurisdiction_location || 'Hyderabad'} to access live telemetry, forensic snapshots, and audit logs.
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.government_access_enabled ?? true}
              onChange={(e) =>
                setSettings({ ...settings, government_access_enabled: e.target.checked })
              }
              className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
            />
          </div>
        </div>

        {/* External Webhook Alert Integrations */}
        <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Globe className="w-4 h-4 text-cyan-400" /> External Security Webhook Integrations
            </div>
            {webhookMessage && (
              <span className="text-xs font-mono text-cyan-300 bg-cyan-950/60 px-3 py-1 rounded-lg border border-cyan-800/60">
                {webhookMessage}
              </span>
            )}
          </div>

          <p className="text-slate-400 text-xs">
            Push real-time perimeter breach incidents and loitering violations directly to external HTTP endpoints (Discord, Slack, or generic security webhook endpoints).
          </p>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <input
              type="url"
              placeholder="https://discord.com/api/webhooks/... or https://hooks.slack.com/services/..."
              value={settings.webhook_url || ''}
              onChange={(e) => setSettings({ ...settings, webhook_url: e.target.value })}
              className="flex-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleTestWebhook}
              disabled={testingWebhook || !settings.webhook_url}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-all disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" /> {testingWebhook ? 'Dispatching...' : 'Send Test Webhook'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
