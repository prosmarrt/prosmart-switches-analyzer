import React, { useState } from 'react';
import { 
  Building2, 
  Plus, 
  Layers, 
  FileText, 
  Trash2, 
  Upload, 
  Zap, 
  Radio, 
  ArrowRight,
  Sliders,
  CheckCircle2,
  Printer,
  FileDown
} from 'lucide-react';
import { Project, Floor } from '../types';
import { calculateFloorBreakdown } from '../utils/calculator';
import { ProSmartLogo } from './ProSmartLogo';
import { ConfirmModal } from './ConfirmModal';

interface FloorsViewProps {
  project: Project;
  onAddFloor: () => void;
  onSelectFloor: (floorId: string) => void;
  onDeleteFloor: (floorId: string) => void;
  onOpenDrawingViewerForFloor: (floorId: string, drawingId?: string) => void;
  onOpenSwitchCounterForFloor: (floorId: string) => void;
  onOpenFullReport: () => void;
  onDirectUploadToFloor: (floorId: string, file: File) => void;
}

export const FloorsView: React.FC<FloorsViewProps> = ({
  project,
  onAddFloor,
  onSelectFloor,
  onDeleteFloor,
  onOpenDrawingViewerForFloor,
  onOpenSwitchCounterForFloor,
  onOpenFullReport,
  onDirectUploadToFloor,
}) => {
  const [floorPendingDelete, setFloorPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const floors = project.floors || [];
  const floorRows = calculateFloorBreakdown(
    project.floors,
    project.detections,
    project.drawings,
    project.zigbeeConfig.hubs
  );

  const totalBuildingSwitches = floorRows.reduce((a, r) => a + r.totalLightSwitches, 0);
  const totalBuildingGangs = floorRows.reduce((a, r) => a + r.totalLightingGangs, 0);
  const totalBuildingShutters = floorRows.reduce((a, r) => a + r.shutters, 0);
  const totalBuildingAC = floorRows.reduce((a, r) => a + r.acControls, 0);
  const totalBuildingHubs = floorRows.reduce((a, r) => a + r.zigbeeHubs, 0);

  // Sort floors descending by level (Penthouse/Roof on top, Basement on bottom) for elevation stack
  const sortedFloorRows = [...floorRows].sort((a, b) => b.level - a.level);

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <ProSmartLogo size="md" />
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Multi-Story Building Floor Architecture
              </h1>
              <span className="text-xs px-2 py-0.5 bg-sky-500/10 text-sky-400 border border-sky-500/30 rounded-full font-mono font-medium">
                {floorRows.length} {floorRows.length === 1 ? 'Floor' : 'Floors'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Project: <span className="text-slate-200 font-semibold">{project.name}</span> · Multi-floor gang quantities, CAD drawings, and Zigbee mesh distribution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onOpenFullReport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 text-sky-400" />
            Full Building Report
          </button>
          <button
            onClick={onAddFloor}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-sky-950 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Floor / Story
          </button>
        </div>
      </div>

      {/* Building Grand Total KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">Building Stories</span>
          <span className="text-2xl font-bold font-mono text-white tabular-nums">
            {floorRows.length}
          </span>
          <span className="text-[10px] text-sky-400 block mt-0.5 font-medium">
            Multi-floor structural elevation
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">Total Light Switches</span>
          <span className="text-2xl font-bold font-mono text-sky-300 tabular-nums">
            {totalBuildingSwitches}
          </span>
          <span className="text-[10px] text-sky-400 block mt-0.5 font-mono">
            {totalBuildingGangs} lighting gangs total
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">Shutter Controllers</span>
          <span className="text-2xl font-bold font-mono text-emerald-300 tabular-nums">
            {totalBuildingShutters}
          </span>
          <span className="text-[10px] text-emerald-400 block mt-0.5 font-mono">
            Motorized curtain/shutter units
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">AC Thermostats</span>
          <span className="text-2xl font-bold font-mono text-amber-300 tabular-nums">
            {totalBuildingAC}
          </span>
          <span className="text-[10px] text-amber-400 block mt-0.5 font-mono">
            Fan Coil & split AC modules
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-[11px] text-slate-400 block mb-1">Zigbee Gateways</span>
          <span className="text-2xl font-bold font-mono text-purple-300 tabular-nums">
            {totalBuildingHubs}
          </span>
          <span className="text-[10px] text-purple-400 block mt-0.5 font-mono">
            Mesh coordinators deployed
          </span>
        </div>
      </div>

      {/* Floor-by-Floor Elevation Stack */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            Floor Levels & Story Breakdown (Top to Bottom)
          </h2>
          <span className="text-xs text-slate-400">
            Click any floor to inspect blueprint or count switches
          </span>
        </div>

        <div className="space-y-3">
          {sortedFloorRows.map((floorRow, idx) => {
            const floorObj = floors.find(f => f.id === floorRow.floorId);
            const floorDrawings = project.drawings.filter(
              d => d.floorId === floorRow.floorId || (floorObj && floorObj.drawingIds.includes(d.id))
            );

            return (
              <div
                key={floorRow.floorId}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all shadow-md space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 font-mono font-bold text-sm">
                      {floorRow.level >= 0 ? `L${floorRow.level}` : `B${Math.abs(floorRow.level)}`}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white">{floorRow.floorName}</h3>
                        <span className="text-[11px] px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">
                          Story Level {floorRow.level}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {floorDrawings.length > 0
                          ? `Assigned Drawing: ${floorDrawings.map(d => d.name).join(', ')}`
                          : 'No drawing file attached yet'}
                      </p>
                    </div>
                  </div>

                  {/* Actions for this floor */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => onOpenSwitchCounterForFloor(floorRow.floorId)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 rounded-lg shadow-sm transition-all"
                      title="Count and classify light switches on this floor"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      Count Switches
                    </button>

                    <button
                      onClick={() =>
                        onOpenDrawingViewerForFloor(
                          floorRow.floorId,
                          floorDrawings[0]?.id
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
                      title="Inspect electrical CAD plan in viewer"
                    >
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      Open Viewer
                    </button>

                    {/* Direct Upload for this floor */}
                    <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-300 bg-sky-950/50 hover:bg-sky-900/60 border border-sky-800/80 rounded-lg transition-colors cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Plan
                      <input
                        type="file"
                        accept=".pdf,.dxf,.dwg,.png,.jpg,.jpeg,.webp"
                        className="hidden"
                        onChange={e => {
                          if (e.target.files && e.target.files[0]) {
                            onDirectUploadToFloor(floorRow.floorId, e.target.files[0]);
                          }
                        }}
                      />
                    </label>

                    {floors.length > 1 && (
                      <button
                        onClick={() =>
                          setFloorPendingDelete({ id: floorRow.floorId, name: floorRow.floorName })
                        }
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors"
                        title="Delete this floor"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Quantities Strip for this floor */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">1-Gang Switches</span>
                    <span className="font-mono font-bold text-sky-300 text-sm">
                      {floorRow.oneGang} <span className="text-[10px] text-slate-500">units</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">2-Gang Switches</span>
                    <span className="font-mono font-bold text-sky-300 text-sm">
                      {floorRow.twoGang} <span className="text-[10px] text-slate-500">({floorRow.twoGang * 2}G)</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">3-Gang Switches</span>
                    <span className="font-mono font-bold text-sky-300 text-sm">
                      {floorRow.threeGang} <span className="text-[10px] text-slate-500">({floorRow.threeGang * 3}G)</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">4-Gang Switches</span>
                    <span className="font-mono font-bold text-sky-300 text-sm">
                      {floorRow.fourGang} <span className="text-[10px] text-slate-500">({floorRow.fourGang * 4}G)</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Floor Light Total</span>
                    <span className="font-mono font-bold text-white text-sm">
                      {floorRow.totalLightSwitches} <span className="text-[10px] text-sky-400">({floorRow.totalLightingGangs} Gangs)</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Shutters & AC</span>
                    <span className="font-mono font-bold text-emerald-300 text-sm">
                      {floorRow.shutters + floorRow.acControls} <span className="text-[10px] text-slate-500">units</span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <ConfirmModal
        isOpen={Boolean(floorPendingDelete)}
        title="Delete Floor"
        message={
          floorPendingDelete
            ? `Delete ${floorPendingDelete.name} from this building?`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onCancel={() => setFloorPendingDelete(null)}
        onConfirm={() => {
          if (floorPendingDelete) {
            onDeleteFloor(floorPendingDelete.id);
            setFloorPendingDelete(null);
          }
        }}
      />
    </div>
  );
};
