import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Film,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Music,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AssetCategory,
  AssetFolder,
  Language,
  NovelProject,
  ResourceAsset,
} from '../types/novel';
import { t } from '../i18n/translations';
import { createId } from '../utils/storyGraph';
import { readFileAsDataUrl } from '../utils/storage';
import { MediaImage } from './MediaImage';

interface AssetsViewProps {
  project: NovelProject;
  lang: Language;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
}

function inferCategoryFromFile(file: File, fallback: AssetCategory): AssetCategory {
  if (file.type.startsWith('image/')) {
    return fallback === 'character' || fallback === 'background' ? fallback : 'photo';
  }
  if (file.type.startsWith('audio/')) {
    return fallback === 'sfx' ? 'sfx' : 'music';
  }
  if (file.type.startsWith('video/')) return 'video';
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return 'pdf';
  }
  return 'document';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AssetsView: React.FC<AssetsViewProps> = ({
  project,
  lang,
  onUpdateProject,
}) => {
  const copy = t(lang);
  const [selectedCategory, setSelectedCategory] = useState<'all' | AssetCategory>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [uploadCategory, setUploadCategory] = useState<AssetCategory>('photo');
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories: { id: 'all' | AssetCategory; label: string }[] = [
    { id: 'all', label: copy.assets.categories.all },
    { id: 'photo', label: copy.assets.categories.photo },
    { id: 'character', label: copy.assets.categories.character },
    { id: 'background', label: copy.assets.categories.background },
    { id: 'music', label: copy.assets.categories.music },
    { id: 'sfx', label: copy.assets.categories.sfx },
    { id: 'video', label: copy.assets.categories.video },
    { id: 'document', label: copy.assets.categories.document },
    { id: 'pdf', label: copy.assets.categories.pdf },
  ];

  const filteredAssets = useMemo(() => {
    return project.assets.filter((ast) => {
      if (selectedCategory !== 'all' && ast.category !== selectedCategory) return false;
      if (selectedFolderId !== 'all' && ast.folderId !== selectedFolderId) return false;
      return true;
    });
  }, [project.assets, selectedCategory, selectedFolderId]);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const uploaded: ResourceAsset[] = [];
    for (const file of files) {
      const url = await readFileAsDataUrl(file);
      uploaded.push({
        id: createId('ast'),
        name: file.name,
        category: inferCategoryFromFile(file, uploadCategory),
        folderId: selectedFolderId !== 'all' ? selectedFolderId : undefined,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        url,
        createdAt: new Date().toISOString(),
      });
    }
    onUpdateProject((prev) => ({
      ...prev,
      assets: [...uploaded, ...prev.assets],
    }));
    e.target.value = '';
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const folder: AssetFolder = {
      id: createId('fld'),
      name: newFolderName.trim(),
    };
    onUpdateProject((prev) => ({
      ...prev,
      assetFolders: [...prev.assetFolders, folder],
    }));
    setSelectedFolderId(folder.id);
    setNewFolderName('');
    setShowFolderInput(false);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Folders & Categories Sidebar */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] p-4 space-y-6 shrink-0 overflow-y-auto">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              {copy.assets.allFolders}
            </h2>
            <button
              type="button"
              onClick={() => setShowFolderInput((v) => !v)}
              aria-label={copy.assets.newFolder}
              className="p-1 rounded text-zinc-500 hover:text-amber-500 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          {showFolderInput && (
            <form onSubmit={handleCreateFolder} className="flex gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={copy.assets.folderName}
                className="flex-1 px-2.5 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                autoFocus
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-semibold rounded bg-amber-500 text-zinc-950 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedFolderId('all')}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                selectedFolderId === 'all'
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              {copy.assets.allFolders}
            </button>
            {project.assetFolders.map((fld) => (
              <button
                key={fld.id}
                type="button"
                onClick={() => setSelectedFolderId(fld.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  selectedFolderId === fld.id
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{fld.name}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider pb-1">
            {copy.assets.categories.all}
          </h2>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Main Asset Grid */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {copy.assets.title} ({filteredAssets.length})
          </h1>

          <div className="flex items-center gap-2">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as AssetCategory)}
              aria-label="Upload category"
              className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200"
            >
              <option value="photo">{copy.assets.categories.photo}</option>
              <option value="character">{copy.assets.categories.character}</option>
              <option value="background">{copy.assets.categories.background}</option>
              <option value="music">{copy.assets.categories.music}</option>
              <option value="sfx">{copy.assets.categories.sfx}</option>
              <option value="video">{copy.assets.categories.video}</option>
              <option value="document">{copy.assets.categories.document}</option>
              <option value="pdf">{copy.assets.categories.pdf}</option>
            </select>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {copy.assets.uploadFiles}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={handleUploadFiles}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {filteredAssets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 border border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl p-10">
              <ImageIcon className="w-10 h-10 text-zinc-500" />
              <p className="text-sm text-zinc-500 max-w-md">{copy.assets.empty}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-zinc-950 cursor-pointer"
              >
                {copy.assets.uploadFiles}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredAssets.map((ast) => {
                const isImage =
                  ast.category === 'photo' ||
                  ast.category === 'background' ||
                  ast.category === 'character';
                const isAudio = ast.category === 'music' || ast.category === 'sfx';
                const isVideo = ast.category === 'video';

                return (
                  <div
                    key={ast.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] overflow-hidden flex flex-col"
                  >
                    <div className="h-40 bg-zinc-900 flex items-center justify-center overflow-hidden">
                      {isImage ? (
                        <MediaImage
                          src={ast.url}
                          alt={ast.name}
                          className="w-full h-full object-cover"
                        />
                      ) : isAudio ? (
                        <div className="w-full px-4 flex flex-col items-center gap-3">
                          <Music className="w-8 h-8 text-amber-500" />
                          {ast.url && <audio controls src={ast.url} className="w-full h-8" />}
                        </div>
                      ) : isVideo ? (
                        <video controls src={ast.url} className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-zinc-400">
                          {ast.category === 'pdf' ? (
                            <FileText className="w-9 h-9 text-amber-500" />
                          ) : (
                            <Film className="w-9 h-9 text-zinc-400" />
                          )}
                          <span className="text-xs font-mono uppercase">{ast.category}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {ast.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 tabular-nums">
                          {copy.assets.categories[ast.category]} · {formatBytes(ast.sizeBytes)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {ast.url && (
                          <a
                            href={ast.url}
                            download={ast.name}
                            aria-label={`Download ${ast.name}`}
                            className="p-1.5 rounded text-zinc-500 hover:text-amber-500"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              assets: prev.assets.filter((a) => a.id !== ast.id),
                            }))
                          }
                          aria-label={`Delete asset ${ast.name}`}
                          className="p-1.5 rounded text-zinc-500 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
