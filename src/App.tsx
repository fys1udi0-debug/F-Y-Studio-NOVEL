import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FolderKanban,
  GitBranch,
  Images,
  MapPin,
  Menu,
  Plus,
  Settings as SettingsIcon,
  Users,
  X,
} from 'lucide-react';
import type {
  AppSection,
  AppSettings,
  NovelProject,
  ResourceAsset,
  Scene,
} from './types/novel';
import { t } from './i18n/translations';
import {
  DEFAULT_SETTINGS,
  deleteProjectById,
  getStoredActiveProjectId,
  loadAllProjects,
  loadSettings,
  saveProject,
  saveSettings,
  setStoredActiveProjectId,
} from './utils/storage';
import { createId, getNextSceneNumber, validateProjectImport } from './utils/storyGraph';
import {
  exportProjectToJson,
  exportScriptToDocx,
  exportScriptToPdf,
  exportScriptToTxt,
  exportStoryMapToPdf,
} from './utils/exporters';
import { HomeView } from './components/HomeView';
import { StoryMapCanvas } from './components/StoryMapCanvas';
import { SceneEditorModal } from './components/SceneEditorModal';
import { CharactersView } from './components/CharactersView';
import { LocationsView } from './components/LocationsView';
import { AssetsView } from './components/AssetsView';
import { SettingsView } from './components/SettingsView';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [projects, setProjects] = useState<NovelProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [loaded, setLoaded] = useState(false);

  const [section, setSection] = useState<AppSection>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'map' : 'home';
  });
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>('all');
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Sync HTML theme class and lang attribute
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = settings.language;
  }, [settings.theme, settings.language]);

  // Initial load from IndexedDB
  useEffect(() => {
    let active = true;
    loadAllProjects().then((list) => {
      if (!active) return;
      setProjects(list);
      const storedId = getStoredActiveProjectId();
      const found = list.find((p) => p.id === storedId) || list[0];
      if (found) {
        setActiveProjectId(found.id);
        setStoredActiveProjectId(found.id);
      }
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const updateActiveProject = useCallback(
    (updater: (prev: NovelProject) => NovelProject) => {
      setProjects((prevList) => {
        const target = prevList.find((p) => p.id === activeProjectId) || prevList[0];
        if (!target) return prevList;
        const updated = {
          ...updater(target),
          updatedAt: new Date().toISOString(),
        };
        const nextList = prevList.map((p) => (p.id === target.id ? updated : p));

        if (settings.autoSaveEnabled) {
          setSaveState('saving');
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => {
            saveProject(updated).then(() => setSaveState('saved'));
          }, 250);
        }
        return nextList;
      });
    },
    [activeProjectId, settings.autoSaveEnabled]
  );

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleCreateProject = async (data: {
    title: string;
    subtitle: string;
    genre: string;
    author: string;
  }) => {
    const now = new Date().toISOString();
    const ep1Id = createId('ep');
    const sc1Id = createId('sc');
    const newProj: NovelProject = {
      id: createId('proj'),
      title: data.title,
      subtitle: data.subtitle,
      genre: data.genre,
      author: data.author,
      coverImage: '',
      createdAt: now,
      updatedAt: now,
      episodes: [
        {
          id: ep1Id,
          number: 1,
          title: settings.language === 'uk' ? 'Епізод 1: Початок' : 'Episode 1: Beginning',
          description: '',
          accentColor: '#e5a93c',
        },
      ],
      scenes: [
        {
          id: sc1Id,
          sceneNumber: '01',
          title: settings.language === 'uk' ? 'Початкова сцена' : 'Opening Scene',
          episodeId: ep1Id,
          summary:
            settings.language === 'uk'
              ? 'Відправна точка нової візуальної новели.'
              : 'Starting point of the new visual novel.',
          bodyText: '',
          dialogues: [],
          characterIds: [],
          visuals: [],
          audioCues: [],
          choices: [],
          authorNotes: '',
          isEnding: false,
          isKeyScene: false,
          x: 120,
          y: 120,
          width: 300,
          height: 260,
        },
      ],
      sceneGroups: [],
      characters: [],
      locations: [],
      assetFolders: [],
      assets: [],
    };

    await saveProject(newProj);
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setStoredActiveProjectId(newProj.id);
    setSelectedEpisodeId('all');
    setSection('map');
  };

  const handleDuplicateProject = async (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const copyProj: NovelProject = {
      ...JSON.parse(JSON.stringify(source)),
      id: createId('proj'),
      title: `${source.title} (${settings.language === 'uk' ? 'копія' : 'copy'})`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveProject(copyProj);
    setProjects((prev) => [copyProj, ...prev]);
  };

  const handleDeleteProject = async (id: string) => {
    if (projects.length <= 1) return;
    await deleteProjectById(id);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProjectId === id && next[0]) {
        setActiveProjectId(next[0].id);
        setStoredActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateProjectImport(parsed);
      if (!valid) {
        showToast(
          settings.language === 'uk'
            ? 'Некоректний формат JSON-файлу проєкту'
            : 'Invalid project JSON file format'
        );
        return;
      }
      const imported: NovelProject = {
        ...valid,
        id: createId('proj'),
      };
      await saveProject(imported);
      setProjects((prev) => [imported, ...prev]);
      setActiveProjectId(imported.id);
      setStoredActiveProjectId(imported.id);
      setSelectedEpisodeId('all');
      setSection('map');
      showToast(
        settings.language === 'uk'
          ? `Проєкт «${imported.title}» імпортовано`
          : `Project "${imported.title}" imported`
      );
    } catch {
      showToast(
        settings.language === 'uk'
          ? 'Не вдалося прочитати JSON-файл'
          : 'Failed to read JSON file'
      );
    }
  };

  const handleCreateBranchScene = (
    sourceSceneId: string,
    choiceId: string,
    choiceText: string
  ) => {
    if (!activeProject) return;
    const source = activeProject.scenes.find((s) => s.id === sourceSceneId);
    if (!source) return;

    const num = getNextSceneNumber(activeProject.scenes);
    const newScene: Scene = {
      id: createId('sc'),
      sceneNumber: num,
      title: choiceText.slice(0, 40) || `${settings.language === 'uk' ? 'Сцена' : 'Scene'} ${num}`,
      episodeId: source.episodeId,
      summary: '',
      bodyText: '',
      dialogues: [],
      characterIds: [...source.characterIds],
      locationId: source.locationId,
      visuals: [],
      audioCues: [],
      choices: [],
      authorNotes: '',
      isEnding: false,
      isKeyScene: false,
      x: source.x + source.width + 130,
      y: source.y + (source.choices.findIndex((c) => c.id === choiceId) * 180 - 60),
      width: 300,
      height: 260,
    };

    updateActiveProject((prev) => ({
      ...prev,
      scenes: [
        ...prev.scenes.map((s) =>
          s.id === sourceSceneId
            ? {
                ...s,
                choices: s.choices.map((c) =>
                  c.id === choiceId ? { ...c, targetSceneId: newScene.id } : c
                ),
              }
            : s
        ),
        newScene,
      ],
    }));
  };

  const copy = t(settings.language);
  const editingScene =
    activeProject && editingSceneId
      ? activeProject.scenes.find((s) => s.id === editingSceneId) || null
      : null;

  const navItems: { id: AppSection; label: string; icon: React.ReactNode }[] = [
    {
      id: 'home',
      label: copy.nav.myProjects,
      icon: <FolderKanban className="w-4 h-4" />,
    },
    {
      id: 'map',
      label: copy.nav.storyMap,
      icon: <GitBranch className="w-4 h-4" />,
    },
    {
      id: 'characters',
      label: copy.nav.characters,
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'locations',
      label: copy.nav.locations,
      icon: <MapPin className="w-4 h-4" />,
    },
    {
      id: 'assets',
      label: copy.nav.assets,
      icon: <Images className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: copy.nav.settings,
      icon: <SettingsIcon className="w-4 h-4" />,
    },
  ];

  if (!loaded || !activeProject) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#0b0d10] text-zinc-400 text-sm">
        F &amp; Y Studio NOVEL...
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-50 dark:bg-[#0b0d10] text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Top Studio Bar (Clean 3-Zone Header) */}
      <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] px-4 flex items-center justify-between gap-6 shrink-0 z-30">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-1.5 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setSection('home')}
            className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            F &amp; Y Studio <span className="text-amber-500">NOVEL</span>
          </button>
        </div>

        {/* Project Switcher & Context */}
        <div className="hidden sm:flex items-center gap-3 min-w-0">
          <select
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              setStoredActiveProjectId(e.target.value);
              setSelectedEpisodeId('all');
            }}
            aria-label="Active project"
            className="max-w-xs px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500 truncate"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <span className="inline-flex items-center gap-1 text-xs text-zinc-500 whitespace-nowrap tabular-nums">
            <Check className="w-3.5 h-3.5 text-emerald-500" />
            {saveState === 'saving' ? copy.status.saving : copy.status.saved}
          </span>
        </div>

        {/* Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {section === 'map' ? (
            <button
              type="button"
              onClick={() => exportProjectToJson(activeProject)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copy.home.allProjects} · JSON
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSection('map')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
              {copy.home.openMap}
            </button>
          )}
        </div>
      </header>

      {/* Main Layout: Left Sidebar + Active Section Viewport */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Navigation Sidebar */}
        <nav
          aria-label="Main Navigation"
          className={`${
            mobileNavOpen ? 'flex absolute inset-y-0 left-0 z-40 shadow-2xl' : 'hidden lg:flex'
          } w-60 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#11141a] flex-col justify-between p-3 shrink-0`}
        >
          <div className="space-y-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800/80 px-2 space-y-2">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {activeProject.title}
            </div>
            <div className="text-[11px] text-zinc-500 tabular-nums">
              {activeProject.episodes.length} {copy.status.episodesCount} ·{' '}
              {activeProject.scenes.length} {copy.status.scenesCount}
            </div>
          </div>
        </nav>

        {/* Active Section Viewport */}
        <div className="flex-1 overflow-hidden">
          {section === 'home' && (
            <HomeView
              projects={projects}
              activeProjectId={activeProject.id}
              lang={settings.language}
              onSelectProject={(id, target) => {
                setActiveProjectId(id);
                setStoredActiveProjectId(id);
                setSelectedEpisodeId('all');
                if (target) setSection(target);
              }}
              onCreateProject={handleCreateProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onImportJson={handleImportJson}
              onNavigate={setSection}
            />
          )}

          {section === 'map' && (
            <StoryMapCanvas
              project={activeProject}
              settings={settings}
              lang={settings.language}
              selectedEpisodeId={selectedEpisodeId}
              onSelectEpisodeId={setSelectedEpisodeId}
              onUpdateProject={updateActiveProject}
              onOpenSceneEditor={(sceneId) => setEditingSceneId(sceneId)}
              onExportMapPdf={(visible) =>
                exportStoryMapToPdf(activeProject, visible, settings.language)
              }
              onExportScriptPdf={() =>
                exportScriptToPdf(activeProject, settings.language)
              }
            />
          )}

          {section === 'characters' && (
            <CharactersView
              project={activeProject}
              lang={settings.language}
              onUpdateProject={updateActiveProject}
              onOpenSceneEditor={(scId) => setEditingSceneId(scId)}
            />
          )}

          {section === 'locations' && (
            <LocationsView
              project={activeProject}
              lang={settings.language}
              onUpdateProject={updateActiveProject}
              onOpenSceneEditor={(scId) => setEditingSceneId(scId)}
            />
          )}

          {section === 'assets' && (
            <AssetsView
              project={activeProject}
              lang={settings.language}
              onUpdateProject={updateActiveProject}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              project={activeProject}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onUpdateProject={updateActiveProject}
              onExportMapPdf={() =>
                exportStoryMapToPdf(
                  activeProject,
                  activeProject.scenes,
                  settings.language
                )
              }
              onExportScriptPdf={() =>
                exportScriptToPdf(activeProject, settings.language)
              }
              onExportDocx={() =>
                exportScriptToDocx(activeProject, settings.language)
              }
              onExportTxt={() =>
                exportScriptToTxt(activeProject, settings.language)
              }
              onExportJson={() => exportProjectToJson(activeProject)}
              onImportJson={handleImportJson}
            />
          )}
        </div>
      </div>

      {/* Scene Editor Modal */}
      {editingScene && (
        <SceneEditorModal
          project={activeProject}
          scene={editingScene}
          lang={settings.language}
          onUpdateScene={(updated) => {
            updateActiveProject((prev) => ({
              ...prev,
              scenes: prev.scenes.map((s) => (s.id === updated.id ? updated : s)),
            }));
          }}
          onCreateBranchScene={handleCreateBranchScene}
          onSelectScene={(id) => setEditingSceneId(id)}
          onDeleteScene={(id) => {
            updateActiveProject((prev) => ({
              ...prev,
              scenes: prev.scenes
                .filter((s) => s.id !== id)
                .map((s) => ({
                  ...s,
                  choices: s.choices.map((c) =>
                    c.targetSceneId === id ? { ...c, targetSceneId: null } : c
                  ),
                })),
            }));
          }}
          onAddProjectAsset={(asset: ResourceAsset) => {
            updateActiveProject((prev) => ({
              ...prev,
              assets: [asset, ...prev.assets],
            }));
          }}
          onClose={() => setEditingSceneId(null)}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-zinc-900 border border-amber-500/60 text-zinc-100 text-xs font-medium shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
