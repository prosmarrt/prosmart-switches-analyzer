import React, { useState } from 'react';
import { 
  Radio, 
  ShieldCheck, 
  AlertTriangle, 
  Sliders, 
  Layers, 
  Plus, 
  Trash2, 
  Server,
  Zap,
  Info,
  Wifi,
  Cpu,
  Sparkles,
  Box,
  LayoutGrid
} from 'lucide-react';
import { Project, ZigbeeHub, WallAttenuationType, SmartProtocol, SwitchHardwareType } from '../types';
import { calculateZigbeeMeshStatus } from '../utils/calculator';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES } from '../services/smartHardwareConfig';

interface ZigbeePlannerPanelProps {
  project: Project;
  onUpdateConfig: (config: Project['zigbeeConfig']) => void;
  onAddHub: (hub: Omit<ZigbeeHub, 'id'>) => void;
  onDeleteHub: (hubId: string) => void;
  onSwitchToViewer: () => void;
  onSelectProtocol?: (protocol: SmartProtocol) => void;
}

export const ZigbeePlannerPanel: React.FC<ZigbeePlannerPanelProps> = ({
  project,
  onUpdateConfig,
  onAddHub,
  onDeleteHub,
  onSwitchToViewer,
  onSelectProtocol,
}) => {
  const { zigbeeConfig, detections } = project;
  const [activeProtoTab, setActiveProtoTab] = useState<SmartProtocol>(project.defaultProtocol || 'zigbee');
  const activeHardware = project.defaultSwitchHardwareType || 'touch_push';

  const status = calculateZigbeeMeshStatus(detections, zigbeeConfig);

  const totalDevices = detections.length;
  const wifiApRecommended = Math.max(1, Math.ceil(totalDevices / 35));
  const threadBorderRoutersRecommended = Math.max(1, Math.ceil(totalDevices / 50));

  const hubModels = [
    {
      name: 'ProSmart Zigbee 3.0 Ethernet Gateway',
      maxNodes: 128,
      desc: 'Wired RJ45 PoE/Ethernet backhaul, industrial grade, recommended for luxury villas & large residences.',
      idealFor: 'Villas & High Reliability',
    },
    {
      name: 'ProSmart Multi-Mode Wi-Fi Gateway',
      maxNodes: 64,
      desc: 'Dual-band Wi-Fi + Zigbee 3.0 coordinator, compact wall-mount, ideal for apartments.',
      idealFor: 'Apartments & Condos',
    },
    {
      name: 'ProSmart Mini USB Coordinator',
      maxNodes: 32,
      desc: 'Plug-and-play USB coordinator for secondary zones or garden outbuildings.',
      idealFor: 'Secondary Zones',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100 space-y-6">
      {/* Title & Overview Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Radio className="w-5 h-5 text-sky-400" />
            <h1 className="text-xl font-bold tracking-tight text-white">
              Smart Network & RF Infrastructure Planner
            </h1>
            <span className="text-xs px-2 py-0.5 rounded font-mono font-bold uppercase bg-sky-500/10 text-sky-400 border border-sky-500/30">
              {activeProtoTab.toUpperCase()} ARCHITECTURE
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Simulate wireless propagation, calculate gateway/AP capacity, and size infrastructure across all floors.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onSwitchToViewer}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-purple-950 transition-all self-start md:self-auto"
          >
            <Layers className="w-4 h-4" />
            View Wave Map on Floor Plan
          </button>
        </div>
      </div>

      {/* Protocol Architecture Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
        {[
          { id: 'zigbee' as SmartProtocol, label: 'Zigbee 3.0 Mesh', icon: <Radio className="w-3.5 h-3.5 text-purple-400" />, sub: `${status.recommendedHubs} Gateways` },
          { id: 'thread' as SmartProtocol, label: 'Thread Mesh', icon: <Cpu className="w-3.5 h-3.5 text-emerald-400" />, sub: `${threadBorderRoutersRecommended} Border Routers` },
          { id: 'matter' as SmartProtocol, label: 'Matter Standard', icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" />, sub: 'Multi-Admin Bridge' },
          { id: 'wifi' as SmartProtocol, label: 'Wi-Fi AP Load', icon: <Wifi className="w-3.5 h-3.5 text-blue-400" />, sub: `${wifiApRecommended} APs Recommended` },
        ].map(tab => {
          const isActive = activeProtoTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveProtoTab(tab.id);
                if (onSelectProtocol) onSelectProtocol(tab.id);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 border ${
                isActive
                  ? 'bg-slate-800 text-white border-sky-500 shadow-md shadow-slate-950 ring-1 ring-sky-500/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-normal bg-slate-950/80 text-slate-400">
                {tab.sub}
              </span>
            </button>
          );
        })}
      </div>

      {/* Switch Hardware Form Factor Architecture Spec Card */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
            {activeHardware === 'mini_switch' && <Box className="w-5 h-5" />}
            {activeHardware === 'touch_push' && <LayoutGrid className="w-5 h-5" />}
            {activeHardware === 'knx_panel' && <Sliders className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white">
                Active Switch Style: {SWITCH_HARDWARE_TYPES[activeHardware].name}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                {SWITCH_HARDWARE_TYPES[activeHardware].formFactor}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {SWITCH_HARDWARE_TYPES[activeHardware].description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
          <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
            <span className="text-slate-500 mr-1.5">Wiring:</span>
            <span>{SWITCH_HARDWARE_TYPES[activeHardware].wiring}</span>
          </div>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Coverage Health */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-medium">RF Mesh Coverage</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white tabular-nums">
              {status.coveragePercentage}%
            </span>
            <span className="text-xs text-slate-400">of devices in range</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className={`h-full ${
                status.coveragePercentage >= 90
                  ? 'bg-emerald-500'
                  : status.coveragePercentage >= 70
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${status.coveragePercentage}%` }}
            />
          </div>
        </div>

        {/* Gateway Capacity */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-medium">Gateways Required</span>
            <Server className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white tabular-nums">
              {status.currentHubsCount} / {status.recommendedHubs}
            </span>
            <span className="text-xs text-slate-400">placed vs needed</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {status.totalDevices} Zigbee nodes on project
          </p>
        </div>

        {/* Mesh Router Repeaters */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-medium">Mesh Routers (Repeaters)</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white tabular-nums">
              {detections.filter(d => d.isZigbeeRouter).length}
            </span>
            <span className="text-xs text-slate-400">mains-powered switches</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Continuous line-powered repeater mesh</p>
        </div>

        {/* Dead Zones */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-medium">Dead Zone Warnings</span>
            <AlertTriangle
              className={`w-4 h-4 ${status.deadZoneCount > 0 ? 'text-rose-400' : 'text-slate-500'}`}
            />
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                status.deadZoneCount > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {status.deadZoneCount}
            </span>
            <span className="text-xs text-slate-400">unreachable nodes</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {status.deadZoneCount > 0 ? 'Add repeater or gateway' : '100% mesh coverage'}
          </p>
        </div>
      </div>

      {/* Grid: Gateway Selection & RF Mesh Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: RF Wave Parameters */}
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Sliders className="w-4 h-4 text-purple-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              RF Wave Simulation Settings
            </h2>
          </div>

          {/* Indoor Reach Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Indoor Antenna Reach Radius</span>
              <span className="font-mono text-purple-400 font-bold tabular-nums">
                {zigbeeConfig.indoorRadiusMeters} meters
              </span>
            </div>
            <input
              type="range"
              min="6"
              max="25"
              step="1"
              value={zigbeeConfig.indoorRadiusMeters}
              onChange={e =>
                onUpdateConfig({
                  ...zigbeeConfig,
                  indoorRadiusMeters: parseInt(e.target.value, 10),
                })
              }
              className="w-full accent-purple-500 bg-slate-800 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500 font-mono">
              <span>6m (Dense Concrete)</span>
              <span>12m (Standard Residential)</span>
              <span>25m (Open Commercial)</span>
            </div>
          </div>

          {/* Wall Attenuation Material */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-300 block">
              Building Wall Attenuation Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'concrete_brick', label: 'Concrete / Brick', factor: '0.8x Reach' },
                { id: 'drywall_gypsum', label: 'Drywall / Gypsum', factor: '0.95x Reach' },
                { id: 'open_plan', label: 'Open Layout', factor: '1.1x Reach' },
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() =>
                    onUpdateConfig({
                      ...zigbeeConfig,
                      wallType: opt.id as WallAttenuationType,
                    })
                  }
                  className={`p-2.5 rounded-lg text-left border transition-all ${
                    zigbeeConfig.wallType === opt.id
                      ? 'bg-purple-600/10 border-purple-500 text-purple-300'
                      : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="text-xs font-bold block">{opt.label}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{opt.factor}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Visualization Toggles */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300">Display Concentric RF Wave Circles</span>
              <input
                type="checkbox"
                checked={zigbeeConfig.showWaveOverlay}
                onChange={e =>
                  onUpdateConfig({
                    ...zigbeeConfig,
                    showWaveOverlay: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-purple-500 rounded"
              />
            </label>

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300 flex items-center gap-1.5 font-semibold text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                Display RF Mesh Signal Heatwave Heatmap
              </span>
              <input
                type="checkbox"
                checked={zigbeeConfig.showHeatwave}
                onChange={e =>
                  onUpdateConfig({
                    ...zigbeeConfig,
                    showHeatwave: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-amber-500 rounded"
              />
            </label>

            {zigbeeConfig.showHeatwave && (
              <div className="pl-3.5 space-y-2 border-l-2 border-amber-500/40 py-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Heatwave Intensity / Bloom</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {Math.round(zigbeeConfig.heatwaveIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="1.0"
                  step="0.05"
                  value={zigbeeConfig.heatwaveIntensity}
                  onChange={e =>
                    onUpdateConfig({
                      ...zigbeeConfig,
                      heatwaveIntensity: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500 bg-slate-800 rounded cursor-pointer"
                />

                <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer pt-1">
                  <span>Undulating Wave Pulse Animation</span>
                  <input
                    type="checkbox"
                    checked={zigbeeConfig.heatwaveAnimated}
                    onChange={e =>
                      onUpdateConfig({
                        ...zigbeeConfig,
                        heatwaveAnimated: e.target.checked,
                      })
                    }
                    className="w-3.5 h-3.5 accent-amber-500 rounded"
                  />
                </label>
              </div>
            )}

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300">Display Mesh Routing Links (Hops)</span>
              <input
                type="checkbox"
                checked={zigbeeConfig.showMeshLinks}
                onChange={e =>
                  onUpdateConfig({
                    ...zigbeeConfig,
                    showMeshLinks: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-purple-500 rounded"
              />
            </label>

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300">Highlight Dead Zones with Warning Badges</span>
              <input
                type="checkbox"
                checked={zigbeeConfig.highlightDeadZones}
                onChange={e =>
                  onUpdateConfig({
                    ...zigbeeConfig,
                    highlightDeadZones: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-purple-500 rounded"
              />
            </label>
          </div>
        </div>

        {/* Right Column: Placed Gateways & Add Coordinator */}
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Placed Zigbee Coordinators ({zigbeeConfig.hubs.length})
              </h2>
            </div>

            <button
              onClick={() => {
                const newHub: Omit<ZigbeeHub, 'id'> = {
                  name: `Gateway ${zigbeeConfig.hubs.length + 1}`,
                  drawingId: project.drawings[0]?.id || 'manual',
                  pageNumber: 1,
                  x: 350 + zigbeeConfig.hubs.length * 60,
                  y: 450,
                  model: 'ProSmart Zigbee 3.0 Ethernet Gateway',
                  maxChildNodes: 128,
                  ipOrLocationNotes: 'Placed via Mesh Planner',
                };
                onAddHub(newHub);
              }}
              className="flex items-center gap-1.5 px-3 py-1 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 rounded-lg text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Gateway
            </button>
          </div>

          {/* List of Placed Hubs */}
          <div className="space-y-3">
            {zigbeeConfig.hubs.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-xs">
                No gateways placed yet. Click "+ Add Gateway" or use the Drawing Viewer to place a coordinator.
              </div>
            ) : (
              zigbeeConfig.hubs.map(hub => (
                <div
                  key={hub.id}
                  className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-white">{hub.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">
                        {hub.model}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{hub.ipOrLocationNotes || 'No notes specified'}</p>
                    <p className="text-[10px] font-mono text-slate-500">
                      Coordinates: X={hub.x}, Y={hub.y} · Page {hub.pageNumber}
                    </p>
                  </div>

                  <button
                    onClick={() => onDeleteHub(hub.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 transition-colors"
                    title="Remove Gateway"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Hardware Specifications Reference */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Info className="w-3.5 h-3.5 text-sky-400" />
              ProSmart Gateway Recommendations
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Standard Zigbee 3.0 rules: For every 25–30 battery sensor end-devices, maintain at least 4 mains-powered light switches acting as repeaters. In this project, all light switches and shutter controllers provide continuous AC repeater backhaul.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
