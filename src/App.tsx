/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { Project, DeviceDetection, ZigbeeHub, DrawingFile, Floor, SmartProtocol, SwitchHardwareType, DrawingBuildingInfo } from './types';
import { Header } from './components/Header';
import { DrawingViewer } from './components/DrawingViewer';
import { DeviceReviewTable } from './components/DeviceReviewTable';
import { QuantitySummaryDashboard } from './components/QuantitySummaryDashboard';
import { ZigbeePlannerPanel } from './components/ZigbeePlannerPanel';
import { FileUploadZone } from './components/FileUploadZone';
import { ProjectModal } from './components/ProjectModal';
import { ClearDataModal } from './components/ClearDataModal';
import { SwitchCounterModal } from './components/SwitchCounterModal';
import { SwitchCounterView } from './components/SwitchCounterView';
import { FloorsView } from './components/FloorsView';
import { AddFloorModal } from './components/AddFloorModal';
import { PrintReportView } from './components/PrintReportView';
import { ProjectManagerModal } from './components/ProjectManagerModal';
import { ProtocolSelectorModal } from './components/ProtocolSelectorModal';
import { getProductSkuDetails } from './services/smartHardwareConfig';
import { parsePdfFile } from './services/drawingParser';
import { 
  getAllProjects, 
  saveProject, 
  getActiveProjectId, 
  setActiveProjectId, 
  deleteProjectFromStorage,
  exportProjectBackup,
  exportAllProjectsBackup,
  parseBackupFile
} from './services/storage';
import { exportProjectToPdfReport } from './services/pdfExporter';

