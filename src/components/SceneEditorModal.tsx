import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  GitBranch,
  Image as ImageIcon,
  Info,
  Music,
  Plus,
  StickyNote,
  Trash2,
  Upload,
  X,
  FileText,
} from 'lucide-react';
import type {
  ChoiceBranch,
  DialogueLine,
  Language,
  NovelProject,
  ResourceAsset,
  Scene,
  SceneAudioCue,
  SceneEditorTab,
  SceneVisualItem,
} from '../types/novel';
import { t } from '../i18n/translations';
import { createId, getIncomingSceneIds, getNextSceneNumber } from '../utils/storyGraph';
import { readFileAsDataUrl } from '../utils/storage';
import { MediaImage } from './MediaImage';

interface SceneEditorModalProps {
  project: NovelProject;
  scene: Scene;
  lang: Language;
  onUpdateScene: (updated: Scene) => void;
  onCreateBranchScene: (sourceSceneId: string, choiceId: string, choiceText: string) => void;
  onSelectScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onAddProjectAsset: (asset: ResourceAsset) => void;
  onClose: () => void;
}

export const SceneEditorModal: React.FC<SceneEditorModalProps> = ({
  project,
  scene,
  lang,
  onUpdateScene,
  onCreateBranchScene,
  onSelectScene,
  onDeleteScene,
  onAddProjectAsset,
  onClose,
}) => {
  const copy = t(lang);
  const [activeTab, setActiveTab] = useState<SceneEditorTab>('info');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [visualTypeToAdd, setVisualTypeToAdd] = useState<SceneVisualItem['type']>('background');
  const [audioTypeToAdd, setAudioTypeToAdd] = useState<SceneAudioCue['type']>('music');

  const visualUploadRef = useRef<HTMLInputElement>(null);
  const audioUploadRef = useRef<HTMLInputElement>(null);

  const incomingScenes = getIncomingSceneIds(project.scenes, scene.id);

  const tabs: { id: SceneEditorTab; label: string; icon: React.ReactNode }[] = [
    { id: 'info', label: copy.editor.tabs.info, icon: <Info className="w-3.5 h-3.5" /> },
    { id: 'script', label: copy.editor.tabs.script, icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'visual', label: copy.editor.tabs.visual, icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'audio', label: copy.editor.tabs.audio, icon: <Music className="w-3.5 h-3.5" /> },
    { id: 'choices', label: copy.editor.tabs.choices, icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'notes', label: copy.editor.tabs.notes, icon: <StickyNote className="w-3.5 h-3.5" /> },
  ];

  const handleToggleCharacter = (charId: string) => {
    const exists = scene.characterIds.includes(charId);
    onUpdateScene({
      ...scene,
      characterIds: exists
        ? scene.characterIds.filter((id) => id !== charId)
        : [...scene.characterIds, charId],
    });
  };

  const handleAddDialogue = () => {
    const firstChar =
      project.characters.find((c) => scene.characterIds.includes(c.id)) ||
      project.characters[0];
    const line: DialogueLine = {
      id: createId('dlg'),
      characterId: firstChar?.id,
      characterName: firstChar ? `${firstChar.firstName} ${firstChar.lastName}`.trim() : (lang === 'uk' ? 'Персонаж' : 'Character'),
      emotion: '',
      line: '',
      authorComment: '',
    };
    onUpdateScene({ ...scene, dialogues: [...scene.dialogues, line] });
  };

  const handleMoveDialogue = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= scene.dialogues.length) return;
    const copyArr = [...scene.dialogues];
    const [item] = copyArr.splice(idx, 1);
    copyArr.splice(nextIdx, 0, item);
    onUpdateScene({ ...scene, dialogues: copyArr });
  };

  const handleUploadVisual = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const addedVisuals: SceneVisualItem[] = [];
    for (const file of files) {
      const url = await readFileAsDataUrl(file);
      const asset: ResourceAsset = {
        id: createId('ast'),
        name: file.name,
        category:
          visualTypeToAdd === 'character'
            ? 'character'
            : visualTypeToAdd === 'background'
            ? 'background'
            : 'photo',
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        url,
        createdAt: new Date().toISOString(),
      };
      onAddProjectAsset(asset);
      addedVisuals.push({
        id: createId('vis'),
        type: visualTypeToAdd,
        name: file.name,
        url,
        assetId: asset.id,
      });
    }
    onUpdateScene({
      ...scene,
      visuals: [...scene.visuals, ...addedVisuals],
    });
    e.target.value = '';
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const addedAudio: SceneAudioCue[] = [];
    for (const file of files) {
      const url = await readFileAsDataUrl(file);
      const asset: ResourceAsset = {
        id: createId('ast'),
        name: file.name,
        category: audioTypeToAdd,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        url,
        createdAt: new Date().toISOString(),
      };
      onAddProjectAsset(asset);
      addedAudio.push({
        id: createId('aud'),
        type: audioTypeToAdd,
        title: file.name,
        url,
        assetId: asset.id,
        comment: '',
      });
    }
    onUpdateScene({
      ...scene,
      audioCues: [...scene.audioCues, ...addedAudio],
    });
    e.target.value = '';
  };

  const handleAddChoice = () => {
    const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
    const idx = scene.choices.length;
    const label =
      lang === 'uk'
        ? `ВИБІР ${letters[idx] || idx + 1}`
        : `CHOICE ${String.fromCharCode(65 + idx)}`;
    const newChoice: ChoiceBranch = {
      id: createId('ch'),
      label,
      text: '',
      targetSceneId: null,
      isKeyDecision: false,
      conditionNote: '',
    };
    onUpdateScene({ ...scene, choices: [...scene.choices, newChoice] });
  };

  const imageLibraryAssets = project.assets.filter(
    (a) => a.category === 'photo' || a.category === 'background' || a.category === 'character'
  );
  const audioLibraryAssets = project.assets.filter(
    (a) => a.category === 'music' || a.category === 'sfx'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scene-editor-heading"
    >
      <div className="w-full max-w-5xl h-[90vh] rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-[#11141a] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
              {copy.map.scenePrefix} {scene.sceneNumber}
            </div>
            <h2
              id="scene-editor-heading"
              className="text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate"
            >
              {scene.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onDeleteScene(scene.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-red-500/30 text-red-500 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {copy.editor.deleteScene}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
            >
              {copy.editor.saveAndClose}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6 Tabs Strip */}
        <div
          role="tablist"
          className="px-5 pt-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto bg-zinc-50 dark:bg-[#0d1015] shrink-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-semibold'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: INFO */}
          {activeTab === 'info' && (
            <div className="max-w-3xl space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    {copy.editor.sceneNumber}
                  </label>
                  <input
                    type="text"
                    value={scene.sceneNumber}
                    onChange={(e) => onUpdateScene({ ...scene, sceneNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    {copy.editor.sceneTitle}
                  </label>
                  <input
                    type="text"
                    value={scene.title}
                    onChange={(e) => onUpdateScene({ ...scene, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    {copy.editor.episode}
                  </label>
                  <select
                    value={scene.episodeId}
                    onChange={(e) => onUpdateScene({ ...scene, episodeId: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  >
                    {project.episodes.map((ep) => (
                      <option key={ep.id} value={ep.id}>
                        {ep.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    {copy.editor.location}
                  </label>
                  <select
                    value={scene.locationId || ''}
                    onChange={(e) =>
                      onUpdateScene({ ...scene, locationId: e.target.value || undefined })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">{copy.editor.noLocation}</option>
                    {project.locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                  {copy.editor.shortDescription}
                </label>
                <textarea
                  rows={3}
                  value={scene.summary}
                  onChange={(e) => onUpdateScene({ ...scene, summary: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-2">
                  {copy.editor.charactersInScene}
                </label>
                <div className="flex flex-wrap gap-2">
                  {project.characters.map((ch) => {
                    const selected = scene.characterIds.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => handleToggleCharacter(ch.id)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                            : 'border-zinc-300 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-500'
                        }`}
                      >
                        <MediaImage
                          src={ch.portraitUrl}
                          alt={ch.firstName}
                          fallbackType="character"
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        {ch.firstName} {ch.lastName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scene.isKeyScene}
                    onChange={(e) => onUpdateScene({ ...scene, isKeyScene: e.target.checked })}
                    className="rounded accent-amber-500"
                  />
                  {copy.editor.isKeyScene}
                </label>

                <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scene.isEnding}
                    onChange={(e) => onUpdateScene({ ...scene, isEnding: e.target.checked })}
                    className="rounded accent-emerald-500"
                  />
                  {copy.editor.isEnding}
                </label>
              </div>

              {scene.isEnding && (
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                    {copy.editor.endingTitle}
                  </label>
                  <input
                    type="text"
                    value={scene.endingTitle || ''}
                    onChange={(e) => onUpdateScene({ ...scene, endingTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-emerald-500/50 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              )}

              {incomingScenes.length > 0 && (
                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                  <div className="text-xs font-medium text-zinc-500">
                    {copy.editor.incomingFrom}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {incomingScenes.map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => onSelectScene(inc.id)}
                        className="px-2.5 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-amber-500 cursor-pointer"
                      >
                        {inc.sceneNumber}. {inc.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SCRIPT & DIALOGUES */}
          {activeTab === 'script' && (
            <div className="max-w-4xl space-y-6">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                  {copy.editor.mainScriptText}
                </label>
                <textarea
                  rows={6}
                  value={scene.bodyText}
                  onChange={(e) => onUpdateScene({ ...scene, bodyText: e.target.value })}
                  placeholder={lang === 'uk' ? 'Опишіть дії, світло, настрій та перебіг подій у сцені...' : 'Describe actions, lighting, atmosphere...'}
                  className="w-full px-4 py-3 text-sm leading-relaxed rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {copy.editor.dialoguesTitle} ({scene.dialogues.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddDialogue}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {copy.editor.addDialogue}
                  </button>
                </div>

                <div className="space-y-3">
                  {scene.dialogues.map((dlg, idx) => (
                    <div
                      key={dlg.id}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#161a22] p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <div className="sm:col-span-4">
                          <select
                            value={dlg.characterId || ''}
                            onChange={(e) => {
                              const cid = e.target.value;
                              const ch = project.characters.find((c) => c.id === cid);
                              onUpdateScene({
                                ...scene,
                                dialogues: scene.dialogues.map((d) =>
                                  d.id === dlg.id
                                    ? {
                                        ...d,
                                        characterId: cid || undefined,
                                        characterName: ch
                                          ? `${ch.firstName} ${ch.lastName}`.trim()
                                          : d.characterName,
                                      }
                                    : d
                                ),
                              });
                            }}
                            aria-label={copy.editor.characterSelect}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                          >
                            <option value="">{copy.editor.customSpeaker}</option>
                            {project.characters.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.firstName} {c.lastName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <input
                            type="text"
                            value={dlg.characterName}
                            onChange={(e) =>
                              onUpdateScene({
                                ...scene,
                                dialogues: scene.dialogues.map((d) =>
                                  d.id === dlg.id
                                    ? { ...d, characterName: e.target.value }
                                    : d
                                ),
                              })
                            }
                            placeholder={copy.editor.customSpeaker}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <input
                            type="text"
                            value={dlg.emotion || ''}
                            onChange={(e) =>
                              onUpdateScene({
                                ...scene,
                                dialogues: scene.dialogues.map((d) =>
                                  d.id === dlg.id ? { ...d, emotion: e.target.value } : d
                                ),
                              })
                            }
                            placeholder={copy.editor.emotionNote}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                          />
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveDialogue(idx, -1)}
                            aria-label="Move line up"
                            className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveDialogue(idx, 1)}
                            aria-label="Move line down"
                            className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateScene({
                                ...scene,
                                dialogues: scene.dialogues.filter((d) => d.id !== dlg.id),
                              })
                            }
                            aria-label="Delete dialogue line"
                            className="p-1 text-zinc-500 hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={dlg.line}
                        onChange={(e) =>
                          onUpdateScene({
                            ...scene,
                            dialogues: scene.dialogues.map((d) =>
                              d.id === dlg.id ? { ...d, line: e.target.value } : d
                            ),
                          })
                        }
                        placeholder={copy.editor.dialogueLine}
                        className="w-full px-3 py-2 text-sm rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                      />

                      <input
                        type="text"
                        value={dlg.authorComment || ''}
                        onChange={(e) =>
                          onUpdateScene({
                            ...scene,
                            dialogues: scene.dialogues.map((d) =>
                              d.id === dlg.id ? { ...d, authorComment: e.target.value } : d
                            ),
                          })
                        }
                        placeholder={copy.editor.authorComment}
                        className="w-full px-3 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60 text-zinc-600 dark:text-zinc-400 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: VISUAL */}
          {activeTab === 'visual' && (
            <div className="max-w-4xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">{copy.editor.visualSubtitle}</p>
                <div className="flex items-center gap-2">
                  <select
                    value={visualTypeToAdd}
                    onChange={(e) =>
                      setVisualTypeToAdd(e.target.value as SceneVisualItem['type'])
                    }
                    className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200"
                  >
                    <option value="background">{copy.assets.categories.background}</option>
                    <option value="interior">{copy.locations.interior}</option>
                    <option value="photo">{copy.assets.categories.photo}</option>
                    <option value="character">{copy.assets.categories.character}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => visualUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {copy.editor.uploadVisual}
                  </button>
                  <input
                    ref={visualUploadRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleUploadVisual}
                  />
                </div>
              </div>

              {/* Scene visuals grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {scene.visuals.map((vis) => (
                  <div
                    key={vis.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#161a22] overflow-hidden flex flex-col"
                  >
                    <div className="relative h-40 bg-zinc-900">
                      <MediaImage
                        src={vis.url}
                        alt={vis.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(vis.url)}
                        aria-label={`Preview ${vis.name}`}
                        className="absolute top-2 right-2 p-1.5 rounded bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {vis.name}
                        </div>
                        <div className="text-[11px] text-zinc-500">{vis.type}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateScene({ ...scene, locationImageOverride: vis.url })
                          }
                          className="text-[11px] px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-amber-500 cursor-pointer"
                        >
                          {lang === 'uk' ? 'Обкладинка' : 'Cover'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateScene({
                              ...scene,
                              visuals: scene.visuals.filter((v) => v.id !== vis.id),
                            })
                          }
                          aria-label={`Remove visual ${vis.name}`}
                          className="p-1 text-zinc-500 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pick from Asset Library */}
              {imageLibraryAssets.length > 0 && (
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    {copy.editor.pickFromLibrary}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {imageLibraryAssets.map((ast) => (
                      <button
                        key={ast.id}
                        type="button"
                        onClick={() =>
                          onUpdateScene({
                            ...scene,
                            visuals: [
                              ...scene.visuals,
                              {
                                id: createId('vis'),
                                type: ast.category === 'character' ? 'character' : 'background',
                                name: ast.name,
                                url: ast.url,
                                assetId: ast.id,
                              },
                            ],
                          })
                        }
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 overflow-hidden text-left bg-zinc-50 dark:bg-zinc-900 cursor-pointer"
                      >
                        <MediaImage
                          src={ast.url}
                          alt={ast.name}
                          className="w-full h-20 object-cover"
                        />
                        <div className="p-1.5 text-[11px] truncate text-zinc-700 dark:text-zinc-300">
                          + {ast.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUDIO */}
          {activeTab === 'audio' && (
            <div className="max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">{copy.editor.audioSubtitle}</p>
                <div className="flex items-center gap-2">
                  <select
                    value={audioTypeToAdd}
                    onChange={(e) => setAudioTypeToAdd(e.target.value as 'music' | 'sfx')}
                    className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200"
                  >
                    <option value="music">{copy.assets.categories.music}</option>
                    <option value="sfx">{copy.assets.categories.sfx}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => audioUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {copy.editor.uploadAudio}
                  </button>
                  <input
                    ref={audioUploadRef}
                    type="file"
                    accept="audio/*"
                    multiple
                    className="hidden"
                    onChange={handleUploadAudio}
                  />
                </div>
              </div>

              <div className="space-y-3">
                {scene.audioCues.map((cue) => (
                  <div
                    key={cue.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#161a22] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-xs font-mono text-amber-500 uppercase">
                          {cue.type}
                        </span>
                        <input
                          type="text"
                          value={cue.title}
                          onChange={(e) =>
                            onUpdateScene({
                              ...scene,
                              audioCues: scene.audioCues.map((a) =>
                                a.id === cue.id ? { ...a, title: e.target.value } : a
                              ),
                            })
                          }
                          placeholder={copy.editor.audioTitle}
                          className="flex-1 px-2.5 py-1 text-sm rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateScene({
                            ...scene,
                            audioCues: scene.audioCues.filter((a) => a.id !== cue.id),
                          })
                        }
                        aria-label={`Remove audio ${cue.title}`}
                        className="p-1 text-zinc-500 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {cue.url && (
                      <audio controls src={cue.url} className="w-full h-9" />
                    )}

                    <input
                      type="text"
                      value={cue.comment}
                      onChange={(e) =>
                        onUpdateScene({
                          ...scene,
                          audioCues: scene.audioCues.map((a) =>
                            a.id === cue.id ? { ...a, comment: e.target.value } : a
                          ),
                        })
                      }
                      placeholder={copy.editor.audioComment}
                      className="w-full px-3 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                    />
                  </div>
                ))}
              </div>

              {audioLibraryAssets.length > 0 && (
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                  <div className="text-xs font-semibold text-zinc-500">
                    {copy.editor.pickFromLibrary}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {audioLibraryAssets.map((ast) => (
                      <button
                        key={ast.id}
                        type="button"
                        onClick={() =>
                          onUpdateScene({
                            ...scene,
                            audioCues: [
                              ...scene.audioCues,
                              {
                                id: createId('aud'),
                                type: ast.category === 'sfx' ? 'sfx' : 'music',
                                title: ast.name,
                                url: ast.url,
                                assetId: ast.id,
                                comment: '',
                              },
                            ],
                          })
                        }
                        className="px-3 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                      >
                        + {ast.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CHOICES & BRANCHING */}
          {activeTab === 'choices' && (
            <div className="max-w-3xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">{copy.editor.choicesSubtitle}</p>
                <button
                  type="button"
                  onClick={handleAddChoice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {copy.editor.addChoice}
                </button>
              </div>

              <div className="space-y-3">
                {scene.choices.map((ch) => (
                  <div
                    key={ch.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#161a22] p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={ch.label}
                          onChange={(e) =>
                            onUpdateScene({
                              ...scene,
                              choices: scene.choices.map((c) =>
                                c.id === ch.id ? { ...c, label: e.target.value } : c
                              ),
                            })
                          }
                          placeholder={copy.editor.choiceLabel}
                          className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-amber-500"
                        />
                      </div>
                      <div className="sm:col-span-7">
                        <input
                          type="text"
                          value={ch.text}
                          onChange={(e) =>
                            onUpdateScene({
                              ...scene,
                              choices: scene.choices.map((c) =>
                                c.id === ch.id ? { ...c, text: e.target.value } : c
                              ),
                            })
                          }
                          placeholder={copy.editor.choiceText}
                          className="w-full px-2.5 py-1.5 text-sm rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateScene({
                              ...scene,
                              choices: scene.choices.filter((c) => c.id !== ch.id),
                            })
                          }
                          aria-label={`Delete choice ${ch.label}`}
                          className="p-1.5 text-zinc-500 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-6">
                        <select
                          value={ch.targetSceneId || ''}
                          onChange={(e) =>
                            onUpdateScene({
                              ...scene,
                              choices: scene.choices.map((c) =>
                                c.id === ch.id
                                  ? { ...c, targetSceneId: e.target.value || null }
                                  : c
                              ),
                            })
                          }
                          aria-label={copy.editor.targetScene}
                          className="w-full px-2.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                        >
                          <option value="">{copy.editor.unlinked}</option>
                          {project.scenes
                            .filter((s) => s.id !== scene.id)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {copy.map.scenePrefix} {s.sceneNumber}: {s.title}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        {!ch.targetSceneId && (
                          <button
                            type="button"
                            onClick={() =>
                              onCreateBranchScene(
                                scene.id,
                                ch.id,
                                ch.text || `${lang === 'uk' ? 'Гілка' : 'Branch'} ${getNextSceneNumber(project.scenes)}`
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-medium rounded border border-amber-500/60 text-amber-500 hover:bg-amber-500/10 whitespace-nowrap cursor-pointer"
                          >
                            {copy.editor.createBranchScene}
                          </button>
                        )}
                      </div>

                      <div className="sm:col-span-3 flex justify-end">
                        <label className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ch.isKeyDecision}
                            onChange={(e) =>
                              onUpdateScene({
                                ...scene,
                                choices: scene.choices.map((c) =>
                                  c.id === ch.id
                                    ? { ...c, isKeyDecision: e.target.checked }
                                    : c
                                ),
                              })
                            }
                            className="accent-amber-500"
                          />
                          {copy.editor.markKeyChoice}
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: NOTES */}
          {activeTab === 'notes' && (
            <div className="max-w-3xl space-y-3">
              <label className="block text-xs font-medium text-zinc-500">
                {copy.editor.tabs.notes}
              </label>
              <textarea
                rows={12}
                value={scene.authorNotes}
                onChange={(e) => onUpdateScene({ ...scene, authorNotes: e.target.value })}
                placeholder={copy.editor.notesPlaceholder}
                className="w-full px-4 py-3 text-sm leading-relaxed rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-6"
        >
          <img
            src={lightboxUrl}
            alt="Preview"
            className="max-w-full max-h-full rounded-lg object-contain"
          />
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 p-2 rounded-full bg-zinc-900 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
