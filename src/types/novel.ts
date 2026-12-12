export type Language = 'uk' | 'en';
export type ThemeMode = 'dark' | 'light';

export type AppSection =
  | 'home'
  | 'map'
  | 'characters'
  | 'locations'
  | 'assets'
  | 'settings';

export type SceneEditorTab =
  | 'info'
  | 'script'
  | 'visual'
  | 'audio'
  | 'choices'
  | 'notes';

export type AssetCategory =
  | 'photo'
  | 'character'
  | 'background'
  | 'music'
  | 'sfx'
  | 'video'
  | 'document'
  | 'pdf';

export interface Episode {
  id: string;
  number: number;
  title: string;
  description: string;
  accentColor: string;
}

export interface DialogueLine {
  id: string;
  characterId?: string;
  characterName: string;
  emotion?: string;
  line: string;
  authorComment?: string;
}

export interface ChoiceBranch {
  id: string;
  label: string;
  text: string;
  targetSceneId: string | null;
  isKeyDecision: boolean;
  conditionNote?: string;
}

export interface SceneVisualItem {
  id: string;
  type: 'photo' | 'background' | 'interior' | 'character';
  name: string;
  url: string;
  assetId?: string;
  characterId?: string;
}

export interface SceneAudioCue {
  id: string;
  type: 'music' | 'sfx';
  title: string;
  url: string;
  assetId?: string;
  comment: string;
}

export interface Scene {
  id: string;
  sceneNumber: string;
  title: string;
  episodeId: string;
  summary: string;
  bodyText: string;
  dialogues: DialogueLine[];
  locationId?: string;
  locationImageOverride?: string;
  characterIds: string[];
  visuals: SceneVisualItem[];
  audioCues: SceneAudioCue[];
  choices: ChoiceBranch[];
  authorNotes: string;
  isEnding: boolean;
  endingTitle?: string;
  isKeyScene: boolean;
  groupId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneGroup {
  id: string;
  title: string;
  episodeId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface Character {
  id: string;
  firstName: string;
  lastName: string;
  portraitUrl: string;
  age: string;
  appearance: string;
  personality: string;
  biography: string;
  storyRole: string;
  secrets: string;
  relationships: string;
  notes: string;
}

export interface LocationItem {
  id: string;
  name: string;
  mainImageUrl: string;
  galleryUrls: string[];
  description: string;
  settingType: 'interior' | 'exterior' | 'mixed';
  timeOfDay: string;
  atmosphere: string;
  locationSounds: string;
  notes: string;
}

export interface AssetFolder {
  id: string;
  name: string;
}

export interface ResourceAsset {
  id: string;
  name: string;
  category: AssetCategory;
  folderId?: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export interface NovelProject {
  id: string;
  title: string;
  subtitle: string;
  genre: string;
  author: string;
  coverImage: string;
  createdAt: string;
  updatedAt: string;
  episodes: Episode[];
  scenes: Scene[];
  sceneGroups: SceneGroup[];
  characters: Character[];
  locations: LocationItem[];
  assetFolders: AssetFolder[];
  assets: ResourceAsset[];
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  autoSaveEnabled: boolean;
  showMinimap: boolean;
  snapToGrid: boolean;
}
