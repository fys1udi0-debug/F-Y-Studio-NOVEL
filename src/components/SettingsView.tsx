import React, { useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FileText,
  Map,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppSettings, Language, NovelProject } from '../types/novel';
import { t } from '../i18n/translations';

interface SettingsViewProps {
  project: NovelProject;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onExportMapPdf: () => Promise<void>;
  onExportScriptPdf: () => Promise<void>;
  onExportDocx: () => Promise<void>;
  onExportTxt: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  project,
  settings,
  onUpdateSettings,
  onUpdateProject,
  onExportMapPdf,
  onExportScriptPdf,
  onExportDocx,
  onExportTxt,
  onExportJson,
  onImportJson,
}) => {
  const copy = t(settings.language);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const runExport = async (key: string, fn: () => Promise<void> | void) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 lg:px-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {copy.settings.title}
        </h1>

        {/* Interface & Workspace Settings */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] p-6 space-y-5">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {copy.settings.interfaceSection}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-2">
                {copy.settings.languageLabel}
              </label>
              <div className="inline-flex rounded-lg border border-zinc-300 dark:border-zinc-700 p-1 bg-zinc-100 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ language: 'uk' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.language === 'uk'
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  Українська
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ language: 'en' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.language === 'en'
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-2">
                {copy.settings.themeLabel}
              </label>
              <div className="inline-flex rounded-lg border border-zinc-300 dark:border-zinc-700 p-1 bg-zinc-100 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'dark' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  {copy.settings.darkTheme}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'light' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.theme === 'light'
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  {copy.settings.lightTheme}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoSaveEnabled}
                onChange={(e) => onUpdateSettings({ autoSaveEnabled: e.target.checked })}
                className="accent-amber-500"
              />
              {copy.settings.autoSaveLabel}
            </label>
            <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showMinimap}
                onChange={(e) => onUpdateSettings({ showMinimap: e.target.checked })}
                className="accent-amber-500"
              />
              {copy.settings.minimapLabel}
            </label>
            <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.snapToGrid}
                onChange={(e) => onUpdateSettings({ snapToGrid: e.target.checked })}
                className="accent-amber-500"
              />
              {copy.settings.snapGridLabel}
            </label>
          </div>
        </section>

        {/* Project Metadata */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] p-6 space-y-4">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {copy.settings.projectMetaSection}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.home.projectTitle}
              </label>
              <input
                type="text"
                value={project.title}
                onChange={(e) =>
                  onUpdateProject((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.home.projectGenre}
              </label>
              <input
                type="text"
                value={project.genre}
                onChange={(e) =>
                  onUpdateProject((prev) => ({ ...prev, genre: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.home.projectAuthor}
              </label>
              <input
                type="text"
                value={project.author}
                onChange={(e) =>
                  onUpdateProject((prev) => ({ ...prev, author: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.home.projectSubtitle}
              </label>
              <input
                type="text"
                value={project.subtitle}
                onChange={(e) =>
                  onUpdateProject((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        </section>

        {/* Export & Backup Section */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] p-6 space-y-4">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {copy.settings.exportSection}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runExport('map-pdf', onExportMapPdf)}
              className="flex items-start gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <Map className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.exportMapPdf}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {copy.settings.exportMapPdfDesc}
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runExport('script-pdf', onExportScriptPdf)}
              className="flex items-start gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.exportScriptPdf}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {copy.settings.exportScriptPdfDesc}
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runExport('docx', onExportDocx)}
              className="flex items-start gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.exportDocx}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {copy.settings.exportDocxDesc}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onExportTxt}
              className="flex items-start gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.exportTxt}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {copy.settings.exportTxtDesc}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="flex items-start gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <FileJson className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.exportJson}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {copy.settings.exportJsonDesc}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="flex items-start gap-3 p-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-left transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.settings.importJson}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">JSON (.json)</div>
              </div>
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
