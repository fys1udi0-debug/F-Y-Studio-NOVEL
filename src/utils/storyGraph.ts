import type {
  Character,
  ChoiceBranch,
  LocationItem,
  NovelProject,
  ResourceAsset,
  Scene,
} from '../types/novel';

export interface SceneSearchFilter {
  query: string;
  episodeId: string; // 'all' or specific episodeId
  characterId: string; // 'all' or specific characterId
  locationId: string; // 'all' or specific locationId
  onlyKeyScenes: boolean;
  onlyEndings: boolean;
}

export interface GraphEdge {
  id: string;
  sourceSceneId: string;
  targetSceneId: string;
  choiceId: string;
  label: string;
  text: string;
  isKeyDecision: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  path: string;
  labelX: number;
  labelY: number;
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;
}

/**
 * Computes SVG cubic bezier path and midpoint label coordinates for a choice edge
 * connecting sourceScene (from its choice port on the right edge) to targetScene (left edge).
 */
export function computeChoiceEdge(
  source: Scene,
  target: Scene,
  choice: ChoiceBranch,
  choiceIndex: number
): GraphEdge {
  const totalChoices = Math.max(1, source.choices.length);
  // Distribute output ports cleanly along the lower-right side of the source card
  const portAreaTop = Math.min(source.height - 32, Math.max(140, source.height * 0.56));
  const portStep = totalChoices > 1 ? Math.min(26, (source.height - portAreaTop - 16) / (totalChoices - 1)) : 0;

  const startX = source.x + source.width;
  const startY = source.y + portAreaTop + choiceIndex * portStep;

  // Target input port on left edge vertically centered near header/upper body
  const endX = target.x;
  const endY = target.y + Math.min(72, target.height * 0.35);

  const dx = Math.abs(endX - startX);
  const horizontalPull = Math.max(70, Math.min(240, dx * 0.5));

  let c1x = startX + horizontalPull;
  let c1y = startY;
  let c2x = endX - horizontalPull;
  let c2y = endY;

  // If target is to the left of source (back-edge or loop), curve nicely above/below
  if (endX < startX - 20) {
    const verticalOffset = endY >= startY ? 90 : -90;
    c1x = startX + 110;
    c1y = startY + verticalOffset;
    c2x = endX - 110;
    c2y = endY + verticalOffset;
  }

  const path = `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`;

  // Cubic Bezier midpoint at t = 0.5
  const t = 0.5;
  const mt = 1 - t;
  const labelX =
    mt * mt * mt * startX +
    3 * mt * mt * t * c1x +
    3 * mt * t * t * c2x +
    t * t * t * endX;
  const labelY =
    mt * mt * mt * startY +
    3 * mt * mt * t * c1y +
    3 * mt * t * t * c2y +
    t * t * t * endY;

  return {
    id: `${source.id}__${choice.id}`,
    sourceSceneId: source.id,
    targetSceneId: target.id,
    choiceId: choice.id,
    label: choice.label,
    text: choice.text,
    isKeyDecision: choice.isKeyDecision,
    startX,
    startY,
    endX,
    endY,
    path,
    labelX,
    labelY,
  };
}

export function buildVisibleGraphEdges(scenes: Scene[]): GraphEdge[] {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const edges: GraphEdge[] = [];

  for (const scene of scenes) {
    scene.choices.forEach((choice, idx) => {
      if (!choice.targetSceneId) return;
      const target = byId.get(choice.targetSceneId);
      if (!target) return;
      edges.push(computeChoiceEdge(scene, target, choice, idx));
    });
  }

  return edges;
}

