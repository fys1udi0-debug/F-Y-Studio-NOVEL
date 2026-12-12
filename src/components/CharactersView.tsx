import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, Trash2, Upload, UserPlus } from 'lucide-react';
import type { Character, Language, NovelProject, ResourceAsset } from '../types/novel';
import { t } from '../i18n/translations';
import { createId } from '../utils/storyGraph';
import { readFileAsDataUrl } from '../utils/storage';
import { MediaImage } from './MediaImage';

interface CharactersViewProps {
  project: NovelProject;
  lang: Language;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onOpenSceneEditor: (sceneId: string) => void;
}

export const CharactersView: React.FC<CharactersViewProps> = ({
  project,
  lang,
  onUpdateProject,
  onOpenSceneEditor,
}) => {
  const copy = t(lang);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    project.characters[0]?.id || null
  );
  const [assignSceneId, setAssignSceneId] = useState('');
  const uploadRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return project.characters;
    return project.characters.filter((c) =>
      `${c.firstName} ${c.lastName} ${c.storyRole}`.toLowerCase().includes(q)
    );
  }, [project.characters, search]);

  const activeChar =
    project.characters.find((c) => c.id === selectedId) || filtered[0] || null;

  const updateChar = (patch: Partial<Character>) => {
    if (!activeChar) return;
    onUpdateProject((prev) => ({
      ...prev,
      characters: prev.characters.map((c) =>
        c.id === activeChar.id ? { ...c, ...patch } : c
      ),
    }));
  };

  const handleAddCharacter = () => {
    const newChar: Character = {
      id: createId('char'),
      firstName: lang === 'uk' ? 'Новий' : 'New',
      lastName: lang === 'uk' ? 'Персонаж' : 'Character',
      portraitUrl: '',
      age: '',
      appearance: '',
      personality: '',
      biography: '',
      storyRole: '',
      secrets: '',
      relationships: '',
      notes: '',
    };
    onUpdateProject((prev) => ({
      ...prev,
      characters: [...prev.characters, newChar],
    }));
    setSelectedId(newChar.id);
  };

  const handleUploadPortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeChar) return;
    const url = await readFileAsDataUrl(file);
    const asset: ResourceAsset = {
      id: createId('ast'),
      name: file.name,
      category: 'character',
      mimeType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      url,
      createdAt: new Date().toISOString(),
    };
    onUpdateProject((prev) => ({
      ...prev,
      assets: [asset, ...prev.assets],
      characters: prev.characters.map((c) =>
        c.id === activeChar.id ? { ...c, portraitUrl: url } : c
      ),
    }));
    e.target.value = '';
  };

  const usedInScenes = activeChar
    ? project.scenes.filter((s) => s.characterIds.includes(activeChar.id))
    : [];

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Left List */}
      <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] flex flex-col shrink-0 max-h-64 lg:max-h-full">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {copy.characters.title}
            </h1>
            <button
              type="button"
              onClick={handleAddCharacter}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {copy.characters.addCharacter}
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.characters.searchPlaceholder}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.map((ch) => {
            const isSelected = activeChar?.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedId(ch.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/15 border border-amber-500/60'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
                }`}
              >
                <MediaImage
                  src={ch.portraitUrl}
                  alt={`${ch.firstName} ${ch.lastName}`}
                  fallbackType="character"
                  className="w-10 h-10 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {ch.firstName} {ch.lastName}
                  </div>
                  <div className="text-xs text-zinc-500 truncate">
                    {ch.storyRole || (lang === 'uk' ? 'Роль не вказана' : 'No role specified')}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Detail Editor */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {!activeChar ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <UserPlus className="w-10 h-10 text-zinc-500" />
            <p className="text-sm text-zinc-500">{copy.characters.empty}</p>
            <button
              type="button"
              onClick={handleAddCharacter}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-zinc-950 cursor-pointer"
            >
              {copy.characters.addCharacter}
            </button>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-5">
                <MediaImage
                  src={activeChar.portraitUrl}
                  alt={`${activeChar.firstName} ${activeChar.lastName}`}
                  fallbackType="character"
                  className="w-24 h-24 rounded-xl object-cover border border-zinc-300 dark:border-zinc-700"
                />
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
                    {activeChar.firstName} {activeChar.lastName}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => uploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {copy.characters.uploadPortrait}
                    </button>
                    <input
                      ref={uploadRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadPortrait}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onUpdateProject((prev) => ({
                    ...prev,
                    characters: prev.characters.filter((c) => c.id !== activeChar.id),
                    scenes: prev.scenes.map((s) => ({
                      ...s,
                      characterIds: s.characterIds.filter((id) => id !== activeChar.id),
                    })),
                  }));
                  setSelectedId(null);
                }}
                aria-label={`Delete character ${activeChar.firstName}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-red-500/30 text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {copy.home.delete}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.firstName}
                </label>
                <input
                  type="text"
                  value={activeChar.firstName}
                  onChange={(e) => updateChar({ firstName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.lastName}
                </label>
                <input
                  type="text"
                  value={activeChar.lastName}
                  onChange={(e) => updateChar({ lastName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.age}
                </label>
                <input
                  type="text"
                  value={activeChar.age}
                  onChange={(e) => updateChar({ age: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.storyRole}
                </label>
                <input
                  type="text"
                  value={activeChar.storyRole}
                  onChange={(e) => updateChar({ storyRole: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.appearance}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.appearance}
                  onChange={(e) => updateChar({ appearance: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.personality}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.personality}
                  onChange={(e) => updateChar({ personality: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.biography}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.biography}
                  onChange={(e) => updateChar({ biography: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.secrets}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.secrets}
                  onChange={(e) => updateChar({ secrets: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.relationships}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.relationships}
                  onChange={(e) => updateChar({ relationships: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.characters.notes}
                </label>
                <textarea
                  rows={3}
                  value={activeChar.notes}
                  onChange={(e) => updateChar({ notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Scene Assignment & Appearances */}
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.characters.usedInScenes} ({usedInScenes.length})
                </h3>
                <div className="flex items-center gap-2">
                  <select
                    value={assignSceneId}
                    onChange={(e) => setAssignSceneId(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200"
                  >
                    <option value="">{copy.characters.assignToScene}...</option>
                    {project.scenes
                      .filter((s) => !s.characterIds.includes(activeChar.id))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.sceneNumber}. {s.title}
                        </option>
                      ))}
                  </select>
                  {assignSceneId && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProject((prev) => ({
                          ...prev,
                          scenes: prev.scenes.map((s) =>
                            s.id === assignSceneId
                              ? {
                                  ...s,
                                  characterIds: [...s.characterIds, activeChar.id],
                                }
                              : s
                          ),
                        }));
                        setAssignSceneId('');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 text-zinc-950 cursor-pointer"
                    >
                      +
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {usedInScenes.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onOpenSceneEditor(sc.id)}
                    className="px-3 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    {copy.map.scenePrefix} {sc.sceneNumber}: {sc.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
