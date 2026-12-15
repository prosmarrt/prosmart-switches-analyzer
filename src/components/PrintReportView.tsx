import React from 'react';
import { Project, SmartProtocol, SwitchHardwareType } from '../types';
import { calculateDeviceSummaries, calculateRoomBreakdown, calculateZigbeeMeshStatus, calculateFloorBreakdown } from '../utils/calculator';
import { ProSmartLogo } from './ProSmartLogo';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from '../services/smartHardwareConfig';

interface PrintReportViewProps {
  project: Project;
}

export const PrintReportView: React.FC<PrintReportViewProps> = ({ project }) => {
  const activeProtocol: SmartProtocol = project.defaultProtocol || 'zigbee';
  const activeHardware: SwitchHardwareType = project.defaultSwitchHardwareType || 'touch_push';

  const summary = calculateDeviceSummaries(project.detections);
  const roomRows = calculateRoomBreakdown(project.detections);
  const zigbeeStatus = calculateZigbeeMeshStatus(project.detections, project.zigbeeConfig);
  const floorRows = calculateFloorBreakdown(
    project.floors,
    project.detections,
    project.drawings,
    project.zigbeeConfig.hubs
  );

  return (
    <div className="print-only p-8 bg-white text-slate-900 font-sans">
      {/* Print Header with ProSmart Logo */}
      <div className="border-b-2 border-slate-900 pb-4 mb-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <ProSmartLogo size="lg" />
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">PROSMART EGYPT</h1>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 mt-1">
              Smart Home Automation · Multi-Story Electrical Drawing Quantity Report
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-600 font-mono">
          <p className="font-bold text-slate-900">Date: {project.date}</p>
          <p>Project ID: {project.id.slice(0, 12)}</p>
          <p className="text-sky-700 font-bold">{floorRows.length} Story Level(s)</p>
        </div>
      </div>

      {/* Project Metadata */}
      <div className="bg-slate-50 border border-slate-300 rounded p-4 mb-6 text-xs grid grid-cols-2 gap-2">
        <p><strong>Project Name:</strong> {project.name}</p>
        <p><strong>Client:</strong> {project.clientName || 'N/A'}</p>
        <p><strong>Location:</strong> {project.location || 'N/A'}</p>
        <p><strong>Engineer:</strong> {project.reportSettings.engineerName || 'ProSmart Technical Team'}</p>
        <p><strong>Smart Protocol:</strong> <span className="font-bold text-sky-800">{SMART_PROTOCOLS[activeProtocol]?.name || activeProtocol}</span></p>
        <p><strong>Switch Form Factor:</strong> <span className="font-bold text-indigo-800">{SWITCH_HARDWARE_TYPES[activeHardware]?.name || activeHardware}</span> ({SWITCH_HARDWARE_TYPES[activeHardware]?.formFactor})</p>
        <p className="col-span-2"><strong>Notes:</strong> {project.notes || 'All switches calculated by physical unit and confirmed gang count.'}</p>
      </div>

      {/* Section 1: Summary Table */}
      <div className="mb-6 avoid-break">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2 border-b border-slate-300 pb-1">
          1. Lighting Switch Summary (Grouped by Gang Count)
        </h2>
        <table className="w-full text-xs border border-slate-300 border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold">
              <th className="p-2 text-left">Switch Type</th>
              <th className="p-2 text-right">Physical Units</th>
              <th className="p-2 text-right">Gang Multiplier</th>
              <th className="p-2 text-right">Total Lighting Gangs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            <tr>
              <td className="p-2">1-Gang Smart Light Switch</td>
              <td className="p-2 text-right font-bold">{summary.lighting.oneGang.units}</td>
              <td className="p-2 text-right">× 1</td>
              <td className="p-2 text-right font-bold">{summary.lighting.oneGang.gangs}</td>
            </tr>
            <tr>
              <td className="p-2">2-Gang Smart Light Switch</td>
              <td className="p-2 text-right font-bold">{summary.lighting.twoGang.units}</td>
              <td className="p-2 text-right">× 2</td>
              <td className="p-2 text-right font-bold">{summary.lighting.twoGang.gangs}</td>
            </tr>
            <tr>
              <td className="p-2">3-Gang Smart Light Switch</td>
              <td className="p-2 text-right font-bold">{summary.lighting.threeGang.units}</td>
              <td className="p-2 text-right">× 3</td>
              <td className="p-2 text-right font-bold">{summary.lighting.threeGang.gangs}</td>
            </tr>
            <tr>
              <td className="p-2">4-Gang Smart Light Switch</td>
              <td className="p-2 text-right font-bold">{summary.lighting.fourGang.units}</td>
              <td className="p-2 text-right">× 4</td>
              <td className="p-2 text-right font-bold">{summary.lighting.fourGang.gangs}</td>
            </tr>
            <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
              <td className="p-2">TOTAL LIGHTING SWITCHES</td>
              <td className="p-2 text-right">{summary.lighting.totalUnits} switches</td>
              <td className="p-2 text-right">—</td>
              <td className="p-2 text-right">{summary.lighting.totalGangs} gangs</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 2: Shutter & AC Summary */}
      <div className="grid grid-cols-2 gap-4 mb-6 avoid-break">
        <div className="border border-slate-300 rounded p-3 text-xs">
          <h3 className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-2">
            2. Shutter Switches ({summary.shutters.totalUnits} Units)
          </h3>
          {Object.entries(summary.shutters.breakdownByType).map(([t, c]) => (
            <div key={t} className="flex justify-between py-0.5">
              <span>{t}</span>
              <span className="font-bold">{c} units</span>
            </div>
          ))}
        </div>

        <div className="border border-slate-300 rounded p-3 text-xs">
          <h3 className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-2">
            3. AC Controllers ({summary.acControls.totalUnits} Units)
          </h3>
          {Object.entries(summary.acControls.breakdownByType).map(([t, c]) => (
            <div key={t} className="flex justify-between py-0.5">
              <span>{t}</span>
              <span className="font-bold">{c} units</span>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Zigbee RF Mesh Coverage */}
      <div className="border border-slate-300 rounded p-3 text-xs mb-6 avoid-break bg-slate-50">
        <h3 className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-2">
          4. Zigbee 3.0 RF Mesh & Gateway Planner
        </h3>
        <div className="grid grid-cols-3 gap-2">
          <p><strong>Recommended Hubs:</strong> {zigbeeStatus.recommendedHubs} Gateway(s)</p>
          <p><strong>Current Placed Hubs:</strong> {zigbeeStatus.currentHubsCount}</p>
          <p><strong>RF Coverage:</strong> {zigbeeStatus.coveragePercentage}% in range</p>
          <p><strong>Indoor Reach Radius:</strong> {project.zigbeeConfig.indoorRadiusMeters}m ({project.zigbeeConfig.wallType})</p>
          <p><strong>Mesh Router Switches:</strong> {project.detections.filter(d => d.isZigbeeRouter).length} AC line repeaters</p>
          <p><strong>Dead Zones:</strong> {zigbeeStatus.deadZoneCount} node(s)</p>
        </div>
      </div>

      {/* Section 4: Multi-Story Building Floor Breakdown */}
      <div className="mb-6 avoid-break">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2 border-b border-slate-300 pb-1">
          4. Multi-Story Building Floor-by-Floor Breakdown
        </h2>
        <table className="w-full text-xs border border-slate-300 border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-center">
              <th className="p-1.5 text-left">Story Level & Floor</th>
              <th className="p-1.5">Drawings</th>
              <th className="p-1.5">1-Gang</th>
              <th className="p-1.5">2-Gang</th>
              <th className="p-1.5">3-Gang</th>
              <th className="p-1.5">4-Gang</th>
              <th className="p-1.5 font-bold">Total Switches</th>
              <th className="p-1.5 font-bold">Lighting Gangs</th>
              <th className="p-1.5">Shutters</th>
              <th className="p-1.5">AC Ctrl</th>
              <th className="p-1.5">Gateways</th>
              <th className="p-1.5 font-bold">Total Devices</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-center font-mono">
            {floorRows.map(row => (
              <tr key={row.floorId}>
                <td className="p-1.5 text-left font-sans font-semibold">
                  {row.level >= 0 ? `L${row.level}` : `B${Math.abs(row.level)}`} - {row.floorName}
                </td>
                <td className="p-1.5 font-sans">{row.drawingCount}</td>
                <td className="p-1.5">{row.oneGang || '—'}</td>
                <td className="p-1.5">{row.twoGang || '—'}</td>
                <td className="p-1.5">{row.threeGang || '—'}</td>
                <td className="p-1.5">{row.fourGang || '—'}</td>
                <td className="p-1.5 font-bold bg-slate-50">{row.totalLightSwitches}</td>
                <td className="p-1.5 font-bold bg-slate-50">{row.totalLightingGangs}G</td>
                <td className="p-1.5">{row.shutters || '—'}</td>
                <td className="p-1.5">{row.acControls || '—'}</td>
                <td className="p-1.5">{row.zigbeeHubs || '—'}</td>
                <td className="p-1.5 font-bold">{row.totalDevices}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold border-t-2 border-slate-400 text-center font-mono">
              <td className="p-1.5 text-left font-sans">BUILDING GRAND TOTAL</td>
              <td className="p-1.5 font-sans">{floorRows.reduce((a, r) => a + r.drawingCount, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.oneGang, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.twoGang, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.threeGang, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.fourGang, 0)}</td>
              <td className="p-1.5 text-slate-900 bg-slate-200">{floorRows.reduce((a, r) => a + r.totalLightSwitches, 0)}</td>
              <td className="p-1.5 text-slate-900 bg-slate-200">{floorRows.reduce((a, r) => a + r.totalLightingGangs, 0)}G</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.shutters, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.acControls, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.zigbeeHubs, 0)}</td>
              <td className="p-1.5">{floorRows.reduce((a, r) => a + r.totalDevices, 0)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Section 5: Room-by-Room Breakdown */}
      <div className="mb-6 avoid-break">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2 border-b border-slate-300 pb-1">
          5. Room-by-Room Device Allocation
        </h2>
        <table className="w-full text-xs border border-slate-300 border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 font-bold text-center">
              <th className="p-1.5 text-left">Room Name</th>
              <th className="p-1.5">1-Gang</th>
              <th className="p-1.5">2-Gang</th>
              <th className="p-1.5">3-Gang</th>
              <th className="p-1.5">4-Gang</th>
              <th className="p-1.5">Shutters</th>
              <th className="p-1.5">AC Ctrl</th>
              <th className="p-1.5 font-bold">Total Units</th>
              <th className="p-1.5 font-bold">Total Gangs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-center">
            {roomRows.map(r => (
              <tr key={r.room}>
                <td className="p-1.5 text-left font-medium">{r.room}</td>
                <td className="p-1.5">{r.oneGang || '-'}</td>
                <td className="p-1.5">{r.twoGang || '-'}</td>
                <td className="p-1.5">{r.threeGang || '-'}</td>
                <td className="p-1.5">{r.fourGang || '-'}</td>
                <td className="p-1.5">{r.shutters || '-'}</td>
                <td className="p-1.5">{r.acControls || '-'}</td>
                <td className="p-1.5 font-bold">{r.totalDevices}</td>
                <td className="p-1.5 font-bold">{r.totalLightingGangs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Print Footer */}
      <div className="border-t border-slate-300 pt-3 text-[10px] text-slate-500 flex justify-between">
        <span>ProSmart Egypt Smart Home Drawing Analyzer · Official BOQ Tender Document</span>
        <span>Confidential & Proprietary</span>
      </div>
    </div>
  );
};