function createEmptyProject(name = 'Untitled Project'): Project {
  const now = Date.now();
  const groundFloorId = `floor-ground-${now}`;
  return {
    id: `proj-${now}`,
    name,
    clientName: '',
    location: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
    defaultProtocol: 'zigbee',
    defaultSwitchHardwareType: 'touch_push',
    floors: [
      {
        id: groundFloorId,
        name: 'Ground Floor',
        level: 0,
        drawingIds: [],
      },
    ],
    activeFloorId: groundFloorId,
    drawings: [],
    detections: [],
    zigbeeConfig: {
      hubs: [],
      indoorRadiusMeters: 12,
      wallType: 'concrete_brick',
      showWaveOverlay: true,
      showMeshLinks: true,
      highlightDeadZones: true,
      showHeatwave: true,
      heatwaveIntensity: 0.65,
      heatwaveAnimated: true,
      drawingScaleWidthMeters: 25,
    },
    reportSettings: {
      includeDrawings: true,
      includeZigbeeWaveMap: true,
      includeAppendix: true,
      engineerName: 'ProSmart Electrical Team',
      notes: '',
    },
    createdAt: now,
    updatedAt: now,
  };
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string>('');
  const [activeDrawingId, setActiveDrawingId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'viewer' | 'counter' | 'floors' | 'review' | 'summary' | 'zigbee' | 'files'>('viewer');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'failed'>('saved');
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isSwitchCounterModalOpen, setIsSwitchCounterModalOpen] = useState(false);
  const [isAddFloorModalOpen, setIsAddFloorModalOpen] = useState(false);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isProtocolSelectorOpen, setIsProtocolSelectorOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'error' | 'success' | 'info' }[]>([]);

  // Auto-save debounce timer ref & active project ref to prevent stale closures
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const currentProjectIdRef = useRef<string>('');

  useEffect(() => {
    currentProjectIdRef.current = currentProjectId;
  }, [currentProjectId]);

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const showToast = (message: string, type: 'error' | 'success' | 'info' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, type === 'error' ? 9000 : 5000);
  };

  // Load projects from storage on initial mount
  useEffect(() => {
    async function init() {
      const storedProjects = await getAllProjects();
      const lastActiveId = await getActiveProjectId();

      if (storedProjects.length > 0) {
        setProjects(storedProjects);
        const match = storedProjects.find(p => p.id === lastActiveId) || storedProjects[0];
        setCurrentProjectId(match.id);
        currentProjectIdRef.current = match.id;
        if (match.drawings.length > 0) {
          setActiveDrawingId(match.drawings[0].id);
        }
      } else {
        // First-run screen starts with a clean empty project
        const emptyProject = createEmptyProject();
        await saveProject(emptyProject);
        setProjects([emptyProject]);
        setCurrentProjectId(emptyProject.id);
        currentProjectIdRef.current = emptyProject.id;
        setActiveDrawingId('');
        await setActiveProjectId(emptyProject.id);
      }
      setIsLoaded(true);
    }
    init();
  }, []);

  const currentProject = projects.find(p => p.id === currentProjectId) || projects[0];

  // Auto-save helper
  const triggerAutoSave = (updatedProject: Project) => {
    setSaveStatus('saving');
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      const ok = await saveProject(updatedProject);
      setSaveStatus(ok ? 'saved' : 'failed');
    }, 600);
  };

  const updateCurrentProject = (updater: (prev: Project) => Project) => {
    setProjects(prevProjects => {
      const targetId = currentProjectIdRef.current || prevProjects[0]?.id;
      const targetProject = prevProjects.find(p => p.id === targetId);
      if (!targetProject) return prevProjects;
      const updated = {
        ...updater(targetProject),
        updatedAt: Date.now(),
      };
      triggerAutoSave(updated);
      return prevProjects.map(p => (p.id === updated.id ? updated : p));
    });
  };

  // Actions
  const handleSelectProject = async (id: string) => {
    setCurrentProjectId(id);
    await setActiveProjectId(id);
    setSelectedDeviceId(null);
    const target = projects.find(p => p.id === id);
    if (target && target.drawings.length > 0) {
      setActiveDrawingId(target.drawings[0].id);
    }
  };

  const handleNewProject = () => {
    setIsProjectModalOpen(true);
  };

  const handleCreateProject = async (data: {
    name: string;
    clientName: string;
    location: string;
    date: string;
    notes: string;
    defaultProtocol?: SmartProtocol;
    defaultSwitchHardwareType?: SwitchHardwareType;
  }) => {
    const now = Date.now();
    const groundFloorId = `floor-ground-${now}`;
    const newProj: Project = {
      id: `proj-${now}`,
      name: data.name,
      clientName: data.clientName,
      location: data.location,
      date: data.date,
      notes: data.notes,
      defaultProtocol: data.defaultProtocol || 'zigbee',
      defaultSwitchHardwareType: data.defaultSwitchHardwareType || 'touch_push',
      floors: [
        {
          id: groundFloorId,
          name: 'Ground Floor',
          level: 0,
          drawingIds: [],
        },
      ],
      activeFloorId: groundFloorId,
      drawings: [],
      detections: [],
      zigbeeConfig: {
        hubs: [],
        indoorRadiusMeters: 12,
        wallType: 'concrete_brick',
        showWaveOverlay: true,
        showMeshLinks: true,
        highlightDeadZones: true,
        showHeatwave: true,
        heatwaveIntensity: 0.65,
        heatwaveAnimated: true,
        drawingScaleWidthMeters: 25,
      },
      reportSettings: {
        includeDrawings: true,
        includeZigbeeWaveMap: true,
        includeAppendix: true,
        engineerName: 'ProSmart Electrical Team',
        notes: data.notes,
      },
      createdAt: now,
      updatedAt: now,
    };

    await saveProject(newProj);
    setProjects(prev => [newProj, ...prev]);
    setCurrentProjectId(newProj.id);
    setActiveDrawingId('');
    await setActiveProjectId(newProj.id);
    setActiveTab('files'); // Switch to files tab to upload drawing
  };

  // Protocol & Hardware updates
  const handleUpdateProtocol = (protocol: SmartProtocol, applyToAll = false) => {
    updateCurrentProject(prev => {
      const updatedDetections = applyToAll
        ? prev.detections.map(d => ({
            ...d,
            protocol,
            subType: d.category === 'light_switch' && d.gangCount
              ? getProductSkuDetails(protocol, d.switchHardwareType || prev.defaultSwitchHardwareType || 'touch_push', d.category, d.gangCount).title
              : d.subType,
          }))
        : prev.detections;
      return {
        ...prev,
        defaultProtocol: protocol,
        detections: updatedDetections,
      };
    });
  };

  const handleUpdateHardware = (hardware: SwitchHardwareType, applyToAll = false) => {
    updateCurrentProject(prev => {
      const updatedDetections = applyToAll
        ? prev.detections.map(d => ({
            ...d,
            switchHardwareType: hardware,
            subType: d.category === 'light_switch' && d.gangCount
              ? getProductSkuDetails(d.protocol || prev.defaultProtocol || 'zigbee', hardware, d.category, d.gangCount).title
              : d.subType,
          }))
        : prev.detections;
      return {
        ...prev,
        defaultSwitchHardwareType: hardware,
        detections: updatedDetections,
      };
    });
  };

  const handleSaveProtocolAndHardwarePreferences = (
    protocol: SmartProtocol,
    hardware: SwitchHardwareType,
    applyToAll: boolean
  ) => {
    updateCurrentProject(prev => {
      const updatedDetections = applyToAll
        ? prev.detections.map(d => ({
            ...d,
            protocol,
            switchHardwareType: hardware,
            subType: d.category === 'light_switch' && d.gangCount
              ? getProductSkuDetails(protocol, hardware, d.category, d.gangCount).title
              : d.subType,
          }))
        : prev.detections;
      return {
        ...prev,
        defaultProtocol: protocol,
        defaultSwitchHardwareType: hardware,
        detections: updatedDetections,
      };
    });
  };

  const handleManualSave = async () => {
    if (!currentProject) return;
    setSaveStatus('saving');
    const ok = await saveProject(currentProject);
    setSaveStatus(ok ? 'saved' : 'failed');
  };

  const handleExportPdf = () => {
    if (!currentProject) return;
    exportProjectToPdfReport(currentProject);
  };

  const handlePrint = () => {
    window.print();
  };

  // Project deletion & storage memory freeing
  const handleDeleteProject = async (projectId: string) => {
    await deleteProjectFromStorage(projectId);
    const remaining = projects.filter(p => p.id !== projectId);
    if (remaining.length === 0) {
      const fresh = createEmptyProject();
      await saveProject(fresh);
      setProjects([fresh]);
      setCurrentProjectId(fresh.id);
      setActiveDrawingId('');
      await setActiveProjectId(fresh.id);
    } else {
      setProjects(remaining);
      if (currentProjectId === projectId) {
        const next = remaining[0];
        setCurrentProjectId(next.id);
        setActiveDrawingId(next.drawings[0]?.id || '');
        await setActiveProjectId(next.id);
      }
    }
  };

  // Local backup generation
  const handleExportBackup = () => {
    if (!currentProject) return;
    exportProjectBackup(currentProject);
  };

  // Backup restore / import
  const handleImportProjects = async (importedList: Project[]) => {
    for (const p of importedList) {
      await saveProject(p);
    }
    const all = await getAllProjects();
    setProjects(all);
    if (importedList.length > 0) {
      const target = importedList[0];
      setCurrentProjectId(target.id);
      setActiveDrawingId(target.drawings[0]?.id || '');
      await setActiveProjectId(target.id);
    }
  };

  const handleImportBackupFile = async (file: File) => {
    try {
      const parsed = await parseBackupFile(file);
      const toImport: Project[] = [];
      if (parsed.projects && parsed.projects.length > 0) {
        toImport.push(...parsed.projects);
      } else if (parsed.project) {
        toImport.push(parsed.project);
      }
      if (toImport.length > 0) {
        await handleImportProjects(toImport);
      }
    } catch (err) {
      console.error('Failed to import backup file:', err);
    }
  };

  // Clear data methods
  const handleClearDetections = () => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: [],
    }));
    setSelectedDeviceId(null);
  };

  const handleClearDrawings = () => {
    updateCurrentProject(prev => ({
      ...prev,
      drawings: [],
      detections: [],
    }));
    setActiveDrawingId('');
    setSelectedDeviceId(null);
  };

  const handleResetProject = () => {
    updateCurrentProject(prev => ({
      ...prev,
      drawings: [],
      detections: [],
      zigbeeConfig: {
        ...prev.zigbeeConfig,
        hubs: [],
      },
    }));
    setActiveDrawingId('');
    setSelectedDeviceId(null);
  };

  // Device mutations
  const handleUpdateDevice = (updatedDevice: DeviceDetection) => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: prev.detections.map(d => (d.id === updatedDevice.id ? updatedDevice : d)),
    }));
  };

  const handleAddDevice = (deviceData: Omit<DeviceDetection, 'id'>) => {
    const newDevice: DeviceDetection = {
      ...deviceData,
      id: `det-manual-${Date.now()}`,
    };
    updateCurrentProject(prev => ({
      ...prev,
      detections: [...prev.detections, newDevice],
    }));
    setSelectedDeviceId(newDevice.id);
  };

  const handleDeleteDevice = (deviceId: string) => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: prev.detections.filter(d => d.id !== deviceId),
    }));
    if (selectedDeviceId === deviceId) setSelectedDeviceId(null);
  };

  const handleApproveAll = () => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: prev.detections.map(d => ({ ...d, status: 'approved' })),
    }));
  };

  // Zigbee Hub mutations
  const handleAddHub = (hubData: Omit<ZigbeeHub, 'id'>) => {
    const newHub: ZigbeeHub = {
      ...hubData,
      id: `hub-${Date.now()}`,
    };
    updateCurrentProject(prev => ({
      ...prev,
      zigbeeConfig: {
        ...prev.zigbeeConfig,
        hubs: [...prev.zigbeeConfig.hubs, newHub],
      },
    }));
  };

  const handleDeleteHub = (hubId: string) => {
    updateCurrentProject(prev => ({
      ...prev,
      zigbeeConfig: {
        ...prev.zigbeeConfig,
        hubs: prev.zigbeeConfig.hubs.filter(h => h.id !== hubId),
      },
    }));
  };

  const handleUpdateZigbeeConfig = (config: Project['zigbeeConfig']) => {
    updateCurrentProject(prev => ({
      ...prev,
      zigbeeConfig: config,
    }));
  };

  // Drawing mutations
  const handleAddDrawing = (drawing: DrawingFile, extractedDetections?: Partial<DeviceDetection>[]) => {
    updateCurrentProject(prev => ({
      ...prev,
      drawings: [drawing, ...prev.drawings],
    }));
    setActiveDrawingId(drawing.id);
  };

  const handleRemoveDrawing = (drawingId: string) => {
    const remainingDrawings = (currentProject?.drawings || []).filter(d => d.id !== drawingId);
    if (activeDrawingId === drawingId || !remainingDrawings.some(d => d.id === activeDrawingId)) {
      setActiveDrawingId(remainingDrawings[0]?.id || '');
    }
    setSelectedDeviceId(null);
    updateCurrentProject(prev => ({
      ...prev,
      drawings: prev.drawings.filter(d => d.id !== drawingId),
      detections: prev.detections.filter(d => d.drawingId !== drawingId),
      floors: prev.floors?.map(f => ({
        ...f,
        drawingIds: f.drawingIds.filter(id => id !== drawingId),
      })),
    }));
  };

  const handleUpdateDrawingStatus = (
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
  ) => {
    updateCurrentProject(prev => ({
      ...prev,
      drawings: prev.drawings.map(d =>
        d.id === drawingId
          ? {
              ...d,
              status,
              errorMessage: error,
              ...(metadata?.building !== undefined ? { building: metadata.building } : {}),
              ...(metadata?.unreadable !== undefined ? { unreadable: metadata.unreadable } : {}),
              ...(metadata?.drawingNotes !== undefined ? { drawingNotes: metadata.drawingNotes } : {}),
              ...(metadata?.complete !== undefined ? { analysisComplete: metadata.complete } : {}),
              ...(metadata?.unreadAreas !== undefined ? { unreadAreas: metadata.unreadAreas } : {}),
            }
          : d
      ),
    }));
  };

  const handleAddDetections = (newDetections: DeviceDetection[]) => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: [...prev.detections, ...newDetections],
    }));
  };

  const handleReplaceDrawingDetections = (
    drawingId: string,
    pageNumber: number,
    newDetections: DeviceDetection[]
  ) => {
    updateCurrentProject(prev => ({
      ...prev,
      detections: [
        ...prev.detections.filter(
          d => d.drawingId !== drawingId || (d.pageNumber || 1) !== pageNumber
        ),
        ...newDetections,
      ],
    }));
  };

  const handleChangePage = (pageNumber: number) => {
    updateCurrentProject(prev => ({
      ...prev,
      drawings: prev.drawings.map(d =>
        d.id === (activeDrawingId || prev.drawings[0]?.id)
          ? { ...d, activePage: pageNumber }
          : d
      ),
    }));
  };

  // Floor management handlers
  const handleAddFloor = async (newFloor: Floor, uploadedFile?: File) => {
    let newDrawing: DrawingFile | null = null;
    if (uploadedFile) {
      const ext = uploadedFile.name.split('.').pop()?.toLowerCase();
      let dataUrl = '';
      if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '')) {
        const reader = new FileReader();
        dataUrl = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(uploadedFile);
        });
      } else if (ext === 'pdf') {
        const parsed = await parsePdfFile(uploadedFile);
        dataUrl = parsed.pages[0]?.dataUrl || '';
      }
      newDrawing = {
        id: `dwg-${Date.now()}`,
        name: uploadedFile.name,
        fileType: (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '') ? (ext as any) : 'pdf'),
        fileSize: uploadedFile.size,
        pageCount: 1,
        activePage: 1,
        status: 'uploaded',
        dataUrl,
        uploadedAt: Date.now(),
        floorId: newFloor.id,
      };
      newFloor.drawingIds = [newDrawing.id];
    }

    updateCurrentProject(prev => {
      const existingFloors = prev.floors || [];
      const updatedDrawings = newDrawing ? [newDrawing, ...prev.drawings] : prev.drawings;
      return {
        ...prev,
        floors: [...existingFloors, newFloor],
        activeFloorId: newFloor.id,
        drawings: updatedDrawings,
      };
    });

    if (newDrawing) {
      setActiveDrawingId(newDrawing.id);
    }
  };

  const handleSelectFloor = (floorId: string) => {
    updateCurrentProject(prev => ({
      ...prev,
      activeFloorId: floorId,
    }));
    const floor = currentProject.floors?.find(f => f.id === floorId);
    if (floor && floor.drawingIds.length > 0) {
      setActiveDrawingId(floor.drawingIds[0]);
    } else {
      const floorDrawing = currentProject.drawings.find(d => d.floorId === floorId);
      if (floorDrawing) {
        setActiveDrawingId(floorDrawing.id);
      }
    }
  };

  const handleDeleteFloor = (floorId: string) => {
    updateCurrentProject(prev => ({
      ...prev,
      floors: (prev.floors || []).filter(f => f.id !== floorId),
      activeFloorId: prev.activeFloorId === floorId ? (prev.floors || [])[0]?.id : prev.activeFloorId,
    }));
  };

  const handleDirectUploadToFloor = async (floorId: string, file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    let dataUrl = '';
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '')) {
      const reader = new FileReader();
      dataUrl = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    } else if (ext === 'pdf') {
      const parsed = await parsePdfFile(file);
      dataUrl = parsed.pages[0]?.dataUrl || '';
    }
    const newDrawing: DrawingFile = {
      id: `dwg-${Date.now()}`,
      name: file.name,
      fileType: (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '') ? (ext as any) : 'pdf'),
      fileSize: file.size,
      pageCount: 1,
      activePage: 1,
      status: 'uploaded',
      dataUrl,
      uploadedAt: Date.now(),
      floorId,
    };
    updateCurrentProject(prev => ({
      ...prev,
      drawings: [newDrawing, ...prev.drawings],
      floors: (prev.floors || []).map(f =>
        f.id === floorId ? { ...f, drawingIds: [...f.drawingIds, newDrawing.id] } : f
      ),
    }));
    setActiveDrawingId(newDrawing.id);
  };

  if (!isLoaded || !currentProject) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950 text-slate-400 font-mono text-xs">
        Loading ProSmart Drawing Analyzer...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Bar Header */}
      <Header
        currentProject={currentProject}
        allProjects={projects}
        activeTab={activeTab}
        saveStatus={saveStatus}
        onSelectProject={handleSelectProject}
        onNewProject={handleNewProject}
        onClearData={() => setIsClearModalOpen(true)}
        onOpenSwitchCounter={() => setActiveTab('counter')}
        onOpenProtocolSelector={() => setIsProtocolSelectorOpen(true)}
        onAddFloor={() => setIsAddFloorModalOpen(true)}
        onChangeTab={setActiveTab}
        onSave={handleManualSave}
        onExportPdf={handleExportPdf}
        onPrint={handlePrint}
        onDeleteProject={handleDeleteProject}
        onOpenProjectManager={() => setIsProjectManagerOpen(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackupFile}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 overflow-hidden flex flex-col no-print">
        {activeTab === 'viewer' && (
          <DrawingViewer
            project={currentProject}
            selectedDeviceId={selectedDeviceId}
            onSelectDevice={setSelectedDeviceId}
            onUpdateDevice={handleUpdateDevice}
            onAddDevice={handleAddDevice}
            onDeleteDevice={handleDeleteDevice}
            onAddHub={handleAddHub}
            onDeleteHub={handleDeleteHub}
            onUpdateProjectConfig={handleUpdateZigbeeConfig}
            onChangePage={handleChangePage}
            onAddDrawing={handleAddDrawing}
            onRemoveDrawing={handleRemoveDrawing}
            onSelectDrawing={setActiveDrawingId}
            activeDrawingId={activeDrawingId || currentProject.drawings[0]?.id || ''}
            onOpenSwitchCounter={() => setActiveTab('counter')}
            onNewProject={handleNewProject}
            onShowToast={showToast}
            onAddFloor={() => setIsAddFloorModalOpen(true)}
            onSelectFloor={handleSelectFloor}
            activeFloorId={currentProject.activeFloorId}
          />
        )}

        {activeTab === 'counter' && (
          <SwitchCounterView
            project={currentProject}
            activeDrawingId={activeDrawingId || currentProject.drawings[0]?.id || ''}
            onSelectDrawing={setActiveDrawingId}
            onUpdateProjectDetections={(newDetections) => {
              updateCurrentProject(prev => ({
                ...prev,
                detections: newDetections,
              }));
            }}
            onUpdateDrawingStatus={handleUpdateDrawingStatus}
            onShowToast={showToast}
            onAddDetection={handleAddDevice}
            onDeleteDetection={handleDeleteDevice}
            onSwitchToViewer={() => setActiveTab('viewer')}
            onSwitchToReview={() => setActiveTab('review')}
            onSwitchToSummary={() => setActiveTab('summary')}
            onUpdateProjectProtocol={(proto) => handleUpdateProtocol(proto)}
            onUpdateProjectHardware={(hw) => handleUpdateHardware(hw)}
            onOpenProtocolModal={() => setIsProtocolSelectorOpen(true)}
          />
        )}

        {activeTab === 'floors' && (
          <FloorsView
            project={currentProject}
            onAddFloor={() => setIsAddFloorModalOpen(true)}
            onSelectFloor={handleSelectFloor}
            onDeleteFloor={handleDeleteFloor}
            onOpenDrawingViewerForFloor={(floorId, drawingId) => {
              handleSelectFloor(floorId);
              if (drawingId) setActiveDrawingId(drawingId);
              setActiveTab('viewer');
            }}
            onOpenSwitchCounterForFloor={(floorId) => {
              handleSelectFloor(floorId);
              setActiveTab('counter');
            }}
            onOpenFullReport={() => setActiveTab('summary')}
            onDirectUploadToFloor={handleDirectUploadToFloor}
          />
        )}

        {activeTab === 'zigbee' && (
          <ZigbeePlannerPanel
            project={currentProject}
            onUpdateConfig={handleUpdateZigbeeConfig}
            onAddHub={handleAddHub}
            onDeleteHub={handleDeleteHub}
            onSwitchToViewer={() => setActiveTab('viewer')}
            onSelectProtocol={(proto) => handleUpdateProtocol(proto)}
          />
        )}

        {activeTab === 'review' && (
          <DeviceReviewTable
            project={currentProject}
            onUpdateDevice={handleUpdateDevice}
            onDeleteDevice={handleDeleteDevice}
            onApproveAll={handleApproveAll}
            onSelectDeviceOnDrawing={id => {
              setSelectedDeviceId(id);
              setActiveTab('viewer');
            }}
            onUpdateAllDevices={(updated) => updateCurrentProject(prev => ({ ...prev, detections: updated }))}
          />
        )}

        {activeTab === 'summary' && (
          <QuantitySummaryDashboard
            project={currentProject}
            onExportPdf={handleExportPdf}
            onPrint={handlePrint}
            onSwitchToReview={() => setActiveTab('review')}
            onSwitchToViewer={() => setActiveTab('viewer')}
            onAddFloor={() => setIsAddFloorModalOpen(true)}
            onSelectFloor={handleSelectFloor}
            onOpenProtocolModal={() => setIsProtocolSelectorOpen(true)}
            onUpdateProtocol={(proto) => handleUpdateProtocol(proto)}
            onUpdateHardware={(hw) => handleUpdateHardware(hw)}
          />
        )}

        {activeTab === 'files' && (
          <FileUploadZone
            project={currentProject}
            onAddDrawing={handleAddDrawing}
            onRemoveDrawing={handleRemoveDrawing}
            onUpdateDrawingStatus={handleUpdateDrawingStatus}
            onAddDetections={handleAddDetections}
            onReplaceDrawingDetections={handleReplaceDrawingDetections}
            onShowToast={showToast}
            onSwitchToViewer={() => setActiveTab('viewer')}
            onNewProject={handleNewProject}
          />
        )}
      </main>

      {/* Dedicated Print Layout (shown only in browser print dialog) */}
      <PrintReportView project={currentProject} />

      {/* Project Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onCreateProject={handleCreateProject}
      />

      {/* Clear Data Modal */}
      <ClearDataModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onClearDetections={handleClearDetections}
        onClearDrawings={handleClearDrawings}
        onResetProject={handleResetProject}
        projectName={currentProject.name}
      />

      {/* Light Switch & Device Counter Modal */}
      <SwitchCounterModal
        isOpen={isSwitchCounterModalOpen}
        onClose={() => setIsSwitchCounterModalOpen(false)}
        project={currentProject}
        activeDrawing={currentProject.drawings.find(d => d.id === (activeDrawingId || currentProject.drawings[0]?.id)) || currentProject.drawings[0]}
        onApplyDetections={(newDetections) => {
          updateCurrentProject(prev => ({
            ...prev,
            detections: newDetections,
          }));
        }}
        onUpdateDrawingStatus={handleUpdateDrawingStatus}
        onShowToast={showToast}
        onSwitchToViewer={() => setActiveTab('viewer')}
        onSwitchToReview={() => setActiveTab('review')}
      />

      {/* Add Floor Modal */}
      <AddFloorModal
        isOpen={isAddFloorModalOpen}
        onClose={() => setIsAddFloorModalOpen(false)}
        onAddFloor={handleAddFloor}
        existingFloors={currentProject.floors || []}
        availableDrawings={currentProject.drawings}
      />

      {/* Project & Storage Memory Manager Modal */}
      <ProjectManagerModal
        isOpen={isProjectManagerOpen}
        onClose={() => setIsProjectManagerOpen(false)}
        projects={projects}
        currentProjectId={currentProjectId}
        onSelectProject={handleSelectProject}
        onNewProject={handleNewProject}
        onDeleteProject={handleDeleteProject}
        onImportProjects={handleImportProjects}
      />

      {/* Smart Home Protocol & Switch Hardware Selector Modal */}
      <ProtocolSelectorModal
        isOpen={isProtocolSelectorOpen}
        onClose={() => setIsProtocolSelectorOpen(false)}
        project={currentProject}
        onSavePreferences={handleSaveProtocolAndHardwarePreferences}
      />

      {/* Visible Toast Notifications */}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-live="polite"
          className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-md w-full pointer-events-none no-print"
        >
          {toasts.map(toast => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl border shadow-2xl text-xs backdrop-blur-md transition-all ${
                toast.type === 'error'
                  ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
                  : toast.type === 'success'
                  ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
                  : 'bg-slate-900/95 border-sky-500/60 text-slate-100'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 leading-relaxed font-medium">{toast.message}</div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-white p-0.5 shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