export function filterScenes(
  scenes: Scene[],
  filter: SceneSearchFilter,
  characters: Character[],
  locations: LocationItem[],
  episodes: { id: string; title: string; number: number }[]
): Scene[] {
  const q = filter.query.trim().toLowerCase();
  const charMap = new Map(
    characters.map((c) => [c.id, `${c.firstName} ${c.lastName}`.toLowerCase()])
  );
  const locMap = new Map(locations.map((l) => [l.id, l.name.toLowerCase()]));
  const epMap = new Map(
    episodes.map((e) => [e.id, `${e.number} ${e.title}`.toLowerCase()])
  );

  return scenes.filter((scene) => {
    if (filter.episodeId !== 'all' && scene.episodeId !== filter.episodeId) {
      return false;
    }
    if (filter.characterId !== 'all' && !scene.characterIds.includes(filter.characterId)) {
      return false;
    }
    if (filter.locationId !== 'all' && scene.locationId !== filter.locationId) {
      return false;
    }
    if (filter.onlyKeyScenes && !scene.isKeyScene && !scene.choices.some((c) => c.isKeyDecision)) {
      return false;
    }
    if (filter.onlyEndings && !scene.isEnding) {
      return false;
    }
    if (!q) return true;

    const haystacks: string[] = [
      scene.sceneNumber.toLowerCase(),
      scene.title.toLowerCase(),
      scene.summary.toLowerCase(),
      scene.bodyText.toLowerCase(),
      scene.authorNotes.toLowerCase(),
      scene.locationId ? locMap.get(scene.locationId) ?? '' : '',
      epMap.get(scene.episodeId) ?? '',
      ...scene.characterIds.map((cid) => charMap.get(cid) ?? ''),
      ...scene.dialogues.map((d) => `${d.characterName} ${d.line}`.toLowerCase()),
      ...scene.choices.map((c) => `${c.label} ${c.text}`.toLowerCase()),
    ];

    return haystacks.some((text) => text.includes(q));
  });
}

/**
 * Automatically computes a clean left-to-right layered tree layout for scenes
 * using BFS depth from root scenes (scenes with no incoming edges).
 */
export function autoLayoutScenes(scenes: Scene[]): Scene[] {
  if (scenes.length === 0) return [];

  const incomingCount = new Map<string, number>();
  for (const s of scenes) incomingCount.set(s.id, 0);
  for (const s of scenes) {
    for (const c of s.choices) {
      if (c.targetSceneId && incomingCount.has(c.targetSceneId)) {
        incomingCount.set(c.targetSceneId, (incomingCount.get(c.targetSceneId) ?? 0) + 1);
      }
    }
  }

  const byId = new Map(scenes.map((s) => [s.id, s]));
  const depth = new Map<string, number>();
  const queue: string[] = [];

  for (const s of scenes) {
    if ((incomingCount.get(s.id) ?? 0) === 0) {
      depth.set(s.id, 0);
      queue.push(s.id);
    }
  }

  // Fallback if graph is cyclic and has no 0-in-degree roots
  if (queue.length === 0) {
    depth.set(scenes[0].id, 0);
    queue.push(scenes[0].id);
  }

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const current = byId.get(currentId);
    if (!current) continue;
    const d = depth.get(currentId) ?? 0;

    for (const c of current.choices) {
      if (!c.targetSceneId || !byId.has(c.targetSceneId)) continue;
      if (!depth.has(c.targetSceneId)) {
        depth.set(c.targetSceneId, d + 1);
        queue.push(c.targetSceneId);
      }
    }
  }

  // Assign any disconnected islands
  for (const s of scenes) {
    if (!depth.has(s.id)) depth.set(s.id, 0);
  }

  const columns = new Map<number, Scene[]>();
  for (const s of scenes) {
    const col = depth.get(s.id) ?? 0;
    const list = columns.get(col) ?? [];
    list.push(s);
    columns.set(col, list);
  }

  const colGap = 490;
  const rowGap = 370;
  const startX = 80;
  const startY = 80;

  const updatedPositions = new Map<string, { x: number; y: number }>();
  for (const [colIndex, colScenes] of columns.entries()) {
    colScenes.sort((a, b) => a.sceneNumber.localeCompare(b.sceneNumber, undefined, { numeric: true }));
    colScenes.forEach((s, rowIndex) => {
      updatedPositions.set(s.id, {
        x: startX + colIndex * colGap,
        y: startY + rowIndex * rowGap,
      });
    });
  }

  return scenes.map((s) => {
    const pos = updatedPositions.get(s.id);
    return pos ? { ...s, x: pos.x, y: pos.y } : s;
  });
}

