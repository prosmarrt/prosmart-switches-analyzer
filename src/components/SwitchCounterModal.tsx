import React, { useState } from 'react';
import { 
  Zap, 
  Check, 
  Layers, 
  X, 
  Sparkles, 
  ArrowRight, 
  Loader2, 
  Sliders, 
  Building2,
  FileText,
  Radio,
  Wifi,
  Cpu,
  Box,
  LayoutGrid
} from 'lucide-react';
import { Project, DeviceDetection, DrawingFile, SmartProtocol, SwitchHardwareType, DrawingBuildingInfo } from '../types';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from '../services/smartHardwareConfig';
import { analyzeDrawingViaServer } from '../utils/detectionMapper';

interface SwitchCounterModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  activeDrawing: DrawingFile | undefined;
  onApplyDetections: (detections: DeviceDetection[]) => void;
  onUpdateDrawingStatus?: (
    drawingId: string,
    status: DrawingFile['status'],
    error?: string,
    metadata?: {
      building?: DrawingBuildingInfo;
      unreadable?: string[];
      drawingNotes?: string;
      complete?: boolean;
      unreadAreas?: string[];
    }
  ) => void;
  onShowToast?: (message: string, type: 'error' | 'success' | 'info') => void;
  onSwitchToViewer: () => void;
  onSwitchToReview: () => void;
}

