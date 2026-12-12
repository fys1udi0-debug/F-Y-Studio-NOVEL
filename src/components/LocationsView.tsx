import React, { useMemo, useRef, useState } from 'react';
import { MapPin, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { Language, LocationItem, NovelProject, ResourceAsset } from '../types/novel';
import { t } from '../i18n/translations';
import { createId } from '../utils/storyGraph';
import { readFileAsDataUrl } from '../utils/storage';
import { MediaImage } from './MediaImage';

interface LocationsViewProps {
  project: NovelProject;
  lang: Language;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onOpenSceneEditor: (sceneId: string) => void;
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  project,
  lang,
  onUpdateProject,
  onOpenSceneEditor,
}) => {
  const copy = t(lang);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    project.locations[0]?.id || null
  );
  const mainUploadRef = useRef<HTMLInputElement>(null);
  const galleryUploadRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return project.locations;
    return project.locations.filter((l) =>
      `${l.name} ${l.atmosphere} ${l.description}`.toLowerCase().includes(q)
    );
  }, [project.locations, search]);

  const activeLoc =
    project.locations.find((l) => l.id === selectedId) || filtered[0] || null;

  const updateLoc = (patch: Partial<LocationItem>) => {
    if (!activeLoc) return;
    onUpdateProject((prev) => ({
      ...prev,
      locations: prev.locations.map((l) =>
        l.id === activeLoc.id ? { ...l, ...patch } : l
      ),
    }));
  };

  const handleAddLocation = () => {
    const newLoc: LocationItem = {
      id: createId('loc'),
      name: lang === 'uk' ? 'Нова локація' : 'New Location',
      mainImageUrl: '',
      galleryUrls: [],
      description: '',
      settingType: 'interior',
      timeOfDay: '',
      atmosphere: '',
      locationSounds: '',
      notes: '',
    };
    onUpdateProject((prev) => ({
      ...prev,
      locations: [...prev.locations, newLoc],
    }));
    setSelectedId(newLoc.id);
  };

  const handleUploadMain = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeLoc) return;
    const url = await readFileAsDataUrl(file);
    const asset: ResourceAsset = {
      id: createId('ast'),
      name: file.name,
      category: 'background',
      mimeType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      url,
      createdAt: new Date().toISOString(),
    };
    onUpdateProject((prev) => ({
      ...prev,
      assets: [asset, ...prev.assets],
      locations: prev.locations.map((l) =>
        l.id === activeLoc.id ? { ...l, mainImageUrl: url } : l
      ),
    }));
    e.target.value = '';
  };

  const handleUploadGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !activeLoc) return;
    const urls: string[] = [];
    const newAssets: ResourceAsset[] = [];
    for (const file of files) {
      const url = await readFileAsDataUrl(file);
      urls.push(url);
      newAssets.push({
        id: createId('ast'),
        name: file.name,
        category: 'photo',
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        url,
        createdAt: new Date().toISOString(),
      });
    }
    onUpdateProject((prev) => ({
      ...prev,
      assets: [...newAssets, ...prev.assets],
      locations: prev.locations.map((l) =>
        l.id === activeLoc.id
          ? { ...l, galleryUrls: [...l.galleryUrls, ...urls] }
          : l
      ),
    }));
    e.target.value = '';
  };

  const usedInScenes = activeLoc
    ? project.scenes.filter((s) => s.locationId === activeLoc.id)
    : [];

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Left List */}
      <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] flex flex-col shrink-0 max-h-64 lg:max-h-full">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {copy.locations.title}
            </h1>
            <button
              type="button"
              onClick={handleAddLocation}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {copy.locations.addLocation}
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.locations.searchPlaceholder}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.map((loc) => {
            const isSelected = activeLoc?.id === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedId(loc.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/15 border border-amber-500/60'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
                }`}
              >
                <MediaImage
                  src={loc.mainImageUrl}
                  alt={loc.name}
                  fallbackType="location"
                  className="w-14 h-10 rounded object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {loc.name}
                  </div>
                  <div className="text-xs text-zinc-500 truncate">
                    {loc.timeOfDay || copy.locations[loc.settingType]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Editor */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {!activeLoc ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <MapPin className="w-10 h-10 text-zinc-500" />
            <p className="text-sm text-zinc-500">{copy.locations.empty}</p>
            <button
              type="button"
              onClick={handleAddLocation}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-zinc-950 cursor-pointer"
            >
              {copy.locations.addLocation}
            </button>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Hero Location Photo */}
            <div className="relative h-56 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900">
              <MediaImage
                src={activeLoc.mainImageUrl}
                alt={activeLoc.name}
                fallbackType="location"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-amber-300 font-medium">
                    {copy.locations[activeLoc.settingType]} · {activeLoc.timeOfDay || '—'}
                  </div>
                  <h2 className="text-2xl font-bold text-white">{activeLoc.name}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => mainUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {copy.locations.uploadMainPhoto}
                  </button>
                  <input
                    ref={mainUploadRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadMain}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject((prev) => ({
                        ...prev,
                        locations: prev.locations.filter((l) => l.id !== activeLoc.id),
                        scenes: prev.scenes.map((s) =>
                          s.locationId === activeLoc.id
                            ? { ...s, locationId: undefined }
                            : s
                        ),
                      }));
                      setSelectedId(null);
                    }}
                    aria-label={`Delete location ${activeLoc.name}`}
                    className="p-2 rounded-md bg-black/60 text-red-400 hover:bg-red-500/20 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.name}
                </label>
                <input
                  type="text"
                  value={activeLoc.name}
                  onChange={(e) => updateLoc({ name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.settingType}
                </label>
                <select
                  value={activeLoc.settingType}
                  onChange={(e) =>
                    updateLoc({
                      settingType: e.target.value as LocationItem['settingType'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="interior">{copy.locations.interior}</option>
                  <option value="exterior">{copy.locations.exterior}</option>
                  <option value="mixed">{copy.locations.mixed}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.timeOfDay}
                </label>
                <input
                  type="text"
                  value={activeLoc.timeOfDay}
                  onChange={(e) => updateLoc({ timeOfDay: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.atmosphere}
                </label>
                <input
                  type="text"
                  value={activeLoc.atmosphere}
                  onChange={(e) => updateLoc({ atmosphere: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.sounds}
                </label>
                <input
                  type="text"
                  value={activeLoc.locationSounds}
                  onChange={(e) => updateLoc({ locationSounds: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.description}
                </label>
                <textarea
                  rows={3}
                  value={activeLoc.description}
                  onChange={(e) => updateLoc({ description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">
                  {copy.locations.notes}
                </label>
                <textarea
                  rows={3}
                  value={activeLoc.notes}
                  onChange={(e) => updateLoc({ notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Additional Gallery Photos */}
            <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {copy.locations.galleryPhotos} ({activeLoc.galleryUrls.length})
                </h3>
                <button
                  type="button"
                  onClick={() => galleryUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {copy.locations.addGalleryPhoto}
                </button>
                <input
                  ref={galleryUploadRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleUploadGallery}
                />
              </div>

              {activeLoc.galleryUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {activeLoc.galleryUrls.map((url, idx) => (
                    <div
                      key={`${url.slice(0, 20)}_${idx}`}
                      className="relative h-28 rounded-lg overflow-hidden border border-zinc-300 dark:border-zinc-800"
                    >
                      <MediaImage
                        src={url}
                        alt={`${activeLoc.name} ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateLoc({
                            galleryUrls: activeLoc.galleryUrls.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remove gallery photo"
                        className="absolute top-1.5 right-1.5 p-1 rounded bg-black/70 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Used in scenes */}
            <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {copy.locations.usedInScenes} ({usedInScenes.length})
              </h3>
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
