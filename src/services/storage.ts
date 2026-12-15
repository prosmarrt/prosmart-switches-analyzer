import { get, set, del } from 'idb-keyval';
import { Project } from '../types';

const PROJECTS_KEY = 'prosmart_projects_v1';
const ACTIVE_PROJECT_ID_KEY = 'prosmart_active_project_id_v1';

export async function getAllProjects(): Promise<Project[]> {
  try {
    const data = await get<Project[]>(PROJECTS_KEY);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Failed to load projects from IndexedDB:', error);
    // LocalStorage fallback
    const local = localStorage.getItem(PROJECTS_KEY);
    return local ? JSON.parse(local) : [];
  }
}

export async function saveAllProjects(projects: Project[]): Promise<boolean> {
  try {
    await set(PROJECTS_KEY, projects);
    // Also save lightweight metadata to localStorage as backup
    try {
      const lightweight = projects.map(p => ({
        ...p,
        drawings: p.drawings.map(d => ({ ...d, dataUrl: undefined })), // avoid LS quota limits
      }));
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(lightweight));
    } catch {
      // ignore LS quota error
    }
    return true;
  } catch (error) {
    console.error('Failed to save projects to IndexedDB:', error);
    return false;
  }
}

export async function saveProject(project: Project): Promise<boolean> {
  const all = await getAllProjects();
  const index = all.findIndex(p => p.id === project.id);
  const updatedProject = { ...project, updatedAt: Date.now() };

  if (index >= 0) {
    all[index] = updatedProject;
  } else {
    all.unshift(updatedProject);
  }

  return await saveAllProjects(all);
}

export async function deleteProjectFromStorage(projectId: string): Promise<boolean> {
  const all = await getAllProjects();
  const filtered = all.filter(p => p.id !== projectId);
  return await saveAllProjects(filtered);
}

export async function getActiveProjectId(): Promise<string | null> {
  try {
    const id = await get<string>(ACTIVE_PROJECT_ID_KEY);
    return id || localStorage.getItem(ACTIVE_PROJECT_ID_KEY);
  } catch {
    return localStorage.getItem(ACTIVE_PROJECT_ID_KEY);
  }
}

export async function setActiveProjectId(projectId: string): Promise<void> {
  try {
    await set(ACTIVE_PROJECT_ID_KEY, projectId);
    localStorage.setItem(ACTIVE_PROJECT_ID_KEY, projectId);
  } catch {
    localStorage.setItem(ACTIVE_PROJECT_ID_KEY, projectId);
  }
}

export function exportProjectBackup(project: Project): { fileName: string; sizeBytes: number } {
  const backupPayload = {
    backupVersion: '2.0.0',
    app: 'ProSmart Smart Home Drawing Analyzer',
    exportedAt: new Date().toISOString(),
    project,
  };
  const jsonString = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const safeName = project.name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `${safeName}_backup_${dateStr}.json`;
  
  const downloadAnchor = document.createElement('a');
  downloadAnchor.href = url;
  downloadAnchor.download = fileName;
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);

  return { fileName, sizeBytes: blob.size };
}

export function exportAllProjectsBackup(projects: Project[]): { fileName: string; sizeBytes: number } {
  const backupPayload = {
    backupVersion: '2.0.0',
    app: 'ProSmart Smart Home Drawing Analyzer',
    exportedAt: new Date().toISOString(),
    projectCount: projects.length,
    projects,
  };
  const jsonString = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `prosmart_all_projects_backup_${dateStr}.json`;
  
  const downloadAnchor = document.createElement('a');
  downloadAnchor.href = url;
  downloadAnchor.download = fileName;
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);

  return { fileName, sizeBytes: blob.size };
}

export async function parseBackupFile(file: File): Promise<{ project?: Project; projects?: Project[] }> {
  const text = await file.text();
  const parsed = JSON.parse(text);

  if (parsed.projects && Array.isArray(parsed.projects)) {
    return { projects: parsed.projects };
  } else if (parsed.project && typeof parsed.project === 'object' && parsed.project.id) {
    return { project: parsed.project };
  } else if (parsed.id && parsed.name && Array.isArray(parsed.detections)) {
    // Direct project object
    return { project: parsed as Project };
  } else if (Array.isArray(parsed)) {
    return { projects: parsed as Project[] };
  }

  throw new Error('Unrecognized backup format. Please select a valid ProSmart JSON backup file.');
}

export function calculateStorageSizeKb(projects: Project[]): number {
  try {
    const raw = JSON.stringify(projects);
    return Math.round((new Blob([raw]).size / 1024) * 10) / 10;
  } catch {
    return 0;
  }
}

export function exportProjectToJson(project: Project): void {
  exportProjectBackup(project);
}
