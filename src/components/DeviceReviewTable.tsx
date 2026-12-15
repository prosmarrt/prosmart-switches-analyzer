import React, { useState } from 'react';
import { 
  Check, 
  Trash2, 
  AlertTriangle, 
  Search, 
  Filter, 
  CheckCheck, 
  Layers, 
  Radio,
  SlidersHorizontal,
  Wifi,
  Cpu,
  Sparkles,
  Box,
  LayoutGrid,
  Sliders
} from 'lucide-react';
import { Project, DeviceDetection, DeviceCategory, ReviewStatus, SmartProtocol, SwitchHardwareType, SwitchWay } from '../types';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from '../services/smartHardwareConfig';
import { formatDetectionSource } from '../utils/detectionMapper';

interface DeviceReviewTableProps {
  project: Project;
  onUpdateDevice: (device: DeviceDetection) => void;
  onDeleteDevice: (deviceId: string) => void;
  onApproveAll: () => void;
  onSelectDeviceOnDrawing: (deviceId: string) => void;
  onUpdateAllDevices?: (devices: DeviceDetection[]) => void;
}

export const DeviceReviewTable: React.FC<DeviceReviewTableProps> = ({
  project,
  onUpdateDevice,
  onDeleteDevice,
  onApproveAll,
  onSelectDeviceOnDrawing,
  onUpdateAllDevices,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [protocolFilter, setProtocolFilter] = useState<string>('all');
  const [hardwareFilter, setHardwareFilter] = useState<string>('all');
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);

  // Filter items
  const filteredDevices = project.detections.filter(item => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        item.subType.toLowerCase().includes(q) ||
        item.room.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q));
      if (!match) return false;
    }

    // Category filter
    if (categoryFilter !== 'all') {
      if (categoryFilter === '1_gang' && (item.category !== 'light_switch' || item.gangCount !== 1)) return false;
      if (categoryFilter === '2_gang' && (item.category !== 'light_switch' || item.gangCount !== 2)) return false;
      if (categoryFilter === '3_gang' && (item.category !== 'light_switch' || item.gangCount !== 3)) return false;
      if (categoryFilter === '4_gang' && (item.category !== 'light_switch' || item.gangCount !== 4)) return false;
      if (categoryFilter === 'shutters' && item.category !== 'shutter_switch') return false;
      if (categoryFilter === 'ac_control' && item.category !== 'ac_control') return false;
      if (categoryFilter === 'gateway' && item.category !== 'gateway') return false;
      if (categoryFilter === 'unclassified' && item.category !== 'unclassified') return false;
    }

    // Status filter
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;

    // Protocol filter
    if (protocolFilter !== 'all') {
      const p = item.protocol || project.defaultProtocol || 'zigbee';
      if (p !== protocolFilter) return false;
    }

    // Hardware filter
    if (hardwareFilter !== 'all') {
      const h = item.switchHardwareType || project.defaultSwitchHardwareType || 'touch_push';
      if (h !== hardwareFilter) return false;
    }

    // Needs review toggle
    if (onlyNeedsReview && !item.needsReview && item.status !== 'flagged') return false;

    return true;
  });

  const needsReviewCount = project.detections.filter(d => d.needsReview || d.status === 'flagged').length;
  const unreviewedCount = project.detections.filter(d => d.status === 'unreviewed' || d.status === 'flagged').length;

  const handleBulkSetProtocol = (proto: SmartProtocol) => {
    if (!onUpdateAllDevices) return;
    const updated = project.detections.map(d => {
      const hw = d.switchHardwareType || project.defaultSwitchHardwareType || 'touch_push';
      return {
        ...d,
        protocol: proto,
        subType: d.category === 'light_switch' && d.gangCount ? getProductSkuDetails(proto, hw, d.category, d.gangCount).title : d.subType,
        status: 'modified' as ReviewStatus,
      };
    });
    onUpdateAllDevices(updated);
  };

  const handleBulkSetHardware = (hw: SwitchHardwareType) => {
    if (!onUpdateAllDevices) return;
    const updated = project.detections.map(d => {
      const proto = d.protocol || project.defaultProtocol || 'zigbee';
      return {
        ...d,
        switchHardwareType: hw,
        subType: d.category === 'light_switch' && d.gangCount ? getProductSkuDetails(proto, hw, d.category, d.gangCount).title : d.subType,
        status: 'modified' as ReviewStatus,
      };
    });
    onUpdateAllDevices(updated);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            Device Review & Approval Pipeline
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Audit detected smart-home units, confirm gang counts, correct room tags, and approve for tender BOQ.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onApproveAll}
            disabled={unreviewedCount === 0}
            className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
          >
            <CheckCheck className="w-4 h-4" />
            Approve All ({unreviewedCount} pending)
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Search Box */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by room, device, or notes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-300"
          >
            <option value="all">All Categories ({project.detections.length})</option>
            <option value="1_gang">1-Gang Light Switches</option>
            <option value="2_gang">2-Gang Light Switches</option>
            <option value="3_gang">3-Gang Light Switches</option>
            <option value="4_gang">4-Gang Light Switches</option>
            <option value="shutters">Shutter Switches</option>
            <option value="ac_control">AC Controllers</option>
            <option value="gateway">Smart Gateways / Hubs</option>
            <option value="unclassified">Unclassified / Flagged</option>
          </select>

          {/* Status Dropdown */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-slate-300"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="modified">Modified</option>
            <option value="flagged">Flagged</option>
          </select>

          {/* Protocol Dropdown Filter */}
          <select
            value={protocolFilter}
            onChange={e => setProtocolFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-sky-300 font-semibold uppercase"
          >
            <option value="all">All Protocols (Wi-Fi/ZB/Matter/Thread)</option>
            <option value="wifi">Wi-Fi (Direct IP)</option>
            <option value="zigbee">Zigbee 3.0 Mesh</option>
            <option value="matter">Matter Standard</option>
            <option value="thread">Thread Mesh</option>
          </select>

          {/* Switch Hardware Dropdown Filter */}
          <select
            value={hardwareFilter}
            onChange={e => setHardwareFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-indigo-300 font-semibold"
          >
            <option value="all">All Switch Hardware Styles</option>
            <option value="mini_switch">Mini Switch (In-Wall Puck)</option>
            <option value="touch_push">Touch / Push Switch Plate</option>
            <option value="knx_panel">Mini Switch Panel (KNX Style)</option>
          </select>

          {/* Check This One Filter Toggle */}
          <button
            onClick={() => setOnlyNeedsReview(!onlyNeedsReview)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              onlyNeedsReview
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            Check this one ({needsReviewCount})
          </button>
        </div>

        <span className="text-xs text-slate-500 font-mono">
          Showing {filteredDevices.length} of {project.detections.length} items
        </span>
      </div>

      {/* Bulk Architecture Quick Actions Bar */}
      {onUpdateAllDevices && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              Bulk Set Protocol:
            </span>
            {(['wifi', 'zigbee', 'matter', 'thread'] as SmartProtocol[]).map(p => (
              <button
                key={p}
                onClick={() => handleBulkSetProtocol(p)}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-slate-800 hover:bg-sky-600 hover:text-white text-slate-300 border border-slate-700 transition-colors"
                title={`Set all ${project.detections.length} devices to ${p.toUpperCase()}`}
              >
                All → {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
              Bulk Set Hardware:
            </span>
            {[
              { id: 'mini_switch' as SwitchHardwareType, label: 'Mini Switch' },
              { id: 'touch_push' as SwitchHardwareType, label: 'Touch / Push' },
              { id: 'knx_panel' as SwitchHardwareType, label: 'KNX Panel' },
            ].map(h => (
              <button
                key={h.id}
                onClick={() => handleBulkSetHardware(h.id)}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-300 border border-slate-700 transition-colors"
                title={`Set all ${project.detections.length} devices to ${h.label}`}
              >
                All → {h.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Detections Data Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold bg-slate-950/60">
                <th className="py-3 px-4">Device Classification</th>
                <th className="py-3 px-2 text-center">Gangs</th>
                <th className="py-3 px-2 text-center">Strokes</th>
                <th className="py-3 px-2 text-center">Way</th>
                <th className="py-3 px-3 text-center">Protocol</th>
                <th className="py-3 px-3 text-center">Hardware Style</th>
                <th className="py-3 px-3">Room / Boundary</th>
                <th className="py-3 px-3">Coordinates / Page</th>
                <th className="py-3 px-3 text-center">Mesh / Signal</th>
                <th className="py-3 px-3 text-center">Review Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500">
                    No devices match the current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredDevices.map(item => {
                  const itemProto = item.protocol || project.defaultProtocol || 'zigbee';
                  const itemHw = item.switchHardwareType || project.defaultSwitchHardwareType || 'touch_push';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => onSelectDeviceOnDrawing(item.id)}
                    >
                      {/* Classification */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              item.category === 'light_switch'
                                ? 'bg-sky-400'
                                : item.category === 'shutter_switch'
                                ? 'bg-emerald-400'
                                : item.category === 'ac_control'
                                ? 'bg-amber-400'
                                : item.category === 'gateway'
                                ? 'bg-purple-400'
                                : 'bg-rose-400'
                            }`}
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-200 truncate max-w-[190px]">
                                {item.subType}
                              </span>
                              {item.needsReview && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-semibold">
                                  <AlertTriangle className="w-3 h-3" />
                                  Check this one
                                </span>
                              )}
                              {(item.x === null || item.y === null) && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/40 text-[10px] font-semibold">
                                  Unplaced
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono block">
                              {formatDetectionSource(item.source)}
                            </span>
                            {item.notes && (
                              <span
                                className="text-[11px] text-slate-400 block max-w-[260px] truncate mt-0.5"
                                title={item.notes}
                              >
                                {item.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Gang Count Buttons */}
                      <td className="py-3 px-2 text-center" onClick={e => e.stopPropagation()}>
                        {item.category === 'light_switch' ? (
                          <div className="inline-flex rounded-md p-0.5 bg-slate-800 border border-slate-700">
                            {[1, 2, 3, 4].map(g => (
                              <button
                                key={g}
                                onClick={() => {
                                  const skuInfo = getProductSkuDetails(itemProto, itemHw, item.category, g);
                                  onUpdateDevice({
                                    ...item,
                                    gangCount: g,
                                    subType: skuInfo.title,
                                    needsReview: false,
                                    status: 'modified',
                                  });
                                }}
                                className={`px-1.5 py-0.5 text-[11px] font-mono font-bold rounded ${
                                  item.gangCount === g
                                    ? 'bg-sky-500 text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {g}G
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-500 font-mono">—</span>
                        )}
                      </td>

                      {/* Stroke Count (Pass 2) */}
                      <td className="py-3 px-2 text-center">
                        {item.category === 'light_switch' ? (
                          item.strokeCount !== null && item.strokeCount !== undefined ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] font-semibold text-sky-300 whitespace-nowrap">
                              {item.strokeCount} {item.strokeCount === 1 ? 'stroke' : 'strokes'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-300">
                              Unclear
                            </span>
                          )
                        ) : (
                          <span className="text-slate-500 font-mono">—</span>
                        )}
                      </td>

                      {/* Way Selector (1-Way / 2-Way) */}
                      <td className="py-3 px-2 text-center" onClick={e => e.stopPropagation()}>
                        {item.category === 'light_switch' ? (
                          <div className="inline-flex rounded-md p-0.5 bg-slate-800 border border-slate-700">
                            {([
                              { id: 'oneWay' as SwitchWay, label: '1W', title: 'One-Way (Hollow circle)' },
                              { id: 'twoWay' as SwitchWay, label: '2W', title: 'Two-Way (Filled circle)' },
                            ]).map(opt => (
                              <button
                                key={opt.id}
                                title={opt.title}
                                onClick={() =>
                                  onUpdateDevice({
                                    ...item,
                                    way: opt.id,
                                    status: 'modified',
                                  })
                                }
                                className={`px-1.5 py-0.5 text-[11px] font-mono font-bold rounded transition-colors ${
                                  item.way === opt.id
                                    ? opt.id === 'twoWay'
                                      ? 'bg-indigo-500 text-white'
                                      : 'bg-sky-500 text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-500 font-mono">—</span>
                        )}
                      </td>

                      {/* Protocol Selector */}
                      <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                        <select
                          value={itemProto}
                          onChange={e => {
                            const newProto = e.target.value as SmartProtocol;
                            const skuInfo = item.gangCount ? getProductSkuDetails(newProto, itemHw, item.category, item.gangCount) : null;
                            onUpdateDevice({
                              ...item,
                              protocol: newProto,
                              subType: item.category === 'light_switch' && skuInfo ? skuInfo.title : item.subType,
                              status: 'modified',
                            });
                          }}
                          className="px-2 py-1 text-[11px] font-bold uppercase rounded-lg bg-slate-800 border border-slate-700 text-sky-300 focus:outline-none"
                        >
                          <option value="wifi">Wi-Fi</option>
                          <option value="zigbee">Zigbee</option>
                          <option value="matter">Matter</option>
                          <option value="thread">Thread</option>
                        </select>
                      </td>

                      {/* Switch Hardware Style Selector */}
                      <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                        <select
                          value={itemHw}
                          onChange={e => {
                            const newHw = e.target.value as SwitchHardwareType;
                            const skuInfo = item.gangCount ? getProductSkuDetails(itemProto, newHw, item.category, item.gangCount) : null;
                            onUpdateDevice({
                              ...item,
                              switchHardwareType: newHw,
                              subType: item.category === 'light_switch' && skuInfo ? skuInfo.title : item.subType,
                              status: 'modified',
                            });
                          }}
                          className="px-2 py-1 text-[11px] font-medium rounded-lg bg-slate-800 border border-slate-700 text-indigo-300 focus:outline-none"
                        >
                          <option value="mini_switch">Mini Switch (In-Wall)</option>
                          <option value="touch_push">Touch / Push Switch</option>
                          <option value="knx_panel">Mini Switch Panel (KNX Style)</option>
                        </select>
                      </td>

                      {/* Room Assignment */}
                      <td className="py-3 px-3" onClick={e => e.stopPropagation()}>
                        <input
                          type="text"
                          value={item.room}
                          onChange={e =>
                            onUpdateDevice({
                              ...item,
                              room: e.target.value,
                              status: 'modified',
                            })
                          }
                          className="px-2 py-1 bg-slate-800/80 border border-slate-700 rounded text-slate-200 font-medium text-xs w-36 focus:w-48 transition-all"
                        />
                      </td>

                      {/* Coordinates */}
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-400">
                        {item.x === null || item.y === null ? (
                          <div className="flex items-center gap-1.5">
                            <span>P{item.pageNumber} ·</span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/40 text-[10px] font-semibold font-sans">
                              Unplaced
                            </span>
                          </div>
                        ) : (
                          <span>P{item.pageNumber} · X:{item.x}, Y:{item.y}</span>
                        )}
                      </td>

                      {/* Zigbee Signal */}
                      <td className="py-3 px-3 text-center">
                        {item.x === null || item.y === null ? (
                          <span className="text-[11px] font-medium text-slate-400">Unplaced</span>
                        ) : (
                          <span
                            className={`text-[11px] font-medium ${
                              item.zigbeeSignalLevel === 'unreachable'
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {item.zigbeeSignalLevel === 'unreachable' ? 'Dead Zone' : 'Mesh OK'}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            item.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : item.status === 'flagged'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : item.status === 'modified'
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() =>
                              onUpdateDevice({
                                ...item,
                                status: item.status === 'approved' ? 'unreviewed' : 'approved',
                                needsReview: item.status === 'approved' ? item.needsReview : false,
                              })
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              item.status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                                : 'text-slate-400 hover:text-white hover:bg-slate-800'
                            }`}
                            title="Approve / Unapprove"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() =>
                              onUpdateDevice({
                                ...item,
                                status: item.status === 'flagged' ? 'unreviewed' : 'flagged',
                                needsReview: item.status !== 'flagged',
                              })
                            }
                            className={`p-1.5 rounded-lg transition-colors ${
                              item.status === 'flagged'
                                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                                : 'text-slate-400 hover:text-amber-300 hover:bg-amber-500/10'
                            }`}
                            title="Flag / Unflag for Review"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onDeleteDevice(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Remove Detection"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
