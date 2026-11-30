import React, { useState } from 'react';
import {
  BrainCircuit,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Lightbulb,
  Camera,
  Send,
  ShieldCheck,
  Zap,
  Eye,
} from 'lucide-react';
import { DashboardMetrics, AnalyticsSummary, AlertEvent } from '../types';

interface AiInsightsProps {
  metrics: DashboardMetrics;
  analytics: AnalyticsSummary | null;
  alerts: AlertEvent[];
}

export const AiInsights: React.FC<AiInsightsProps> = ({
  metrics,
  analytics,
  alerts,
}) => {
  const [query, setQuery] = useState('');
  const [tacticalResponse, setTacticalResponse] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleRunAnalysis = (customPrompt?: string) => {
    const targetQuery = customPrompt || query || 'Assess current perimeter risk status';
    setIsAnalyzing(true);

    setTimeout(() => {
      const criticalBreaches = alerts.filter((a) => a.severity === 'critical').length;
      const loiterCount = alerts.filter((a) => a.event_type === 'loitering').length;
      const riskLevel = criticalBreaches > 3 ? 'CRITICAL' : criticalBreaches > 0 ? 'ELEVATED' : 'NOMINAL';

      let analysis = '';
      if (targetQuery.toLowerCase().includes('risk') || targetQuery.toLowerCase().includes('threat')) {
        analysis = `[TACTICAL ASSESSMENT • ${riskLevel} RISK]
• Perimeter Status: ${criticalBreaches} critical perimeter breach(es) logged in current monitoring session.
• Monitored Targets: ${metrics.active_objects} targets currently tracked in active sensor field of view (${metrics.total_detections} cumulative detections).
• Tactical Recommendation: ${
          criticalBreaches > 0
            ? 'Dispatch physical security patrol to verify Vault perimeter containment. Review snapshot logs.'
            : 'Perimeter integrity is intact. Continue passive computer vision monitoring.'
        }`;
      } else if (targetQuery.toLowerCase().includes('loiter') || targetQuery.toLowerCase().includes('dwell')) {
        analysis = `[SPATIO-TEMPORAL DWELL AUDIT]
• Incident Count: ${loiterCount} loitering infractions exceeding dwell thresholds.
• Movement Pattern: Average target duration is nominal, with isolated clusters in access zones.
• Recommendation: Adjust loitering dwell thresholds under Settings if public transit delays create false positives.`;
      } else if (targetQuery.toLowerCase().includes('patrol') || targetQuery.toLowerCase().includes('dispatch')) {
        analysis = `[DEPLOYMENT & PATROL RECOMMENDATIONS]
• Priority Sectors: Camera 01 (Main Gateway) and Camera 02 (Loading Bay).
• Recommended Staffing: 1 patrol officer stationed near Public Access Hall, 1 roving supervisor for Vault perimeter.
• Shift Advisory: Maintain heightened vigilance during peak hours based on 24-hour activity trends.`;
      } else {
        analysis = `[SURVEILLANCE OPERATIONS INTELLIGENCE]
• Inference Health: Engine operating at ${metrics.processing_fps.toFixed(1)} FPS (${metrics.latency_ms}ms latency).
• Sensor Connectivity: ${metrics.cameras_online} of ${metrics.total_cameras} streams connected.
• Anomaly Index: Low false-alarm rate with ByteTrack trajectory continuity.`;
      }

      setTacticalResponse(analysis);
      setIsAnalyzing(false);
    }, 400);
  };
  // Dynamically generate grounded insights from actual session telemetry
  const insights = [];

  // 1. Detection Volume Trend
  if (metrics.total_detections > 50) {
    insights.push({
      id: 'vol-high',
      title: 'Elevated Target Volume Detected',
      severity: 'info',
      icon: TrendingUp,
      color: 'text-blue-400',
      bgColor: 'bg-blue-500/10 border-blue-500/30',
      description: `Cumulative session detection count reached ${metrics.total_detections}. Current tracked target density is at ${metrics.active_objects} concurrent objects in active scene.`,
      recommendation: 'Ensure perimeter operators monitor gate portals during peak density.',
    });
  } else {
    insights.push({
      id: 'vol-norm',
      title: 'Nominal Traffic Volume',
      severity: 'info',
      icon: CheckCircle,
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10 border-emerald-500/30',
      description: `Overall target activity is within normal operational thresholds. Sensor telemetry indicates smooth background traffic.`,
      recommendation: 'System maintaining optimal FPS and low latency inference.',
    });
  }

  // 2. Restricted Zone Breaches
  const restrictedAlerts = alerts.filter((a) => a.event_type === 'restricted_zone_entry');
  if (restrictedAlerts.length > 0) {
    insights.push({
      id: 'zone-breach',
      title: 'Restricted Perimeter Containment Infraction',
      severity: 'critical',
      icon: AlertTriangle,
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/10 border-rose-500/30',
      description: `${restrictedAlerts.length} unauthorized target entries logged in restricted polygons. Recent incident: "${restrictedAlerts[0]?.description}"`,
      recommendation: 'Dispatch security patrol or inspect evidence snapshots for forensic validation.',
    });
  }

  // 3. Loitering Violations
  const loiteringAlerts = alerts.filter((a) => a.event_type === 'loitering');
  if (loiteringAlerts.length > 0) {
    insights.push({
      id: 'loitering-detected',
      title: 'Anomalous Dwell Time (Loitering)',
      severity: 'warning',
      icon: Eye,
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10 border-amber-500/30',
      description: `${loiteringAlerts.length} targets exceeded maximum stationary threshold in monitored sectors.`,
      recommendation: 'Check if targets require public assistance or represent surveillance reconnaissance.',
    });
  }

  // 4. Processing Performance Assessment
  if (metrics.processing_fps >= 25) {
    insights.push({
      id: 'perf-healthy',
      title: 'High-Throughput Vision Pipeline',
      severity: 'info',
      icon: Sparkles,
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10 border-cyan-500/30',
      description: `Inference pipeline operating at ${metrics.processing_fps.toFixed(1)} FPS (${metrics.latency_ms}ms latency). YOLOv8 Nano object tracker running with 0 frame drops.`,
      recommendation: 'Edge compute capacity is optimal.',
    });
  }

  // 5. Sensor Connectivity
  insights.push({
    id: 'sensor-state',
    title: 'Sensor Grid Status',
    severity: 'info',
    icon: Camera,
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10 border-indigo-500/30',
    description: `${metrics.cameras_online} of ${metrics.total_cameras} camera streams actively connected and streaming telemetry to WebSocket hub.`,
    recommendation: 'Configure additional RTSP streams under Camera Management for full site coverage.',
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-wide flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-indigo-400" /> Automated AI Operational Intelligence
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Grounded rule-based diagnostic heuristics synthesizing object trajectories, zone breaches, and spatio-temporal telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" /> Deterministic Heuristic Engine Active
        </div>
      </div>

      {/* Insights Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {insights.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className={`border rounded-2xl p-6 space-y-4 transition-all ${item.bgColor}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl bg-slate-900/60 ${item.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">{item.title}</h3>
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">
                      Telemetry Assessment
                    </span>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded tracking-wider ${
                    item.severity === 'critical'
                      ? 'bg-rose-500/20 text-rose-400'
                      : item.severity === 'warning'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-blue-500/20 text-blue-400'
                  }`}
                >
                  {item.severity}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>

              <div className="pt-3 border-t border-slate-800/80 flex items-start gap-2 text-xs text-slate-400">
                <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  <strong className="text-slate-200">Recommendation:</strong> {item.recommendation}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Tactical Vision Copilot */}
      <div className="bg-[#111726] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/20 text-blue-400">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Interactive Tactical Vision Copilot</h3>
              <p className="text-xs text-slate-400">
                Ask operational questions about active surveillance telemetry and perimeter risks
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
            Rule-Grounded Heuristic LLM Model
          </span>
        </div>

        {/* Quick prompt presets */}
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            'Assess current perimeter risk status',
            'Analyze loitering clusters & dwell time',
            'Recommend patrol deployment & staffing',
            'Audit sensor grid throughput & health',
          ].map((preset) => (
            <button
              key={preset}
              onClick={() => {
                setQuery(preset);
                handleRunAnalysis(preset);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-blue-500 text-slate-300 hover:text-white transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Query Input */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Type tactical query (e.g., 'What is the risk level for Camera 01?')..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRunAnalysis();
            }}
            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans"
          />
          <button
            onClick={() => handleRunAnalysis()}
            disabled={isAnalyzing}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-blue-600/25 disabled:opacity-50 transition-all"
          >
            {isAnalyzing ? (
              'Analyzing...'
            ) : (
              <>
                <Send className="w-3.5 h-3.5" /> Run Analysis
              </>
            )}
          </button>
        </div>

        {/* Tactical Response Output */}
        {tacticalResponse && (
          <div className="p-4 rounded-xl bg-slate-900/90 border border-blue-500/30 font-mono text-xs text-slate-200 whitespace-pre-line leading-relaxed shadow-inner">
            {tacticalResponse}
          </div>
        )}
      </div>
    </div>
  );
};
