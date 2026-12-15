import React, { useState, useRef } from 'react';
import { 
  Building2, 
  Trash2, 
  Download, 
  Upload, 
  FolderOpen, 
  HardDrive, 
  Plus, 
  CheckCircle2, 
  AlertTriangle, 
  X,
  FileCode,
  Layers,
  Zap,
  Sparkles
} from 'lucide-react';
import { Project } from '../types';
import { 
  exportProjectBackup, 
  exportAllProjectsBackup, 
  parseBackupFile, 
  calculateStorageSizeKb 
} from '../services/storage';

interface ProjectManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  currentProjectId: string;
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
  onDeleteProject: (projectId: string) => Promise<void>;
  onImportProjects: (imported: Project[]) => Promise<void>;
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  isOpen,
  onClose,
  projects,
  currentProjectId,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  onImportProjects,
}) => {
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const totalStorageKb = calculateStorageSizeKb(projects);
  const totalDrawings = projects.reduce((acc, p) => acc + p.drawings.length, 0);
  const totalDetections = projects.reduce((acc, p) => acc + p.detections.length, 0);

  const handleDeleteConfirm = async () => {
    if (!projectToDelete) return;
    setIsDeleting(true);
    try {
      const deletedName = projectToDelete.name;
      await onDeleteProject(projectToDelete.id);
      setFeedbackMessage({
        type: 'success',
        text: `Project "${deletedName}" permanently deleted. Storage memory freed successfully!`,
      });
      setProjectToDelete(null);
    } catch {
      setFeedbackMessage({
        type: 'error',
        text: 'Failed to delete project from storage.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportSingle = (project: Project) => {
    const res = exportProjectBackup(project);
    setFeedbackMessage({
      type: 'success',
      text: `Backup file generated: ${res.fileName} (${Math.round(res.sizeBytes / 1024)} KB)`,
    });
  };

  const handleExportAll = () => {
    const res = exportAllProjectsBackup(projects);
    setFeedbackMessage({
      type: 'success',
      text: `Full local backup generated: ${res.fileName} (${projects.length} projects, ${Math.round(res.sizeBytes / 1024)} KB)`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseBackupFile(file);
      const toImport: Project[] = [];
      if (parsed.projects && parsed.projects.length > 0) {
        toImport.push(...parsed.projects);
      } else if (parsed.project) {
        toImport.push(parsed.project);
      }

      if (toImport.length === 0) {
        throw new Error('No valid project found in backup file.');
      }

      await onImportProjects(toImport);
      setFeedbackMessage({
        type: 'success',
        text: `Successfully imported ${toImport.length} project(s) from local backup: ${file.name}`,
      });
    } catch (err: any) {
      setFeedbackMessage({
        type: 'error',
        text: err.message || 'Failed to read backup file. Please check file format.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Project & Storage Memory Manager
              </h2>
              <p className="text-xs text-slate-400">
                Manage cloud and local memory, delete old projects, and generate local backup files
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedbackMessage && (
          <div
            className={`px-6 py-2.5 text-xs flex items-center justify-between border-b ${
              feedbackMessage.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{feedbackMessage.text}</span>
            </div>
            <button
              onClick={() => setFeedbackMessage(null)}
              className="hover:opacity-75 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Storage Stats Strip */}
        <div className="px-6 py-3.5 bg-slate-950/40 border-b border-slate-800 grid grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total Projects</span>
            <span className="text-base font-bold text-white tabular-nums">{projects.length}</span>
          </div>
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Drawings Stored</span>
            <span className="text-base font-bold text-sky-400 tabular-nums">{totalDrawings} CAD / PDFs</span>
          </div>
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Detected Devices</span>
            <span className="text-base font-bold text-amber-400 tabular-nums">{totalDetections} switches/nodes</span>
          </div>
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] uppercase font-semibold text-slate-500 block">Storage Memory Used</span>
            <span className="text-base font-bold text-emerald-400 tabular-nums">{totalStorageKb} KB</span>
          </div>
        </div>

        {/* Global Action Bar: Backup & Import */}
        <div className="px-6 py-2.5 bg-slate-900/60 border-b border-slate-800 flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium shadow-sm transition-colors"
              title="Download a complete JSON backup containing all projects"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup All Projects (.json)</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium border border-slate-700 transition-colors"
              title="Restore / Import previously saved backup file"
            >
              <Upload className="w-3.5 h-3.5 text-purple-400" />
              <span>Restore from Backup</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <button
            onClick={() => {
              onClose();
              onNewProject();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 font-semibold border border-sky-500/30 transition-colors ml-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Project</span>
          </button>
        </div>

        {/* Projects List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {projects.map((proj) => {
            const isCurrent = proj.id === currentProjectId;
            const projStorageKb = calculateStorageSizeKb([proj]);
            const floorCount = proj.floors?.length || 1;

            return (
              <div
                key={proj.id}
                className={`p-4 rounded-xl border transition-all flex items-center justify-between gap-4 ${
                  isCurrent
                    ? 'bg-sky-950/20 border-sky-500/50 shadow-md shadow-sky-950/40'
                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`p-2.5 rounded-lg shrink-0 mt-0.5 ${
                      isCurrent
                        ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                        : 'bg-slate-800/80 text-slate-400'
                    }`}
                  >
                    <FolderOpen className="w-4 h-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-sm text-white truncate">{proj.name}</h3>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                          Active Project
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-400">
                        {projStorageKb} KB
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 mt-1 truncate">
                      {proj.clientName ? `Client: ${proj.clientName} · ` : ''}
                      {proj.location ? `${proj.location} · ` : ''}
                      {floorCount} Floor(s) · {proj.drawings.length} CAD/PDF Drawing(s) · {proj.detections.length} Device(s)
                    </p>

                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                      ID: {proj.id.slice(0, 16)} · Date: {proj.date || 'N/A'}
                    </p>
                  </div>
                </div>

                {/* Project Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {!isCurrent ? (
                    <button
                      onClick={() => {
                        onSelectProject(proj.id);
                        onClose();
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
                    >
                      Open
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-400 font-medium px-2 py-1 bg-emerald-950/40 rounded border border-emerald-800/50">
                      Opened
                    </span>
                  )}

                  {/* Export Backup for Single Project */}
                  <button
                    onClick={() => handleExportSingle(proj)}
                    className="p-2 text-slate-400 hover:text-sky-300 hover:bg-slate-800 rounded-lg transition-colors"
                    title={`Download local backup of "${proj.name}" (.json)`}
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  {/* Delete Project to Free Cloud/Local Memory */}
                  <button
                    onClick={() => setProjectToDelete(proj)}
                    className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors"
                    title={`Delete project to free ${projStorageKb} KB memory`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Delete Confirmation Sub-Modal */}
        {projectToDelete && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-black/85 backdrop-blur-sm animate-in fade-in">
            <div className="max-w-md w-full p-6 bg-slate-900 border border-rose-500/40 rounded-2xl shadow-2xl">
              <div className="flex items-center gap-3 text-rose-400 mb-3">
                <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/30">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Delete Project to Free Memory?</h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Are you sure you want to delete <strong className="text-white">"{projectToDelete.name}"</strong>?
                This will permanently remove <span className="text-rose-300">{projectToDelete.drawings.length} drawing(s)</span> and <span className="text-rose-300">{projectToDelete.detections.length} device detection(s)</span> to free up browser and cloud storage memory.
              </p>

              <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-[11px] text-slate-400 mb-5 flex items-center justify-between">
                <span>Estimated Memory Freed:</span>
                <span className="font-bold text-emerald-400 tabular-nums">
                  ~{calculateStorageSizeKb([projectToDelete])} KB
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setProjectToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-lg shadow-rose-950 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeleting ? 'Freeing Memory...' : 'Permanently Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-500">
          <span>ProSmart Egypt CAD Analyzer · Local IndexedDB Storage</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
