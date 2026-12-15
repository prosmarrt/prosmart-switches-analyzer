import React, { useState } from 'react';
import { 
  FileDown, 
  Printer, 
  Layers, 
  Radio, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Sparkles,
  Building2,
  Plus,
  Wifi,
  Cpu,
  Box,
  LayoutGrid,
  Sliders,
  Settings
} from 'lucide-react';
import { Project, SmartProtocol, SwitchHardwareType } from '../types';
import { calculateDeviceSummaries, calculateRoomBreakdown, calculateZigbeeMeshStatus, calculateFloorBreakdown } from '../utils/calculator';
import { ProSmartLogo } from './ProSmartLogo';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from '../services/smartHardwareConfig';
import { SmartArchitectureBar } from './SmartArchitectureBar';

interface QuantitySummaryDashboardProps {
  project: Project;
  onExportPdf: () => void;
  onPrint: () => void;
  onSwitchToReview: () => void;
  onSwitchToViewer: () => void;
  onAddFloor?: () => void;
  onSelectFloor?: (floorId: string) => void;
  onOpenProtocolModal?: () => void;
  onUpdateProtocol?: (protocol: SmartProtocol) => void;
  onUpdateHardware?: (hardware: SwitchHardwareType) => void;
}

export const QuantitySummaryDashboard: React.FC<QuantitySummaryDashboardProps> = ({
  project,
  onExportPdf,
  onPrint,
  onSwitchToReview,
  onSwitchToViewer,
  onAddFloor,
  onSelectFloor,
  onOpenProtocolModal,
  onUpdateProtocol,
  onUpdateHardware,
}) => {
  const [selectedFloorFilter, setSelectedFloorFilter] = useState<string>('all');
  const activeProtocol = project.defaultProtocol || 'zigbee';
  const activeHardware = project.defaultSwitchHardwareType || 'touch_push';

  const filteredDetections = selectedFloorFilter === 'all'
    ? project.detections
    : project.detections.filter(d => {
        if (d.floorId === selectedFloorFilter) return true;
        const dwg = project.drawings.find(dr => dr.id === d.drawingId);
        return dwg?.floorId === selectedFloorFilter;
      });

  const summary = calculateDeviceSummaries(filteredDetections);
  const roomRows = calculateRoomBreakdown(filteredDetections);
  const zigbeeStatus = calculateZigbeeMeshStatus(filteredDetections, project.zigbeeConfig);
  const floorRows = calculateFloorBreakdown(
    project.floors,
    project.detections,
    project.drawings,
    project.zigbeeConfig.hubs
  );

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100 space-y-8">
      {/* Top Banner with ProSmart Circular Logo */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3.5">
          <ProSmartLogo size="lg" />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
              <h1 className="text-xl font-black tracking-tight text-white">
                ProSmart Full Building Engineering Report
              </h1>
              <span className="text-xs px-2 py-0.5 bg-sky-500/10 text-sky-400 border border-sky-500/30 rounded-full font-mono">
                {floorRows.length} {floorRows.length === 1 ? 'Floor' : 'Stories'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Project: <span className="text-slate-200 font-semibold">{project.name}</span> · Client: <span className="text-slate-200 font-semibold">{project.clientName || 'N/A'}</span> · Location: <span className="text-slate-300">{project.location || 'Cairo, Egypt'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {onAddFloor && (
            <button
              onClick={onAddFloor}
              className="flex items-center gap-1.5 px-3 py-2 bg-sky-950/60 hover:bg-sky-900/80 border border-sky-800/80 text-sky-300 text-xs font-semibold rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Floor
            </button>
          )}
          <button
            onClick={onPrint}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4 text-sky-400" />
            Print Full Report
          </button>
          <button
            onClick={onExportPdf}
            className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-sky-950 transition-all"
          >
            <FileDown className="w-4 h-4" />
            Export Multi-Story PDF
          </button>
        </div>
      </div>

      {/* Smart Architecture Segmented Quick Bar */}
      <SmartArchitectureBar
        activeProtocol={activeProtocol}
        activeHardware={activeHardware}
        onChangeProtocol={proto => {
          if (onUpdateProtocol) onUpdateProtocol(proto);
        }}
        onChangeHardware={hw => {
          if (onUpdateHardware) onUpdateHardware(hw);
        }}
        onOpenDetailedModal={onOpenProtocolModal}
      />

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-xs text-slate-400 block mb-1">Total Physical Switches</span>
          <span className="text-2xl font-bold font-mono text-white tabular-nums">
            {summary.lighting.totalUnits}
          </span>
          <span className="text-[11px] text-sky-400 block mt-1 font-mono">
            {summary.lighting.totalGangs} lighting gangs
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-xs text-slate-400 block mb-1">Shutter Controllers</span>
          <span className="text-2xl font-bold font-mono text-white tabular-nums">
            {summary.shutters.totalUnits}
          </span>
          <span className="text-[11px] text-emerald-400 block mt-1 font-mono">
            {summary.shutters.totalUnits} motorized channels
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-xs text-slate-400 block mb-1">AC Climate Controllers</span>
          <span className="text-2xl font-bold font-mono text-white tabular-nums">
            {summary.acControls.totalUnits}
          </span>
          <span className="text-[11px] text-amber-400 block mt-1 font-mono">
            Smart FCU / Thermostats
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-xs text-slate-400 block mb-1">
            {activeProtocol === 'wifi' ? 'Wi-Fi 6 Access Points' :
             activeProtocol === 'thread' ? 'Thread Border Routers' :
             activeProtocol === 'matter' ? 'Matter Gateways' :
             'Zigbee 3.0 Gateways'}
          </span>
          <span className="text-2xl font-bold font-mono text-white tabular-nums">
            {filteredDetections.length === 0
              ? 0
              : activeProtocol === 'wifi'
              ? Math.max(1, Math.ceil(filteredDetections.length / 35))
              : activeProtocol === 'thread'
              ? Math.max(1, Math.ceil(filteredDetections.length / 50))
              : activeProtocol === 'matter'
              ? Math.max(1, Math.ceil(filteredDetections.length / 50))
              : zigbeeStatus.recommendedHubs}
          </span>
          <span className="text-[11px] text-purple-400 block mt-1 font-mono uppercase">
            {summary.gateways.totalUnits > 0
              ? `${summary.gateways.totalUnits} detected · ${SMART_PROTOCOLS[activeProtocol].shortName}`
              : `${SMART_PROTOCOLS[activeProtocol].shortName} Infra`}
          </span>
        </div>
      </div>

      {/* Section 1: Lighting Switch Summary Table (Strict Gang Grouping) */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              1. Lighting Switch Summary — Grouped by Gang Count
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Physical switch units strictly distinguished from total lighting gangs (Units × Gang Multiplier).
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Formula: Total Gangs = Units × Gang Count
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/40">
                <th className="py-2.5 px-4">Switch Type</th>
                <th className="py-2.5 px-4 text-right">Physical Units</th>
                <th className="py-2.5 px-4 text-right">Gang Multiplier</th>
                <th className="py-2.5 px-4 text-right">Total Lighting Gangs</th>
                <th className="py-2.5 px-4 text-center">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              <tr className="hover:bg-slate-800/40">
                <td className="py-3 px-4 font-sans font-medium text-slate-200 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  1-Gang Smart Switch
                </td>
                <td className="py-3 px-4 text-right font-bold text-white tabular-nums">
                  {summary.lighting.oneGang.units}
                </td>
                <td className="py-3 px-4 text-right text-slate-400">× 1</td>
                <td className="py-3 px-4 text-right font-bold text-sky-400 tabular-nums">
                  {summary.lighting.oneGang.gangs}
                </td>
                <td className="py-3 px-4 text-center font-sans">
                  <span className="text-[11px] text-emerald-400 font-medium">✓ Verified</span>
                </td>
              </tr>

              <tr className="hover:bg-slate-800/40">
                <td className="py-3 px-4 font-sans font-medium text-slate-200 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  2-Gang Smart Switch
                </td>
                <td className="py-3 px-4 text-right font-bold text-white tabular-nums">
                  {summary.lighting.twoGang.units}
                </td>
                <td className="py-3 px-4 text-right text-slate-400">× 2</td>
                <td className="py-3 px-4 text-right font-bold text-sky-400 tabular-nums">
                  {summary.lighting.twoGang.gangs}
                </td>
                <td className="py-3 px-4 text-center font-sans">
                  <span className="text-[11px] text-emerald-400 font-medium">✓ Verified</span>
                </td>
              </tr>

              <tr className="hover:bg-slate-800/40">
                <td className="py-3 px-4 font-sans font-medium text-slate-200 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                  3-Gang Smart Switch
                </td>
                <td className="py-3 px-4 text-right font-bold text-white tabular-nums">
                  {summary.lighting.threeGang.units}
                </td>
                <td className="py-3 px-4 text-right text-slate-400">× 3</td>
                <td className="py-3 px-4 text-right font-bold text-sky-400 tabular-nums">
                  {summary.lighting.threeGang.gangs}
                </td>
                <td className="py-3 px-4 text-center font-sans">
                  <span className="text-[11px] text-emerald-400 font-medium">✓ Verified</span>
                </td>
              </tr>

              <tr className="hover:bg-slate-800/40">
                <td className="py-3 px-4 font-sans font-medium text-slate-200 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                  4-Gang Smart Switch
                </td>
                <td className="py-3 px-4 text-right font-bold text-white tabular-nums">
                  {summary.lighting.fourGang.units}
                </td>
                <td className="py-3 px-4 text-right text-slate-400">× 4</td>
                <td className="py-3 px-4 text-right font-bold text-sky-400 tabular-nums">
                  {summary.lighting.fourGang.gangs}
                </td>
                <td className="py-3 px-4 text-center font-sans">
                  <span className="text-[11px] text-emerald-400 font-medium">✓ Verified</span>
                </td>
              </tr>

              {summary.lighting.otherGang.units > 0 && (
                <tr className="hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-sans font-medium text-slate-200 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                    Other / Unclassified Light Switch
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-white tabular-nums">
                    {summary.lighting.otherGang.units}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-400">Var</td>
                  <td className="py-3 px-4 text-right font-bold text-sky-400 tabular-nums">
                    {summary.lighting.otherGang.gangs}
                  </td>
                  <td className="py-3 px-4 text-center font-sans">
                    <span className="text-[11px] text-amber-400 font-medium">Review Needed</span>
                  </td>
                </tr>
              )}

              {/* Total Row */}
              <tr className="bg-slate-950 font-bold border-t-2 border-slate-700">
                <td className="py-3.5 px-4 font-sans text-white">TOTAL LIGHTING SWITCHES</td>
                <td className="py-3.5 px-4 text-right text-white tabular-nums text-sm">
                  {summary.lighting.totalUnits} units
                </td>
                <td className="py-3.5 px-4 text-right text-slate-500">—</td>
                <td className="py-3.5 px-4 text-right text-sky-300 tabular-nums text-sm">
                  {summary.lighting.totalGangs} confirmed gangs
                </td>
                <td className="py-3.5 px-4 text-center font-sans">
                  <span className="text-[11px] text-emerald-400 font-semibold">100% Calculated</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Shutter & AC Control Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Shutter Switch Summary */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              2. Shutter Switch Summary
            </h2>
            <span className="text-xs font-mono text-emerald-400 font-bold tabular-nums">
              {summary.shutters.totalUnits} physical units
            </span>
          </div>

          <div className="space-y-2">
            {Object.entries(summary.shutters.breakdownByType).length > 0 ? (
              Object.entries(summary.shutters.breakdownByType).map(([type, count]) => (
                <div key={type} className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-800/40">
                  <span className="text-slate-300">{type}</span>
                  <span className="font-mono font-bold text-white tabular-nums">{count} units</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-2">No shutter switches detected.</p>
            )}
          </div>
          <p className="text-[11px] text-slate-500 italic">
            Each unit controls 1 independent roller shutter or motorized curtain circuit.
          </p>
        </div>

        {/* AC Control Summary */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              3. AC Control Devices Summary
            </h2>
            <span className="text-xs font-mono text-amber-400 font-bold tabular-nums">
              {summary.acControls.totalUnits} physical units
            </span>
          </div>

          <div className="space-y-2">
            {Object.entries(summary.acControls.breakdownByType).length > 0 ? (
              Object.entries(summary.acControls.breakdownByType).map(([type, count]) => (
                <div key={type} className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-800/40">
                  <span className="text-slate-300">{type}</span>
                  <span className="font-mono font-bold text-white tabular-nums">{count} units</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-2">No AC controllers detected.</p>
            )}
          </div>
          <p className="text-[11px] text-slate-500 italic">
            Thermostats and dedicated IR modules counted once per physical unit.
          </p>
        </div>
      </div>

      {/* Section 3: Commercial Bill of Materials (BOM) & SKU List */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                3. Commercial Bill of Materials (BOM) & Hardware Specifications
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Equipment procurement list specified for {SMART_PROTOCOLS[activeProtocol].name} with {SWITCH_HARDWARE_TYPES[activeHardware].name}.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-sky-950 text-sky-300 border border-sky-800 uppercase font-bold">
              {activeProtocol}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-950 text-indigo-300 border border-indigo-800 font-bold">
              {SWITCH_HARDWARE_TYPES[activeHardware].shortName}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/40">
                <th className="py-2.5 px-4 font-mono">Item Code / SKU</th>
                <th className="py-2.5 px-4">Commercial Hardware Description</th>
                <th className="py-2.5 px-4">Technology Standard & Form</th>
                <th className="py-2.5 px-4 text-right">Consolidated Qty</th>
                <th className="py-2.5 px-4 text-center">Unit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {[
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 1), qty: summary.lighting.oneGang.units },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 2), qty: summary.lighting.twoGang.units },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 3), qty: summary.lighting.threeGang.units },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 4), qty: summary.lighting.fourGang.units },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'shutter_switch', 0), qty: summary.shutters.totalUnits },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'ac_control', 0), qty: summary.acControls.totalUnits },
                { ...getProductSkuDetails(activeProtocol, activeHardware, 'gateway', 0), qty: filteredDetections.length === 0 ? 0 : activeProtocol === 'wifi' ? Math.max(1, Math.ceil(filteredDetections.length / 35)) : activeProtocol === 'thread' ? Math.max(1, Math.ceil(filteredDetections.length / 50)) : activeProtocol === 'matter' ? Math.max(1, Math.ceil(filteredDetections.length / 50)) : zigbeeStatus.recommendedHubs },
              ].map(item => (
                <tr key={item.sku} className="hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-bold text-sky-400">{item.sku}</td>
                  <td className="py-3 px-4 font-sans font-medium text-slate-200">{item.title}</td>
                  <td className="py-3 px-4 font-sans text-slate-400 text-[11px]">{item.techStandard}</td>
                  <td className="py-3 px-4 text-right font-bold text-white tabular-nums">{item.qty}</td>
                  <td className="py-3 px-4 text-center text-slate-400">{item.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 4: Multi-Story Building Floor-by-Floor Breakdown */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                4. Multi-Story Building Floor-by-Floor Quantities
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Consolidated electrical device, gang capacity, and gateway audit across each architectural story.
            </p>
          </div>

          {/* Floor Filter Controls */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Filter View:</span>
            <select
              value={selectedFloorFilter}
              onChange={e => setSelectedFloorFilter(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-950 border border-slate-700 rounded-lg text-sky-300 font-semibold focus:outline-none"
            >
              <option value="all">Entire Multi-Story Building (All Floors)</option>
              {floorRows.map(f => (
                <option key={f.floorId} value={f.floorId}>
                  {f.floorName} (L{f.level})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/60 text-center">
                <th className="py-2.5 px-4 text-left">Story Level & Floor</th>
                <th className="py-2.5 px-2">Drawings</th>
                <th className="py-2.5 px-2">1-Gang</th>
                <th className="py-2.5 px-2">2-Gang</th>
                <th className="py-2.5 px-2">3-Gang</th>
                <th className="py-2.5 px-2">4-Gang</th>
                <th className="py-2.5 px-3 font-bold text-sky-400">Total Switches</th>
                <th className="py-2.5 px-3 font-bold text-sky-400">Lighting Gangs</th>
                <th className="py-2.5 px-2 text-emerald-400">Shutters</th>
                <th className="py-2.5 px-2 text-amber-400">AC Ctrl</th>
                <th className="py-2.5 px-2 text-purple-400">Gateways</th>
                <th className="py-2.5 px-4 text-right font-bold text-white">Floor Devices</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {floorRows.map(row => (
                <tr key={row.floorId} className="hover:bg-slate-800/40 transition-colors text-center">
                  <td className="py-3 px-4 font-sans font-semibold text-slate-200 text-left flex items-center gap-2">
                    <span className="w-6 h-6 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[11px] font-bold font-mono flex items-center justify-center">
                      {row.level >= 0 ? `L${row.level}` : `B${Math.abs(row.level)}`}
                    </span>
                    <span>{row.floorName}</span>
                  </td>
                  <td className="py-3 px-2 text-slate-400">{row.drawingCount} dwg</td>
                  <td className="py-3 px-2 text-slate-300">{row.oneGang || '—'}</td>
                  <td className="py-3 px-2 text-slate-300">{row.twoGang || '—'}</td>
                  <td className="py-3 px-2 text-slate-300">{row.threeGang || '—'}</td>
                  <td className="py-3 px-2 text-slate-300">{row.fourGang || '—'}</td>
                  <td className="py-3 px-3 font-bold text-sky-300 bg-sky-950/20">{row.totalLightSwitches}</td>
                  <td className="py-3 px-3 font-bold text-sky-400 bg-sky-950/20">{row.totalLightingGangs}G</td>
                  <td className="py-3 px-2 text-emerald-300">{row.shutters || '—'}</td>
                  <td className="py-3 px-2 text-amber-300">{row.acControls || '—'}</td>
                  <td className="py-3 px-2 text-purple-300">{row.zigbeeHubs || '—'}</td>
                  <td className="py-3 px-4 text-right font-bold text-white">{row.totalDevices}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-slate-950/80 font-bold font-mono text-center">
                <td className="py-3 px-4 text-left font-sans text-white uppercase tracking-wider">
                  BUILDING GRAND TOTAL
                </td>
                <td className="py-3 px-2 text-slate-400">
                  {floorRows.reduce((a, r) => a + r.drawingCount, 0)} dwg
                </td>
                <td className="py-3 px-2 text-slate-300">
                  {floorRows.reduce((a, r) => a + r.oneGang, 0)}
                </td>
                <td className="py-3 px-2 text-slate-300">
                  {floorRows.reduce((a, r) => a + r.twoGang, 0)}
                </td>
                <td className="py-3 px-2 text-slate-300">
                  {floorRows.reduce((a, r) => a + r.threeGang, 0)}
                </td>
                <td className="py-3 px-2 text-slate-300">
                  {floorRows.reduce((a, r) => a + r.fourGang, 0)}
                </td>
                <td className="py-3 px-3 text-sky-300 text-sm bg-sky-950/40">
                  {floorRows.reduce((a, r) => a + r.totalLightSwitches, 0)}
                </td>
                <td className="py-3 px-3 text-sky-400 text-sm bg-sky-950/40">
                  {floorRows.reduce((a, r) => a + r.totalLightingGangs, 0)}G
                </td>
                <td className="py-3 px-2 text-emerald-300">
                  {floorRows.reduce((a, r) => a + r.shutters, 0)}
                </td>
                <td className="py-3 px-2 text-amber-300">
                  {floorRows.reduce((a, r) => a + r.acControls, 0)}
                </td>
                <td className="py-3 px-2 text-purple-300">
                  {floorRows.reduce((a, r) => a + r.zigbeeHubs, 0)}
                </td>
                <td className="py-3 px-4 text-right text-white text-sm">
                  {floorRows.reduce((a, r) => a + r.totalDevices, 0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Section 5: Room by Room Breakdown */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              5. Room-by-Room Device Allocation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Aggregated across all verified architectural spaces and electrical boundaries.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {roomRows.length} spaces mapped
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/40 text-center">
                <th className="py-2.5 px-4 text-left">Room / Space</th>
                <th className="py-2.5 px-2">1-Gang</th>
                <th className="py-2.5 px-2">2-Gang</th>
                <th className="py-2.5 px-2">3-Gang</th>
                <th className="py-2.5 px-2">4-Gang</th>
                <th className="py-2.5 px-2">Shutters</th>
                <th className="py-2.5 px-2">AC Ctrl</th>
                <th className="py-2.5 px-3 font-bold text-white">Total Units</th>
                <th className="py-2.5 px-3 font-bold text-sky-400">Total Gangs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-center">
              {roomRows.map(row => (
                <tr key={row.room} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 text-left font-sans font-medium text-slate-200">
                    {row.room}
                  </td>
                  <td className="py-2.5 px-2 text-slate-300 tabular-nums">
                    {row.oneGang > 0 ? row.oneGang : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-slate-300 tabular-nums">
                    {row.twoGang > 0 ? row.twoGang : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-slate-300 tabular-nums">
                    {row.threeGang > 0 ? row.threeGang : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-slate-300 tabular-nums">
                    {row.fourGang > 0 ? row.fourGang : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-emerald-400 tabular-nums">
                    {row.shutters > 0 ? row.shutters : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-amber-400 tabular-nums">
                    {row.acControls > 0 ? row.acControls : '—'}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-white tabular-nums">
                    {row.totalDevices}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-sky-400 tabular-nums">
                    {row.totalLightingGangs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review & Action Footer Prompt */}
      {summary.totals.totalFlagged > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-300 block">
                {summary.totals.totalFlagged} device(s) flagged for manual verification
              </span>
              <span className="text-[11px] text-slate-400">
                Items marked "Check this one" or flagged symbols must be confirmed before finalizing the tender.
              </span>
            </div>
          </div>
          <button
            onClick={onSwitchToReview}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition-colors"
          >
            Review Items <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
