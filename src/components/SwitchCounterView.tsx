import React, { useState } from 'react';
import { 
  Zap, 
  Sparkles, 
  CheckCircle2, 
  FileText, 
  Upload, 
  Trash2, 
  Plus, 
  Minus, 
  Eye, 
  Layers, 
  Loader2, 
  AlertTriangle,
  Sliders,
  Check,
  ShieldCheck,
  Building2,
  Maximize2
} from 'lucide-react';
import { Project, DeviceDetection, DrawingFile, SmartProtocol, SwitchHardwareType, DrawingBuildingInfo, SwitchWay } from '../types';
import { ProSmartLogo } from './ProSmartLogo';
import { SmartArchitectureBar } from './SmartArchitectureBar';
import { ProtocolSelectorModal } from './ProtocolSelectorModal';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from '../services/smartHardwareConfig';
import { analyzeDrawingViaServer } from '../utils/detectionMapper';
import { ConfirmModal } from './ConfirmModal';
import { CodeCounterSettings } from '../utils/switchCounterEngine';

interface SwitchCounterViewProps {
  project: Project;
  activeDrawingId: string;
  onSelectDrawing: (id: string) => void;
  onUpdateProjectDetections: (detections: DeviceDetection[]) => void;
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
  onAddDetection: (detection: Omit<DeviceDetection, 'id'>) => void;
  onDeleteDetection: (id: string) => void;
  onSwitchToViewer: () => void;
  onSwitchToReview: () => void;
  onSwitchToSummary: () => void;
  onUpdateProjectProtocol?: (protocol: SmartProtocol) => void;
  onUpdateProjectHardware?: (hardware: SwitchHardwareType) => void;
  onOpenProtocolModal?: () => void;
}

