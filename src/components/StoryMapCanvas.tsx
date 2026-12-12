import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Filter,
  FolderPlus,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Link2,
  Maximize2,
  MessageSquare,
  Music,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Unlink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  Character,
  ChoiceBranch,
  Episode,
  Language,
  LocationItem,
  NovelProject,
  ResourceAsset,
  Scene,
  SceneGroup,
} from '../types/novel';
import { t } from '../i18n/translations';
import {
  attachAssetToScene,
  autoLayoutScenes,
  buildVisibleGraphEdges,
  createId,
  filterScenes,
  getNextSceneNumber,
  type GraphEdge,
  type SceneSearchFilter,
} from '../utils/storyGraph';
import { MediaImage } from './MediaImage';

interface StoryMapCanvasProps {
  project: NovelProject;
  settings: AppSettings;
  lang: Language;
  selectedEpisodeId: string;
  onSelectEpisodeId: (id: string) => void;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onOpenSceneEditor: (sceneId: string) => void;
  onExportMapPdf: (visibleScenes: Scene[]) => void;
  onExportScriptPdf: () => void;
}

interface DragState {
  type: 'pan' | 'scene' | 'resize-scene' | 'group' | 'resize-group';
  id?: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW?: number;
  origH?: number;
  childIds?: string[];
  childOrigins?: Record<string, { x: number; y: number }>;
}