export const SwitchCounterModal: React.FC<SwitchCounterModalProps> = ({
  isOpen,
  onClose,
  project,
  activeDrawing,
  onApplyDetections,
  onUpdateDrawingStatus,
  onShowToast,
  onSwitchToViewer,
  onSwitchToReview,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [results, setResults] = useState<{
    oneGang: number;
    twoGang: number;
    threeGang: number;
    fourGang: number;
    unknownGang: number;
    oneWayUnits: number;
    oneWayGangs: number;
    twoWayUnits: number;
    twoWayGangs: number;
    totalSwitches: number;
    totalGangs: number;
    shutters: number;
    acControls: number;
    gateways: number;
    needsReviewCount: number;
    complete: boolean;
    unreadAreas: string[];
  } | null>(null);

  const [temporaryDetections, setTemporaryDetections] = useState<DeviceDetection[]>([]);
  const [modalProtocol, setModalProtocol] = useState<SmartProtocol>(project.defaultProtocol || 'zigbee');
  const [modalHardware, setModalHardware] = useState<SwitchHardwareType>(project.defaultSwitchHardwareType || 'touch_push');

  if (!isOpen) return null;

  const handleStartCounting = async () => {
    if (!activeDrawing || !activeDrawing.dataUrl) {
      const msg = 'Please upload or select a drawing before running the switch counter.';
      setErrorMessage(msg);
      onShowToast?.(msg, 'error');
      return;
    }

    setIsScanning(true);
    setErrorMessage(null);
    setResults(null);
    const activePage = activeDrawing.activePage || 1;
    onUpdateDrawingStatus?.(activeDrawing.id, 'analyzing', undefined);

    try {
      const analysis = await analyzeDrawingViaServer(project, activeDrawing, activePage);
      const newDetections = analysis.detections;

      onUpdateDrawingStatus?.(activeDrawing.id, 'analyzed', undefined, {
        building: analysis.building,
        unreadable: analysis.unreadable,
        drawingNotes: analysis.drawingNotes,
        complete: analysis.complete,
        unreadAreas: analysis.unreadAreas,
      });

      let oneG = 0;
      let twoG = 0;
      let threeG = 0;
      let fourG = 0;
      let unknownG = 0;
      let oneWayUnits = 0;
      let oneWayGangs = 0;
      let twoWayUnits = 0;
      let twoWayGangs = 0;
      let shut = 0;
      let ac = 0;
      let gw = 0;
      let needsRev = 0;

      newDetections.forEach(d => {
        if (d.needsReview) needsRev++;
        if (d.category === 'light_switch') {
          if (d.gangCount === 1) oneG++;
          else if (d.gangCount === 2) twoG++;
          else if (d.gangCount === 3) threeG++;
          else if (d.gangCount === 4) fourG++;
          else unknownG++;

          const g = d.gangCount && d.gangCount > 0 ? d.gangCount : 0;
          if (d.way === 'oneWay') {
            oneWayUnits++;
            oneWayGangs += g;
          } else if (d.way === 'twoWay') {
            twoWayUnits++;
            twoWayGangs += g;
          }
        } else if (d.category === 'shutter_switch') shut++;
        else if (d.category === 'ac_control') ac++;
        else if (d.category === 'gateway') gw++;
      });

      const totalSw = oneG + twoG + threeG + fourG + unknownG;
      const totalG = oneG * 1 + twoG * 2 + threeG * 3 + fourG * 4;

      setResults({
        oneGang: oneG,
        twoGang: twoG,
        threeGang: threeG,
        fourGang: fourG,
        unknownGang: unknownG,
        oneWayUnits,
        oneWayGangs,
        twoWayUnits,
        twoWayGangs,
        totalSwitches: totalSw,
        totalGangs: totalG,
        shutters: shut,
        acControls: ac,
        gateways: gw,
        needsReviewCount: needsRev,
        complete: analysis.complete,
        unreadAreas: analysis.unreadAreas,
      });

      setTemporaryDetections(newDetections);
      onShowToast?.(
        analysis.complete
          ? `Analysis complete: ${newDetections.length} symbol(s) detected on ${activeDrawing.name}.`
          : `Analysis incomplete: unread area(s) [${analysis.unreadAreas.join(', ')}] — partial count shown.`,
        !analysis.complete ? 'info' : newDetections.length > 0 ? 'success' : 'info'
      );
    } catch (err: any) {
      const msg = err?.message || 'Drawing analysis failed.';
      console.error(err);
      setErrorMessage(msg);
      onUpdateDrawingStatus?.(activeDrawing.id, 'error', msg);
      onShowToast?.(msg, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleApply = () => {
    if (activeDrawing) {
      const activePage = activeDrawing.activePage || 1;
      const otherDetections = project.detections.filter(
        d => d.drawingId !== activeDrawing.id || (d.pageNumber || 1) !== activePage
      );
      const tagged = temporaryDetections.map(d => ({
        ...d,
        protocol: modalProtocol,
        switchHardwareType: modalHardware,
        subType: d.category === 'light_switch' && d.gangCount
          ? getProductSkuDetails(modalProtocol, modalHardware, d.category, d.gangCount).title
          : d.subType,
      }));
      onApplyDetections([...otherDetections, ...tagged]);
    }
    onClose();
    onSwitchToViewer();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-xl p-6 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl space-y-4 my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
              <Zap className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Automatic Light Switch & Device Counter
              </h2>
              <p className="text-xs text-slate-400">
                Identify and tally 1-Gang, 2-Gang, 3-Gang, and 4-Gang switches shown on drawing.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-sm p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Communication Protocol & Switch Hardware Quick Selector */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
          {/* Protocol Row */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              Protocol:
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-slate-900 border border-slate-800">
              {(['wifi', 'zigbee', 'matter', 'thread'] as SmartProtocol[]).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setModalProtocol(p)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all uppercase ${
                    modalProtocol === p
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Switch Hardware Row */}
          <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-900">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
              Switch Style:
            </span>
            <div className="inline-flex rounded-lg p-0.5 bg-slate-900 border border-slate-800">
              {[
                { id: 'mini_switch' as SwitchHardwareType, label: 'Mini Switch (In-Wall)' },
                { id: 'touch_push' as SwitchHardwareType, label: 'Touch / Push Plate' },
                { id: 'knx_panel' as SwitchHardwareType, label: 'Mini Panel (KNX Style)' },
              ].map(h => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setModalHardware(h.id)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-all ${
                    modalHardware === h.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Drawing Context Banner */}
        <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-400" />
            <div>
              <span className="font-semibold text-slate-200 block truncate max-w-xs">
                {activeDrawing?.name || 'No Drawing Selected'}
              </span>
              <span className="text-[11px] text-slate-400">
                Page {activeDrawing?.activePage || 1} of {activeDrawing?.pageCount || 1} · {activeDrawing?.fileType?.toUpperCase()} Format
              </span>
            </div>
          </div>

          <button
            onClick={handleStartCounting}
            disabled={isScanning || !activeDrawing?.dataUrl}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white font-bold rounded-lg shadow-lg shadow-sky-950 transition-all text-xs"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                Start Counting Switches
              </>
            )}
          </button>
        </div>

        {/* Real Analyzing State */}
        {isScanning && (
          <div className="p-4 rounded-xl bg-slate-950 border border-sky-500/40 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-sky-400 font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Analyzing... Inspecting floor plan symbols on the server.</span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div className="bg-sky-400 h-full w-2/3 animate-pulse" />
            </div>
          </div>
        )}

        {/* Server Error Box */}
        {errorMessage && !isScanning && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs leading-relaxed">
            {errorMessage}
          </div>
        )}

        {/* Results Card */}
        {results && !isScanning && (
          <div className="space-y-4">
            <div className={`p-4 rounded-xl bg-slate-950 border space-y-3 ${results.complete ? 'border-emerald-500/30' : 'border-rose-500/50'}`}>
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 gap-2 flex-wrap">
                <span className={`text-xs font-bold flex items-center gap-1.5 ${results.complete ? 'text-emerald-400' : 'text-rose-300'}`}>
                  <Check className={`w-4 h-4 ${results.complete ? 'text-emerald-400' : 'text-rose-400'}`} />
                  {results.complete
                    ? 'Drawing Switch Counts Calculated'
                    : 'Incomplete Analysis — Partial Count Only'}
                </span>
                <span className="text-xs font-mono font-bold text-sky-400">
                  {results.totalSwitches} Physical Switches · {results.totalGangs} Gangs
                </span>
              </div>

              {!results.complete && results.unreadAreas.length > 0 && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                  Unread quadrant(s) after retries: <strong>{results.unreadAreas.join(', ')}</strong>. Do not treat this partial count as final.
                </div>
              )}

              {/* Breakdown Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">
                  <span className="text-[11px] text-slate-400 font-sans block">1-Gang Switch</span>
                  <span className="text-lg font-bold text-sky-400 tabular-nums">{results.oneGang}</span>
                  <span className="text-[10px] text-slate-500 block">={results.oneGang * 1} gangs</span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">
                  <span className="text-[11px] text-slate-400 font-sans block">2-Gang Switch</span>
                  <span className="text-lg font-bold text-blue-400 tabular-nums">{results.twoGang}</span>
                  <span className="text-[10px] text-slate-500 block">={results.twoGang * 2} gangs</span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">
                  <span className="text-[11px] text-slate-400 font-sans block">3-Gang Switch</span>
                  <span className="text-lg font-bold text-indigo-400 tabular-nums">{results.threeGang}</span>
                  <span className="text-[10px] text-slate-500 block">={results.threeGang * 3} gangs</span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">
                  <span className="text-[11px] text-slate-400 font-sans block">4-Gang Switch</span>
                  <span className="text-lg font-bold text-purple-400 tabular-nums">{results.fourGang}</span>
                  <span className="text-[10px] text-slate-500 block">={results.fourGang * 4} gangs</span>
                </div>
              </div>

              {/* 1-Way vs 2-Way Breakdown */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-300 font-sans">1-Way (Hollow)</span>
                  <span className="text-sky-300 font-bold">
                    {results.oneWayUnits} units · {results.oneWayGangs}G
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-300 font-sans">2-Way (Filled)</span>
                  <span className="text-indigo-300 font-bold">
                    {results.twoWayUnits} units · {results.twoWayGangs}G
                  </span>
                </div>
              </div>

              {/* Auxiliary Devices */}
              <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                <span>Motorized Shutters: <strong className="text-emerald-400">{results.shutters} units</strong></span>
                <span>AC Thermostats: <strong className="text-amber-400">{results.acControls} units</strong></span>
                <span>Gateways: <strong className="text-purple-400">{results.gateways} units</strong></span>
                {results.needsReviewCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold">
                    {results.needsReviewCount} Check this one
                  </span>
                )}
              </div>
            </div>

            {/* Confirmation & Navigation Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  handleApply();
                  onSwitchToReview();
                }}
                className="px-3.5 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-lg transition-colors"
              >
                Review Item-by-Item
              </button>
              <button
                onClick={handleApply}
                className="px-4 py-2 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Apply & Highlight on Drawing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
