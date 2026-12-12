import React, { useRef, useState } from 'react';
import {
  Copy,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Images,
  MapPin,
  Plus,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { AppSection, Language, NovelProject } from '../types/novel';
import { t } from '../i18n/translations';
import { MediaImage } from './MediaImage';

interface HomeViewProps {
  projects: NovelProject[];
  activeProjectId: string;
  lang: Language;
  onSelectProject: (id: string, targetSection?: AppSection) => void;
  onCreateProject: (data: {
    title: string;
    subtitle: string;
    genre: string;
    author: string;
  }) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportJson: (file: File) => void;
  onNavigate: (section: AppSection) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  activeProjectId,
  lang,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportJson,
  onNavigate,
}) => {
  const copy = t(lang);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [genre, setGenre] = useState('');
  const [author, setAuthor] = useState('');
  const [formError, setFormError] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError(lang === 'uk' ? 'Введіть назву проєкту' : 'Please enter a project title');
      return;
    }
    onCreateProject({
      title: title.trim(),
      subtitle: subtitle.trim(),
      genre: genre.trim(),
      author: author.trim(),
    });
    setTitle('');
    setSubtitle('');
    setGenre('');
    setAuthor('');
    setFormError('');
    setShowCreateModal(false);
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 lg:px-10">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Hero / Active Studio Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-zinc-200 dark:border-zinc-800/90 pb-8">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-amber-600 dark:text-amber-400 tracking-wide">
                {copy.appName}
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                {copy.home.studioTitle}
              </h1>
              <p className="text-base text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                {copy.home.studioSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeProject && (
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GitBranch className="w-4 h-4" />
                  {copy.home.openMap}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {copy.home.createNewProject}
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {copy.home.importBackup}
              </button>
              <input
                ref={importInputRef}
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
          </div>

          {activeProject && (
            <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] overflow-hidden flex flex-col">
              <div className="relative h-44 w-full bg-zinc-900">
                <MediaImage
                  src={activeProject.coverImage || activeProject.locations[0]?.mainImageUrl}
                  alt={activeProject.title}
                  className="w-full h-full object-cover"
                  fallbackType="location"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4">
                  <div className="text-xs text-amber-300 font-medium">
                    {copy.home.activeProject}
                  </div>
                  <div className="text-lg font-bold text-white truncate">
                    {activeProject.title}
                  </div>
                </div>
              </div>
              <div className="p-4 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                <div className="flex items-center gap-2">
                  <span>{activeProject.episodes.length} {copy.status.episodesCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.scenes.length} {copy.status.scenesCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.characters.length} {copy.status.charactersCount}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="text-amber-600 dark:text-amber-400 font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copy.home.openProject}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Section Navigation Grid */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            {copy.home.quickSections}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('characters')}
              className="flex items-center gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] hover:border-amber-500/60 transition-colors text-left cursor-pointer"
            >
              <Users className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {copy.nav.characters}
                </div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  {activeProject ? activeProject.characters.length : 0}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('locations')}
              className="flex items-center gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] hover:border-amber-500/60 transition-colors text-left cursor-pointer"
            >
              <MapPin className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {copy.nav.locations}
                </div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  {activeProject ? activeProject.locations.length : 0}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="flex items-center gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] hover:border-amber-500/60 transition-colors text-left cursor-pointer"
            >
              <Images className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {copy.nav.assets}
                </div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  {activeProject ? activeProject.assets.length : 0}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] hover:border-amber-500/60 transition-colors text-left cursor-pointer"
            >
              <Settings className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {copy.nav.settings}
                </div>
                <div className="text-xs text-zinc-500 truncate">
                  PDF / DOCX / JSON
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Projects Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {copy.home.allProjects}
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              {copy.home.createNewProject}
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center space-y-4">
              <p className="text-sm text-zinc-500">{copy.home.emptyProjects}</p>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {copy.home.createNewProject}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map((proj) => {
                const isActive = proj.id === activeProjectId;
                const cover = proj.coverImage || proj.locations[0]?.mainImageUrl;
                return (
                  <div
                    key={proj.id}
                    className={`rounded-xl border transition-colors overflow-hidden flex flex-col bg-white dark:bg-[#13161c] ${
                      isActive
                        ? 'border-amber-500/80'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="relative h-36 bg-zinc-900">
                      <MediaImage
                        src={cover}
                        alt={proj.title}
                        className="w-full h-full object-cover"
                        fallbackType="location"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      <div className="absolute bottom-2.5 left-3.5 right-3.5">
                        <div className="text-xs text-zinc-300 truncate">
                          {proj.genre || (lang === 'uk' ? 'Візуальна новела' : 'Visual Novel')}
                        </div>
                        <h3 className="text-base font-bold text-white truncate">
                          {proj.title}
                        </h3>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 min-h-[2rem]">
                          {proj.subtitle || (lang === 'uk' ? 'Опис проєкту відсутній' : 'No project subtitle')}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-zinc-500 tabular-nums">
                          <span>{proj.episodes.length} {copy.status.episodesCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>{proj.scenes.length} {copy.status.scenesCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>{proj.characters.length} {copy.status.charactersCount}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-zinc-200 dark:border-zinc-800/80">
                        <button
                          type="button"
                          onClick={() => onSelectProject(proj.id, 'map')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          {copy.home.openProject}
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onDuplicateProject(proj.id)}
                            aria-label={`${copy.home.duplicate} ${proj.title}`}
                            title={copy.home.duplicate}
                            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {projects.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteProject(proj.id)}
                              aria-label={`${copy.home.delete} ${proj.title}`}
                              title={copy.home.delete}
                              className="p-1.5 rounded-md text-zinc-500 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-heading"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13161c] p-6 space-y-5 shadow-2xl"
          >
            <h2
              id="create-project-heading"
              className="text-lg font-bold text-zinc-900 dark:text-zinc-100"
            >
              {copy.home.newProjectModalTitle}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {copy.home.projectTitle} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setFormError('');
                  }}
                  placeholder={lang === 'uk' ? 'Наприклад: Ніч у старій обсерваторії' : 'e.g. Night at the Observatory'}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  autoFocus
                />
                {formError && <p className="mt-1 text-xs text-red-500">{formError}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {copy.home.projectSubtitle}
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder={lang === 'uk' ? 'Короткий синопсис історії...' : 'Short story logline...'}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    {copy.home.projectGenre}
                  </label>
                  <input
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder={lang === 'uk' ? 'Містика / Драма' : 'Mystery / Drama'}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    {copy.home.projectAuthor}
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="F & Y Studio"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {copy.home.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
              >
                {copy.home.createAction}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