export const StoryMapCanvas: React.FC<StoryMapCanvasProps> = ({
  project,
  settings,
  lang,
  selectedEpisodeId,
  onSelectEpisodeId,
  onUpdateProject,
  onOpenSceneEditor,
  onExportMapPdf,
  onExportScriptPdf,
}) => {
  const copy = t(lang);
  const canvasRef = useRef<HTMLDivElement>(null);

  const [viewport, setViewport] = useState({ x: 24, y: 24, zoom: 0.72 });
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [showResourceDrawer, setShowResourceDrawer] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [dragOverSceneId, setDragOverSceneId] = useState<string | null>(null);

  // Linking mode: clicking an output choice port then clicking target scene
  const [pendingLink, setPendingLink] = useState<{
    sourceSceneId: string;
    choiceId: string;
    startX: number;
    startY: number;
  } | null>(null);
  const [pointerWorld, setPointerWorld] = useState<{ x: number; y: number } | null>(null);

  // Edge inspection popover
  const [activeEdge, setActiveEdge] = useState<GraphEdge | null>(null);

  // Episode creation modal
  const [showEpisodeForm, setShowEpisodeForm] = useState(false);
  const [newEpTitle, setNewEpTitle] = useState('');
  const [newEpDesc, setNewEpDesc] = useState('');

  // Search & filters
  const [filter, setFilter] = useState<SceneSearchFilter>({
    query: '',
    episodeId: 'all',
    characterId: 'all',
    locationId: 'all',
    onlyKeyScenes: false,
    onlyEndings: false,
  });

  const dragRef = useRef<DragState | null>(null);
  const didMoveRef = useRef(false);

  // Keep filter.episodeId synced with top Episode tab
  useEffect(() => {
    setFilter((prev) => ({ ...prev, episodeId: selectedEpisodeId }));
  }, [selectedEpisodeId]);

  const charMap = useMemo(
    () => new Map(project.characters.map((c) => [c.id, c])),
    [project.characters]
  );
  const locMap = useMemo(
    () => new Map(project.locations.map((l) => [l.id, l])),
    [project.locations]
  );
  const epMap = useMemo(
    () => new Map(project.episodes.map((e) => [e.id, e])),
    [project.episodes]
  );

  // Scenes belonging to active episode tab (or all episodes)
  const episodeScenes = useMemo(() => {
    if (selectedEpisodeId === 'all') return project.scenes;
    return project.scenes.filter((s) => s.episodeId === selectedEpisodeId);
  }, [project.scenes, selectedEpisodeId]);

  const episodeGroups = useMemo(() => {
    if (selectedEpisodeId === 'all') return project.sceneGroups;
    return project.sceneGroups.filter((g) => g.episodeId === selectedEpisodeId);
  }, [project.sceneGroups, selectedEpisodeId]);

  const hasActiveSearch =
    filter.query.trim() !== '' ||
    filter.characterId !== 'all' ||
    filter.locationId !== 'all' ||
    filter.onlyKeyScenes ||
    filter.onlyEndings;

  const matchedSceneIds = useMemo(() => {
    const matched = filterScenes(
      episodeScenes,
      filter,
      project.characters,
      project.locations,
      project.episodes
    );
    return new Set(matched.map((s) => s.id));
  }, [episodeScenes, filter, project.characters, project.locations, project.episodes]);

  const edges = useMemo(() => buildVisibleGraphEdges(episodeScenes), [episodeScenes]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  const centerOnScene = useCallback(
    (scene: Scene) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const targetZoom = Math.max(0.75, Math.min(1.1, viewport.zoom));
      const cx = scene.x + scene.width / 2;
      const cy = scene.y + scene.height / 2;
      setViewport({
        zoom: targetZoom,
        x: rect.width / 2 - cx * targetZoom,
        y: rect.height / 2 - cy * targetZoom,
      });
      setSelectedSceneId(scene.id);
    },
    [viewport.zoom]
  );

  const handleFitView = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || episodeScenes.length === 0) {
      setViewport({ x: 40, y: 40, zoom: 0.9 });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of episodeScenes) {
      minX = Math.min(minX, s.x);
      minY = Math.min(minY, s.y);
      maxX = Math.max(maxX, s.x + s.width);
      maxY = Math.max(maxY, s.y + s.height);
    }
    const pad = 80;
    const contentW = Math.max(400, maxX - minX + pad * 2);
    const contentH = Math.max(300, maxY - minY + pad * 2);
    const zoom = Math.max(0.35, Math.min(1.1, Math.min(rect.width / contentW, rect.height / contentH)));
    setViewport({
      zoom,
      x: (rect.width - contentW * zoom) / 2 - (minX - pad) * zoom,
      y: (rect.height - contentH * zoom) / 2 - (minY - pad) * zoom,
    });
  }, [episodeScenes]);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      setViewport((prev) => {
        const nextZoom = Math.max(0.28, Math.min(1.8, prev.zoom * factor));
        const ratio = nextZoom / prev.zoom;
        return {
          zoom: nextZoom,
          x: mouseX - (mouseX - prev.x) * ratio,
          y: mouseY - (mouseY - prev.y) * ratio,
        };
      });
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== canvasRef.current && !(e.target as HTMLElement).dataset.canvasBg) {
      return;
    }
    setActiveEdge(null);
    setSelectedSceneId(null);
    dragRef.current = {
      type: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: viewport.x,
      origY: viewport.y,
    };
    didMoveRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pendingLink) {
      setPointerWorld(clientToWorld(e.clientX, e.clientY));
    }

    const drag = dragRef.current;
    if (!drag) return;

    const dxClient = e.clientX - drag.startClientX;
    const dyClient = e.clientY - drag.startClientY;
    if (Math.abs(dxClient) > 3 || Math.abs(dyClient) > 3) {
      didMoveRef.current = true;
    }

    if (drag.type === 'pan') {
      setViewport((prev) => ({
        ...prev,
        x: drag.origX + dxClient,
        y: drag.origY + dyClient,
      }));
      return;
    }

    const dxWorld = dxClient / viewport.zoom;
    const dyWorld = dyClient / viewport.zoom;
    const snap = (val: number) => (settings.snapToGrid ? Math.round(val / 20) * 20 : Math.round(val));

    if (drag.type === 'scene' && drag.id) {
      const nextX = snap(drag.origX + dxWorld);
      const nextY = snap(drag.origY + dyWorld);
      onUpdateProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === drag.id ? { ...s, x: nextX, y: nextY } : s)),
      }));
    } else if (drag.type === 'resize-scene' && drag.id) {
      const nextW = Math.max(250, Math.round((drag.origW ?? 300) + dxWorld));
      const nextH = Math.max(210, Math.round((drag.origH ?? 260) + dyWorld));
      onUpdateProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) =>
          s.id === drag.id ? { ...s, width: nextW, height: nextH } : s
        ),
      }));
    } else if (drag.type === 'group' && drag.id) {
      const nextX = snap(drag.origX + dxWorld);
      const nextY = snap(drag.origY + dyWorld);
      const deltaX = nextX - drag.origX;
      const deltaY = nextY - drag.origY;
      onUpdateProject((prev) => ({
        ...prev,
        sceneGroups: prev.sceneGroups.map((g) =>
          g.id === drag.id ? { ...g, x: nextX, y: nextY } : g
        ),
        scenes: prev.scenes.map((s) => {
          const origin = drag.childOrigins?.[s.id];
          if (!origin) return s;
          return { ...s, x: origin.x + deltaX, y: origin.y + deltaY };
        }),
      }));
    } else if (drag.type === 'resize-group' && drag.id) {
      const nextW = Math.max(360, Math.round((drag.origW ?? 500) + dxWorld));
      const nextH = Math.max(280, Math.round((drag.origH ?? 360) + dyWorld));
      onUpdateProject((prev) => ({
        ...prev,
        sceneGroups: prev.sceneGroups.map((g) =>
          g.id === drag.id ? { ...g, width: nextW, height: nextH } : g
        ),
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleAddScene = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const centerWorld = rect
      ? {
          x: (rect.width / 2 - viewport.x) / viewport.zoom - 150,
          y: (rect.height / 2 - viewport.y) / viewport.zoom - 130,
        }
      : { x: 180, y: 180 };

    const targetEpId =
      selectedEpisodeId !== 'all'
        ? selectedEpisodeId
        : project.episodes[0]?.id || createId('ep');

    const num = getNextSceneNumber(project.scenes);
    const newScene: Scene = {
      id: createId('sc'),
      sceneNumber: num,
      title: lang === 'uk' ? `Нова сцена ${num}` : `New Scene ${num}`,
      episodeId: targetEpId,
      summary: '',
      bodyText: '',
      dialogues: [],
      characterIds: [],
      visuals: [],
      audioCues: [],
      choices: [],
      authorNotes: '',
      isEnding: false,
      isKeyScene: false,
      x: Math.round(centerWorld.x),
      y: Math.round(centerWorld.y),
      width: 300,
      height: 260,
    };

    onUpdateProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
    }));
    setSelectedSceneId(newScene.id);
  };

  const handleAddGroup = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const centerWorld = rect
      ? {
          x: (rect.width / 2 - viewport.x) / viewport.zoom - 260,
          y: (rect.height / 2 - viewport.y) / viewport.zoom - 190,
        }
      : { x: 120, y: 120 };

    const targetEpId =
      selectedEpisodeId !== 'all'
        ? selectedEpisodeId
        : project.episodes[0]?.id || '';

    const group: SceneGroup = {
      id: createId('grp'),
      title: lang === 'uk' ? 'Нова група сцен' : 'New Scene Group',
      episodeId: targetEpId,
      x: Math.round(centerWorld.x),
      y: Math.round(centerWorld.y),
      width: 560,
      height: 400,
      color: '#e5a93c',
    };

    onUpdateProject((prev) => ({
      ...prev,
      sceneGroups: [...prev.sceneGroups, group],
    }));
  };

  const handleAutoLayout = () => {
    onUpdateProject((prev) => {
      if (selectedEpisodeId === 'all') {
        return { ...prev, scenes: autoLayoutScenes(prev.scenes) };
      }
      const inEp = prev.scenes.filter((s) => s.episodeId === selectedEpisodeId);
      const laidOut = autoLayoutScenes(inEp);
      const map = new Map(laidOut.map((s) => [s.id, s]));
      return {
        ...prev,
        scenes: prev.scenes.map((s) => map.get(s.id) || s),
      };
    });
  };

  const handleQuickAddChoice = (sceneId: string) => {
    const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е'];
    onUpdateProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => {
        if (s.id !== sceneId) return s;
        const idx = s.choices.length;
        const letter = letters[idx] || String(idx + 1);
        const nextChoice: ChoiceBranch = {
          id: createId('ch'),
          label: lang === 'uk' ? `ВИБІР ${letter}` : `CHOICE ${letter}`,
          text: lang === 'uk' ? `Варіант ${letter}` : `Option ${letter}`,
          targetSceneId: null,
          isKeyDecision: false,
        };
        return {
          ...s,
          choices: [...s.choices, nextChoice],
          height: Math.max(s.height, 250 + Math.max(0, s.choices.length - 1) * 24),
        };
      }),
    }));
  };

  const handleCompleteLink = (targetSceneId: string) => {
    if (!pendingLink) return;
    if (pendingLink.sourceSceneId === targetSceneId) {
      setPendingLink(null);
      return;
    }
    onUpdateProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => {
        if (s.id !== pendingLink.sourceSceneId) return s;
        return {
          ...s,
          choices: s.choices.map((c) =>
            c.id === pendingLink.choiceId ? { ...c, targetSceneId } : c
          ),
        };
      }),
    }));
    setPendingLink(null);
    setPointerWorld(null);
  };

  const handleDeleteScene = (sceneId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      scenes: prev.scenes
        .filter((s) => s.id !== sceneId)
        .map((s) => ({
          ...s,
          choices: s.choices.map((c) =>
            c.targetSceneId === sceneId ? { ...c, targetSceneId: null } : c
          ),
        })),
    }));
    if (selectedSceneId === sceneId) setSelectedSceneId(null);
  };

  const handleCreateEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEpTitle.trim()) return;
    const nextNum =
      project.episodes.reduce((max, ep) => Math.max(max, ep.number), 0) + 1;
    const newEp: Episode = {
      id: createId('ep'),
      number: nextNum,
      title: newEpTitle.trim(),
      description: newEpDesc.trim(),
      accentColor: '#38bdf8',
    };
    onUpdateProject((prev) => ({
      ...prev,
      episodes: [...prev.episodes, newEp],
    }));
    onSelectEpisodeId(newEp.id);
    setNewEpTitle('');
    setNewEpDesc('');
    setShowEpisodeForm(false);
  };

  const handleDropAssetOnScene = (e: React.DragEvent, sceneId: string) => {
    e.preventDefault();
    setDragOverSceneId(null);
    const assetId = e.dataTransfer.getData('application/x-fy-asset-id');
    if (!assetId) return;
    const asset = project.assets.find((a) => a.id === assetId);
    if (!asset) return;

    onUpdateProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === sceneId ? attachAssetToScene(s, asset) : s)),
    }));
  };

  return (
    <div className="flex flex-col h-full bg-zinc-100 dark:bg-[#0b0d10] overflow-hidden">
      {/* Top Episode & Action Bar */}
      <div className="border-b border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#11141a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onSelectEpisodeId('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedEpisodeId === 'all'
                ? 'bg-amber-500 text-zinc-950 font-semibold'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {copy.map.allEpisodes} ({project.scenes.length})
          </button>

          {[...project.episodes]
            .sort((a, b) => a.number - b.number)
            .map((ep) => {
              const count = project.scenes.filter((s) => s.episodeId === ep.id).length;
              const active = selectedEpisodeId === ep.id;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => onSelectEpisodeId(ep.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {ep.title} ({count})
                </button>
              );
            })}

          <button
            type="button"
            onClick={() => setShowEpisodeForm(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-amber-500 hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {copy.map.addEpisode}
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={handleAddScene}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {copy.map.addScene}
          </button>
          <button
            type="button"
            onClick={handleAddGroup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            {copy.map.addGroup}
          </button>
          <button
            type="button"
            onClick={() => setShowResourceDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showResourceDrawer
                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {copy.nav.assets}
          </button>
          <button
            type="button"
            onClick={() => onExportMapPdf(episodeScenes)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {copy.map.exportMapPdf}
          </button>
          <button
            type="button"
            onClick={onExportScriptPdf}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {copy.map.exportScriptPdf}
          </button>
        </div>
      </div>

      {/* Search, Filters & Zoom Controls Bar */}
      <div className="border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-[#0f1218] px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
          <div className="relative flex-1 min-w-[160px] max-w-md">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filter.query}
              onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
              placeholder={copy.map.searchPlaceholder}
              aria-label={copy.map.searchPlaceholder}
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
            />
            {filter.query && (
              <button
                type="button"
                onClick={() => setFilter((prev) => ({ ...prev, query: '' }))}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
          </button>

          <div className={`${showMobileFilters ? 'flex' : 'hidden'} md:flex flex-wrap items-center gap-2 w-full md:w-auto`}>
            <select
              value={filter.characterId}
              onChange={(e) => setFilter((prev) => ({ ...prev, characterId: e.target.value }))}
              aria-label={copy.map.allCharacters}
              className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-amber-500"
            >
              <option value="all">{copy.map.allCharacters}</option>
              {project.characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName}
                </option>
              ))}
            </select>

            <select
              value={filter.locationId}
              onChange={(e) => setFilter((prev) => ({ ...prev, locationId: e.target.value }))}
              aria-label={copy.map.allLocations}
              className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-amber-500"
            >
              <option value="all">{copy.map.allLocations}</option>
              {project.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setFilter((prev) => ({ ...prev, onlyKeyScenes: !prev.onlyKeyScenes }))
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter.onlyKeyScenes
                  ? 'border-amber-500 bg-amber-500/15 text-amber-500 font-medium'
                  : 'border-zinc-300 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Filter className="w-3 h-3" />
              {copy.map.keyDecisionsOnly}
            </button>

            <button
              type="button"
              onClick={() =>
                setFilter((prev) => ({ ...prev, onlyEndings: !prev.onlyEndings }))
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter.onlyEndings
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500 font-medium'
                  : 'border-zinc-300 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {copy.map.endingsOnly}
            </button>
          </div>

          {hasActiveSearch && (
            <span className="text-xs text-amber-500 font-medium tabular-nums">
              {matchedSceneIds.size} / {episodeScenes.length}
            </span>
          )}
        </div>

        {/* Canvas Zoom & Layout Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleAutoLayout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" />
            {copy.map.autoLayout}
          </button>
          <button
            type="button"
            onClick={handleFitView}
            title={copy.map.fitView}
            aria-label={copy.map.fitView}
            className="p-1.5 rounded-md border border-zinc-300 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center border border-zinc-300 dark:border-zinc-800 rounded-md overflow-hidden bg-white dark:bg-zinc-900">
            <button
              type="button"
              onClick={() =>
                setViewport((p) => ({ ...p, zoom: Math.max(0.28, p.zoom - 0.12) }))
              }
              aria-label="Zoom out"
              className="px-2 py-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport((p) => ({ ...p, zoom: 1 }))}
              className="px-2 py-1 text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {Math.round(viewport.zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setViewport((p) => ({ ...p, zoom: Math.min(1.8, p.zoom + 0.12) }))
              }
              aria-label="Zoom in"
              className="px-2 py-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Area: Canvas + Optional Drag Resource Drawer */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* Infinite Canvas */}
        <div
          ref={canvasRef}
          data-testid="story-map-canvas"
          data-canvas-bg="true"
          onWheel={handleWheel}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative flex-1 overflow-hidden select-none story-canvas-grid cursor-grab active:cursor-grabbing"
          style={{
            backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
            backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          }}
        >
          {/* Linking Mode Banner */}
          {pendingLink && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-lg border border-amber-500 bg-zinc-950/95 text-amber-200 text-xs shadow-lg">
              <Link2 className="w-4 h-4 text-amber-400" />
              <span>{copy.map.linkTargetHint}</span>
              <button
                type="button"
                onClick={() => {
                  setPendingLink(null);
                  setPointerWorld(null);
                }}
                className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
              >
                {copy.map.cancelLinking}
              </button>
            </div>
          )}

          {/* Quick Search Jump Strip when search query active */}
          {hasActiveSearch && matchedSceneIds.size > 0 && (
            <div className="absolute top-3 left-3 z-20 max-w-xs rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white/95 dark:bg-[#13161c]/95 p-2 shadow-lg space-y-1 max-h-56 overflow-y-auto">
              {episodeScenes
                .filter((s) => matchedSceneIds.has(s.id))
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => centerOnScene(s)}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {s.sceneNumber}. {s.title}
                    </span>
                    <span className="text-[11px] text-amber-500 shrink-0">→</span>
                  </button>
                ))}
            </div>
          )}

          {/* World Transform Layer */}
          <div
            data-canvas-bg="true"
            style={{
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
              width: 1,
              height: 1,
            }}
          >
            {/* Scene Groups Layer */}
            {episodeGroups.map((group) => (
              <div
                key={group.id}
                style={{
                  left: group.x,
                  top: group.y,
                  width: group.width,
                  height: group.height,
                  borderColor: `${group.color}66`,
                }}
                className="absolute rounded-xl border-2 border-dashed bg-amber-500/[0.03]"
              >
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const childOrigins: Record<string, { x: number; y: number }> = {};
                    for (const sc of project.scenes) {
                      const inside =
                        sc.groupId === group.id ||
                        (sc.x >= group.x &&
                          sc.y >= group.y &&
                          sc.x + sc.width <= group.x + group.width &&
                          sc.y + sc.height <= group.y + group.height);
                      if (inside) {
                        childOrigins[sc.id] = { x: sc.x, y: sc.y };
                      }
                    }
                    dragRef.current = {
                      type: 'group',
                      id: group.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: group.x,
                      origY: group.y,
                      childOrigins,
                    };
                    canvasRef.current?.setPointerCapture(e.pointerId);
                  }}
                  className="px-3 py-2 flex items-center justify-between cursor-move border-b border-dashed border-amber-500/20"
                >
                  <input
                    type="text"
                    value={group.title}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateProject((prev) => ({
                        ...prev,
                        sceneGroups: prev.sceneGroups.map((g) =>
                          g.id === group.id ? { ...g, title: val } : g
                        ),
                      }));
                    }}
                    aria-label="Group title"
                    className="bg-transparent text-xs font-semibold text-zinc-700 dark:text-zinc-200 focus:outline-none focus:underline w-64"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateProject((prev) => ({
                        ...prev,
                        sceneGroups: prev.sceneGroups.filter((g) => g.id !== group.id),
                      }));
                    }}
                    aria-label={`Delete group ${group.title}`}
                    className="p-1 text-zinc-500 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Group Resize Handle */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    dragRef.current = {
                      type: 'resize-group',
                      id: group.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: group.x,
                      origY: group.y,
                      origW: group.width,
                      origH: group.height,
                    };
                    canvasRef.current?.setPointerCapture(e.pointerId);
                  }}
                  className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-amber-500/60"
                >
                  <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current" />
                </div>
              </div>
            ))}

            {/* SVG Choice Arrows Layer */}
            <svg
              className="absolute top-0 left-0 overflow-visible pointer-events-none"
              width="1"
              height="1"
            >
              <defs>
                <marker
                  id="arrow-default"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
                </marker>
                <marker
                  id="arrow-key"
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="#e5a93c" />
                </marker>
              </defs>

              {edges.map((edge) => {
                const isDimmed =
                  hasActiveSearch &&
                  !matchedSceneIds.has(edge.sourceSceneId) &&
                  !matchedSceneIds.has(edge.targetSceneId);
                return (
                  <g
                    key={edge.id}
                    style={{ opacity: isDimmed ? 0.2 : 1 }}
                    className="pointer-events-auto"
                  >
                    <path
                      d={edge.path}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveEdge(edge);
                      }}
                    />
                    <path
                      d={edge.path}
                      fill="none"
                      stroke={edge.isKeyDecision ? '#e5a93c' : '#64748b'}
                      strokeWidth={edge.isKeyDecision ? 2.5 : 1.8}
                      markerEnd={
                        edge.isKeyDecision ? 'url(#arrow-key)' : 'url(#arrow-default)'
                      }
                      className="pointer-events-none"
                    />
                  </g>
                );
              })}

              {pendingLink && pointerWorld && (
                <line
                  x1={pendingLink.startX}
                  y1={pendingLink.startY}
                  x2={pointerWorld.x}
                  y2={pointerWorld.y}
                  stroke="#e5a93c"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              )}
            </svg>

            {/* Edge Choice Label Pills/Tags on Canvas */}
            {edges.map((edge) => {
              const isDimmed =
                hasActiveSearch &&
                !matchedSceneIds.has(edge.sourceSceneId) &&
                !matchedSceneIds.has(edge.targetSceneId);
              return (
                <button
                  key={`lbl_${edge.id}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveEdge(edge);
                  }}
                  style={{
                    left: edge.labelX,
                    top: edge.labelY,
                    transform: 'translate(-50%, -50%)',
                    opacity: isDimmed ? 0.2 : 1,
                  }}
                  className={`absolute z-10 px-2 py-0.5 rounded text-[11px] font-medium border shadow-sm whitespace-nowrap max-w-[155px] truncate cursor-pointer transition-colors ${
                    edge.isKeyDecision
                      ? 'bg-zinc-950 border-amber-500 text-amber-300'
                      : 'bg-white dark:bg-[#171b24] border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-amber-500'
                  }`}
                >
                  {edge.label}: {edge.text}
                </button>
              );
            })}

            {/* Edge Inspector Floating Popover */}
            {activeEdge && (
              <div
                style={{
                  left: activeEdge.labelX,
                  top: activeEdge.labelY + 20,
                  transform: 'translateX(-50%)',
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute z-30 w-64 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#171b24] p-3 shadow-xl space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <span className="truncate">{activeEdge.label}</span>
                  <button
                    type="button"
                    onClick={() => setActiveEdge(null)}
                    aria-label="Close edge editor"
                    className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <select
                  value={activeEdge.targetSceneId}
                  onChange={(e) => {
                    const nextTarget = e.target.value || null;
                    onUpdateProject((prev) => ({
                      ...prev,
                      scenes: prev.scenes.map((s) =>
                        s.id === activeEdge.sourceSceneId
                          ? {
                              ...s,
                              choices: s.choices.map((c) =>
                                c.id === activeEdge.choiceId
                                  ? { ...c, targetSceneId: nextTarget }
                                  : c
                              ),
                            }
                          : s
                      ),
                    }));
                    setActiveEdge(null);
                  }}
                  aria-label={copy.editor.targetScene}
                  className="w-full px-2 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                >
                  {project.scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.sceneNumber}. {s.title}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject((prev) => ({
                        ...prev,
                        scenes: prev.scenes.map((s) =>
                          s.id === activeEdge.sourceSceneId
                            ? {
                                ...s,
                                choices: s.choices.map((c) =>
                                  c.id === activeEdge.choiceId
                                    ? { ...c, isKeyDecision: !c.isKeyDecision }
                                    : c
                                ),
                              }
                            : s
                        ),
                      }));
                      setActiveEdge(null);
                    }}
                    className="flex-1 px-2 py-1 text-[11px] rounded border border-amber-500/60 text-amber-500 hover:bg-amber-500/10 cursor-pointer"
                  >
                    {copy.editor.markKeyChoice}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject((prev) => ({
                        ...prev,
                        scenes: prev.scenes.map((s) =>
                          s.id === activeEdge.sourceSceneId
                            ? {
                                ...s,
                                choices: s.choices.map((c) =>
                                  c.id === activeEdge.choiceId
                                    ? { ...c, targetSceneId: null }
                                    : c
                                ),
                              }
                            : s
                        ),
                      }));
                      setActiveEdge(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Scene Cards Layer */}
            {episodeScenes.map((scene) => {
              const loc = scene.locationId ? locMap.get(scene.locationId) : undefined;
              const ep = epMap.get(scene.episodeId);
              const thumbUrl = scene.locationImageOverride || loc?.mainImageUrl || '';
              const sceneChars = scene.characterIds
                .map((cid) => charMap.get(cid))
                .filter((c): c is Character => Boolean(c));
              const isSelected = selectedSceneId === scene.id;
              const isDimmed = hasActiveSearch && !matchedSceneIds.has(scene.id);
              const isDragTarget = dragOverSceneId === scene.id;

              return (
                <div
                  key={scene.id}
                  data-testid={`scene-card-${scene.sceneNumber}`}
                  style={{
                    left: scene.x,
                    top: scene.y,
                    width: scene.width,
                    height: scene.height,
                    opacity: isDimmed ? 0.25 : 1,
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSceneId(scene.id);
                  }}
                  onDragLeave={() => setDragOverSceneId(null)}
                  onDrop={(e) => handleDropAssetOnScene(e, scene.id)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (pendingLink && pendingLink.sourceSceneId !== scene.id) {
                      handleCompleteLink(scene.id);
                      return;
                    }
                    setSelectedSceneId(scene.id);
                    dragRef.current = {
                      type: 'scene',
                      id: scene.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: scene.x,
                      origY: scene.y,
                    };
                    didMoveRef.current = false;
                    canvasRef.current?.setPointerCapture(e.pointerId);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onOpenSceneEditor(scene.id);
                  }}
                  className={`absolute rounded-xl border bg-white dark:bg-[#141820] flex flex-col overflow-hidden transition-shadow ${
                    isDragTarget
                      ? 'border-amber-400 ring-2 ring-amber-400/50'
                      : isSelected
                      ? 'border-amber-500 shadow-lg shadow-black/30'
                      : scene.isEnding
                      ? 'border-emerald-500/70 shadow-md shadow-black/20'
                      : scene.isKeyScene
                      ? 'border-amber-500/70 shadow-md shadow-black/20'
                      : 'border-zinc-300 dark:border-zinc-800 shadow-md shadow-black/20'
                  }`}
                >
                  {/* Linking Target Overlay Indicator */}
                  {pendingLink && pendingLink.sourceSceneId !== scene.id && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCompleteLink(scene.id);
                      }}
                      className="absolute inset-x-2 top-2 z-20 py-1.5 rounded-md bg-amber-500 text-zinc-950 text-xs font-semibold text-center shadow cursor-pointer"
                    >
                      {copy.map.connectTo}
                    </button>
                  )}

                  {/* Location Thumbnail Banner (if exists) */}
                  {thumbUrl && (
                    <div className="relative h-16 w-full shrink-0 bg-zinc-900">
                      <MediaImage
                        src={thumbUrl}
                        alt={loc?.name || scene.title}
                        className="w-full h-full object-cover pointer-events-none"
                        fallbackType="location"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      {loc && (
                        <span className="absolute bottom-1.5 left-2.5 text-[11px] text-zinc-200 font-medium truncate max-w-[85%]">
                          {loc.name}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Card Header & Metadata */}
                  <div className="px-3 pt-2.5 pb-1.5 flex items-start justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800/80 cursor-move">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400 truncate">
                        <span>
                          {copy.map.scenePrefix} {scene.sceneNumber}
                        </span>
                        {ep && (
                          <>
                            <span aria-hidden="true" className="text-zinc-500">
                              ·
                            </span>
                            <span className="text-zinc-500 dark:text-zinc-400 font-sans truncate">
                              {ep.title}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {scene.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSceneEditor(scene.id);
                        }}
                        aria-label={`${copy.map.openEditor} ${scene.sceneNumber} ${scene.title}`}
                        title={copy.map.openEditor}
                        className="p-1.5 rounded text-zinc-500 hover:text-amber-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteScene(scene.id);
                        }}
                        aria-label={`Delete scene ${scene.sceneNumber}`}
                        className="p-1.5 rounded text-zinc-500 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Card Body: Summary, Script/Dialogue, Characters, Audio, Notes */}
                  <div className="px-3 py-2 flex-1 overflow-hidden flex flex-col justify-between gap-1.5 text-xs">
                    <div className="space-y-1.5 overflow-hidden">
                      {(scene.isKeyScene || scene.isEnding) && (
                        <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400 truncate">
                          {scene.isEnding
                            ? scene.endingTitle || copy.map.endingBadge
                            : copy.map.keyBadge}
                        </div>
                      )}

                      <p className="text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-snug">
                        {scene.summary || scene.bodyText || (lang === 'uk' ? 'Без опису...' : 'No summary...')}
                      </p>

                      {/* Characters + Dialogues + Audio compact strip */}
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {sceneChars.length > 0 && (
                          <div className="flex items-center gap-1 min-w-0">
                            <div className="flex -space-x-1.5 shrink-0">
                              {sceneChars.slice(0, 3).map((ch) => (
                                <MediaImage
                                  key={ch.id}
                                  src={ch.portraitUrl}
                                  alt={ch.firstName}
                                  fallbackType="character"
                                  className="w-4 h-4 rounded-full object-cover ring-1 ring-zinc-900"
                                />
                              ))}
                            </div>
                            <span className="truncate max-w-[110px]">
                              {sceneChars.map((c) => c.firstName).join(', ')}
                            </span>
                          </div>
                        )}
                        {scene.dialogues.length > 0 && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <MessageSquare className="w-3 h-3" />
                            {scene.dialogues.length}
                          </span>
                        )}
                        {scene.audioCues.length > 0 && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[90px]">
                            <Music className="w-3 h-3 text-amber-500 shrink-0" />
                            <span className="truncate">{scene.audioCues[0].title}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Choices List with Connector Handles */}
                    <div className="pt-1.5 border-t border-zinc-200 dark:border-zinc-800/80 space-y-1">
                      {scene.choices.map((choice, idx) => {
                        const target = choice.targetSceneId
                          ? project.scenes.find((s) => s.id === choice.targetSceneId)
                          : null;
                        const portAreaTop = Math.min(
                          scene.height - 32,
                          Math.max(140, scene.height * 0.56)
                        );
                        const portStep =
                          scene.choices.length > 1
                            ? Math.min(
                                26,
                                (scene.height - portAreaTop - 16) /
                                  (scene.choices.length - 1)
                              )
                            : 0;
                        const startY = scene.y + portAreaTop + idx * portStep;

                        return (
                          <div
                            key={choice.id}
                            className="flex items-center justify-between gap-1.5 text-[11px]"
                          >
                            <span
                              className={`truncate ${
                                choice.isKeyDecision
                                  ? 'text-amber-500 font-medium'
                                  : 'text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              {choice.label}: {choice.text}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] font-mono text-zinc-500">
                                {target ? `→${target.sceneNumber}` : '—'}
                              </span>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingLink({
                                    sourceSceneId: scene.id,
                                    choiceId: choice.id,
                                    startX: scene.x + scene.width,
                                    startY,
                                  });
                                  setPointerWorld({
                                    x: scene.x + scene.width + 40,
                                    y: startY,
                                  });
                                }}
                                aria-label={`Link choice ${choice.label} from scene ${scene.sceneNumber}`}
                                title={copy.map.linkTargetHint}
                                className="w-4 h-4 rounded-full border border-amber-500/70 bg-amber-500/15 hover:bg-amber-500 text-amber-500 hover:text-zinc-950 flex items-center justify-center text-[9px] font-bold cursor-pointer"
                              >
                                →
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      <div className="flex items-center justify-between pt-0.5">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQuickAddChoice(scene.id);
                          }}
                          className="text-[11px] text-zinc-500 hover:text-amber-500 font-medium cursor-pointer"
                        >
                          {copy.map.addChoiceQuick}
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSceneEditor(scene.id);
                          }}
                          className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-medium cursor-pointer"
                        >
                          {copy.map.openEditor}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Resize Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      dragRef.current = {
                        type: 'resize-scene',
                        id: scene.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: scene.x,
                        origY: scene.y,
                        origW: scene.width,
                        origH: scene.height,
                      };
                      canvasRef.current?.setPointerCapture(e.pointerId);
                    }}
                    title="Resize scene card"
                    className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-zinc-500 hover:text-amber-500"
                  >
                    <span className="w-2 h-2 border-r-2 border-b-2 border-current" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Minimap Overlay */}
          {settings.showMinimap && episodeScenes.length > 0 && (
            <div className="hidden md:block absolute bottom-4 right-4 z-20 w-48 h-32 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-white/90 dark:bg-[#11141a]/90 p-2 shadow-lg pointer-events-auto">
              <div className="relative w-full h-full overflow-hidden">
                {(() => {
                  let minX = Infinity;
                  let minY = Infinity;
                  let maxX = -Infinity;
                  let maxY = -Infinity;
                  for (const s of episodeScenes) {
                    minX = Math.min(minX, s.x);
                    minY = Math.min(minY, s.y);
                    maxX = Math.max(maxX, s.x + s.width);
                    maxY = Math.max(maxY, s.y + s.height);
                  }
                  const w = Math.max(800, maxX - minX + 100);
                  const h = Math.max(500, maxY - minY + 100);
                  const scale = Math.min(176 / w, 112 / h);
                  return episodeScenes.map((s) => (
                    <button
                      key={`mm_${s.id}`}
                      type="button"
                      onClick={() => centerOnScene(s)}
                      aria-label={`Jump to scene ${s.sceneNumber}`}
                      style={{
                        left: (s.x - minX + 40) * scale,
                        top: (s.y - minY + 40) * scale,
                        width: Math.max(8, s.width * scale),
                        height: Math.max(6, s.height * scale),
                      }}
                      className={`absolute rounded-[2px] cursor-pointer ${
                        selectedSceneId === s.id
                          ? 'bg-amber-400'
                          : s.isEnding
                          ? 'bg-emerald-500/80'
                          : 'bg-zinc-500/70 hover:bg-amber-400/80'
                      }`}
                    />
                  ));
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Resource Drag-and-Drop Drawer */}
        {showResourceDrawer && (
          <aside className="w-72 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] flex flex-col shrink-0 z-20">
            <div className="px-3.5 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {copy.map.resourceDrawer}
              </span>
              <button
                type="button"
                onClick={() => setShowResourceDrawer(false)}
                aria-label="Close asset drawer"
                className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-2 flex-1">
              <p className="text-[11px] text-zinc-500 pb-1">
                {copy.map.dragResourceHint}
              </p>
              {project.assets.map((asset) => {
                const isImage =
                  asset.category === 'photo' ||
                  asset.category === 'background' ||
                  asset.category === 'character';
                return (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-fy-asset-id', asset.id);
                    }}
                    className="flex items-center gap-2.5 p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 hover:border-amber-500/60 cursor-grab active:cursor-grabbing"
                  >
                    {isImage ? (
                      <MediaImage
                        src={asset.url}
                        alt={asset.name}
                        className="w-10 h-10 rounded object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-zinc-800 flex items-center justify-center shrink-0 text-amber-500">
                        {asset.category === 'music' || asset.category === 'sfx' ? (
                          <Music className="w-4 h-4" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {asset.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {copy.assets.categories[asset.category]}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Create Episode Modal */}
      {showEpisodeForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateEpisode}
            className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              {copy.map.addEpisode}
            </h3>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.editor.episode}
              </label>
              <input
                type="text"
                value={newEpTitle}
                onChange={(e) => setNewEpTitle(e.target.value)}
                placeholder={
                  lang === 'uk'
                    ? `Епізод ${project.episodes.length + 1}: ...`
                    : `Episode ${project.episodes.length + 1}: ...`
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                autoFocus
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                {copy.editor.shortDescription}
              </label>
              <textarea
                rows={2}
                value={newEpDesc}
                onChange={(e) => setNewEpDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEpisodeForm(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                {copy.home.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                {copy.map.addEpisode}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
