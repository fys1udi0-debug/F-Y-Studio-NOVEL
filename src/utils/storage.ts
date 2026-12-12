import { createSeedProject } from '../data/seedProject';
import type { AppSettings, NovelProject } from '../types/novel';

const DB_NAME = 'fy_studio_novel_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const SETTINGS_KEY = 'fy_studio_novel_settings';
const ACTIVE_PROJECT_KEY = 'fy_studio_novel_active_project';

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'uk',
  theme: 'dark',
  autoSaveEnabled: true,
  showMinimap: true,
  snapToGrid: false,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllProjects(): Promise<NovelProject[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = async () => {
        const list = (req.result as NovelProject[]) || [];
        if (list.length === 0) {
          const seed = createSeedProject();
          await saveProject(seed);
          resolve([seed]);
        } else {
          list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          resolve(list);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB fails
    const raw = localStorage.getItem('fy_studio_novel_projects_fallback');
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as NovelProject[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // ignore
      }
    }
    const seed = createSeedProject();
    return [seed];
  }
}

export async function saveProject(project: NovelProject): Promise<void> {
  const updated: NovelProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.put(updated);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existingRaw = localStorage.getItem('fy_studio_novel_projects_fallback');
    const existing: NovelProject[] = existingRaw ? JSON.parse(existingRaw) : [];
    const idx = existing.findIndex((p) => p.id === updated.id);
    if (idx >= 0) existing[idx] = updated;
    else existing.unshift(updated);
    localStorage.setItem('fy_studio_novel_projects_fallback', JSON.stringify(existing));
  }
}

export async function deleteProjectById(projectId: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.delete(projectId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existingRaw = localStorage.getItem('fy_studio_novel_projects_fallback');
    if (existingRaw) {
      const existing: NovelProject[] = JSON.parse(existingRaw);
      localStorage.setItem(
        'fy_studio_novel_projects_fallback',
        JSON.stringify(existing.filter((p) => p.id !== projectId))
      );
    }
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota
  }
}

export function getStoredActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setStoredActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