export const SwitchCounterView: React.FC<SwitchCounterViewProps> = ({
  project,
  activeDrawingId,
  onSelectDrawing,
  onUpdateProjectDetections,
  onUpdateDrawingStatus,
  onShowToast,
  onAddDetection,
  onDeleteDetection,
  onSwitchToViewer,
  onSwitchToReview,
  onSwitchToSummary,
  onUpdateProjectProtocol,
  onUpdateProjectHardware,
  onOpenProtocolModal,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [selectedGangFilter, setSelectedGangFilter] = useState<number | 'all'>('all');
  const [isLocalProtocolModalOpen, setIsLocalProtocolModalOpen] = useState(false);
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState(false);

  const [codeSettings, setCodeSettings] = useState<CodeCounterSettings>({
    inkThreshold: 140,
    minRadius: 4,
    maxRadius: 14,
    ringCoverage: 0.6,
  });
  const [codeCrops, setCodeCrops] = useState<{ id: string; dataUrl: string; label: string; strokeCount: number; way: SwitchWay }[]>([]);
  const [showCodeSettings, setShowCodeSettings] = useState(false);

  const activeProtocol: SmartProtocol = project.defaultProtocol || 'zigbee';
  const activeHardware: SwitchHardwareType = project.defaultSwitchHardwareType || 'touch_push';

  const activeDrawing = project.drawings.find(d => d.id === activeDrawingId) || project.drawings[0];
  const activePage = activeDrawing?.activePage || 1;

  // Filter detections for the active drawing
  const currentDetections = project.detections.filter(
    d => (!d.drawingId || d.drawingId === activeDrawing?.id) && (d.pageNumber === activePage || !d.pageNumber)
  );

  // Lighting switch gang calculations (only from real detections that exist)
  const oneGangDetections = currentDetections.filter(d => d.category === 'light_switch' && d.gangCount === 1);
  const twoGangDetections = currentDetections.filter(d => d.category === 'light_switch' && d.gangCount === 2);
  const threeGangDetections = currentDetections.filter(d => d.category === 'light_switch' && d.gangCount === 3);
  const fourGangDetections = currentDetections.filter(d => d.category === 'light_switch' && d.gangCount === 4);
  const otherGangLightDetections = currentDetections.filter(
    d => d.category === 'light_switch' && (!d.gangCount || d.gangCount < 1 || d.gangCount > 4)
  );
  const needsReviewDetections = currentDetections.filter(d => d.needsReview);

  const totalLightSwitches =
    oneGangDetections.length +
    twoGangDetections.length +
    threeGangDetections.length +
    fourGangDetections.length +
    otherGangLightDetections.length;
  const totalLightingGangs =
    oneGangDetections.length * 1 +
    twoGangDetections.length * 2 +
    threeGangDetections.length * 3 +
    fourGangDetections.length * 4;

  const lightSwitches = currentDetections.filter(d => d.category === 'light_switch');
  const oneWaySwitches = lightSwitches.filter(d => d.way === 'oneWay');
  const twoWaySwitches = lightSwitches.filter(d => d.way === 'twoWay');
  const unspecifiedWaySwitches = lightSwitches.filter(d => !d.way);

  const sumGangs = (list: DeviceDetection[]) =>
    list.reduce((sum, item) => sum + (item.gangCount && item.gangCount > 0 ? item.gangCount : 0), 0);

  const oneWayTotalUnits = oneWaySwitches.length;
  const oneWayTotalGangs = sumGangs(oneWaySwitches);
  const twoWayTotalUnits = twoWaySwitches.length;
  const twoWayTotalGangs = sumGangs(twoWaySwitches);
  const unspecifiedWayUnits = unspecifiedWaySwitches.length;
  const unspecifiedWayGangs = sumGangs(unspecifiedWaySwitches);

  // Segregated categories
  const shutterDetections = currentDetections.filter(d => d.category === 'shutter_switch');
  const acDetections = currentDetections.filter(d => d.category === 'ac_control');
  const gatewayDetections = currentDetections.filter(d => d.category === 'gateway');

  // Run switch auto-detection strictly via server API with deterministic client-side counter
  const handleRunAutoScan = async () => {
    if (!activeDrawing || !activeDrawing.dataUrl) {
      onShowToast?.('Please select or upload a drawing before analyzing.', 'error');
      return;
    }

    setIsScanning(true);
    onUpdateDrawingStatus?.(activeDrawing.id, 'analyzing', undefined);

    try {
      const analysis = await analyzeDrawingViaServer(project, activeDrawing, activePage, codeSettings);
      if (analysis.crops) {
        setCodeCrops(analysis.crops);
      }

      const otherPageDetections = project.detections.filter(
        d => d.drawingId !== activeDrawing.id || (d.pageNumber || 1) !== activePage
      );
      onUpdateProjectDetections([...otherPageDetections, ...analysis.detections]);
      onUpdateDrawingStatus?.(activeDrawing.id, 'analyzed', undefined, {
        building: analysis.building,
        unreadable: analysis.unreadable,
        drawingNotes: analysis.drawingNotes,
        complete: analysis.complete,
        unreadAreas: analysis.unreadAreas,
      });

      const checkCount = analysis.detections.filter(d => d.needsReview).length;
      const msg = !analysis.complete
        ? `Counted by code incomplete for ${activeDrawing.name}: unread area(s) [${analysis.unreadAreas.join(', ')}] — partial count shown.`
        : analysis.detections.length === 0
        ? `Counted by code finished for ${activeDrawing.name}: no control symbols detected on this page.`
        : `Counted by code: found ${analysis.detections.length} switch item(s)${
            checkCount > 0 ? ` (${checkCount} marked "Check this one")` : ''
          }.`;
      onShowToast?.(
        msg,
        !analysis.complete ? 'info' : analysis.detections.length > 0 ? 'success' : 'info'
      );
    } catch (err: any) {
      const errMsg = err?.message || 'Drawing analysis failed.';
      console.error(err);
      onUpdateDrawingStatus?.(activeDrawing.id, 'error', errMsg);
      onShowToast?.(errMsg, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  // Quick manual switch increment
  const handleQuickAddSwitch = (gang: number, category: DeviceDetection['category'] = 'light_switch') => {
    if (!activeDrawing) return;
    const skuInfo = getProductSkuDetails(activeProtocol, activeHardware, category, gang);

    onAddDetection({
      projectId: project.id,
      drawingId: activeDrawing.id,
      pageNumber: activePage,
      floorId: activeDrawing.floorId,
      category,
      gangCount: category === 'light_switch' ? gang : null,
      way: category === 'light_switch' ? 'oneWay' : null,
      subType: skuInfo.title,
      room: selectedRoom !== 'all' ? selectedRoom : 'Living Area',
      x: 500 + Math.floor((Math.random() - 0.5) * 300),
      y: 500 + Math.floor((Math.random() - 0.5) * 300),
      status: 'approved',
      source: 'manual',
      protocol: activeProtocol,
      switchHardwareType: activeHardware,
      isZigbeeRouter: true,
      notes: `Added by hand via Switch Counter (${skuInfo.sku})`,
    });
  };

  const handleQuickDecrementSwitch = (gang: number, category: DeviceDetection['category'] = 'light_switch') => {
    const match = currentDetections.find(
      d => d.category === category && (category !== 'light_switch' || d.gangCount === gang)
    );
    if (match) {
      onDeleteDetection(match.id);
    }
  };

  // Clear all switches on this drawing
  const handleClearDrawingSwitches = () => {
    setIsConfirmResetOpen(true);
  };

  const confirmClearDrawingSwitches = () => {
    const remaining = project.detections.filter(
      d => d.drawingId !== activeDrawing?.id || (d.pageNumber || 1) !== activePage
    );
    onUpdateProjectDetections(remaining);
    setIsConfirmResetOpen(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-950 text-slate-100">
      {/* Top 2-Line Control Header */}
      <div className="p-3.5 border-b border-slate-800 bg-slate-900/95 backdrop-blur flex flex-col gap-2.5">
        {/* LINE 1: Branding, Drawing Selector & Primary AI Scan */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ProSmartLogo size="md" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black text-white tracking-tight flex items-center gap-1.5">
                  Light Switch Counter & Gang Classifier
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-sky-500/10 text-sky-300 border border-sky-500/30 rounded-md">
                  ProSmart Core
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Automatically identifies S1, S2, S3, S4 switch symbols and tallies electrical circuit gangs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Drawing Switcher */}
            {project.drawings.length > 1 && (
              <div className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700">
                <span className="text-[11px] text-slate-400 font-medium">Drawing:</span>
                <select
                  value={activeDrawing?.id}
                  onChange={e => onSelectDrawing(e.target.value)}
                  className="text-xs bg-transparent text-sky-300 font-semibold focus:outline-none max-w-[170px] truncate"
                >
                  {project.drawings.map(d => (
                    <option key={d.id} value={d.id} className="bg-slate-900 text-white">
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Primary Scan Button */}
            <button
              onClick={handleRunAutoScan}
              disabled={isScanning || !activeDrawing?.dataUrl}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg shadow-sky-950 transition-all border border-sky-300/40"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Scan & Count Switches</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* SMART ARCHITECTURE BAR: Wi-Fi, Zigbee, Matter, Thread & Mini Switch, Touch/Push, KNX Panel */}
        <SmartArchitectureBar
          activeProtocol={activeProtocol}
          activeHardware={activeHardware}
          onChangeProtocol={proto => {
            if (onUpdateProjectProtocol) onUpdateProjectProtocol(proto);
          }}
          onChangeHardware={hw => {
            if (onUpdateProjectHardware) onUpdateProjectHardware(hw);
          }}
          onOpenDetailedModal={() => {
            if (onOpenProtocolModal) {
              onOpenProtocolModal();
            } else {
              setIsLocalProtocolModalOpen(true);
            }
          }}
        />

        {/* LINE 2: Gang Classification Badges, Room Filter & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800/80">
          {/* Quick Gang Category Badges */}
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <span className="text-slate-400 font-semibold text-[11px] mr-0.5">Filter Gangs:</span>
            <button
              onClick={() => setSelectedGangFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedGangFilter === 'all'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              All ({totalLightSwitches})
            </button>
            <button
              onClick={() => setSelectedGangFilter(1)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedGangFilter === 1
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              1-Gang ({oneGangDetections.length})
            </button>
            <button
              onClick={() => setSelectedGangFilter(2)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedGangFilter === 2
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              2-Gang ({twoGangDetections.length})
            </button>
            <button
              onClick={() => setSelectedGangFilter(3)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedGangFilter === 3
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              3-Gang ({threeGangDetections.length})
            </button>
            <button
              onClick={() => setSelectedGangFilter(4)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedGangFilter === 4
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              4-Gang ({fourGangDetections.length})
            </button>
            <span className="text-slate-600">|</span>
            <span className="text-[11px] text-emerald-400 font-mono">
              Shutters: {shutterDetections.length}
            </span>
            <span className="text-[11px] text-amber-400 font-mono">
              AC: {acDetections.length}
            </span>
            <span className="text-[11px] text-purple-400 font-mono">
              Gateways: {gatewayDetections.length}
            </span>
            {needsReviewDetections.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold text-[11px]">
                Check this one: {needsReviewDetections.length}
              </span>
            )}
          </div>

          {/* Right Action Tools */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearDrawingSwitches}
              disabled={currentDetections.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-rose-300 hover:text-white bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 rounded-lg transition-colors disabled:opacity-40"
              title="Clear all switches on this drawing"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Reset Counts</span>
            </button>

            <button
              onClick={onSwitchToViewer}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>Inspect CAD Canvas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Analyzing status banner */}
      {isScanning && (
        <div className="px-6 py-3 bg-sky-950/70 border-b border-sky-500/30 flex items-center justify-between text-xs animate-pulse">
          <div className="flex items-center gap-2 text-sky-300 font-semibold">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Analyzing... Reading floor plan symbols on server ({activeDrawing?.name})</span>
          </div>
          <span className="font-mono text-sky-400">Page {activePage}</span>
        </div>
      )}

      {/* Drawing Plan Notes (if present from analysis) */}
      {!isScanning && activeDrawing && (activeDrawing.drawingNotes || activeDrawing.building || (activeDrawing.unreadable && activeDrawing.unreadable.length > 0)) && (
        <div className="px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center gap-4 text-xs">
          {activeDrawing.drawingNotes && (
            <span className="text-sky-200">
              <strong className="text-sky-400">Sheet & Plan Notes:</strong> {activeDrawing.drawingNotes}
            </span>
          )}
          {activeDrawing.building && (
            <span className="text-slate-300">
              <strong className="text-sky-300">Wall Note:</strong> {activeDrawing.building.wallThicknessNote}
              {activeDrawing.building.dimensions.length > 0 && (
                <span className="text-slate-400 ml-2">
                  · Dimensions: {activeDrawing.building.dimensions.join(', ')}
                </span>
              )}
            </span>
          )}
          {activeDrawing.unreadable && activeDrawing.unreadable.length > 0 && (
            <span className="text-amber-300">
              <strong>Unreadable:</strong> {activeDrawing.unreadable.join('; ')}
            </span>
          )}
          {activeDrawing.analysisComplete === false && activeDrawing.unreadAreas && activeDrawing.unreadAreas.length > 0 && (
            <span className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 font-semibold">
              Incomplete analysis — unread area(s): {activeDrawing.unreadAreas.join(', ')} (partial total, not final)
            </span>
          )}
        </div>
      )}

      {/* Main Workspace: Left Stats & Right Visual Preview */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Counted by Code Panel & Settings */}
        <div className="p-4 rounded-2xl bg-slate-900 border border-sky-500/30 space-y-4 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Counted by Code (Deterministic Engine)
              </h3>
            </div>
            <button
              onClick={() => setShowCodeSettings(prev => !prev)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              {showCodeSettings ? 'Hide Settings' : 'Tuning Settings'}
            </button>
          </div>

          {showCodeSettings && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 text-[11px] mb-1">
                  Ink Threshold ({codeSettings.inkThreshold}/255)
                </label>
                <input
                  type="range"
                  min="80"
                  max="220"
                  value={codeSettings.inkThreshold}
                  onChange={e => setCodeSettings({ ...codeSettings, inkThreshold: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-[11px] mb-1">
                  Min Radius ({codeSettings.minRadius} px)
                </label>
                <input
                  type="number"
                  min="2"
                  max="8"
                  value={codeSettings.minRadius}
                  onChange={e => setCodeSettings({ ...codeSettings, minRadius: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-[11px] mb-1">
                  Max Radius ({codeSettings.maxRadius} px)
                </label>
                <input
                  type="number"
                  min="10"
                  max="25"
                  value={codeSettings.maxRadius}
                  onChange={e => setCodeSettings({ ...codeSettings, maxRadius: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-[11px] mb-1">
                  Ring Coverage ({Math.round(codeSettings.ringCoverage * 100)}%)
                </label>
                <input
                  type="range"
                  min="0.3"
                  max="0.9"
                  step="0.05"
                  value={codeSettings.ringCoverage}
                  onChange={e => setCodeSettings({ ...codeSettings, ringCoverage: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          )}

          {codeCrops.length > 0 && (
            <div>
              <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Detected Glyphs Gallery ({codeCrops.length} counted by code)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 max-h-48 overflow-y-auto p-1 bg-slate-950/60 rounded-xl border border-slate-800">
                {codeCrops.map(crop => (
                  <div key={crop.id} className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-center flex flex-col items-center">
                    <img src={crop.dataUrl} alt={crop.label} className="w-10 h-10 object-contain bg-white rounded border border-slate-700 mb-1" />
                    <span className="text-[10px] font-mono font-bold text-sky-300 truncate w-full">
                      {crop.strokeCount}G ({crop.way === 'twoWay' ? '2W' : '1W'})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Core Counting Summary Board */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-sky-400" />
              Lighting Switch Gang Summary (Drawing: {activeDrawing?.name || 'No drawing'})
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {activeDrawing?.analysisComplete === false && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px] font-bold">
                  Partial Count (Incomplete)
                </span>
              )}
              <span className="text-slate-400">
                {activeDrawing?.analysisComplete === false ? 'Partial Physical Switches:' : 'Total Physical Switches:'}
              </span>
              <span className="font-mono font-bold text-sky-400 text-sm tabular-nums">
                {totalLightSwitches} units
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-400">
                {activeDrawing?.analysisComplete === false ? 'Partial Lighting Gangs:' : 'Total Lighting Gangs:'}
              </span>
              <span className="font-mono font-bold text-emerald-400 text-sm tabular-nums">
                {totalLightingGangs} gangs
              </span>
            </div>
          </div>

          {/* One-Way vs Two-Way Switch Totals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            <div className="px-4 py-3 rounded-xl bg-slate-900 border border-sky-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-sky-300 bg-transparent shrink-0" />
                <div>
                  <span className="text-xs font-bold text-white block">One-Way Switches (1W · Hollow)</span>
                  <span className="text-[11px] text-slate-400">
                    1G: {oneWaySwitches.filter(d => d.gangCount === 1).length} · 2G: {oneWaySwitches.filter(d => d.gangCount === 2).length} · 3G: {oneWaySwitches.filter(d => d.gangCount === 3).length} · 4G: {oneWaySwitches.filter(d => d.gangCount === 4).length}
                  </span>
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-base font-extrabold text-sky-300 block tabular-nums">{oneWayTotalUnits} units</span>
                <span className="text-xs font-semibold text-emerald-400 tabular-nums">{oneWayTotalGangs} gangs</span>
              </div>
            </div>

            <div className="px-4 py-3 rounded-xl bg-slate-900 border border-indigo-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-indigo-300 bg-indigo-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-white block">Two-Way Switches (2W · Filled)</span>
                  <span className="text-[11px] text-slate-400">
                    1G: {twoWaySwitches.filter(d => d.gangCount === 1).length} · 2G: {twoWaySwitches.filter(d => d.gangCount === 2).length} · 3G: {twoWaySwitches.filter(d => d.gangCount === 3).length} · 4G: {twoWaySwitches.filter(d => d.gangCount === 4).length}
                    {unspecifiedWayUnits > 0 ? ` · Unspecified: ${unspecifiedWayUnits}u/${unspecifiedWayGangs}G` : ''}
                  </span>
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-base font-extrabold text-indigo-300 block tabular-nums">{twoWayTotalUnits} units</span>
                <span className="text-xs font-semibold text-emerald-400 tabular-nums">{twoWayTotalGangs} gangs</span>
              </div>
            </div>
          </div>

          {/* 4 Gang Cards */}
          {(() => {
            const sku1 = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 1);
            const sku2 = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 2);
            const sku3 = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 3);
            const sku4 = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 4);
            const hwMeta = SWITCH_HARDWARE_TYPES[activeHardware];

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1-Gang Switch Card */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-sky-500/30 hover:border-sky-500/60 transition-all flex flex-col justify-between shadow-lg shadow-slate-950/40">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        1-GANG
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">× 1 gang/unit</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                        {oneGangDetections.length}
                      </span>
                      <span className="text-xs font-mono font-semibold text-sky-400">
                        = {oneGangDetections.length * 1} Gangs
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Single lighting control key</p>

                    {/* Specified Hardware SKU Block */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                        <span className="text-sky-300 font-bold">{sku1.sku}</span>
                        <span className="text-indigo-400 font-semibold">{hwMeta.shortName}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate" title={sku1.title}>
                        {sku1.title}
                      </p>
                    </div>
                  </div>

                  {/* Quick Adjust Buttons */}
                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Manual adjustments:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickDecrementSwitch(1)}
                        disabled={oneGangDetections.length === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                        title="Remove 1-Gang switch"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleQuickAddSwitch(1)}
                        className="p-1 rounded bg-sky-600 hover:bg-sky-500 text-white"
                        title="Add 1-Gang switch"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2-Gang Switch Card */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-blue-500/30 hover:border-blue-500/60 transition-all flex flex-col justify-between shadow-lg shadow-slate-950/40">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        2-GANG
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">× 2 gangs/unit</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                        {twoGangDetections.length}
                      </span>
                      <span className="text-xs font-mono font-semibold text-blue-400">
                        = {twoGangDetections.length * 2} Gangs
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Dual lighting control keys</p>

                    {/* Specified Hardware SKU Block */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                        <span className="text-blue-300 font-bold">{sku2.sku}</span>
                        <span className="text-indigo-400 font-semibold">{hwMeta.shortName}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate" title={sku2.title}>
                        {sku2.title}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Manual adjustments:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickDecrementSwitch(2)}
                        disabled={twoGangDetections.length === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                        title="Remove 2-Gang switch"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleQuickAddSwitch(2)}
                        className="p-1 rounded bg-blue-600 hover:bg-blue-500 text-white"
                        title="Add 2-Gang switch"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3-Gang Switch Card */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-indigo-500/30 hover:border-indigo-500/60 transition-all flex flex-col justify-between shadow-lg shadow-slate-950/40">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        3-GANG
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">× 3 gangs/unit</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                        {threeGangDetections.length}
                      </span>
                      <span className="text-xs font-mono font-semibold text-indigo-400">
                        = {threeGangDetections.length * 3} Gangs
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Triple lighting control keys</p>

                    {/* Specified Hardware SKU Block */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                        <span className="text-indigo-300 font-bold">{sku3.sku}</span>
                        <span className="text-indigo-400 font-semibold">{hwMeta.shortName}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate" title={sku3.title}>
                        {sku3.title}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Manual adjustments:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickDecrementSwitch(3)}
                        disabled={threeGangDetections.length === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                        title="Remove 3-Gang switch"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleQuickAddSwitch(3)}
                        className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
                        title="Add 3-Gang switch"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4-Gang Switch Card */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-purple-500/30 hover:border-purple-500/60 transition-all flex flex-col justify-between shadow-lg shadow-slate-950/40">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        4-GANG
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">× 4 gangs/unit</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-3xl font-extrabold text-white font-mono tabular-nums">
                        {fourGangDetections.length}
                      </span>
                      <span className="text-xs font-mono font-semibold text-purple-400">
                        = {fourGangDetections.length * 4} Gangs
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Quad lighting control keys</p>

                    {/* Specified Hardware SKU Block */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                        <span className="text-purple-300 font-bold">{sku4.sku}</span>
                        <span className="text-indigo-400 font-semibold">{hwMeta.shortName}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate" title={sku4.title}>
                        {sku4.title}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Manual adjustments:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleQuickDecrementSwitch(4)}
                        disabled={fourGangDetections.length === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                        title="Remove 4-Gang switch"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleQuickAddSwitch(4)}
                        className="p-1 rounded bg-purple-600 hover:bg-purple-500 text-white"
                        title="Add 4-Gang switch"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Segregated Auxiliary Smart Devices: Motorized Shutters & AC Thermostats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Shutter Switches */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
                ▲▼
              </div>
              <div>
                <span className="font-bold text-white text-sm block">Motorized Shutter Switches</span>
                <span className="text-xs text-slate-400">Segregated from lighting totals (electric blinds / curtains)</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                {shutterDetections.length} <span className="text-xs font-normal text-slate-400">units</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleQuickDecrementSwitch(0, 'shutter_switch')}
                  disabled={shutterDetections.length === 0}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleQuickAddSwitch(0, 'shutter_switch')}
                  className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* AC Controllers */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-amber-500/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold">
                ❄
              </div>
              <div>
                <span className="font-bold text-white text-sm block">AC Thermostats & Controllers</span>
                <span className="text-xs text-slate-400">FCU, VRF, and split AC wall panels (independent category)</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
                {acDetections.length} <span className="text-xs font-normal text-slate-400">units</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleQuickDecrementSwitch(0, 'ac_control')}
                  disabled={acDetections.length === 0}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleQuickAddSwitch(0, 'ac_control')}
                  className="p-1 rounded bg-amber-600 hover:bg-amber-500 text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ProSmart Counting Constitution Callout */}
        <div className="p-4 rounded-xl bg-sky-950/40 border border-sky-800/40 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <span className="font-bold text-sky-300 block">ProSmart Egypt Smart-Home Counting Rule</span>
            <p className="text-slate-300 leading-relaxed">
              Every physical wall switch unit is counted exactly once. Total lighting gangs are calculated as the sum of physical units multiplied by their respective gang factor (e.g. 5 × 2-Gang switches = 5 physical switch units and 10 lighting gangs). Motorized shutter controllers and AC thermostats are strictly segregated into their own bill of quantities and never mixed with lighting switches.
            </p>
          </div>
        </div>

        {/* Drawing Preview with Switch Pins Overlay */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xl">
          <div className="p-3 bg-slate-850 border-b border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-sky-400" />
                Drawing Visual Verification: {activeDrawing?.name || 'No drawing loaded'}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{currentDetections.length} devices marked</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onSwitchToViewer}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-400 hover:text-white bg-sky-950/60 hover:bg-sky-900/60 border border-sky-800/80 rounded-lg transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Open Full CAD Viewer</span>
              </button>
              <button
                onClick={onSwitchToReview}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Review Device Table</span>
              </button>
            </div>
          </div>

          <div className="relative w-full max-h-[500px] overflow-auto flex items-center justify-center p-4 bg-slate-950">
            {activeDrawing?.dataUrl ? (
              <div className="relative inline-block border border-slate-800 rounded shadow-md max-w-full">
                <img
                  src={activeDrawing.dataUrl}
                  alt={activeDrawing.name}
                  className="max-w-full h-auto block select-none pointer-events-none"
                  style={{ maxHeight: '460px' }}
                />

                {/* Markers Overlay */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                >
                  {currentDetections
                    .filter((det): det is DeviceDetection & { x: number; y: number } => det.x !== null && det.y !== null)
                    .map(det => {
                    const is1G = det.category === 'light_switch' && det.gangCount === 1;
                    const is2G = det.category === 'light_switch' && det.gangCount === 2;
                    const is3G = det.category === 'light_switch' && det.gangCount === 3;
                    const is4G = det.category === 'light_switch' && det.gangCount === 4;
                    const isUnclearLight = det.category === 'light_switch' && !det.gangCount;
                    const isShutter = det.category === 'shutter_switch';
                    const isAc = det.category === 'ac_control';
                    const isGateway = det.category === 'gateway';

                    const pinColor = is1G ? '#0284c7' :
                                     is2G ? '#2563eb' :
                                     is3G ? '#4f46e5' :
                                     is4G ? '#7c3aed' :
                                     isUnclearLight ? '#d97706' :
                                     isShutter ? '#059669' :
                                     isAc ? '#d97706' :
                                     isGateway ? '#9333ea' : '#64748b';

                    const baseLabel = is1G ? '1G' : is2G ? '2G' : is3G ? '3G' : is4G ? '4G' : isUnclearLight ? '?G' : isShutter ? 'SH' : isAc ? 'AC' : isGateway ? 'GW' : '?';
                    const waySuffix = det.category === 'light_switch'
                      ? det.way === 'twoWay' ? '-2W' : det.way === 'oneWay' ? '-1W' : ''
                      : '';
                    const label = `${baseLabel}${waySuffix}`;
                    const effectiveStrokes =
                      det.category === 'light_switch'
                        ? det.strokeCount !== null && det.strokeCount !== undefined
                          ? det.strokeCount
                          : det.gangCount
                        : null;
                    const strokeTag =
                      det.category === 'light_switch'
                        ? effectiveStrokes !== null && effectiveStrokes !== undefined
                          ? `${effectiveStrokes} str`
                          : '? str'
                        : null;

                    return (
                      <g key={det.id} transform={`translate(${det.x}, ${det.y})`}>
                        {strokeTag ? (
                          <>
                            <rect
                              x="-24"
                              y="-12"
                              width="48"
                              height="24"
                              rx="12"
                              fill={pinColor}
                              fillOpacity="0.9"
                              stroke={det.needsReview ? '#fbbf24' : '#ffffff'}
                              strokeWidth={det.needsReview ? '2.5' : '2'}
                              strokeDasharray={det.needsReview ? '3 2' : undefined}
                            />
                            <text
                              y="-1.5"
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="8"
                              fontWeight="bold"
                              fontFamily="monospace"
                            >
                              {label}
                            </text>
                            <text
                              y="7.5"
                              textAnchor="middle"
                              fill="#e0f2fe"
                              fontSize="6.5"
                              fontWeight="semibold"
                              fontFamily="monospace"
                            >
                              {strokeTag}
                            </text>
                          </>
                        ) : (
                          <>
                            <circle
                              r="17"
                              fill={pinColor}
                              fillOpacity="0.88"
                              stroke={det.needsReview ? '#fbbf24' : '#ffffff'}
                              strokeWidth={det.needsReview ? '3' : '2.5'}
                              strokeDasharray={det.needsReview ? '3 2' : undefined}
                            />
                            <text
                              y="3.5"
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="8.5"
                              fontWeight="bold"
                              fontFamily="monospace"
                            >
                              {label}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="py-16 text-center text-slate-500 text-xs">
                <Upload className="w-10 h-10 mx-auto text-slate-700 mb-2" />
                <p className="font-semibold text-slate-400">No drawing uploaded</p>
                <p className="text-slate-600 mt-1">Upload a drawing to preview switch markers</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Protocol & Hardware Selector Modal */}
      {isLocalProtocolModalOpen && (
        <ProtocolSelectorModal
          isOpen={isLocalProtocolModalOpen}
          onClose={() => setIsLocalProtocolModalOpen(false)}
          project={project}
          onSavePreferences={(proto, hw, applyToAll) => {
            if (onUpdateProjectProtocol) onUpdateProjectProtocol(proto);
            if (onUpdateProjectHardware) onUpdateProjectHardware(hw);
            if (applyToAll) {
              const updated = project.detections.map(d => ({
                ...d,
                protocol: proto,
                switchHardwareType: hw,
                subType: d.category === 'light_switch' && d.gangCount
                  ? getProductSkuDetails(proto, hw, d.category, d.gangCount).title
                  : d.subType,
              }));
              onUpdateProjectDetections(updated);
            }
          }}
        />
      )}
      <ConfirmModal
        isOpen={isConfirmResetOpen}
        title="Reset Counts"
        message={`Clear all ${currentDetections.length} counted switches and devices on ${activeDrawing?.name || 'this drawing page'}?`}
        confirmLabel="Reset Counts"
        cancelLabel="Cancel"
        variant="danger"
        onCancel={() => setIsConfirmResetOpen(false)}
        onConfirm={confirmClearDrawingSwitches}
      />
    </div>
  );
};