export function getNextSceneNumber(scenes: Scene[]): string {
  let maxNum = 0;
  for (const s of scenes) {
    const parsed = parseInt(s.sceneNumber.replace(/\D/g, ''), 10);
    if (!Number.isNaN(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }
  const next = maxNum + 1;
  return next < 10 ? `0${next}` : String(next);
}

/**
 * Attaches a dragged resource asset to a target scene appropriately by category.
 */
export function attachAssetToScene(scene: Scene, asset: ResourceAsset): Scene {
  if (asset.category === 'music' || asset.category === 'sfx') {
    const alreadyExists = scene.audioCues.some((a) => a.assetId === asset.id || a.url === asset.url);
    if (alreadyExists) return scene;
    return {
      ...scene,
      audioCues: [
        ...scene.audioCues,
        {
          id: createId('aud'),
          type: asset.category === 'music' ? 'music' : 'sfx',
          title: asset.name,
          url: asset.url,
          assetId: asset.id,
          comment: '',
        },
      ],
    };
  }

  if (
    asset.category === 'photo' ||
    asset.category === 'background' ||
    asset.category === 'character'
  ) {
    const visualType: 'character' | 'background' | 'photo' =
      asset.category === 'character'
        ? 'character'
        : asset.category === 'background'
        ? 'background'
        : 'photo';

    const nextVisuals = scene.visuals.some((v) => v.assetId === asset.id)
      ? scene.visuals
      : [
          ...scene.visuals,
          {
            id: createId('vis'),
            type: visualType,
            name: asset.name,
            url: asset.url,
            assetId: asset.id,
          },
        ];

    return {
      ...scene,
      locationImageOverride:
        asset.category === 'background' || asset.category === 'photo'
          ? asset.url
          : scene.locationImageOverride,
      visuals: nextVisuals,
    };
  }

  // Document / PDF / Video attached as note reference
  const noteAddition = `[Ресурс: ${asset.name}]`;
  return {
    ...scene,
    authorNotes: scene.authorNotes.includes(noteAddition)
      ? scene.authorNotes
      : scene.authorNotes
      ? `${scene.authorNotes}\n${noteAddition}`
      : noteAddition,
  };
}

export function validateProjectImport(raw: unknown): NovelProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<NovelProject>;
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.title !== 'string' ||
    !Array.isArray(candidate.episodes) ||
    !Array.isArray(candidate.scenes)
  ) {
    return null;
  }

  return {
    id: candidate.id || createId('proj'),
    title: candidate.title,
    subtitle: typeof candidate.subtitle === 'string' ? candidate.subtitle : '',
    genre: typeof candidate.genre === 'string' ? candidate.genre : '',
    author: typeof candidate.author === 'string' ? candidate.author : '',
    coverImage: typeof candidate.coverImage === 'string' ? candidate.coverImage : '',
    createdAt: candidate.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    episodes: candidate.episodes,
    scenes: candidate.scenes,
    sceneGroups: Array.isArray(candidate.sceneGroups) ? candidate.sceneGroups : [],
    characters: Array.isArray(candidate.characters) ? candidate.characters : [],
    locations: Array.isArray(candidate.locations) ? candidate.locations : [],
    assetFolders: Array.isArray(candidate.assetFolders) ? candidate.assetFolders : [],
    assets: Array.isArray(candidate.assets) ? candidate.assets : [],
  };
}

export function getIncomingSceneIds(scenes: Scene[], targetId: string): Scene[] {
  return scenes.filter((s) => s.choices.some((c) => c.targetSceneId === targetId));
}
