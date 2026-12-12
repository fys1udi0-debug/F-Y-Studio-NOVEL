import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachAssetToScene,
  autoLayoutScenes,
  buildVisibleGraphEdges,
  computeChoiceEdge,
  filterScenes,
  getIncomingSceneIds,
  getNextSceneNumber,
  validateProjectImport,
} from './storyGraph';
import type { Character, LocationItem, ResourceAsset, Scene } from '../types/novel';

function makeScene(overrides: Partial<Scene> = {}): Scene {
  return {
    id: 'sc_1',
    sceneNumber: '01',
    title: 'Пробудження',
    episodeId: 'ep_1',
    summary: 'Герой прокидається у кімнаті',
    bodyText: 'Ранок за вікном був похмурим.',
    dialogues: [],
    characterIds: [],
    visuals: [],
    audioCues: [],
    choices: [],
    authorNotes: '',
    isEnding: false,
    isKeyScene: false,
    x: 100,
    y: 100,
    width: 300,
    height: 260,
    ...overrides,
  };
}

test('computeChoiceEdge anchors output on source right edge and input on target left edge', () => {
  const s1 = makeScene({
    id: 'sc_1',
    x: 100,
    y: 100,
    width: 300,
    height: 260,
    choices: [{ id: 'ch_a', label: 'ВИБІР А', text: 'Вийти', targetSceneId: 'sc_2', isKeyDecision: true }],
  });
  const s2 = makeScene({ id: 'sc_2', x: 520, y: 120, width: 300, height: 260 });

  const edge = computeChoiceEdge(s1, s2, s1.choices[0], 0);
  assert.equal(edge.startX, 400);
  assert.equal(edge.endX, 520);
  assert.equal(edge.isKeyDecision, true);
  assert.ok(edge.path.startsWith('M 400 '));
});

test('buildVisibleGraphEdges handles branching and converging scenes', () => {
  const s1 = makeScene({
    id: 'sc_1',
    choices: [
      { id: 'c1', label: 'А', text: 'Ліворуч', targetSceneId: 'sc_2', isKeyDecision: false },
      { id: 'c2', label: 'Б', text: 'Праворуч', targetSceneId: 'sc_3', isKeyDecision: true },
    ],
  });
  const s2 = makeScene({
    id: 'sc_2',
    choices: [{ id: 'c3', label: 'Далі', text: 'У коридор', targetSceneId: 'sc_4', isKeyDecision: false }],
  });
  const s3 = makeScene({
    id: 'sc_3',
    choices: [{ id: 'c4', label: 'Далі', text: 'У коридор', targetSceneId: 'sc_4', isKeyDecision: false }],
  });
  const s4 = makeScene({ id: 'sc_4' });

  const edges = buildVisibleGraphEdges([s1, s2, s3, s4]);
  assert.equal(edges.length, 4);
  const incomingToS4 = getIncomingSceneIds([s1, s2, s3, s4], 'sc_4');
  assert.equal(incomingToS4.length, 2);
});

test('filterScenes matches scene number, dialogue, character, location, and episode', () => {
  const chars: Character[] = [
    {
      id: 'char_1',
      firstName: 'Марк',
      lastName: 'Воронов',
      portraitUrl: '',
      age: '32',
      appearance: '',
      personality: '',
      biography: '',
      storyRole: '',
      secrets: '',
      relationships: '',
      notes: '',
    },
  ];
  const locs: LocationItem[] = [
    {
      id: 'loc_1',
      name: 'Підземний бункер',
      mainImageUrl: '',
      galleryUrls: [],
      description: '',
      settingType: 'interior',
      timeOfDay: '',
      atmosphere: '',
      locationSounds: '',
      notes: '',
    },
  ];
  const eps = [{ id: 'ep_1', number: 1, title: 'Початок' }];
  const scenes: Scene[] = [
    makeScene({
      id: 's1',
      sceneNumber: '01',
      title: 'Пробудження',
      locationId: 'loc_1',
      characterIds: ['char_1'],
      dialogues: [{ id: 'd1', characterName: 'Марк', line: 'Де я знаходжусь?' }],
    }),
    makeScene({
      id: 's2',
      sceneNumber: '02',
      title: 'Ліс',
      episodeId: 'ep_2',
      isEnding: true,
    }),
  ];

  assert.equal(
    filterScenes(
      scenes,
      { query: 'бункер', episodeId: 'all', characterId: 'all', locationId: 'all', onlyKeyScenes: false, onlyEndings: false },
      chars,
      locs,
      eps
    ).length,
    1
  );
  assert.equal(
    filterScenes(
      scenes,
      { query: 'знаходжусь', episodeId: 'all', characterId: 'all', locationId: 'all', onlyKeyScenes: false, onlyEndings: false },
      chars,
      locs,
      eps
    )[0].id,
    's1'
  );
  assert.equal(
    filterScenes(
      scenes,
      { query: '', episodeId: 'all', characterId: 'all', locationId: 'all', onlyKeyScenes: false, onlyEndings: true },
      chars,
      locs,
      eps
    )[0].id,
    's2'
  );
});

test('autoLayoutScenes assigns distinct non-overlapping column coordinates', () => {
  const s1 = makeScene({
    id: 's1',
    sceneNumber: '01',
    choices: [{ id: 'c1', label: 'А', text: 'Далі', targetSceneId: 's2', isKeyDecision: false }],
  });
  const s2 = makeScene({ id: 's2', sceneNumber: '02', x: 100, y: 100 });

  const laidOut = autoLayoutScenes([s1, s2]);
  assert.ok(laidOut[1].x > laidOut[0].x);
});

test('getNextSceneNumber pads single digits and increments max', () => {
  assert.equal(getNextSceneNumber([]), '01');
  assert.equal(getNextSceneNumber([makeScene({ sceneNumber: '07' })]), '08');
  assert.equal(getNextSceneNumber([makeScene({ sceneNumber: '09' })]), '10');
});

test('attachAssetToScene attaches background and audio assets cleanly', () => {
  const scene = makeScene();
  const bgAsset: ResourceAsset = {
    id: 'ast_1',
    name: 'Кімната.jpg',
    category: 'background',
    mimeType: 'image/jpeg',
    sizeBytes: 1024,
    url: '/bg.jpg',
    createdAt: '',
  };
  const audioAsset: ResourceAsset = {
    id: 'ast_2',
    name: 'Дощ.mp3',
    category: 'music',
    mimeType: 'audio/mpeg',
    sizeBytes: 2048,
    url: '/rain.mp3',
    createdAt: '',
  };

  const withBg = attachAssetToScene(scene, bgAsset);
  assert.equal(withBg.locationImageOverride, '/bg.jpg');
  assert.equal(withBg.visuals.length, 1);

  const withAudio = attachAssetToScene(withBg, audioAsset);
  assert.equal(withAudio.audioCues.length, 1);
  assert.equal(withAudio.audioCues[0].type, 'music');
});

test('validateProjectImport rejects invalid JSON and accepts valid project shape', () => {
  assert.equal(validateProjectImport(null), null);
  assert.equal(validateProjectImport({ title: 'No scenes' }), null);
  const valid = validateProjectImport({
    id: 'p1',
    title: 'Новела',
    episodes: [],
    scenes: [],
  });
  assert.ok(valid !== null);
  assert.equal(valid?.title, 'Новела');
});
