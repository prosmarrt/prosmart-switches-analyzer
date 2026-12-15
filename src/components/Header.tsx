import React, { useState, useRef } from 'react';
import { 
  Building2, 
  Save, 
  FileDown, 
  Printer, 
  FolderOpen, 
  Plus, 
  Radio, 
  Layers, 
  CheckCircle2, 
  AlertCircle,
  Sparkles,
  Trash2,
  Flame,
  Zap,
  Download,
  Upload,
  HardDrive,
  FileText,
  ChevronDown,
  Settings,
  Wifi,
  Cpu,
  Sliders,
  Box,
  LayoutGrid
} from 'lucide-react';
import { Project, SmartProtocol, SwitchHardwareType } from '../types';
import { ProSmartLogo } from './ProSmartLogo';
import { calculateStorageSizeKb } from '../services/storage';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES } from '../services/smartHardwareConfig';
import { ConfirmModal } from './ConfirmModal';

interface HeaderProps {
  currentProject: Project;
  allProjects: Project[];
  activeTab: 'viewer' | 'counter' | 'floors' | 'review' | 'summary' | 'zigbee' | 'files';
  saveStatus: 'saved' | 'saving' | 'failed';
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
  onClearData: () => void;
  onOpenSwitchCounter: () => void;
  onOpenProtocolSelector?: () => void;
  onAddFloor?: () => void;
  onChangeTab: (tab: 'viewer' | 'counter' | 'floors' | 'review' | 'summary' | 'zigbee' | 'files') => void;
  onSave: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
  onDeleteProject?: (projectId: string) => Promise<void>;
  onOpenProjectManager?: () => void;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentProject,
  allProjects,
  activeTab,
  saveStatus,
  onSelectProject,
  onNewProject,
  onClearData,
  onOpenSwitchCounter,
  onOpenProtocolSelector,
  onAddFloor,
  onChangeTab,
  onSave,
  onExportPdf,
  onPrint,
  onDeleteProject,
  onOpenProjectManager,
  onExportBackup,
  onImportBackup,
}) => {
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showBackupDropdown, setShowBackupDropdown] = useState(false);
  const [projectToDeleteId, setProjectToDeleteId] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeProtocol = currentProject.defaultProtocol || 'zigbee';
  const activeHardware = currentProject.defaultSwitchHardwareType || 'touch_push';

  const lightSwitches = currentProject.detections.filter(d => d.category === 'light_switch');
  const totalLightSwitches = lightSwitches.length;
  const totalLightingGangs = lightSwitches.reduce((acc, d) => acc + (d.gangCount || 1), 0);
  const floorsCount = currentProject.floors?.length || 1;
  const totalStorageKb = calculateStorageSizeKb(allProjects);

  const activeFloor = currentProject.floors?.find(f => f.id === currentProject.activeFloorId) || currentProject.floors?.[0];

  const handleBackupFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onImportBackup) {
      onImportBackup(file);
    }
    if (backupFileInputRef.current) backupFileInputRef.current.value = '';
    setShowBackupDropdown(false);
  };

  return (
    <header className="sticky top-0 z-30 flex flex-col border-b border-slate-800 bg-slate-950/98 backdrop-blur shadow-xl no-print">
      {/* =========================================================================
          ROW 1: BRAND LOGO + PROJECT MANAGER + LOCAL BACKUP + CONTROL ACTIONS
          ========================================================================= */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-slate-800/80">
        {/* Left: Brand Identity & Active Project Info */}
        <div className="flex items-center gap-3 shrink-0">
          <ProSmartLogo size="sm" />
          <div className="flex flex-col">
            <a href="/" className="text-sm font-black tracking-tight text-white whitespace-nowrap shrink-0 hover:text-sky-400 transition-colors flex items-center gap-1.5">
              PROSMART <span className="text-[10px] text-sky-400 font-bold px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded">Egypt</span>
            </a>
            <span className="text-[10px] text-slate-400 -mt-0.5 tracking-tight font-medium">Smart Living, Simplified</span>
          </div>

          {/* Active Project Pill */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300">
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            <span className="font-semibold text-slate-200 max-w-[140px] truncate">{currentProject.name}</span>
            <span className="text-[10px] text-slate-500 font-mono">({floorsCount} Flr)</span>
          </div>

          {/* Smart Protocol & Hardware Architecture Pill */}
          {onOpenProtocolSelector && (
            <button
              onClick={onOpenProtocolSelector}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg text-xs transition-colors shrink-0 group cursor-pointer"
              title="Click to choose Protocol (Wi-Fi, Zigbee, Matter, Thread) and Switch Hardware (Mini Switch, Touch/Push, KNX Panel)"
            >
              <div className="flex items-center gap-1">
                {activeProtocol === 'wifi' && <Wifi className="w-3.5 h-3.5 text-blue-400" />}
                {activeProtocol === 'zigbee' && <Radio className="w-3.5 h-3.5 text-purple-400" />}
                {activeProtocol === 'matter' && <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                {activeProtocol === 'thread' && <Cpu className="w-3.5 h-3.5 text-emerald-400" />}
                <span className="text-white font-bold uppercase text-[11px] group-hover:text-sky-300">
                  {SMART_PROTOCOLS[activeProtocol]?.shortName || activeProtocol}
                </span>
              </div>
              <span className="text-slate-600">·</span>
              <span className="text-indigo-300 font-semibold text-[11px] group-hover:text-indigo-200">
                {SWITCH_HARDWARE_TYPES[activeHardware]?.shortName || activeHardware}
              </span>
              <Sliders className="w-3 h-3 text-slate-400 group-hover:text-white" />
            </button>
          )}
        </div>

        {/* Right: Actions, Project Switcher, Backup, and Save/Export */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {/* Primary Action Button: Switch Counter CTA */}
          <button
            onClick={onOpenSwitchCounter}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-blue-500 border border-sky-300/40 rounded-lg transition-all whitespace-nowrap shrink-0 shadow-sm shadow-sky-950"
            title="Scan and Count All Light Switches by Gang Count"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden md:inline">Count Light Switches</span>
            <span className="md:hidden">Count</span>
          </button>

          {/* "+ New Project" Button */}
          <button
            onClick={onNewProject}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-800/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Create a Brand New Multi-Story Project"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New Project</span>
          </button>

          {/* Project Switcher & Memory Manager Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowProjectDropdown(!showProjectDropdown);
                setShowBackupDropdown(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Switch project, delete projects to free cloud memory, or manage storage"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              <span className="max-w-[110px] truncate">{currentProject.name}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showProjectDropdown && (
              <div className="absolute right-0 mt-2 w-80 py-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50">
                <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 border-b border-slate-800 flex items-center justify-between">
                  <span>PROJECTS ({allProjects.length})</span>
                  <span className="text-[10px] text-emerald-400 font-mono">{totalStorageKb} KB used</span>
                </div>

                <div className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-800/40">
                  {allProjects.map(proj => {
                    const isCurrent = proj.id === currentProject.id;
                    const projKb = calculateStorageSizeKb([proj]);
                    return (
                      <div
                        key={proj.id}
                        className={`flex items-center justify-between px-3 py-2 text-xs transition-colors hover:bg-slate-800/80 ${
                          isCurrent ? 'bg-sky-500/10 text-sky-300' : 'text-slate-300'
                        }`}
                      >
                        <button
                          onClick={() => {
                            onSelectProject(proj.id);
                            setShowProjectDropdown(false);
                          }}
                          className="text-left flex-1 min-w-0 pr-2"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold truncate">{proj.name}</span>
                            {isCurrent && <span className="text-[9px] px-1 bg-sky-500/30 text-sky-200 rounded">Current</span>}
                          </div>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {proj.floors?.length || 1} floors · {proj.drawings.length} dwg · {proj.detections.length} devices (~{projKb} KB)
                          </span>
                        </button>

                        {/* Delete project to free memory */}
                        {onDeleteProject && allProjects.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowProjectDropdown(false);
                              setProjectToDeleteId(proj.id);
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors shrink-0"
                            title={`Delete project to free ${projKb} KB memory`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-800 pt-1 mt-1 px-2 flex flex-col gap-1">
                  {onOpenProjectManager && (
                    <button
                      onClick={() => {
                        onOpenProjectManager();
                        setShowProjectDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs text-emerald-400 hover:bg-slate-800 rounded-md flex items-center gap-1.5 font-medium transition-colors"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      Manage Projects & Free Memory
                    </button>
                  )}
                  <button
                    onClick={() => {
                      onNewProject();
                      setShowProjectDropdown(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 text-xs text-sky-400 hover:bg-slate-800 rounded-md flex items-center gap-1.5 font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create New Project
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Local Backup Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowBackupDropdown(!showBackupDropdown);
                setShowProjectDropdown(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Generate or restore local JSON backup files"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Backup</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showBackupDropdown && (
              <div className="absolute right-0 mt-2 w-64 py-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50">
                <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 border-b border-slate-800">
                  LOCAL BACKUP FILES
                </div>
                <div className="p-1 space-y-1">
                  <button
                    onClick={() => {
                      if (onExportBackup) onExportBackup();
                      setShowBackupDropdown(false);
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs text-emerald-300 hover:bg-slate-800 rounded-md flex items-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <span className="font-semibold block">Download Project Backup</span>
                      <span className="text-[10px] text-slate-400">Save full .json file locally</span>
                    </div>
                  </button>

                  {onOpenProjectManager && (
                    <button
                      onClick={() => {
                        onOpenProjectManager();
                        setShowBackupDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-2 text-xs text-sky-300 hover:bg-slate-800 rounded-md flex items-center gap-2 transition-colors"
                    >
                      <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
                      <div>
                        <span className="font-semibold block">Backup All Projects</span>
                        <span className="text-[10px] text-slate-400">Consolidated multi-project backup</span>
                      </div>
                    </button>
                  )}

                  <button
                    onClick={() => backupFileInputRef.current?.click()}
                    className="w-full text-left px-2.5 py-2 text-xs text-purple-300 hover:bg-slate-800 rounded-md flex items-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4 text-purple-400 shrink-0" />
                    <div>
                      <span className="font-semibold block">Restore from Backup</span>
                      <span className="text-[10px] text-slate-400">Import a previously saved .json</span>
                    </div>
                  </button>
                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleBackupFileInput}
                    className="hidden"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Clear Data Button */}
          <button
            onClick={onClearData}
            className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-rose-300 hover:text-white bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Clear detections or drawings to free memory"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden sm:inline">Clear Data</span>
          </button>

          {/* Save Status & Action */}
          <button
            onClick={onSave}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Save Project to Storage"
          >
            <Save className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">
              {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'failed' ? 'Failed' : 'Saved'}
            </span>
            {saveStatus === 'saved' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            {saveStatus === 'failed' && <AlertCircle className="w-3.5 h-3.5 text-rose-500" />}
          </button>

          {/* Print Button */}
          <button
            onClick={onPrint}
            className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors"
            title="Print Multi-Floor Quantity Report"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {/* Export PDF Button */}
          <button
            onClick={onExportPdf}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-lg shadow-sm shadow-sky-950 transition-all whitespace-nowrap shrink-0"
            title="Generate Consolidated Multi-Floor PDF Report"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          ROW 2: NAVIGATION TABS BAR (ALL TABS VISIBLE, ZERO OVERFLOW CLIPPING)
          ========================================================================= */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-slate-900/60 overflow-x-auto gap-2 scrollbar-thin">
        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 text-xs font-medium shrink-0">
          {/* Tab 1: Drawing Viewer */}
          <button
            onClick={() => onChangeTab('viewer')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'viewer'
                ? 'bg-slate-800 text-sky-400 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span>Drawing Viewer</span>
            {currentProject.drawings.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-slate-800 text-slate-300 rounded font-mono">
                {currentProject.drawings.length}
              </span>
            )}
          </button>

          {/* Tab 2: Switch Counter */}
          <button
            onClick={() => onChangeTab('counter')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 font-bold ${
              activeTab === 'counter'
                ? 'bg-gradient-to-r from-sky-500/25 to-blue-600/35 text-sky-300 border border-sky-500/60 shadow-sm'
                : 'text-sky-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>Switch Counter</span>
            {totalLightSwitches > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-sky-500/30 text-sky-200 border border-sky-400/40 rounded font-mono tabular-nums">
                {totalLightSwitches} ({totalLightingGangs}G)
              </span>
            )}
          </button>

          {/* Tab 3: Floors & Stories */}
          <button
            onClick={() => onChangeTab('floors')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'floors'
                ? 'bg-slate-800 text-sky-400 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
            title="Multi-Story Building Floor Planning & Reports"
          >
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Floors & Stories</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-sky-950 text-sky-300 border border-sky-800 rounded font-mono tabular-nums">
              {floorsCount}
            </span>
          </button>

          {/* Tab 4: RF Mesh & Protocol Infrastructure */}
          <button
            onClick={() => onChangeTab('zigbee')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'zigbee'
                ? 'bg-slate-800 text-purple-300 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
            title="RF Mesh & Network Infrastructure Planner (Wi-Fi, Zigbee, Matter, Thread)"
          >
            <Radio className="w-3.5 h-3.5 text-purple-400" />
            <span>RF Mesh & Infrastructure</span>
          </button>

          {/* Tab 5: Device Review */}
          <button
            onClick={() => onChangeTab('review')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'review'
                ? 'bg-slate-800 text-sky-400 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Device Review</span>
            {currentProject.detections.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 bg-slate-800 text-slate-300 rounded font-mono tabular-nums">
                {currentProject.detections.length}
              </span>
            )}
          </button>

          {/* Tab 6: Full Building Report (Consolidated) */}
          <button
            onClick={() => onChangeTab('summary')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'summary'
                ? 'bg-slate-800 text-sky-400 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            <span>Full Building Report (All Floors)</span>
          </button>

          {/* Tab 7: Drawings & Files */}
          <button
            onClick={() => onChangeTab('files')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'files'
                ? 'bg-slate-800 text-sky-400 border border-slate-700 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Drawings ({currentProject.drawings.length})</span>
          </button>
        </nav>

        {/* Right side of Row 2: Floor Status & Quick Add Floor Action */}
        <div className="flex items-center gap-2 shrink-0">
          {activeFloor && (
            <span className="text-xs text-slate-400 hidden xl:flex items-center gap-1 bg-slate-950 px-2 py-1 rounded-md border border-slate-800">
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Active:</span>
              <strong className="text-sky-300 font-semibold">{activeFloor.name}</strong>
              <span className="text-[10px] text-slate-500 font-mono">(L{activeFloor.level})</span>
            </span>
          )}

          {onAddFloor && (
            <button
              onClick={onAddFloor}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-300 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-800/70 rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Add a New Story / Floor to this building"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Floor</span>
            </button>
          )}
        </div>
      </div>
      {(() => {
        const targetProject = allProjects.find(p => p.id === projectToDeleteId);
        const targetKb = targetProject ? calculateStorageSizeKb([targetProject]) : 0;
        return (
          <ConfirmModal
            isOpen={Boolean(targetProject)}
            title="Delete Project"
            message={
              targetProject
                ? `Delete "${targetProject.name}" to free ~${targetKb} KB of cloud and local storage memory?`
                : ''
            }
            confirmLabel="Delete"
            cancelLabel="Cancel"
            variant="danger"
            onCancel={() => setProjectToDeleteId(null)}
            onConfirm={async () => {
              if (targetProject && onDeleteProject) {
                await onDeleteProject(targetProject.id);
              }
              setProjectToDeleteId(null);
            }}
          />
        );
      })()}
    </header>
  );
};
