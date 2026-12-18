import React, { useState } from 'react';
import {
  Camera as CameraIcon,
  Plus,
  Play,
  Trash2,
  Edit2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Video,
  Radio,
  Sparkles,
} from 'lucide-react';
import { Camera } from '../types';
import { api } from '../services/api';

interface CameraManagementProps {
  cameras: Camera[];
  activeCameraId: string;
  onRefreshCameras: () => void;
  onSelectCamera: (id: string) => void;
  onActivateAll?: () => Promise<void>;
}

export const CameraManagement: React.FC<CameraManagementProps> = ({
  cameras,
  activeCameraId,
  onRefreshCameras,
  onSelectCamera,
  onActivateAll,
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isActivatingAll, setIsActivatingAll] = useState(false);
  const [testResult, setTestResult] = useState<{ [id: string]: { accessible: boolean; message: string } }>({});
  const [testingId, setTestingId] = useState<string | null>(null);

  // Form state
  const [newCamName, setNewCamName] = useState('');
  const [newCamSource, setNewCamSource] = useState('0');
  const [newCamType, setNewCamType] = useState<'webcam' | 'video' | 'rtsp' | 'demo'>('webcam');
  const [newCamResolution, setNewCamResolution] = useState('1280x720');

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCamera({
        name: newCamName || 'New Camera',
        source: newCamSource,
        source_type: newCamType,
        resolution: newCamResolution,
        enabled: true,
      });
      setIsAddModalOpen(false);
      setNewCamName('');
      setNewCamSource('0');
      onRefreshCameras();
    } catch (err: any) {
      alert(`Error creating camera: ${err.message}`);
    }
  };

  const handleDeleteCamera = async (id: string) => {
    if (!confirm('Are you sure you want to delete this camera source?')) return;
    try {
      await api.deleteCamera(id);
      onRefreshCameras();
    } catch (err: any) {
      alert(`Error deleting camera: ${err.message}`);
    }
  };

  const handleTestCamera = async (id: string) => {
    setTestingId(id);
    try {
      const res = await api.testCamera(id);
      setTestResult((prev) => ({ ...prev, [id]: res }));
    } catch (err: any) {
      setTestResult((prev) => ({ ...prev, [id]: { accessible: false, message: 'Connection failed' } }));
    } finally {
      setTestingId(null);
    }
  };

  const handleConnect = async (cam: Camera) => {
    try {
      onSelectCamera(cam.id);
      await api.startMonitoring(cam.id, cam.source, cam.source_type);
      onRefreshCameras();
    } catch (err: any) {
      alert(`Error activating camera: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[#111726] border border-slate-800 rounded-2xl p-6">
        <div>
          <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
            <CameraIcon className="w-5 h-5 text-blue-400" /> Sensor & Camera Management
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Configure local webcams, recorded video feeds, and RTSP streams for real-time computer vision analysis.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onActivateAll && (
            <button
              onClick={async () => {
                setIsActivatingAll(true);
                await onActivateAll();
                setIsActivatingAll(false);
              }}
              disabled={isActivatingAll}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/25 disabled:opacity-50"
            >
              <Radio className={`w-4 h-4 ${isActivatingAll ? 'animate-spin' : 'animate-pulse'}`} />
              {isActivatingAll ? 'Activating...' : 'Activate All Sensors'}
            </button>
          )}
          <button
            onClick={onRefreshCameras}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Refresh Cameras"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-2 transition-all shadow-lg shadow-blue-600/25"
          >
            <Plus className="w-4 h-4" /> Add Camera Source
          </button>
        </div>
      </div>

      {/* Camera Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cameras.map((cam) => {
          const isSelected = activeCameraId === cam.id;
          const test = testResult[cam.id];

          return (
            <div
              key={cam.id}
              className={`bg-[#111726] border rounded-2xl p-5 flex flex-col justify-between transition-all ${
                isSelected ? 'border-blue-500/60 shadow-lg shadow-blue-500/10' : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center shrink-0">
                      {cam.source_type === 'demo' ? (
                        <Sparkles className="w-5 h-5 text-amber-400" />
                      ) : (
                        <Video className="w-5 h-5 text-blue-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm tracking-wide">{cam.name}</h3>
                      <span className="text-[11px] font-mono text-slate-500">{cam.id}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded tracking-wider ${
                      cam.status === 'online'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {cam.status}
                  </span>
                </div>

                {/* Details */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-xs space-y-1.5 font-mono text-slate-400">
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500">Source:</span>
                    <span className="text-slate-200 truncate max-w-[180px]">{cam.source}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500">Type:</span>
                    <span className="capitalize text-slate-200">{cam.source_type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500">Resolution:</span>
                    <span className="text-slate-200">{cam.resolution || '1280x720'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-500">Target FPS:</span>
                    <span className="text-cyan-400 font-bold">{cam.fps || 30} FPS</span>
                  </div>
                </div>

                {/* Test Result Message */}
                {test && (
                  <div
                    className={`p-2 rounded-lg text-xs flex items-center gap-2 ${
                      test.accessible
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {test.accessible ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    <span>{test.message}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTestCamera(cam.id)}
                    disabled={testingId === cam.id}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {testingId === cam.id ? 'Testing...' : 'Test'}
                  </button>
                  <button
                    onClick={() => handleDeleteCamera(cam.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Delete camera"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => handleConnect(cam)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  {isSelected ? 'Active Sensor' : 'Switch & Monitor'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Camera Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111726] border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-400" /> Register Camera Sensor
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 bg-slate-800 rounded"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAddCamera} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Camera Friendly Name</label>
                <input
                  type="text"
                  placeholder="e.g. Loading Dock Gate 02"
                  value={newCamName}
                  onChange={(e) => setNewCamName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Source Type</label>
                <select
                  value={newCamType}
                  onChange={(e) => setNewCamType(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="webcam">Webcam (Index: 0, 1...)</option>
                  <option value="video">Local Video File (MP4, AVI)</option>
                  <option value="rtsp">RTSP / IP Camera (rtsp://...)</option>
                  <option value="demo">Synthetic Demo Simulation</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">
                  Source Identifier / Path / URL
                </label>
                <input
                  type="text"
                  placeholder={newCamType === 'webcam' ? '0' : 'rtsp://user:pass@192.168.1.100:554/stream'}
                  value={newCamSource}
                  onChange={(e) => setNewCamSource(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Resolution</label>
                <select
                  value={newCamResolution}
                  onChange={(e) => setNewCamResolution(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="1280x720">1280x720 (720p HD - Recommended)</option>
                  <option value="1920x1080">1920x1080 (1080p Full HD)</option>
                  <option value="640x480">640x480 (VGA Low Power)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Save Camera
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
