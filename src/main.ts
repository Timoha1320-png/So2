import { controls } from './economy';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  Bot, allySlot, attackingTeam, botGoal, botWeapon, buildAgent, spawnFor,
} from './bots';
import type { Actor, BotWorld } from './bots';
import { DEFAULT_AGENTS, Economy, getSkin, patternTransform } from './economy';
import { buildMap, rebuildMap, setArenaMode } from './map';
import type { BombSite } from './map';
import {
  ANIM_TIME, ARMS_ORDER, BUY_GRENADES, CHARMS, DETAIL_PRESETS, GRENADES, KILLS_PER_LEVEL, KNIFE_ANIMS, MODES, RANKED_MODES, RESOLUTION_PRESETS, SIDES,
  TDM_TARGET, WEAPONS, otherSide,
} from './types';
import type {
  CharmId, GameMode, GrenadeId, GunId, KillEvent, KnifeId, PatternStyle, Side, Skin, Team, WeaponId,
} from './types';
import { initDevMenu } from './dev';
import { extras } from './extras';
import { UI, stickerIcon } from './ui';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const eco = new Economy();

// ---------- сцена ----------
const renderer = new THREE.WebGLRenderer({
  canvas: $('game') as HTMLCanvasElement,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.autoClear = false;

/** окружение для отражений на металле; общее, поэтому dispose его не трогает */
const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const fog = new THREE.Fog(0xe8c895, 40, 100);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8c895);
scene.fog = fog;
const map = buildMap(DETAIL_PRESETS[eco.data.settings.detail].textureSize);
scene.add(map.group);

const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 200);
camera.rotation.order = 'YXZ';

const viewScene = new THREE.Scene();
const viewCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
const viewSun = new THREE.DirectionalLight(0xffffff, 1.2);
viewSun.position.set(-1, 2, 1);
viewSun.color.set(0xffe4bd);
viewSun.intensity = 1.8;
viewScene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 2), viewSun);
const viewModel = new THREE.Group();
viewScene.add(viewModel);
// свет вспышки всегда в сцене, меняется только яркость: шейдеры не пересобираются
const flashLight = new THREE.PointLight(0xffc46b, 0, 1.5);
viewScene.add(flashLight);

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  for (const c of [camera, viewCamera]) {
    c.aspect = window.innerWidth / window.innerHeight;
    c.updateProjectionMatrix();
  }
}

function applySettings(): void {
  const { pixelRatio, drawDistance } = RESOLUTION_PRESETS[eco.data.settings.resolution];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatio));
  // небо имеет радиус 140 м, а диагональ арены около 150 м
  camera.far = 260;
  fog.near = drawDistance * 0.8;
  fog.far = drawDistance * 1.6;
  resize();
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
applySettings();

const ui = new UI(eco, startMatch, applySettings);
initDevMenu(eco);
extras.init(eco, scene);

// ---------- звук ----------
let audio: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function unlockAudio(): void {
  if (!audio) {
    audio = new AudioContext();
    noise = audio.createBuffer(1, audio.sampleRate / 4, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  if (audio.state === 'suspended') void audio.resume();
}
document.addEventListener('touchend', unlockAudio);

function shotSound(loudness: number, freq: number): void {
  const volume = eco.data.settings.volume * loudness;
  if (!audio || !noise || volume <= 0.01) return;
  const src = audio.createBufferSource();
  src.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = audio.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(audio.destination);
  src.start();
}

// ---------- состояние ----------
const player: Actor = {
  team: 'ally', pos: new THREE.Vector3(), hp: 100, alive: true,
  weapon: 'akr', kills: 0, respawn: 0,
};
let bots: Bot[] = [];
let mode: GameMode = 'tdm';
let matchSide: Side = eco.data.side;
let playing = false;
let time = 0;
const score: Record<Team, number> = { ally: 0, enemy: 0 };

let yaw = 0;
let pitch = 0;
let vy = 0;
// ---------- присед ----------
const EYE_STAND = 1.65;
const EYE_CROUCH = 1.0;
/** на этой высоте боты видят сидящего игрока */
const CROUCH_HITBOX = 0.95;
/** высота, на которую боты целятся в стоящего (см. eye() в bots.ts) */
const BOT_AIM = 1.5;
let isCrouching = false;
let eyeHeight = EYE_STAND;
let primary: WeaponId = 'akr';
let cooldown = 0;
let reloading = 0;
let recoil = 0;
/** сколько ещё горит вспышка, секунды */
let flash = 0;
/** смерти игрока за матч: в статистику идут вместе с убийствами */
let matchDeaths = 0;
/** инерция оружия в прыжке и просадка при приземлении */
let jumpLag = 0;
let landDip = 0;
let aiming = false;
/** граната в руке и запас по видам */
let nade: GrenadeId | null = null;
const nades: Record<GrenadeId, number> = { he: 0, flash: 0, smoke: 0 };
/** секунды с выдёргивания чеки, -1 — броска нет */
let throwTime = -1;
/** игрок сейчас в прыжке: от нажатия «Прыжок» до приземления */
let jumping = false;
let drawTime = 0;
let attackTime = 9;
let attackCount = 0;
/** секунды с начала осмотра, -1 — осмотра нет */
let inspectTime = -1;
let bobPhase = 0;
let bobAmount = 0;
let swayX = 0;
let swayY = 0;
let swayVX = 0;
let swayVY = 0;
let lastYaw = 0;
let lastPitch = 0;
const ammo = {} as Record<WeaponId, { ammo: number; reserve: number }>;

let attackers: Team = 'ally';
let round = 0;
let freeze = 0;
let roundOver = 0;
let money = 800;
let targetSite: BombSite = map.sites[0];
let planted: THREE.Vector3 | null = null;
let fuse = 0;
let worker: Actor | null = null;
let progress = 0;

const bombMode = () => mode === 'defuse' || mode === 'allies';
const roundMode = () => bombMode() || mode === 'duel';

const bomb = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.25, 0.35),
  new THREE.MeshBasicMaterial({ color: 0xff3322 }),
);
bomb.visible = false;
scene.add(bomb);

const tracers: { line: THREE.Line; life: number }[] = [];
const tracerMat = new THREE.LineBasicMaterial({ color: 0xfff2a8 });

function tracer(from: THREE.Vector3, to: THREE.Vector3): void {
  if (!DETAIL_PRESETS[eco.data.settings.detail].effects) return;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), tracerMat);
  scene.add(line);
  tracers.push({ line, life: 0.06 });
}

// ---------- модели оружия ----------
const lambert = (color: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color });

/** мелкие царапины: общая карта шероховатости */
const scratches = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const v = 150 + Math.floor(Math.random() * 105);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 18, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
})();

const pbr = (color: THREE.ColorRepresentation, metalness: number, roughness: number) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, roughnessMap: scratches, envMap, envMapIntensity: 0.7 });
const gunMetal = () => pbr(0x2b2e36, 0.75, 0.42);
const brightSteel = () => pbr(0xb8bec9, 0.9, 0.28);
const polymer = () => pbr(0x1a1b20, 0.15, 0.7);
const glassLens = () => new THREE.MeshStandardMaterial({
  color: 0x38bdf8, emissive: 0x0b2a4a, metalness: 1, roughness: 0.05, envMap, envMapIntensity: 1.6,
});

/** [metalness, roughness] по стилю скина */
const FINISH: Record<PatternStyle, [number, number]> = {
  solid: [0.4, 0.5], gradient: [0.75, 0.22], neon: [0.35, 0.35], dragon: [0.5, 0.38], carbon: [0.3, 0.45], gold: [0.75, 0.26],
};

let surfaceMap: THREE.CanvasTexture | null = null;
/** общая карта рельефа, шероховатости и металла: царапины ниже краски */
function surface(): THREE.CanvasTexture {
  if (surfaceMap) return surfaceMap;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, 512, 512);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? '#ffffff' : '#cfcfcf';
    g.fillRect(rnd() * 512, rnd() * 512, i % 13 ? 2 : 4 + rnd() * 30, i % 13 ? 2 : 1);
  }
  surfaceMap = new THREE.CanvasTexture(c);
  surfaceMap.wrapS = surfaceMap.wrapT = THREE.RepeatWrapping;
  return surfaceMap;
}

/** узор по стилю скина; pattern сдвигает и поворачивает его так же, как на иконке */
function patterned(
  [a, b]: [string, string], repeat = 1, pattern?: number, style?: PatternStyle, glow = b,
): THREE.MeshStandardMaterial {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.scale(size / 64, size / 64);
  g.fillStyle = a;
  g.fillRect(0, 0, 64, 64);
  const line = (color: string, width: number, points: number[]) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.stroke();
  };
  let seed = (pattern ?? 7) * 97 + a.charCodeAt(1) * 31 + b.charCodeAt(2) + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const poly = (color: string, points: number[]) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let k = 2; k < points.length; k += 2) g.lineTo(points[k], points[k + 1]);
    g.closePath();
    g.fill();
  };
  const metalFill = (stops: string[]) => {
    const fill = g.createLinearGradient(0, 0, 64, 64);
    stops.forEach((color, k) => fill.addColorStop(k / (stops.length - 1), color));
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
  };
  /** рваное пятно камуфляжа с копиями через край, без швов */
  const blob = (color: string, x: number, y: number, radius: number) => {
    const shape = Array.from({ length: 9 }, () => radius * (0.4 + rnd()));
    for (const dx of [-64, 0, 64]) for (const dy of [-64, 0, 64]) {
      poly(color, shape.flatMap((r, k) => [
        x + dx + Math.cos((k / 9) * Math.PI * 2) * r * 1.5, y + dy + Math.sin((k / 9) * Math.PI * 2) * r * 0.7,
      ]));
    }
  };
  if (style === 'gradient' || style === 'gold') {
    metalFill(style === 'gold' ? [a, glow, b, a, b, glow, a] : [a, b, glow, b, a]);
    for (let k = -64; k < 64; k += 8) line('rgba(255,255,255,.22)', 0.4 + rnd() * 2, [k, 0, k + 64, 64]);
    for (let k = 0; k < 6; k++) line(glow, 0.5, [0, k * 11, 20, k * 11 - 8, 44, k * 11 + 8, 64, k * 11]);
  } else if (style === 'carbon' || style === 'neon') {
    for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) {
      const flip = ((x + y) / 2) % 2 === 0;
      g.fillStyle = flip ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.4)';
      g.fillRect(x, y, flip ? 2 : 1, flip ? 1 : 2);
    }
    for (let k = 0; k < 4; k++) {
      const y = 6 + k * 16;
      const path = [0, y, 18, y, 30, y + 9, 48, y + 9, 56, y, 64, y];
      const color = k % 2 ? b : glow;
      g.globalAlpha = 0.35;
      line(color, style === 'neon' ? 4 : 2.5, path);
      g.globalAlpha = 1;
      line(color, style === 'neon' ? 1.6 : 0.9, path);
      if (style === 'neon') line('#ffffff', 0.35, path);
    }
  } else if (style === 'dragon') {
    metalFill([a, b, a]);
    for (let row = 0; row <= 16; row++) for (let col = 0; col <= 10; col++) {
      const x = col * 6.4 + (row % 2) * 3.2;
      const y = row * 4;
      const scale = [x - 3.2, y, x + 3.2, y, x + 2.4, y + 3.6, x, y + 5.6, x - 2.4, y + 3.6];
      poly((col + row) % 5 ? b : glow, scale);
      poly('rgba(0,0,0,.28)', [x, y, x + 3.2, y, x + 2.4, y + 3.6, x, y + 5.6]);
      line('rgba(0,0,0,.7)', 0.45, [...scale.slice(2), x - 3.2, y]);
      line('rgba(255,255,255,.45)', 0.25, [x - 2.6, y + 0.6, x - 1.8, y + 3.2, x, y + 4.6]);
    }
  } else {
    metalFill([a, b, a]);
    const tones = [b, glow, 'rgba(0,0,0,.55)', a, 'rgba(255,255,255,.22)'];
    for (let k = 0; k < 45; k++) blob(tones[k % tones.length], rnd() * 64, rnd() * 64, 3 + rnd() * 6);
  }
  // потёртости до металла
  for (let k = 0; k < 90; k++) {
    const x = rnd() * 64;
    const y = rnd() * 64;
    line(k % 3 ? 'rgba(235,240,250,.3)' : 'rgba(0,0,0,.3)', 0.08 + rnd() * 0.18, [x, y, x + 1 + rnd() * 5, y + rnd() - 0.5]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.repeat.set(repeat, repeat);
  if (pattern !== undefined) {
    const t = patternTransform(pattern);
    tex.center.set(0.5, 0.5);
    tex.rotation = t.rotation;
    tex.offset.set(t.offsetX, t.offsetY);
  }
  const [metalness, roughness] = FINISH[style ?? 'solid'];
  // глянцевый лак поверх краски
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, envMapIntensity: 1.25, metalness, roughness, envMap, map: tex, clearcoat: 0.7, clearcoatRoughness: 0.18,
    bumpMap: surface(), bumpScale: 0.4, roughnessMap: surface(), metalnessMap: surface(),
  });
  if (style === 'neon') {
    material.emissive.set(0xffffff);
    material.emissiveMap = tex;
    material.emissiveIntensity = 0.3;
  }
  return material;
}

function add(
  parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.x = rx;
  parent.add(mesh);
  return mesh;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** брусок со скруглёнными фасками */
const soft = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.22) => new RoundedBoxGeometry(w, h, d, 2, r);
const cyl = (r: number, length: number, r2 = r) => new THREE.CylinderGeometry(r, r2, length, 16);

/** капсула или конус между двумя точками */
function limb(
  parent: THREE.Object3D, mat: THREE.Material, from: THREE.Vector3, to: THREE.Vector3, r: number, endR?: number,
): THREE.Mesh {
  const dir = to.clone().sub(from);
  const length = dir.length();
  const geo = endR === undefined ? new THREE.CapsuleGeometry(r, length, 4, 10)
    : new THREE.CylinderGeometry(endR, r, length, 14);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

/** планка Пикатинни от z0 до z1 на высоте y */
function rail(parent: THREE.Object3D, mat: THREE.Material, z0: number, z1: number, y: number): void {
  add(parent, box(0.022, 0.008, z1 - z0), mat, 0, y + 0.004, (z0 + z1) / 2);
  for (let z = z0 + 0.006; z < z1 - 0.004; z += 0.018) add(parent, box(0.032, 0.007, 0.009), mat, 0, y + 0.0105, z);
}

/** оптика: труба, объектив и окуляр со стеклом, барабанчики, кольца крепления */
function buildScope(parent: THREE.Object3D, y: number, z: number, length: number): void {
  const metal = gunMetal();
  const glass = glassLens();
  const front = z - length / 2;
  const back = z + length / 2;
  add(parent, cyl(0.016, length), metal, 0, y, z, Math.PI / 2);
  add(parent, cyl(0.031, 0.055, 0.021), metal, 0, y, front, -Math.PI / 2);
  add(parent, cyl(0.026, 0.045, 0.021), metal, 0, y, back, Math.PI / 2);
  add(parent, new THREE.CircleGeometry(0.027, 20), glass, 0, y, front - 0.029).rotation.y = Math.PI;
  add(parent, new THREE.CircleGeometry(0.022, 20), glass, 0, y, back + 0.024);
  add(parent, cyl(0.011, 0.022), brightSteel(), 0, y + 0.027, z);
  add(parent, cyl(0.011, 0.022), brightSteel(), -0.027, y, z).rotation.z = Math.PI / 2;
  for (const at of [z - length * 0.28, z + length * 0.28]) {
    add(parent, new THREE.TorusGeometry(0.022, 0.005, 8, 18), metal, 0, y, at);
    add(parent, box(0.016, 0.03, 0.014), metal, 0, y - 0.032, at);
  }
}

// ---------- StatTrak ----------
interface StScreen { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; }

function drawScreen(screen: StScreen, kills: number): void {
  const g = screen.canvas.getContext('2d')!;
  g.fillStyle = '#120a02';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#ff8a1f';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 60);
  g.textAlign = 'center';
  g.fillStyle = '#ffb14a';
  g.font = 'bold 15px monospace';
  g.fillText('StatTrak', 64, 21);
  g.fillStyle = '#ff7a00';
  g.font = 'bold 32px monospace';
  g.fillText(String(Math.min(999999, kills)).padStart(6, '0'), 64, 52);
  screen.texture.needsUpdate = true;
}

/** цифровой экран на левом борту (этот борт видит игрок) */
function buildStatTrak(parent: THREE.Object3D, kills: number, x: number, y: number, z: number): StScreen {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = { canvas, texture };
  drawScreen(screen, kills);
  add(parent, soft(0.012, 0.034, 0.064), polymer(), x, y, z);
  add(parent, new THREE.PlaneGeometry(0.056, 0.028), new THREE.MeshBasicMaterial({ map: texture }), x - 0.0065, y, z)
    .rotation.y = -Math.PI / 2;
  return screen;
}

/** Плоский клинок: x контура идёт вперёд, y вверх */

/** рукоятки бабочки, узлы вращения ножей, магазин и брелок */
interface Model {
  group: THREE.Group;
  handles: THREE.Group[];
  /** вращаемые части ножа: у парных кинжалов их две (правая, левая) */
  spins: THREE.Group[];
  mag: THREE.Group | null;
  charm: THREE.Group | null;
  /** затвор: у пистолетов весь верх, у остальных рукоятка взвода */
  slide: THREE.Group | null;
  /** вспышка у дула, только у огнестрела */
  flash: THREE.Group | null;
  /** экранчик StatTrak */
  screen: StScreen | null;
}

/** length, ствол, магазин: [длина, высота, наклон], приклад, прицел */
const GUNS: Record<GunId, [number, number, [number, number, number] | null, boolean, boolean]> = {
  akr: [0.5, 0.3, [0.07, 0.16, 0.4], true, false],
  akr12: [0.52, 0.28, [0.07, 0.17, 0.3], true, true],
  m4: [0.5, 0.3, [0.07, 0.15, 0], true, false],
  m4a1: [0.46, 0.46, [0.07, 0.15, 0], true, false],
  m16: [0.62, 0.34, [0.07, 0.12, 0.1], true, false],
  val: [0.4, 0.4, [0.08, 0.11, 0.15], true, true],
  awm: [0.75, 0.45, [0.1, 0.08, 0], true, true],
  deagle: [0.28, 0.04, null, false, false],
  fiveseven: [0.25, 0.03, null, false, false],
  usp: [0.24, 0.14, null, false, false],
  g22: [0.23, 0.04, null, false, false],
  tec9: [0.34, 0.12, [0.05, 0.15, 0], false, false],
  mac10: [0.3, 0.08, [0.05, 0.2, 0], false, false],
  mallard: [0.5, 0.38, null, true, false],
  famas: [0.52, 0.22, [0.07, 0.13, 0.1], true, true],
  fnfal: [0.58, 0.42, [0.08, 0.13, 0.1], true, false],
  mp7: [0.26, 0.08, [0.045, 0.19, 0], true, false],
  mp5: [0.34, 0.12, [0.055, 0.17, 0.35], true, false],
  sm1014: [0.52, 0.36, null, true, false],
  m40: [0.66, 0.48, [0.08, 0.06, 0], true, true],
  p350: [0.24, 0.05, null, false, false],
  ump45: [0.36, 0.12, [0.055, 0.19, 0], true, false],
  fabm: [0.54, 0.34, null, true, false],
  spas: [0.5, 0.34, null, false, false],
  m60: [0.6, 0.42, null, true, false],
  m110: [0.64, 0.4, [0.08, 0.11, 0], true, true],
};

/** точка, вокруг которой крутится нож (в координатах модели) */
const PIVOTS: Partial<Record<KnifeId, [number, number, number]>> = {
  karambit: [0, -0.035, 0.17], mantis: [0, -0.035, 0.165], butterfly: [0, 0, 0], kunai: [0, 0, 0.16],
};

function flatShape(draw: (s: THREE.Shape) => void, depth = 0.012): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  draw(shape);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** брелок на цепочке, висит вниз от начала координат */
function buildCharm(id: CharmId): THREE.Group {
  const def = CHARMS[id];
  const pivot = new THREE.Group();
  const main = lambert(def.colors[0]);
  const trim = lambert(def.colors[1]);
  for (let i = 0; i < 3; i++) {
    const link = add(pivot, new THREE.TorusGeometry(0.007, 0.0018, 5, 10), lambert(0xaab0bc), 0, -0.006 - i * 0.011, 0);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
  }
  const body = new THREE.Group();
  body.position.y = -0.055;
  pivot.add(body);
  switch (def.shape) {
    case 'cube':
      add(body, box(0.032, 0.032, 0.032), main);
      for (const [x, y] of [[0, 0], [0.008, 0.008], [-0.008, -0.008]]) {
        add(body, new THREE.SphereGeometry(0.0035, 6, 5), trim, -0.016, y, x);
      }
      break;
    case 'sphere':
      add(body, new THREE.SphereGeometry(0.02, 12, 10), main);
      for (const z of [-0.007, 0.007]) add(body, new THREE.SphereGeometry(0.005, 8, 6), trim, -0.017, 0.003, z);
      break;
    case 'crystal':
      add(body, new THREE.OctahedronGeometry(0.022), main).scale.y = 1.4;
      add(body, new THREE.OctahedronGeometry(0.01), trim, -0.014, 0, 0);
      break;
    case 'capsule':
      add(body, new THREE.CylinderGeometry(0.01, 0.01, 0.035, 10), main, 0, -0.006, 0);
      add(body, new THREE.ConeGeometry(0.01, 0.018, 10), trim, 0, 0.02, 0);
      break;
    case 'star':
      add(body, flatShape((s) => {
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.011 : 0.027;
          const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
          if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
      }), main);
      add(body, new THREE.SphereGeometry(0.007, 8, 6), trim);
      break;
    case 'heart':
      add(body, flatShape((s) => {
        s.moveTo(0, -0.022);
        s.bezierCurveTo(-0.045, 0.006, -0.016, 0.036, 0, 0.01);
        s.bezierCurveTo(0.016, 0.036, 0.045, 0.006, 0, -0.022);
      }, 0.014), main);
      break;
    case 'crown':
      add(body, new THREE.CylinderGeometry(0.02, 0.018, 0.014, 10), main, 0, -0.006, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(body, new THREE.ConeGeometry(0.006, 0.018, 6), main, Math.cos(a) * 0.016, 0.01, Math.sin(a) * 0.016);
      }
      add(body, new THREE.SphereGeometry(0.006, 8, 6), trim, -0.02, -0.006, 0);
      break;
  }
  return pivot;
}

/** два скрещённых языка пламени и звезда вокруг дула */
function buildFlash(size: number): THREE.Group {
  const g = new THREE.Group();
  const glow = (color: number) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  add(g, new THREE.CircleGeometry(0.06, 5), glow(0xffa62b));
  add(g, new THREE.CircleGeometry(0.028, 8), glow(0xfff3c4), 0, 0, -0.002);
  for (const roll of [0, Math.PI / 2]) {
    const tongue = add(g, new THREE.ConeGeometry(0.03, 0.16, 6, 1, true), glow(0xffd15c), 0, 0, -0.08, -Math.PI / 2);
    tongue.rotation.y = roll;
    tongue.scale.z = 0.35;
  }
  g.scale.setScalar(size);
  g.visible = false;
  return g;
}

/** чёрный стартовый тактический нож: клинок, светлая кромка, гарда, насечки, навершие */
function buildStarterKnife(body: THREE.Group): void {
  knifeBlade(body, brightSteel(), [[0, -0.022], [0.15, -0.022], [0.2, -0.018, 0.23, 0.014], [0.17, 0.022], [0, 0.022]],
    [[0.02, 0], [0.15, 0], [0.15, 0.007], [0.02, 0.007]]);
  add(body, soft(0.028, 0.068, 0.014, 0.005), gunMetal(), 0, 0, 0.004);
  knifeHandle(body, 0.13);
}

/** сужение корпусных деталей: ствольная коробка не шире 0.036 */
const SLIM = 0.4;
/** толщина труб и стволов */
const THIN = 0.7;
/** масштаб оружия и рук от первого лица */
const VIEW_SCALE = 0.55;
/** высота центра кольца коллиматора в координатах оружия */
const SIGHT_Y = 0.1;
/** винтовки с коллиматором: при прицеливании кольцо встаёт по центру экрана */
const hasReflex = (id: WeaponId) => WEAPONS[id].slot === 'rifle' && id !== 'm16';

type NewGun = 'p350' | 'ump45' | 'fabm' | 'spas' | 'm60' | 'm110';
interface GunParts {
  mag: THREE.Group | null;
  slide: THREE.Group;
  /** срез ствола по z, половина ширины корпуса, размер вспышки, место брелка по z */
  tip: number;
  side: number;
  flash: number;
  charmZ: number;
}

/** P350, UMP45, FabM, SPAS, M60, M110: ствол смотрит в -z, рукоять у начала координат */
function buildNewGun(
  id: NewGun, body: THREE.Group, paint: THREE.Material, dark: THREE.Material, steel: THREE.Material,
): GunParts {
  const slide = new THREE.Group();
  let mag: THREE.Group | null = null;
  const brass = pbr(0xd4a017, 0.9, 0.3);
  const red = pbr(0xc0262d, 0.2, 0.5);
  const part = (to: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
    add(to, box(Math.max(w * SLIM, 0.004), h, d), mat, x * SLIM, y, z, rx);
  const tube = (to: THREE.Object3D, mat: THREE.Material, r: number, length: number, y: number, z: number, x = 0) =>
    add(to, new THREE.CylinderGeometry(r * THIN, r * THIN, length, 12), mat, x * SLIM, y, z, Math.PI / 2);
  const grip = () => {
    part(body, dark, 0.07, 0.12, 0.05, 0, -0.098, 0.065, -0.28);
    add(body, new THREE.TorusGeometry(0.03, 0.005, 8, 18), dark, 0, -0.065, 0.005).rotation.y = Math.PI / 2;
    add(body, soft(0.008, 0.032, 0.008), steel, 0, -0.058, 0.01, 0.3); // спусковой крючок
  };
  const magazine = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
    mag = new THREE.Group();
    part(mag, mat, w, h, d, x, y, z, rx);
    mag.userData.at = [x * SLIM, y, z];
    body.add(mag);
    return mag as THREE.Group;
  };
  /** патроны в боковом патронташе дробовика */
  const shells = (x: number) => {
    for (let i = 0; i < 4; i++) {
      add(body, new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8), red, x * SLIM, 0.008, 0.04 - i * 0.03);
      add(body, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8), brass, x * SLIM, -0.022, 0.04 - i * 0.03);
    }
  };
  body.add(slide);

  switch (id) {
    case 'p350': {
      part(body, dark, 0.066, 0.045, 0.22, 0, -0.012, -0.02);
      part(slide, paint, 0.078, 0.048, 0.25, 0, 0.033, -0.025);
      for (let i = 0; i < 4; i++) part(slide, dark, 0.082, 0.03, 0.006, 0, 0.035, 0.085 - i * 0.015);
      part(slide, dark, 0.014, 0.014, 0.014, 0, 0.062, -0.135);
      part(slide, dark, 0.05, 0.014, 0.016, 0, 0.062, 0.085);
      tube(body, steel, 0.015, 0.03, 0.033, -0.16);
      grip();
      for (const x of [-0.027, 0.027]) part(body, paint, 0.006, 0.095, 0.045, x, -0.098, 0.065, -0.28);
      const m = magazine(steel, 0.034, 0.11, 0.044, 0, -0.1, 0.066, -0.28);
      part(m, dark, 0.052, 0.014, 0.062, 0, -0.165, 0.085, -0.28);
      return { mag, slide, tip: -0.175, side: 0.04, flash: 0.9, charmZ: -0.08 };
    }
    case 'ump45': {
      part(body, paint, 0.075, 0.095, 0.34, 0, 0, -0.06);
      part(body, dark, 0.068, 0.06, 0.12, 0, -0.018, -0.24);
      part(body, dark, 0.03, 0.02, 0.28, 0, 0.058, -0.08);
      part(body, dark, 0.012, 0.035, 0.012, 0, 0.083, -0.2);
      part(body, dark, 0.04, 0.035, 0.02, 0, 0.083, 0.04);
      rail(body, dark, -0.18, 0.02, 0.066);
      tube(body, steel, 0.018, 0.07, 0.01, -0.325);
      for (const y of [0.025, -0.06]) part(body, dark, 0.022, 0.018, 0.2, 0, y, 0.2);
      part(body, paint, 0.045, 0.125, 0.025, 0, -0.02, 0.305);
      grip();
      const m = magazine(dark, 0.048, 0.2, 0.072, 0, -0.145, -0.11);
      for (let i = 0; i < 3; i++) part(m, paint, 0.052, 0.012, 0.074, 0, -0.12 - i * 0.04, -0.11);
      part(slide, steel, 0.022, 0.018, 0.035, -0.047, 0.03, -0.17);
      return { mag, slide, tip: -0.36, side: 0.039, flash: 1, charmZ: -0.05 };
    }
    case 'fabm': {
      part(body, paint, 0.075, 0.095, 0.22, 0, 0, -0.02);
      tube(body, dark, 0.021, 0.46, 0.022, -0.35);
      tube(body, steel, 0.017, 0.38, -0.022, -0.31);
      part(slide, paint, 0.066, 0.055, 0.15, 0, -0.026, -0.31);
      for (let i = 0; i < 5; i++) part(slide, dark, 0.07, 0.059, 0.008, 0, -0.026, -0.36 + i * 0.025);
      part(body, paint, 0.062, 0.09, 0.2, 0, -0.028, 0.2, 0.08);
      part(body, dark, 0.066, 0.105, 0.02, 0, -0.037, 0.305);
      part(body, brass, 0.012, 0.012, 0.012, 0, 0.05, -0.56);
      grip();
      shells(-0.06);
      return { mag, slide, tip: -0.59, side: 0.039, flash: 1.4, charmZ: -0.1 };
    }
    case 'spas': {
      part(body, paint, 0.08, 0.1, 0.24, 0, 0, -0.02);
      tube(body, dark, 0.022, 0.38, 0.018, -0.33);
      tube(body, dark, 0.019, 0.34, -0.028, -0.3);
      part(body, paint, 0.06, 0.022, 0.28, 0, 0.052, -0.3);
      for (let i = 0; i < 7; i++) part(body, dark, 0.064, 0.012, 0.016, 0, 0.06, -0.41 + i * 0.037);
      tube(slide, dark, 0.04, 0.14, -0.028, -0.29);
      for (let i = 0; i < 5; i++) tube(slide, steel, 0.043, 0.007, -0.028, -0.34 + i * 0.025);
      // сложенный приклад лежит поверх корпуса и заканчивается упором
      for (const x of [-0.028, 0.028]) part(body, steel, 0.009, 0.009, 0.36, x, 0.092, -0.06);
      part(body, steel, 0.066, 0.05, 0.014, 0, 0.075, 0.12);
      part(body, dark, 0.07, 0.016, 0.07, 0, 0.096, -0.245);
      grip();
      shells(-0.062);
      return { mag, slide, tip: -0.53, side: 0.042, flash: 1.4, charmZ: -0.1 };
    }
    case 'm60': {
      part(body, paint, 0.09, 0.105, 0.36, 0, 0, -0.07);
      part(body, paint, 0.075, 0.03, 0.2, 0, 0.066, -0.08);
      tube(body, dark, 0.024, 0.36, 0.015, -0.43);
      tube(body, steel, 0.014, 0.26, -0.028, -0.38);
      tube(body, steel, 0.031, 0.05, 0.015, -0.62);
      for (const z of [-0.33, -0.27]) part(body, dark, 0.01, 0.07, 0.01, 0, 0.065, z);
      rail(body, dark, -0.17, 0.02, 0.081);
      part(body, dark, 0.014, 0.014, 0.07, 0, 0.105, -0.3);
      for (const x of [-0.035, 0.035]) part(body, steel, 0.01, 0.01, 0.2, x, -0.05, -0.48, 0.15);
      part(body, paint, 0.066, 0.1, 0.22, 0, -0.025, 0.22);
      part(body, dark, 0.07, 0.12, 0.022, 0, -0.03, 0.335);
      grip();
      const m = magazine(paint, 0.11, 0.13, 0.12, -0.085, -0.095, -0.2);
      part(m, dark, 0.115, 0.022, 0.125, -0.085, -0.022, -0.2);
      for (let i = 0; i < 6; i++) tube(m, brass, 0.009, 0.06, -0.012 + Math.sin(i / 5 * Math.PI) * 0.075, -0.2, -0.125 + i * 0.015);
      part(slide, steel, 0.028, 0.018, 0.045, 0.055, 0.01, -0.06);
      return { mag, slide, tip: -0.66, side: 0.046, flash: 1.5, charmZ: -0.02 };
    }
    case 'm110': {
      part(body, paint, 0.07, 0.09, 0.34, 0, 0, -0.06);
      part(body, paint, 0.062, 0.068, 0.27, 0, 0.005, -0.365);
      for (let i = 0; i < 6; i++) part(body, dark, 0.066, 0.016, 0.022, 0, 0.005, -0.27 - i * 0.04);
      tube(body, dark, 0.017, 0.16, 0.012, -0.575);
      tube(body, steel, 0.025, 0.06, 0.012, -0.675);
      // оптика: труба, объектив, окуляр, барабанчики и крепления
      tube(body, dark, 0.027, 0.22, 0.108, -0.09);
      tube(body, dark, 0.042, 0.07, 0.108, -0.22);
      tube(body, dark, 0.035, 0.05, 0.108, 0.035);
      tube(body, glassLens(), 0.032, 0.004, 0.108, -0.257);
      tube(body, glassLens(), 0.027, 0.004, 0.108, 0.062);
      rail(body, dark, -0.5, -0.22, 0.036);
      part(body, steel, 0.022, 0.028, 0.022, 0, 0.14, -0.09);
      part(body, steel, 0.028, 0.022, 0.022, -0.035, 0.108, -0.09);
      for (const z of [-0.16, -0.02]) part(body, steel, 0.02, 0.04, 0.025, 0, 0.065, z);
      for (const x of [-0.018, 0.018]) part(body, dark, 0.008, 0.008, 0.2, x, -0.038, -0.38);
      part(body, paint, 0.055, 0.08, 0.2, 0, -0.012, 0.21);
      part(body, dark, 0.04, 0.025, 0.12, 0, 0.042, 0.2);
      part(body, dark, 0.062, 0.12, 0.022, 0, -0.027, 0.32);
      grip();
      magazine(dark, 0.05, 0.11, 0.082, 0, -0.1, -0.1, 0.15);
      part(slide, steel, 0.022, 0.018, 0.045, -0.046, 0.026, -0.05);
      return { mag, slide, tip: -0.71, side: 0.036, flash: 1.2, charmZ: -0.14 };
    }
  }
}

/** силуэтные детали, чтобы модели не походили друг на друга */
function detailGun(id: GunId, body: THREE.Group, mag: THREE.Group | null, slide: THREE.Group | null,
  paint: THREE.Material): void {
  const [len, barrel] = GUNS[id];
  const front = 0.1 - len;
  const tip = front - barrel;
  const dark = gunMetal();
  const steel = brightSteel();
  const wood = pbr(0x8a4b22, 0.05, 0.45);
  const brass = pbr(0xc9a13b, 0.9, 0.3);
  const b = (m: THREE.Material, w: number, h: number, d: number, y: number, z: number, rx = 0, x = 0, to: THREE.Object3D = body) =>
    add(to, soft(Math.max(w * SLIM, 0.004), h, d), m, x * SLIM, y, z, rx);
  const c = (m: THREE.Material, r: number, l: number, y: number, z: number, x = 0) =>
    add(body, cyl(r * THIN, l), m, x * SLIM, y, z, Math.PI / 2);
  const ribs = (r: number, from: number, n: number, gap: number) => {
    for (let i = 0; i < n; i++) add(body, new THREE.TorusGeometry(r * THIN, 0.002, 6, 18), steel, 0, 0.02, from - i * gap);
  };
  const bipod = () => {
    for (const x of [-1, 1]) add(body, box(0.008, 0.15, 0.008), dark, x * 0.02, -0.06, front - 0.06, 0.25).rotation.z = x * 0.35;
  };
  const curved = (m: THREE.Material) => {
    const clip = mag?.children[0];
    if (!clip) return;
    clip.clear();
    for (let i = 0; i < 5; i++) b(m, 0.05, 0.042, 0.052, 0.062 - i * 0.034, -i * i * 0.005, i * 0.13, 0, clip);
  };
  const slot = WEAPONS[id].slot;
  if (slot === 'rifle' && id !== 'val') {
    c(steel, 0.007, Math.min(barrel, 0.22), 0.047, front - 0.08);
    b(dark, 0.034, 0.05, 0.03, 0.032, front - 0.16);
  }
  // коллиматор: открытое кольцо и почти прозрачная линза, обзор не перекрыт
  if (hasReflex(id)) {
    add(body, box(0.02, 0.02, 0.05), dark, 0, 0.048, -0.04);
    add(body, box(0.01, 0.014, 0.012), dark, 0, 0.063, -0.04);
    add(body, new THREE.TorusGeometry(0.032, 0.0035, 10, 32), dark, 0, SIGHT_Y, -0.04);
    const lens = Object.assign(glassLens(), { transparent: true, opacity: 0.1, depthWrite: false });
    add(body, new THREE.CircleGeometry(0.029, 32), lens, 0, SIGHT_Y, -0.04);
  }
  if (slot === 'pistol') for (let i = 0; i < 4; i++) b(dark, 0.052, 0.012, 0.008, -0.052, front + 0.025 + i * 0.015);
  switch (id) {
    case 'akr':
      b(wood, 0.084, 0.06, 0.17, -0.012, front + 0.09); b(wood, 0.055, 0.026, 0.14, 0.048, front + 0.09);
      b(wood, 0.062, 0.09, 0.15, -0.027, 0.218); c(dark, 0.01, 0.2, 0.052, front - 0.09); curved(dark); break;
    case 'akr12':
      b(dark, 0.082, 0.07, 0.2, -0.005, front + 0.1); b(dark, 0.03, 0.012, 0.34, 0.049, -0.14);
      c(steel, 0.028, 0.09, 0.02, tip - 0.02); curved(paint); break;
    case 'm4':
      b(dark, 0.08, 0.05, 0.18, 0.012, front + 0.09); b(dark, 0.012, 0.04, 0.02, 0.042, front - 0.04, 0.3);
      b(dark, 0.012, 0.04, 0.012, 0.042, front - 0.015, -0.3); break;
    case 'm4a1': c(dark, 0.034, 0.24, 0.02, tip - 0.08); ribs(0.034, tip + 0.02, 2, 0.2); break;
    case 'm16':
      b(dark, 0.022, 0.018, 0.2, 0.108, -0.08); b(dark, 0.022, 0.06, 0.022, 0.075, -0.17, 0.4);
      b(dark, 0.022, 0.06, 0.022, 0.075, 0.01, -0.4); c(dark, 0.04, 0.22, 0, front + 0.11); break;
    case 'val': c(dark, 0.037, 0.28, 0.02, front - 0.17); ribs(0.037, front - 0.06, 8, 0.03); break;
    case 'awm': bipod(); b(paint, 0.086, 0.06, 0.3, -0.04, front + 0.16); b(paint, 0.05, 0.04, 0.12, 0.035, 0.22); break;
    case 'm40': bipod(); b(wood, 0.084, 0.055, 0.36, -0.035, front + 0.2); b(wood, 0.062, 0.09, 0.15, -0.027, 0.218); break;
    case 'm110': bipod(); b(dark, 0.088, 0.075, 0.24, 0.005, front + 0.13); c(dark, 0.03, 0.17, 0.02, tip - 0.05); break;
    case 'famas':
      b(paint, 0.026, 0.014, 0.34, 0.055, -0.14); b(paint, 0.026, 0.03, 0.03, 0.045, -0.3, -0.5);
      b(paint, 0.08, 0.1, 0.2, -0.02, 0.14); break;
    case 'fnfal': b(wood, 0.084, 0.065, 0.2, -0.008, front + 0.11); b(wood, 0.062, 0.095, 0.15, -0.027, 0.218); break;
    case 'mp5': add(body, new THREE.TorusGeometry(0.014, 0.004, 8, 18), dark, 0, 0.065, front + 0.02); c(dark, 0.018, 0.2, 0.062, front + 0.08); break;
    case 'mp7': b(dark, 0.03, 0.09, 0.035, -0.09, front + 0.03); b(dark, 0.028, 0.012, 0.22, 0.062, -0.05); break;
    case 'mac10': for (const x of [-0.035, 0.035]) c(steel, 0.005, 0.2, -0.005, 0.2, x); b(steel, 0.08, 0.07, 0.008, -0.02, 0.3); break;
    case 'mallard':
      b(wood, 0.07, 0.05, 0.22, -0.045, front - 0.1); b(wood, 0.064, 0.095, 0.16, -0.028, 0.218);
      b(brass, 0.082, 0.03, 0.14, 0.005, -0.04); break;
    case 'm60':
      b(pbr(0x4d5a32, 0.4, 0.6), 0.11, 0.13, 0.13, -0.13, -0.1, 0, -0.04);
      for (let i = 0; i < 9; i++) c(brass, 0.009, 0.055, -0.07 + Math.sin(i / 2.6) * 0.1, -0.1, -0.075 + i * 0.008);
      bipod(); break;
    case 'spas':
      c(dark, 0.031, 0.24, 0.022, front - 0.1); ribs(0.032, front - 0.02, 6, 0.035);
      b(steel, 0.016, 0.016, 0.26, 0.078, 0.06); b(steel, 0.016, 0.08, 0.016, 0.045, 0.19); break;
    case 'sm1014': b(dark, 0.06, 0.09, 0.14, -0.03, 0.22, -0.15); c(steel, 0.012, 0.3, -0.02, front - 0.14); break;
    case 'fabm': b(wood, 0.08, 0.055, 0.14, -0.04, front - 0.14); c(dark, 0.012, 0.28, -0.022, front - 0.13); break;
    case 'ump45': b(dark, 0.07, 0.03, 0.18, -0.055, front + 0.09); b(dark, 0.02, 0.07, 0.02, -0.09, front + 0.04); break;
    case 'deagle':
      if (slide) { b(paint, 0.05, 0.03, len + 0.03, 0.06, -len / 2 + 0.085, 0, 0, slide); b(steel, 0.02, 0.008, len * 0.7, 0.077, -len / 2 + 0.07, 0, 0, slide); }
      b(dark, 0.07, 0.035, 0.1, -0.06, front + 0.06); break;
    case 'g22': if (slide) b(dark, 0.084, 0.012, len, 0.058, -len / 2 + 0.1, 0, 0, slide); b(polymer(), 0.07, 0.03, 0.09, -0.055, front + 0.07); break;
    case 'p350': if (slide) b(steel, 0.05, 0.018, len - 0.03, 0.058, -len / 2 + 0.1, 0, 0, slide); b(dark, 0.06, 0.024, 0.06, -0.052, front + 0.05); break;
    case 'usp': c(dark, 0.027, 0.13, 0.02, tip - 0.01); b(polymer(), 0.06, 0.03, 0.11, -0.055, front + 0.07); b(steel, 0.02, 0.03, 0.02, 0.04, 0.115, -0.5); break;
    case 'fiveseven': if (slide) b(polymer(), 0.07, 0.03, len * 0.8, 0.062, -len / 2 + 0.11, 0, 0, slide); b(paint, 0.084, 0.012, len, -0.045, -len / 2 + 0.1); break;
    case 'tec9': c(dark, 0.032, 0.14, 0.02, front - 0.06); ribs(0.033, front - 0.01, 5, 0.028); b(dark, 0.046, 0.15, 0.05, -0.11, -0.17, 0.1); break;
  }
}

/** [x, y] — прямой отрезок, [cx, cy, x, y] — дуга; x идёт к острию, y — к обуху */
type Outline = number[][];
function outline(points: Outline): THREE.Shape {
  const shape = new THREE.Shape();
  points.forEach((p, i) => {
    if (p.length === 4) shape.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else if (i) shape.lineTo(p[0], p[1]);
    else shape.moveTo(p[0], p[1]);
  });
  return shape;
}

function extrude(shape: THREE.Shape, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 16,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** клинок со скосом и долом */
function knifeBlade(parent: THREE.Object3D, paint: THREE.Material, blade: Outline, fuller: Outline): void {
  add(parent, extrude(outline(blade), 0.003, 0.0045), paint);
  add(parent, extrude(outline(fuller), 0.0128, 0), gunMetal());
}

/** фигурная рукоять с кольцами-насечками и затыльником */
function knifeHandle(parent: THREE.Object3D, length: number): void {
  const grip = outline([[0, -0.018], [-length * 0.5, -0.026, -length, -0.019], [-length - 0.012, 0, -length, 0.019],
    [-length * 0.5, 0.014, 0, 0.018]]);
  add(parent, extrude(grip, 0.018, 0.005), polymer());
  for (let i = 1; i < 5; i++) add(parent, soft(0.031, 0.038, 0.006, 0.003), gunMetal(), 0, -0.001, (length * i) / 5);
  add(parent, soft(0.032, 0.044, 0.014, 0.006), brightSteel(), 0, 0, length);
}

interface KnifeShape { blade: Outline; fuller: Outline; handle: number; guard?: number; ring?: number }
const KNIVES: Partial<Record<KnifeId, KnifeShape>> = {
  karambit: { handle: 0.14, ring: 0.17, blade: [[0, -0.022], [0, 0.025], [0.17, 0.07, 0.23, -0.11], [0.12, 0.005, 0, -0.022]],
    fuller: [[0.02, 0.008], [0.14, 0.035, 0.2, -0.05], [0.13, 0.018, 0.02, 0.003]] },
  m9: { handle: 0.14, guard: 0.095, blade: [[0, -0.028], [0.23, -0.028], [0.28, -0.022, 0.31, 0.012], [0.23, 0.014], [0.2, 0.03],
    [0.17, 0.03], [0.16, 0.017], [0.145, 0.03], [0.13, 0.017], [0.115, 0.03], [0.1, 0.017], [0.085, 0.03], [0, 0.028]],
    fuller: [[0.02, -0.004], [0.2, -0.004], [0.22, 0.003], [0.02, 0.005]] },
  sting: { handle: 0.12, guard: 0.07, blade: [[0, -0.026], [0.09, -0.04, 0.22, 0], [0.09, 0.04, 0, 0.026]],
    fuller: [[0.02, -0.003], [0.15, 0], [0.02, 0.003]] },
  kunai: { handle: 0.13, ring: 0.16, blade: [[0, -0.012], [0.07, -0.042], [0.26, 0], [0.07, 0.042], [0, 0.012]],
    fuller: [[0.03, 0], [0.07, -0.007], [0.2, 0], [0.07, 0.007]] },
  tanto: { handle: 0.15, guard: 0.065, blade: [[0, -0.024], [0.23, -0.024], [0.31, 0.024], [0, 0.022]],
    fuller: [[0.02, 0.004], [0.22, 0.004], [0.23, 0.01], [0.02, 0.01]] },
  kukri: { handle: 0.14, guard: 0.055, blade: [[0, -0.02], [0, 0.018], [0.1, 0.055, 0.19, 0.035], [0.28, 0.01, 0.31, -0.085],
    [0.23, -0.045, 0.12, -0.046], [0.05, -0.04, 0, -0.02]], fuller: [[0.03, 0], [0.13, 0.025, 0.23, -0.008], [0.14, 0.012, 0.03, -0.007]] },
  stiletto: { handle: 0.14, guard: 0.095, blade: [[0, -0.014], [0.27, -0.005], [0.34, 0], [0.27, 0.005], [0, 0.014]],
    fuller: [[0.02, -0.0015], [0.27, 0], [0.02, 0.0015]] },
  mantis: { handle: 0.14, ring: 0.165, blade: [[0, -0.025], [0, 0.02], [0.06, 0.13, 0.27, 0.07], [0.14, 0.06, 0.1, 0], [0.06, -0.025, 0, -0.025]],
    fuller: [[0.02, 0.008], [0.08, 0.085, 0.2, 0.077], [0.09, 0.07, 0.02, 0]] },
  jkommando: { handle: 0.15, guard: 0.06, blade: [[0, -0.028], [0.18, -0.028], [0.25, -0.02, 0.27, 0.036], [0.2, 0.02, 0, 0.028]],
    fuller: [[0.02, -0.006], [0.18, -0.006], [0.19, 0.002], [0.02, 0.002]] },
};

function buildKnife(body: THREE.Group, id: KnifeId, paint: THREE.Material): void {
  const k = KNIVES[id] ?? KNIVES.m9!;
  knifeBlade(body, paint, k.blade, k.fuller);
  knifeHandle(body, k.handle);
  if (k.guard) add(body, new THREE.CylinderGeometry(0.5, 0.5, 0.012, 24), brightSteel(), 0, 0, 0.004, Math.PI / 2)
    .scale.set(0.03, 1, k.guard);
  if (id === 'm9') add(body, new THREE.TorusGeometry(0.017, 0.005, 10, 24), brightSteel(), 0, 0.06, 0.004);
  // кольцо на конце рукояти (ниже оси у керамбита и мантиса — туда продет палец)
  if (k.ring) add(body, new THREE.TorusGeometry(0.03, 0.008, 10, 28), brightSteel(), 0, id === 'kunai' ? 0 : -0.035, k.ring)
    .rotation.y = Math.PI / 2;
}

// ---------- наклейки на оружии ----------
const stickerTextures = new Map<string, THREE.CanvasTexture>();

/** тот же рисунок, что и в инвентаре: SVG переносится на холст */
function stickerTexture(skin: Skin): THREE.CanvasTexture {
  let texture = stickerTextures.get(skin.id);
  if (texture) return texture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  result.anisotropy = 8;
  const image = new Image();
  image.onload = () => {
    canvas.getContext('2d')!.drawImage(image, 0, 0, 256, 256);
    result.needsUpdate = true;
  };
  const svg = stickerIcon(skin, 256).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  stickerTextures.set(skin.id, result);
  texture = result;
  return texture;
}

/**
 * До 4 наклеек на левой (видимой от первого лица) стороне. Поверхность ищется лучом,
 * поэтому наклейка не утопает в цевье, накладках и прочих деталях.
 */
function applyStickers(
  body: THREE.Group, stickers: string[], pistol: boolean, moving: THREE.Group | null, skip: (THREE.Object3D | null)[],
): void {
  if (!stickers.length) return;
  body.updateMatrixWorld(true);
  const meshes: THREE.Object3D[] = [];
  const collect = (o: THREE.Object3D): void => {
    if (skip.includes(o)) return;
    if ((o as THREE.Mesh).isMesh) meshes.push(o);
    o.children.forEach(collect);
  };
  collect(body);

  const size = pistol ? 0.03 : 0.04;
  const ray = new THREE.Raycaster();
  const toRight = new THREE.Vector3(1, 0, 0);
  const cast = (y: number, z: number) => {
    ray.set(new THREE.Vector3(-1, y, z), toRight);
    return ray.intersectObjects(meshes, false)[0];
  };

  stickers.slice(0, 4).forEach((sid, i) => {
    const skin = getSkin(sid);
    if (!skin) return;
    const z = pistol ? 0.065 - i * 0.033 : 0.045 - i * 0.043;
    const heights = pistol ? [0.033, 0.015, -0.004] : [0.008, -0.008, 0.022];
    const y = heights.find((h) => cast(h, z)) ?? heights[0];
    // самая выступающая точка под наклейкой: центр и четыре края
    const r = size * 0.35;
    const hits = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]
      .map(([dy, dz]) => cast(y + dy, z + dz))
      .filter(Boolean);
    const surface = hits.length ? Math.min(...hits.map((h) => h.point.x)) : -0.02;

    const decal = add(body, new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: stickerTexture(skin), transparent: true, alphaTest: 0.05, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), surface - 0.0015, y, z);
    decal.rotation.y = -Math.PI / 2;
    decal.renderOrder = 10 + i;
    // на затворе пистолета наклейка ездит вместе с ним
    let parent = hits[0]?.object.parent ?? null;
    while (parent && parent !== moving) parent = parent.parent;
    if (moving && parent) {
      decal.updateMatrixWorld(true);
      moving.attach(decal);
    }
  });
}

function buildWeapon(id: WeaponId, stickers: string[] = []): Model {
  const group = new THREE.Group();
  /** всё оружие; у ножей потом переносится в узел вращения */
  let body = new THREE.Group();
  const handles: THREE.Group[] = [];
  const spins: THREE.Group[] = [];
  let mag: THREE.Group | null = null;
  let charm: THREE.Group | null = null;
  let slide: THREE.Group | null = null;
  let muzzle: THREE.Group | null = null;
  let screen: StScreen | null = null;
  const dark = gunMetal();
  const steel = brightSteel();
  const melee = WEAPONS[id].melee;
  const skin = eco.equippedSkin(id);
  const item = eco.equippedItem(id);
  const colors = skin?.colors ?? (melee ? ['#c9ced8', '#8a909c'] : ['#4a4f58', '#2b2f36']) as [string, string];
  const paint = skin ? patterned(colors, melee ? 5 : 1, item?.pattern, skin.style, skin.glow) : pbr(colors[0], 0.55, 0.45);

  if (skin?.starter) buildStarterKnife(body);
  else switch (id) {
    case 'p350':
    case 'ump45':
    case 'fabm':
    case 'spas':
    case 'm60':
    case 'm110': {
      const parts = buildNewGun(id, body, paint, dark, steel);
      mag = parts.mag;
      slide = parts.slide;
      muzzle = buildFlash(parts.flash);
      muzzle.position.set(0, 0.015, parts.tip - 0.01);
      body.add(muzzle);
      if (item?.stattrak) screen = buildStatTrak(body, item.kills ?? 0, -parts.side * SLIM - 0.006, 0.042, 0.03);
      if (item?.charm) {
        charm = buildCharm(item.charm);
        charm.position.set(-parts.side * SLIM - 0.008, -0.025, parts.charmZ);
        body.add(charm);
      }
      break;
    }
    case 'butterfly': {
      const edge = new THREE.Group();
      knifeBlade(edge, paint, [[0, -0.018], [0.17, -0.02], [0.23, -0.02, 0.27, 0.012], [0.2, 0.02], [0, 0.018]], [[0.03, 0.002], [0.17, 0.002], [0.17, 0.008], [0.03, 0.008]]);
      body.add(edge);
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        const half = new THREE.Shape();
        half.moveTo(0, -0.008);
        half.lineTo(-0.19, -0.01);
        half.quadraticCurveTo(-0.205, 0, -0.19, 0.01);
        half.lineTo(0, 0.008);
        for (let i = 0; i < 4; i++) half.holes.push(new THREE.Path().absarc(-0.045 - i * 0.036, 0, 0.005, 0, Math.PI * 2, true));
        add(pivot, extrude(half, 0.01, 0.002), paint, 0, side * 0.012, 0);
        for (const z of [0.012, 0.18]) add(pivot, cyl(0.004, 0.022), steel, 0, side * 0.012, z).rotation.z = Math.PI / 2;
        body.add(pivot);
        handles.push(pivot);
      }
      handles.push(edge);
      break;
    }
    case 'daggers':
      for (let hand = 0; hand < 2; hand++) {
        const dagger = new THREE.Group();
        knifeBlade(dagger, paint, [[0, -0.018], [0.06, -0.034], [0.18, 0], [0.06, 0.034], [0, 0.018]], [[0.02, -0.002], [0.12, 0], [0.02, 0.002]]);
        add(dagger, soft(0.026, 0.07, 0.016, 0.006), steel, 0, 0, 0.004);
        knifeHandle(dagger, 0.1);
        const spin = new THREE.Group();
        spin.position.z = 0.055;
        dagger.position.z = -0.055;
        spin.add(dagger);
        spins.push(spin);
      }
      break;
    default: {
      if (melee) {
        buildKnife(body, id as KnifeId, paint);
        break;
      }
      const [len, barrel, magazine, stock, scope] = GUNS[id as GunId];
      const slot = WEAPONS[id].slot;
      const pistol = slot === 'pistol';
      const long = slot === 'rifle' || slot === 'sniper';
      const front = -len + 0.1;
      const grip = polymer();
      const tip = id === 'val' ? front - 0.32 : front - barrel;

      const receiverEnd = pistol ? front : 0.1 - len * 0.52;
      if (pistol) {
        add(body, soft(0.03, 0.04, len, 0.008), dark, 0, -0.004, -len / 2 + 0.1);
        add(body, cyl(0.0085, barrel), dark, 0, 0.026, front - barrel / 2, Math.PI / 2);
      } else {
        // короткая узкая коробка, отдельное цевьё под стволом и газовая трубка над ним с зазором
        add(body, soft(0.034, 0.062, 0.1 - receiverEnd, 0.007), paint, 0, 0.007, (0.1 + receiverEnd) / 2);
        add(body, soft(0.03, 0.028, receiverEnd - front, 0.008), paint, 0, -0.008, (receiverEnd + front) / 2);
        add(body, cyl(0.0085, barrel + receiverEnd - front), dark, 0, 0.022, (receiverEnd + front - barrel) / 2, Math.PI / 2);
        if (slot !== 'shotgun') {
          add(body, cyl(0.0055, receiverEnd - front + 0.03), dark, 0, 0.044, (receiverEnd + front - 0.03) / 2, Math.PI / 2);
          add(body, box(0.014, 0.036, 0.016), dark, 0, 0.032, front - 0.02); // газовый блок
        }
        add(body, box(0.022, 0.04, 0.014), dark, 0, 0.004, front + 0.006); // кольцо цевья
      }
      if (id === 'mallard') add(body, cyl(0.0085, barrel), dark, 0, -0.004, front - barrel / 2, Math.PI / 2);
      // рукоять, спусковая скоба и крючок
      add(body, soft(0.026, 0.13, 0.048, 0.01), grip, 0, -0.095, 0.06, -0.25);
      add(body, new THREE.TorusGeometry(0.028, 0.0035, 8, 18), dark, 0, -0.055, 0.002).rotation.y = Math.PI / 2;
      add(body, soft(0.006, 0.03, 0.007), steel, 0, -0.05, 0.006, 0.3);

      if (slot !== 'shotgun') {
        mag = new THREE.Group();
        const clip = new THREE.Group();
        if (magazine) {
          const [depth, height, tilt] = magazine;
          const at = [0, -0.05 - height / 2, -0.11];
          clip.position.set(at[0], at[1], at[2]);
          clip.rotation.x = tilt;
          add(clip, soft(0.022, height, depth * 0.75, 0.006), id === 'akr' ? paint : dark);
          for (const z of [-depth * 0.22, depth * 0.22]) add(clip, box(0.025, height * 0.75, 0.005), grip, 0, 0, z * 0.75);
          add(clip, soft(0.027, 0.014, depth * 0.75 + 0.01), grip, 0, -height / 2, 0);
          mag.userData.at = at;
        } else {
          add(clip, box(0.018, 0.11, 0.036), steel, 0, -0.095, 0.06, -0.25); // спрятан в рукояти
          mag.userData.at = [0, -0.095, 0.06];
        }
        mag.add(clip);
        body.add(mag);
      }

      slide = new THREE.Group();
      if (pistol) {
        add(slide, soft(0.034, 0.034, len, 0.008), paint, 0, 0.033, -len / 2 + 0.1);
        for (let i = 0; i < 5; i++) add(slide, box(0.036, 0.024, 0.004), dark, 0, 0.035, 0.082 - i * 0.011);
        for (const x of [-0.008, 0.008]) add(slide, box(0.006, 0.012, 0.012), dark, x, 0.056, 0.075); // целик
        add(slide, box(0.005, 0.012, 0.012), dark, 0, 0.056, front + 0.02); // мушка
        add(slide, box(0.003, 0.016, 0.05), grip, -0.017, 0.037, -0.03); // окно выброса гильз
        add(body, new THREE.TorusGeometry(0.009, 0.002, 8, 16), steel, 0, 0.026, front - barrel - 0.002);
      } else {
        add(body, box(0.003, 0.022, 0.09), grip, -0.0175, 0.015, -0.05); // окно затвора
        add(body, box(0.003, 0.013, 0.06), steel, -0.0185, 0.015, -0.05); // сам затвор
        add(slide, box(0.018, 0.008, 0.01), steel, -0.024, 0.024, -0.09);
        add(slide, new THREE.SphereGeometry(0.007, 10, 8), steel, -0.034, 0.024, -0.09);
        // насечки цевья
        for (let i = 0; i < 5 && len > 0.33; i++) {
          for (const x of [-0.0155, 0.0155]) add(body, box(0.002, 0.018, 0.01), grip, x, -0.008, front + 0.035 + i * 0.024);
        }
        if (id !== 'mallard') rail(body, dark, receiverEnd + 0.01, 0.08, 0.036);
      }
      body.add(slide);

      // дульный тормоз
      if (long && id !== 'val') {
        add(body, cyl(0.013, 0.055), dark, 0, 0.022, tip + 0.028, Math.PI / 2);
        for (let i = 0; i < 3; i++) add(body, new THREE.TorusGeometry(0.013, 0.002, 6, 18), steel, 0, 0.022, tip + 0.01 + i * 0.017);
      }
      muzzle = buildFlash(id === 'val' || id === 'usp' ? 0.5 : ['shotgun', 'sniper'].includes(slot) ? 1.4 : 1);
      muzzle.position.set(0, 0.02, tip - 0.01);
      body.add(muzzle);

      if (stock) {
        // каркасный приклад: верхняя труба, нижний подкос и затыльник с просветом между ними
        add(body, cyl(0.009, 0.15), dark, 0, 0.012, 0.17, Math.PI / 2);
        add(body, soft(0.024, 0.026, 0.085), paint, 0, 0.008, 0.215);
        add(body, soft(0.018, 0.016, 0.15), paint, 0, -0.04, 0.205, 0.3);
        add(body, soft(0.028, 0.1, 0.018), grip, 0, -0.025, 0.28);
      }
      if (scope && slot === 'sniper') buildScope(body, 0.106, -0.08, 0.24);
      else if (!pistol && id !== 'mallard' && !hasReflex(id)) {
        add(body, box(0.005, 0.03, 0.01), dark, 0, 0.06, front + 0.03); // мушка
        for (const x of [-0.008, 0.008]) add(body, box(0.005, 0.02, 0.01), dark, x, 0.052, 0.06);
      }
      if (id === 'val') add(body, cyl(0.022, 0.3), dark, 0, 0.022, front - 0.17, Math.PI / 2);
      if (id === 'usp') add(body, cyl(0.013, barrel), dark, 0, 0.026, front - barrel / 2, Math.PI / 2);
      if (slot === 'shotgun') add(body, soft(0.028, 0.04, 0.16), paint, 0, -0.03, front - 0.12);

      if (item?.stattrak) screen = buildStatTrak(body, item.kills ?? 0, -0.024, 0.042, 0.03);
      if (item?.charm) {
        charm = buildCharm(item.charm);
        charm.position.set(-0.024, -0.025, -0.06);
        body.add(charm);
      }
    }
  }
  if (!melee && !skin?.starter) {
    detailGun(id as GunId, body, mag, slide, paint);
    // после всех накладок, чтобы наклейки легли поверх них
    applyStickers(body, stickers, WEAPONS[id].slot === 'pistol', slide, [mag, charm, muzzle]);
  }
  // StatTrak на ножах — у рукояти
  if (melee && item?.stattrak) {
    screen = buildStatTrak(id === 'daggers' ? spins[0].children[0] : body, item.kills ?? 0, -0.026, 0.004, 0.08);
  }
  if (melee && id !== 'daggers') {
    const pivot = new THREE.Vector3(...(PIVOTS[id as KnifeId] ?? [0, 0, 0.07]));
    const spin = new THREE.Group();
    spin.position.copy(pivot);
    body.position.sub(pivot);
    spin.add(body);
    spins.push(spin);
    body = spin;
  }
  if (id !== 'daggers') group.add(body);
  else group.add(...spins);
  return { group, handles, spins, mag, charm, slide, flash: muzzle, screen };
}

function dispose(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mesh.geometry.dispose();
    mat.map?.dispose();
    mat.dispose();
  });
}

let model: Model | null = null;
let rightArm = new THREE.Group();
let leftArm = new THREE.Group();
/** исходные положения рук */
const leftRest = new THREE.Vector3();
const rightRest = new THREE.Vector3();

viewModel.scale.setScalar(VIEW_SCALE);
const GUN_POS = new THREE.Vector3(0.16, -0.17, -0.46);
/**
 * Нож: кулак встаёт на y −0.11, z −0.42 от камеры. Кулак смещён от начала viewModel
 * на VIEW_SCALE * (−0.04, 0.03, 0.15), поэтому это смещение вычтено.
 */
const KNIFE_POS = new THREE.Vector3(0.16, -0.11 - VIEW_SCALE * 0.03, -0.42 - VIEW_SCALE * 0.15);
/** лёгкий поворот клинка вверх (x) и влево (y) */
const KNIFE_TILT = new THREE.Euler(0.08, 0.12, 0);
/** KNIFE_POS с подъёмом под конкретный нож: считается в fitKnife */
const knifeRest = KNIFE_POS.clone();
/** ниже этой доли полуэкрана нож и кисти в покое не опускаются; остаток — запас на шаг и покачивание */
const KNIFE_EDGE = 0.84;

/**
 * Поднимает нож, пока он и обе кисти не окажутся на экране целиком. Предплечья не считаются: они уходят за край.
 * Угол обзора по вертикали постоянный, поэтому результат один на любом экране.
 */
function fitKnife(parts: THREE.Object3D[]): void {
  viewModel.position.copy(KNIFE_POS);
  viewModel.rotation.copy(KNIFE_TILT);
  viewModel.updateMatrixWorld(true);
  const slope = Math.tan(THREE.MathUtils.degToRad(viewCamera.fov / 2)) * KNIFE_EDGE;
  const point = new THREE.Vector3();
  let lift = 0;
  for (const part of parts) {
    part.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.computeBoundingBox();
      const { min, max } = o.geometry.boundingBox!;
      for (let i = 0; i < 8; i++) {
        point.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld);
        lift = Math.max(lift, point.z * slope - point.y);
      }
    });
  }
  // не выше: иначе нож закроет прицел
  knifeRest.copy(KNIFE_POS).y += Math.min(lift, 0.08);
}

/** положение при прицеливании: считается под текущее оружие в buildViewModel */
const adsPos = new THREE.Vector3();
/** плавный переход в прицел, 0–1 */
let adsT = 0;
/** левая рука, когда она не нужна: под экраном */
const HIDDEN_HAND = new THREE.Vector3(-0.24, -0.5, 0.05);

/** камуфляжная ткань рукава */
function camo(base: string, spots: string[]): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 46; i++) {
    g.fillStyle = spots[i % spots.length];
    g.beginPath();
    g.ellipse((i * 37) % 64, (i * 23 + (i % 5) * 7) % 64, 3 + (i % 5) * 1.6, 2 + (i % 3) * 1.5, i, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
}

interface ArmSpec {
  /** 1 — правая рука, -1 — левая */
  hand: 1 | -1;
  /** радиус того, что обхватывают пальцы */
  radius: number;
  /** поворот кисти: локальная ось Y идёт вдоль рукояти */
  turn: THREE.Quaternion;
  /** указательный палец лежит на спуске */
  trigger?: boolean;
  /** hook — указательный палец в кольце; relaxed — свободная полусогнутая кисть */
  pose?: 'hook' | 'relaxed';
  /** куда от запястья уходит локоть (для левой руки x задаётся со своим знаком) */
  reach?: [number, number, number];
}

/** кисть в перчатке вокруг рукояти и предплечье в рукаве; начало координат — центр хвата */
function buildArm({ hand, radius, turn, trigger, pose, reach }: ArmSpec): THREE.Group {
  const side = playing ? matchSide : eco.data.side;
  const gloves = eco.equippedGloves();
  const glovePattern = eco.data.items.find((i) => i.uid === eco.data.gloves)?.pattern;
  const skinPaint = gloves
    ? patterned(gloves.colors, 3, glovePattern, gloves.style, gloves.glow) : pbr(SIDES[side].glove, 0.05, 0.85);
  // ткань и кожа не блестят как металл
  if (skinPaint instanceof THREE.MeshPhysicalMaterial) skinPaint.clearcoat = 0;
  skinPaint.metalness = gloves?.style === 'gold' ? 0.55 : 0.1;
  skinPaint.roughness = gloves?.style === 'gold' ? 0.35 : 0.75;
  // пальцы и манжета берут тот же узор, что и ладонь
  const leather = gloves ? skinPaint : pbr('#15151a', 0.05, 0.8);
  if (gloves && skinPaint.map) {
    skinPaint.emissive.set(0xffffff);
    skinPaint.emissiveMap = skinPaint.map;
    skinPaint.emissiveIntensity = 0.18;
  }
  const guard = pbr(0x1b1d22, 0.65, 0.26); // карбоновые накладки
  const accent = pbr(gloves?.glow ?? SIDES[side].color, 0.5, 0.35);

  const agent = eco.equippedAgent(side);
  const sleeve = agent !== DEFAULT_AGENTS[side] ? camo(agent.colors[0], [agent.colors[1], '#1d1f24'])
    : side === 'CT' ? camo('#1e2a47', ['#101a30', '#324269', '#0b1020'])
      : camo('#c9782f', ['#e0a55a', '#a4561f', '#d9b987']);

  const arm = new THREE.Group();
  const fist = new THREE.Group();
  fist.quaternion.copy(turn);
  arm.add(fist);

  /** точка на окружности вокруг рукояти: 0° — ладонь, 90° — спереди, 180° — противоположный бок */
  const around = (deg: number, r: number, y: number) => {
    const a = (deg * Math.PI) / 180;
    return new THREE.Vector3(hand * Math.cos(a) * r, y, -Math.sin(a) * r);
  };

  // ладонь
  add(fist, soft(0.028, 0.084, 0.058, 0.012), skinPaint, hand * (radius + 0.012), -0.002, 0.004);
  add(fist, soft(0.006, 0.05, 0.036), guard, hand * (radius + 0.028), 0.002, 0.006);
  add(fist, box(0.004, 0.006, 0.04), accent, hand * (radius + 0.032), 0.012, 0.006);

  // четыре пальца по три фаланги
  for (let i = 0; i < 4; i++) {
    const y = 0.029 - i * 0.019;
    const thick = i === 3 ? 0.0078 : 0.009;
    const r = radius + thick * 0.8;
    // расслабленная кисть: пальцы вплотную друг к другу
    const ry = 0.026 - i * 0.0165;
    const hooked = pose === 'hook' && i === 0;
    const points = hooked
      ? [around(20, r + 0.003, y), new THREE.Vector3(hand * 0.028, 0.04, 0.008),
        new THREE.Vector3(hand * 0.008, 0.048, 0.029), new THREE.Vector3(-hand * 0.012, 0.047, 0.028)]
      : pose === 'relaxed'
        ? [around(20, r + 0.002, ry), around(58, r + 0.002, ry), around(92, r + 0.001, ry), around(125, r - 0.003, ry)]
        : trigger && i === 0
      ? [around(20, r + 0.004, y), around(68, r + 0.01, y + 0.012), new THREE.Vector3(hand * 0.012, y + 0.018, -0.046),
        new THREE.Vector3(-hand * 0.004, y + 0.018, -0.05)]
      : [around(20, r + 0.003, y), around(80, r, y), around(145, r, y), around(205, r - 0.002, y)];
    for (let k = 0; k < 3; k++) limb(fist, k === 2 ? leather : skinPaint, points[k], points[k + 1], thick - k * 0.0008);
    // накладка на костяшке и на средней фаланге
    const knuckle = around(42, radius + thick * 2, y);
    add(fist, soft(0.012, 0.015, 0.016), guard, knuckle.x, knuckle.y, knuckle.z).rotation.y = hand * 0.75;
  }

  // большой палец обхватывает рукоять с другой стороны
  const low = pose === 'hook' ? 0.03 : 0;
  const base = new THREE.Vector3(hand * (radius + 0.008), 0.022 - low, 0.028);
  const bend = new THREE.Vector3(hand * 0.006, 0.043 - low, radius + 0.012);
  const end = new THREE.Vector3(-hand * (radius + 0.004), 0.045 - low, 0.006);
  if (pose === 'relaxed') {
    // большой палец лежит вдоль указательного
    bend.set(hand * (radius + 0.008), 0.037, 0.004);
    end.set(hand * radius * 0.7, 0.04, -radius * 0.7);
  }
  limb(fist, skinPaint, base, bend, 0.012);
  limb(fist, leather, bend, end, 0.0095);

  // запястье, ремешок и предплечье: локоть всегда уходит вниз, назад и в свою сторону
  const wrist = new THREE.Vector3(hand * (radius + 0.012), -0.034, 0.03).applyQuaternion(turn);
  const elbow = wrist.clone().add(reach ? new THREE.Vector3(...reach) : new THREE.Vector3(hand * 0.11, -0.22, 0.14));
  // предплечье уходит далеко за нижний край экрана
  const FOREARM = 0.55;
  elbow.sub(wrist).normalize().multiplyScalar(FOREARM).add(wrist);
  // манжета и ремешок остаются у запястья
  const at = (k: number) => wrist.clone().lerp(elbow, k >= 0.6 ? k : (k * 0.27) / FOREARM);
  limb(arm, skinPaint, new THREE.Vector3(hand * (radius + 0.012), -0.012, 0.012).applyQuaternion(turn), at(0.08), 0.029);
  limb(arm, leather, at(0.07), at(0.17), 0.033, 0.035);
  limb(arm, accent, at(0.105), at(0.125), 0.0355, 0.036);
  const buckle = at(0.115);
  add(arm, soft(0.018, 0.012, 0.022), brightSteel(), buckle.x - hand * 0.028, buckle.y + 0.024, buckle.z);
  limb(arm, sleeve, at(0.16), at(1), 0.034, 0.048);
  limb(arm, sleeve, at(0.17), at(0.25), 0.041, 0.043); // манжета
  limb(arm, sleeve, at(0.62), at(0.68), 0.04, 0.041); // складка
  return arm;
}

const turnX = (angle: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
/** вдоль клинка: рукоять лежит по оси Z */
const ALONG_Z = turnX(-Math.PI / 2);
/** поддерживающая рука: вдоль ствола, ладонью снизу */
const UNDER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2).multiply(ALONG_Z);

/** blade — куда смотрит клинок, spine — куда смотрит обух (оси камеры), grip — точка хвата на рукояти */
interface KnifeHold { blade: [number, number, number]; spine: [number, number, number]; grip: number; reverse?: boolean }
const KNIFE_HOLD: Partial<Record<KnifeId, KnifeHold>> = {
  kunai: { blade: [-0.57, 0.22, -0.79], spine: [0.15, 1, 0.15], grip: 0.07 },
  karambit: { blade: [-0.5, -0.72, -0.45], spine: [0.8, -0.5, 0.1], grip: 0.118, reverse: true },
  butterfly: { blade: [-0.5, 0.22, -0.84], spine: [0.1, 1, 0.2], grip: 0.13 },
  m9: { blade: [-0.52, 0.34, -0.78], spine: [0.35, 0.9, 0.15], grip: 0.08 },
  sting: { blade: [-0.62, 0.72, -0.32], spine: [0.7, 0.62, 0.3], grip: 0.065 },
};

function aim(target: THREE.Object3D, { blade, spine }: KnifeHold): void {
  const z = new THREE.Vector3(...blade).normalize().negate();
  const y = new THREE.Vector3(...spine).addScaledVector(z, -new THREE.Vector3(...spine).dot(z)).normalize();
  target.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
}

/** расширяет плоские детали по ширине, не искажая стволы и прочие тела вращения */
const THICK = 1.35;
function thicken(root: THREE.Object3D): void {
  const done = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    if (o === root) return;
    o.position.x *= THICK;
    if (!(o instanceof THREE.Mesh) || done.has(o.geometry)) return;
    const flat = o.geometry instanceof THREE.BoxGeometry || o.geometry instanceof THREE.ExtrudeGeometry
      || o.geometry instanceof RoundedBoxGeometry;
    if (!flat || o.rotation.y || o.rotation.z) return;
    done.add(o.geometry);
    o.geometry.scale(THICK, 1, 1);
  });
}

function buildViewModel(): void {
  dispose(viewModel);
  viewModel.clear();
  const id = player.weapon;
  const w = WEAPONS[id];
  if (nade) {
    const group = buildGrenade(nade);
    model = { group, handles: [], spins: [], mag: null, charm: null, slide: null, flash: null, screen: null };
    rightArm = buildArm({ hand: 1, radius: 0.04, turn: turnX(-0.15) });
    leftArm = buildArm({ hand: -1, radius: 0.012, turn: turnX(-0.4) });
    rightRest.set(0, -0.012, 0);
    leftRest.copy(HIDDEN_HAND);
    rightArm.position.copy(rightRest);
    leftArm.position.copy(leftRest);
    const held = new THREE.Group();
    held.position.set(-0.04, 0.04, 0.15);
    held.add(group, rightArm, leftArm);
    viewModel.add(held);
    return;
  }
  adsT = 0;
  model = buildWeapon(id, eco.equippedItem(id)?.stickers);

  if (id === 'daggers') {
    // каждый кинжал в своей руке
    model.spins.forEach((spin, hand) => {
      const holder = new THREE.Group();
      holder.position.set(hand ? -0.58 : -0.04, 0.03, 0.12);
      spin.rotation.order = 'YXZ';
      const tilt = new THREE.Group();
      tilt.rotation.set(0.25, hand ? -0.35 : 0.45, 0);
      tilt.add(spin);
      const arm = buildArm({ hand: hand ? -1 : 1, radius: 0.017, turn: tilt.quaternion.clone().multiply(ALONG_Z) });
      arm.position.set(0, 0, 0.055).applyQuaternion(tilt.quaternion);
      if (hand) leftArm = arm;
      else rightArm = arm;
      holder.add(tilt, arm);
      viewModel.add(holder);
    });
    rightRest.copy(rightArm.position);
    leftRest.copy(leftArm.position);
    // первый ребёнок руки — кисть
    fitKnife([...model.spins, rightArm.children[0], leftArm.children[0]]);
    return;
  }

  if (w.melee) {
    const hold = KNIFE_HOLD[id as KnifeId];
    if (hold) aim(model.group, hold);
    else model.group.rotation.set(0.15, 0.75, -0.2);
    model.group.scale.setScalar(1.2);
    rightArm = buildArm({
      hand: 1, radius: 0.021, pose: id === 'karambit' ? 'hook' : undefined,
      turn: model.group.quaternion.clone().multiply(hold?.reverse ? turnX(Math.PI / 2) : ALONG_Z),
    });
    rightRest.set(0, -0.005, hold?.grip ?? 0.08).multiplyScalar(1.2).applyQuaternion(model.group.quaternion);
  } else {
    thicken(model.group);
    rightArm = buildArm({ hand: 1, radius: 0.025, turn: turnX(-0.25), trigger: true });
    rightRest.set(0, -0.09, 0.062);
  }
  const pistol = w.slot === 'pistol';
  leftArm = w.melee
    ? buildArm({ hand: -1, radius: 0.019, turn: turnX(-0.9), pose: 'relaxed' })
    // пистолет: левая ладонь снизу обнимает пальцы правой
    : pistol ? buildArm({ hand: -1, radius: 0.039, turn: turnX(-0.35), reach: [-0.16, -0.2, 0.13] })
      // цевьё: ладонь под стволом, локоть согнут и уведён влево
      : buildArm({ hand: -1, radius: 0.035, turn: UNDER, reach: [-0.2, -0.17, 0.15] });
  // общий узел: правый кулак встаёт чуть левее и выше GUN_POS, анимации внутри не смещаются
  const rig = new THREE.Group();
  rig.position.set(-0.04, 0.03, 0.15).sub(rightRest);
  // свободная рука с ножом: около (-0.18, -0.17, -0.40) от камеры
  if (w.melee) leftRest.set(-0.56, 0.03, 0.08).sub(rig.position);
  else if (pistol) leftRest.copy(rightRest).add(new THREE.Vector3(-0.003, -0.017, -0.002));
  else leftRest.set(0, -0.006, Math.max(-0.22, 0.17 - (GUNS[id as GunId]?.[0] ?? 0.5)));
  if (!w.melee && hasReflex(id)) {
    adsPos.set(-VIEW_SCALE * rig.position.x, -VIEW_SCALE * (rig.position.y + SIGHT_Y), -0.34);
  } else adsPos.set(0.13, -0.155, -0.43);
  rightArm.position.copy(rightRest);
  leftArm.position.copy(leftRest);
  rig.add(model.group, rightArm, leftArm);
  viewModel.add(rig);
  if (w.melee) fitKnife([model.group, rightArm.children[0], leftArm.children[0]]);
}

// ---------- оперативники ----------
const opGeos = new Map<string, THREE.BufferGeometry>();
const opMats = new Map<string, THREE.MeshStandardMaterial>();
const opGeo = (key: string, make: () => THREE.BufferGeometry) =>
  opGeos.get(key) ?? opGeos.set(key, make()).get(key)!;
const opMat = (color: string, metalness = 0.15, roughness = 0.65) =>
  opMats.get(color) ?? opMats.set(color, pbr(color, metalness, roughness)).get(color)!;

/** капсула между двумя точками */
function opLimb(parent: THREE.Object3D, mat: THREE.Material, a: number[], b: number[], r: number): THREE.Mesh {
  const from = new THREE.Vector3(...a);
  const dir = new THREE.Vector3(...b).sub(from);
  const len = dir.length();
  const mesh = add(parent, opGeo(`c${r}/${len.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, len, 4, 10)), mat);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}
const opBall = (parent: THREE.Object3D, mat: THREE.Material, r: number, x: number, y: number, z: number, arc = Math.PI) =>
  add(parent, opGeo(`s${r}/${arc}`, () => new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, arc)), mat, x, y, z);
const opBox = (parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
  add(parent, opGeo(`b${w}/${h}/${d}`, () => soft(w, h, d)), mat, x, y, z);

/** сужающийся отрезок между двумя точками: штанина, рукав */
function opSeg(parent: THREE.Object3D, mat: THREE.Material, a: number[], b: number[], r: number, endR: number): THREE.Mesh {
  const from = new THREE.Vector3(...a);
  const dir = new THREE.Vector3(...b).sub(from);
  const len = dir.length();
  const mesh = add(parent, opGeo(`t${r}/${endR}/${len.toFixed(3)}`, () => new THREE.CylinderGeometry(endR, r, len, 10)), mat);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

interface Uniform { jacket: string; pants: string; vest: string; pouch: string; head: string }
const UNIFORMS: Record<Side, Uniform> = {
  CT: { jacket: '#1e2d42', pants: '#1e2d42', vest: '#181c22', pouch: '#232831', head: '#181c22' },
  T: { jacket: '#2c2a29', pants: '#4a4637', vest: '#7a3b1e', pouch: '#5c2f1a', head: '#6f6750' },
};

/** заменяет кубическую фигуру из bots.ts на бойца в тактической форме; ноги и hand остаются для анимации */
function restyle(root: THREE.Group, side: Side, look?: Skin, glove?: THREE.Material): void {
  const meshes = root.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  const legs = meshes.filter((m) => m.children.length === 1);
  if (legs.length !== 2) return;
  meshes.filter((m) => !legs.includes(m)).forEach((m) => root.remove(m));
  // купленный агент сохраняет свои цвета, остальные носят форму стороны
  const u: Uniform = look
    ? { ...UNIFORMS[side], jacket: look.colors[0], pants: look.colors[1] } : UNIFORMS[side];
  const cloth = (color: string) => opMat(color, 0.02, 0.92);
  const jacket = cloth(u.jacket);
  const pants = cloth(u.pants);
  const vest = cloth(u.vest);
  const pouch = cloth(u.pouch);
  const headgear = cloth(u.head);
  const black = cloth('#121316');
  const skin = cloth('#b98460');
  const lens = opMat('#0b0e12', 0.8, 0.15);
  const hands = glove ?? black;

  for (const leg of legs) {
    leg.geometry = opGeo('thigh', () => new THREE.CylinderGeometry(0.1, 0.08, 0.46, 10).translate(0, -0.2, 0));
    leg.material = pants;
    leg.clear();
    opSeg(leg, pants, [0, -0.41, 0], [0, -0.72, -0.01], 0.08, 0.067);
    opBox(leg, black, 0.13, 0.13, 0.06, 0, -0.43, 0.075); // наколенник
    opBox(leg, pouch, 0.05, 0.14, 0.12, Math.sign(leg.position.x) * 0.1, -0.22, 0); // набедренный подсумок
    opSeg(leg, black, [0, -0.68, -0.008], [0, -0.85, 0], 0.08, 0.076); // берцы
    opBox(leg, black, 0.15, 0.09, 0.27, 0, -0.865, 0.05);
  }

  // таз, ремень, торс с широкими плечами
  opBox(root, pants, 0.33, 0.16, 0.21, 0, 0.93, 0);
  opBox(root, black, 0.35, 0.05, 0.23, 0, 1.0, 0);
  opBox(root, jacket, 0.33, 0.24, 0.2, 0, 1.12, 0);
  opBox(root, jacket, 0.43, 0.28, 0.23, 0, 1.34, 0);
  // бронежилет или разгрузка, подсумки, лямки, рюкзак
  opBox(root, vest, 0.34, 0.33, 0.28, 0, 1.25, 0);
  for (const x of [-0.105, 0, 0.105]) {
    opBox(root, pouch, 0.085, 0.13, 0.055, x, 1.16, 0.16);
    opBox(root, black, 0.087, 0.022, 0.06, x, 1.215, 0.16);
  }
  opBox(root, pouch, 0.17, 0.08, 0.03, 0, 1.34, 0.15);
  opBox(root, black, 0.26, 0.28, 0.1, 0, 1.28, -0.18);

  // руки держат оружие: правая на рукояти, левая на цевье
  for (const x of [-1, 1]) {
    opBox(root, vest, 0.07, 0.17, 0.25, x * 0.125, 1.43, 0); // лямка
    const shoulder = [x * 0.25, 1.43, 0];
    const elbow = x < 0 ? [-0.23, 1.14, 0.08] : [0.32, 1.17, 0.2];
    const wrist = x < 0 ? [0.04, 1.08, 0.29] : [0.17, 1.09, 0.46];
    opSeg(root, jacket, shoulder, elbow, 0.072, 0.057);
    opSeg(root, jacket, elbow, wrist, 0.058, 0.042);
    if (x < 0) opBox(root, hands, 0.08, 0.09, 0.08, 0.09, 1.075, 0.32);
    else opBox(root, hands, 0.085, 0.065, 0.09, 0.13, 1.11, 0.49);
  }

  const head: THREE.Mesh[] = [
    opSeg(root, side === 'CT' ? black : headgear, [0, 1.47, 0], [0, 1.62, 0], 0.085, 0.07),
    add(root, opGeo('face', () => soft(0.21, 0.24, 0.22, 0.08)), side === 'CT' ? black : skin, 0, 1.69, 0),
    opBox(root, skin, 0.16, 0.05, 0.02, 0, 1.715, 0.108), // прорезь для глаз
    opBox(root, lens, 0.082, 0.042, 0.025, -0.046, 1.718, 0.121),
    opBox(root, lens, 0.082, 0.042, 0.025, 0.046, 1.718, 0.121),
    opBox(root, black, 0.225, 0.014, 0.225, 0, 1.728, 0.003),
  ];
  if (side === 'CT') {
    const dome = opBall(root, headgear, 0.145, 0, 1.735, -0.005, Math.PI * 0.5);
    dome.scale.set(1, 0.92, 1.06);
    head.push(dome, opBox(root, headgear, 0.285, 0.035, 0.29, 0, 1.745, -0.01));
    for (const x of [-0.132, 0.132]) head.push(opBox(root, black, 0.035, 0.1, 0.09, x, 1.69, -0.01));
  } else {
    // маска и арафатка
    head.push(
      opBox(root, headgear, 0.228, 0.1, 0.238, 0, 1.635, 0.003),
      opBox(root, headgear, 0.228, 0.07, 0.238, 0, 1.787, -0.004),
      opBox(root, black, 0.23, 0.014, 0.24, 0, 1.766, -0.003),
    );
    opBox(root, headgear, 0.17, 0.12, 0.04, 0, 1.47, 0.125).rotation.x = -0.2;
  }
  head.forEach((m) => (m.userData.head = true));
}

/** оружие в руках бота вместо брусков; bots.ts меняет его сам, поэтому проверяем каждый кадр */
function armBot(bot: Bot): void {
  const hand = bot.mesh.children.find((o) => o instanceof THREE.Group);
  const old = hand?.children[0];
  if (!hand || !old || old.userData.op || WEAPONS[bot.weapon].melee) return;
  const slot = WEAPONS[bot.weapon].slot;
  const long = slot === 'rifle' || slot === 'sniper' || slot === 'shotgun';
  const gun = new THREE.Group();
  gun.userData.op = true;
  const metal = opMat('#2b2e36', 0.75, 0.35);
  const furniture = opMat(bot.weapon === 'akr' ? '#8a4b22' : '#1d1f25', 0.2, 0.55);
  const len = slot === 'sniper' ? 0.62 : long ? 0.46 : 0.24;
  opBox(gun, metal, 0.06, 0.085, len * 0.65, 0, 0.02, 0.02);
  opLimb(gun, metal, [0, 0.035, len * 0.3], [0, 0.035, len * 0.85], 0.016);
  opLimb(gun, metal, [0, 0.035, len * 0.85], [0, 0.035, len * 0.95], 0.027);
  opBox(gun, furniture, 0.045, 0.11, 0.055, 0, -0.06, -0.02).rotation.x = 0.25;
  opBox(gun, metal, 0.022, 0.018, len * 0.5, 0, 0.072, 0.02);
  if (long) {
    opBox(gun, furniture, 0.07, 0.07, len * 0.28, 0, 0.01, len * 0.42);
    opBox(gun, furniture, 0.045, 0.16, 0.07, 0, -0.09, 0.12).rotation.x = -0.3;
    opBox(gun, furniture, 0.055, 0.1, 0.17, 0, -0.005, -len * 0.38);
  }
  if (slot === 'sniper') {
    opLimb(gun, metal, [0, 0.12, -0.07], [0, 0.12, 0.14], 0.031);
    opBall(gun, opMat('#38bdf8', 0.9, 0.08), 0.027, 0, 0.12, 0.17);
  }
  gun.traverse((o) => (o.userData.bot = bot));
  hand.clear();
  hand.add(gun);
}

// ---------- агент в лобби ----------
const HERO_Z = 24;
const hero = new THREE.Group();
hero.position.set(0, 0, HERO_Z);
scene.add(hero);
let heroYaw = -0.25;
/** модели в руках и на поясе: освобождаются при пересборке */
let heroProps: THREE.Group[] = [];

const HERO_GUNS: Record<Side, GunId[]> = {
  T: ['awm', 'akr', 'akr12', 'val', 'fnfal', 'mac10', 'mallard', 'm4', 'm4a1', 'm16', 'famas', 'm40', 'mp7', 'mp5', 'sm1014',
    'deagle', 'tec9', 'g22', 'usp', 'fiveseven', 'p350', 'ump45', 'fabm', 'spas', 'm60', 'm110'],
  CT: ['awm', 'm4', 'm4a1', 'm16', 'famas', 'm40', 'mp7', 'mp5', 'sm1014', 'mac10', 'mallard', 'akr', 'akr12', 'val', 'fnfal',
    'deagle', 'usp', 'fiveseven', 'g22', 'tec9', 'p350', 'ump45', 'fabm', 'spas', 'm60', 'm110'],
};

/** скин на ствол: ствол в руках, нож на поясе; скин только на нож: нож в руках */
function buildHero(): void {
  heroProps.forEach(dispose); // материалы самой фигуры общие, их не трогаем
  hero.clear();
  const side = eco.data.side;
  const rig = buildAgent(eco.equippedAgent(), undefined, eco.equippedGloves()?.colors);
  const worn = eco.equippedGloves();
  let heroGlove: THREE.Material | undefined;
  if (worn) {
    const key = `glove/${worn.id}`;
    if (!opMats.has(key)) opMats.set(key, patterned(worn.colors, 2, undefined, worn.style, worn.glow));
    heroGlove = opMats.get(key);
  }
  const look = eco.equippedAgent();
  restyle(rig.group, side, look === DEFAULT_AGENTS[side] ? undefined : look, heroGlove);
  const knifeId = eco.data.knife;
  const knife = buildWeapon(knifeId);
  const skinned = HERO_GUNS[side].find((g) => eco.equippedSkin(g));

  if (!skinned && eco.equippedSkin(knifeId)) {
    if (knifeId === 'daggers') {
      knife.spins.forEach((spin, i) => {
        spin.position.set((i ? -0.2 : 0.2) - 0.12, -0.02, 0.04);
        spin.rotation.set(-0.2, Math.PI, 0, 'YXZ');
        spin.scale.setScalar(1.3);
        rig.hand.add(spin);
      });
      heroProps = [...knife.spins];
    } else {
      knife.group.position.set(0.08, -0.03, 0.04);
      knife.group.rotation.set(-0.5, Math.PI, 0, 'YXZ');
      knife.group.scale.setScalar(1.4);
      rig.hand.add(knife.group);
      heroProps = [knife.group];
    }
  } else {
    const id: GunId = skinned ?? (side === 'T' ? 'akr' : 'm4');
    const gun = buildWeapon(id, eco.equippedItem(id)?.stickers).group;
    gun.rotation.set(-0.18, Math.PI / 2, 0, 'YXZ');
    gun.scale.setScalar(1.15);
    rig.hand.add(gun);
    // нож на поясе клинком вниз; у парных кинжалов по одному с каждой стороны
    const belt = knifeId === 'daggers' ? knife.spins : [knife.group];
    belt.forEach((part, i) => {
      part.position.set(i ? -0.29 : 0.29, 0.94, 0.02);
      part.rotation.set(-Math.PI / 2, 0, 0);
      rig.group.add(part);
    });
    heroProps = [gun, ...belt];
  }
  hero.add(rig.group);
}
buildHero();
eco.onChange(buildHero);

let heroTouch: { id: number; x: number } | null = null;
const heroZone = $('hero-zone');
heroZone.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  heroTouch = { id: t.identifier, x: t.clientX };
}, { passive: true });
heroZone.addEventListener('touchmove', (e) => {
  for (const t of Array.from(e.changedTouches)) {
    if (!heroTouch || t.identifier !== heroTouch.id) continue;
    heroYaw += (t.clientX - heroTouch.x) * 0.012;
    heroTouch.x = t.clientX;
  }
}, { passive: true });

// ---------- смена оружия ----------
const knifeButton = $('btn-knife');

function setWeapon(id: WeaponId): void {
  nade = null;
  throwTime = -1;
  player.weapon = id;
  reloading = 0;
  cooldown = 0.3;
  aiming = false;
  drawTime = 0;
  attackTime = 9;
  inspectTime = -1;
  recoil = 0;
  flash = 0;
  knifeButton.textContent = WEAPONS[id].melee ? 'Оружие' : 'Нож';
  buildViewModel();
}

// ---------- матч и раунды ----------
const actors = (): Actor[] => [player, ...bots];
const enemyOf = (t: Team): Team => (t === 'ally' ? 'enemy' : 'ally');
const teamAlive = (t: Team) => actors().some((a) => a.team === t && a.alive);

function armsWeapon(a: Actor): WeaponId {
  const id = ARMS_ORDER[Math.min(ARMS_ORDER.length - 1, Math.floor(a.kills / KILLS_PER_LEVEL))];
  return a === player && WEAPONS[id].melee ? eco.data.knife : id;
}

function spawn(a: Actor): void {
  const bot = a === player ? null : (a as Bot);
  const at = spawnFor(map, bot ? bot.side : matchSide, bot ? bot.index : 2);
  if (mode === 'arms') a.weapon = armsWeapon(a);
  if (bot) { stunned.delete(bot); bot.spawn(at); return; }
  restock(player.alive);
  standUp();
  eyeHeight = EYE_STAND;
  player.pos.copy(at);
  player.hp = 100;
  player.alive = true;
  yaw = lastYaw = matchSide === 'T' ? 0 : Math.PI;
  pitch = lastPitch = 0;
  pending.yaw = pending.pitch = 0;
  vy = 0;
  jumping = false;
  jumpLag = landDip = 0;
  for (const w of Object.values(WEAPONS)) ammo[w.id] = { ammo: w.mag, reserve: w.reserve };
  setWeapon(player.weapon);
}

const startPistol = (): WeaponId => (matchSide === 'T' ? 'g22' : 'usp');

function showObjective(): string {
  const task = mode === 'duel' ? 'уничтожьте противников'
    : bombMode() ? SIDES[matchSide].bombTask
      : mode === 'arms' ? 'пройдите всё оружие первым' : `наберите ${TDM_TARGET} убийств`;
  const rank = RANKED_MODES.includes(mode) ? ` · FACEIT ${eco.rank().level} lvl` : '';
  $('objective').textContent = `${matchSide}: ${task}${rank}`;
  return task;
}

function startMatch(m: GameMode, side: Side): void {
  unlockAudio();
  mode = m;
  matchSide = side;
  const def = MODES.find((d) => d.id === m)!;
  bots.forEach((b) => scene.remove(b.mesh));
  bots = [];
  const addBot = (team: Team, index: number) => {
    const botSide = team === 'ally' ? side : otherSide(side);
    const bot = new Bot(team, index, botSide);
    bot.mesh.traverse((o) => (o.castShadow = true));
    bot.weapon = botWeapon(botSide, m);
    restyle(bot.mesh, botSide);
    bot.mesh.traverse((o) => (o.userData.bot = bot));
    bots.push(bot);
    scene.add(bot.mesh);
  };
  for (let i = 0; i < def.allies - 1; i++) addBot('ally', allySlot(i));
  for (let i = 0; i < def.enemies; i++) addBot('enemy', i);

  score.ally = score.enemy = 0;
  player.kills = 0;
  matchDeaths = 0;
  primary = roundMode() ? startPistol() : side === 'T' ? 'akr' : 'm4';
  player.weapon = primary;
  player.alive = true;
  // выбранная сторона остаётся на весь матч
  setArenaMode(m); // attackingTeam пересоберёт карту уже в нужном размере
  attackers = attackingTeam(side);
  round = 0;
  money = 800;
  for (const g of BUY_GRENADES) nades[g] = 0;
  time = 600;
  freeze = roundOver = 0;
  bomb.visible = false;
  planted = null;
  releaseAll();
  clearGrenades();
  playing = true;
  extras.start();
  ui.showMatch();
  hero.visible = false;
  $('btn-buy').hidden = mode === 'arms';
  knifeButton.hidden = mode === 'arms';
  $('buy-menu').hidden = true;
  $('btn-use').hidden = true;
  if (roundMode()) startRound();
  else {
    actors().forEach(spawn);
    ui.notice(`${SIDES[side].name}: ${showObjective()}`, 3500);
  }
}

function startRound(): void {
  clearGrenades();
  round++;
  extras.round();
  // новый закуп у каждого бота; в первом раунде только пистолеты
  for (const bot of bots) bot.weapon = botWeapon(bot.side, mode, round === 1);
  if (!player.alive) primary = startPistol();
  player.weapon = primary;
  freeze = 7;
  roundOver = 0;
  time = mode === 'duel' ? 90 : 130; // карты стали больше
  planted = null;
  bomb.visible = false;
  worker = null;
  progress = 0;
  targetSite = map.sites[Math.floor(Math.random() * 2)];
  actors().forEach(spawn);
  $('btn-buy').hidden = false;
  ui.notice(`Раунд ${round}: ${showObjective()}`, 4000);
}

function endRound(winner: Team, reason: string): void {
  if (roundOver > 0) return;
  score[winner]++;
  money = Math.min(16000, money + (winner === 'ally' ? 3000 : 1900));
  roundOver = 4;
  ui.notice(`${reason}. ${winner === 'ally' ? 'Раунд за вами' : 'Раунд за противником'}`, 3800);
}

function finish(won: boolean): void {
  playing = false;
  releaseAll();
  for (let i = 0; i < matchDeaths; i++) eco.recordDeath();
  const before = eco.rank().elo;
  eco.recordMatch(player.kills, won); // ELO начисляется внутри
  const { elo, level } = eco.rank();
  const change = elo - before;
  const rank = RANKED_MODES.includes(mode) ? ` FACEIT ${level} lvl · ${elo} ELO (${change >= 0 ? '+' : ''}${change}).` : '';
  extras.end(won, actors().map((a) => ({ actor: a, name: a === player ? $('nickname').textContent ?? '' : (a as Bot).name })));
  ui.showResult(won ? 'Победа' : 'Поражение', `Счёт ${score.ally}:${score.enemy}, ваших убийств: ${player.kills}.${rank} Заберите награду в лобби.`);
}

// ---------- переключатели тестера из меню разработчика ----------
// Большинство из них dev.ts подключает сам; здесь только то, чему нужен доступ к состоянию main.ts.
let devOn: Record<string, boolean> = {};
let devRead = -1000;
function dev(id: string): boolean {
  const now = performance.now();
  if (now - devRead > 250) {
    devRead = now;
    try {
      const saved = JSON.parse(localStorage.getItem('standvibe-tester') ?? '{}');
      devOn = saved?.tester === true && saved.on ? saved.on : {};
    } catch {
      devOn = {};
    }
  }
  return devOn[id] === true;
}

// ---------- хит-маркер ----------
let hitFade: Animation | undefined;
function showHitMarker(headshot: boolean): void {
  let el = document.getElementById('sv-hitmarker');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sv-hitmarker';
    $('hud').appendChild(el);
  }
  el.style.cssText = 'position:fixed;left:50%;top:50%;width:36px;height:36px;' +
    'transform:translate(-50%,-50%);pointer-events:none;z-index:15;opacity:0';
  el.innerHTML = `<svg viewBox="0 0 36 36" width="36" height="36" fill="none" ` +
    `stroke="${headshot ? '#ff3b30' : '#fff'}" stroke-width="3" stroke-linecap="round">` +
    '<path d="M5 5l8 8M31 5l-8 8M5 31l8-8M31 31l-8-8"/></svg>';
  hitFade?.cancel();
  hitFade = el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], 250);
}

function damage(
  attacker: Actor, victim: Actor, amount: number, flags: KillEvent['flags'] = {}, byGrenade = false,
): void {
  if (!playing || !victim.alive || freeze > 0 || roundOver > 0) return;
  // God Mode: закрывает и урон от своих гранат, который идёт мимо world.damage
  if (victim === player && dev('god')) return;
  // бот замечает приседание с задержкой: пулю, пришедшую уже в укрытие, не засчитываем
  if (victim === player && attacker !== player && isCrouching && !byGrenade
    && !botMap.lineOfSight(attacker.pos.clone().setY(attacker.pos.y + BOT_AIM), player.pos.clone().setY(player.pos.y + BOT_AIM))) return;
  victim.hp -= amount;
  if (attacker === player && victim !== player) extras.hit(victim.pos, amount, !!flags.headshot);
  if (victim === player && attacker !== player) extras.hurt(attacker.pos, player.pos, yaw);
  if (attacker === player && victim !== player) showHitMarker(!!flags.headshot);
  if (victim === player) ui.damageFlash();
  if (victim.hp > 0) return;

  victim.alive = false;
  victim.respawn = victim === player ? 0.8 : 1;
  if (victim !== player) (victim as Bot).mesh.visible = false;
  else { releaseAll(); throwTime = -1; ui.notice('Вы убиты'); }
  attacker.kills++;
  extras.kill(attacker, victim, player, !!flags.headshot, !teamAlive(victim.team));
  const nameOf = (a: Actor) => (a === player ? $('nickname').textContent ?? '' : (a as Bot).name);
  ui.killFeed({
    killer: nameOf(attacker), victim: nameOf(victim), killerTeam: attacker.team, victimTeam: victim.team,
    weapon: attacker.weapon, flags,
  });
  if (victim === player) matchDeaths++;
  if (attacker === player) {
    // гранатой не накручивается счётчик оружия и StatTrak
    if (!byGrenade) {
      eco.recordKill(player.weapon);
      const item = eco.equippedItem(player.weapon);
      if (model?.screen && item?.stattrak) drawScreen(model.screen, item.kills ?? 0);
    }
    money = Math.min(16000, money + 300);
    ui.notice('Противник уничтожен', 900);
  }

  if (mode === 'tdm') {
    score[attacker.team]++;
    if (score[attacker.team] >= TDM_TARGET) finish(attacker.team === 'ally');
  } else if (mode === 'arms') {
    if (attacker.kills >= ARMS_ORDER.length * KILLS_PER_LEVEL) { finish(attacker.team === 'ally'); return; }
    const next = armsWeapon(attacker);
    if (next !== attacker.weapon) {
      if (attacker === player) setWeapon(next);
      else attacker.weapon = next;
    }
  }
}

const smokes: { pos: THREE.Vector3; age: number }[] = [];
const sight = new THREE.Line3();
const closest = new THREE.Vector3();
/** проходит ли отрезок взгляда сквозь облако */
function smoked(a: THREE.Vector3, b: THREE.Vector3): boolean {
  sight.set(a, b);
  return smokes.some((s) => s.age > 0.5 && s.age < SMOKE_TIME - 0.8
    && sight.closestPointToPoint(s.pos, true, closest).distanceTo(s.pos) < GRENADES.smoke.radius * 0.8);
}
/** точка прицеливания по сидящему игроку опускается вместе с хитбоксом; остальные точки не меняются */
function lowered(p: THREE.Vector3): THREE.Vector3 {
  const isPlayer = isCrouching && p.x === player.pos.x && p.z === player.pos.z
    && Math.abs(p.y - player.pos.y - BOT_AIM) < 0.01;
  return isPlayer ? p.clone().setY(player.pos.y + CROUCH_HITBOX) : p;
}
/** та же карта (все свойства читаются из оригинала), но с учётом дыма и приседа */
const botMap: typeof map = Object.create(map, {
  lineOfSight: {
    value: (a: THREE.Vector3, b: THREE.Vector3) => {
      const from = lowered(a);
      const to = lowered(b);
      return map.lineOfSight(from, to) && !smoked(from, to);
    },
  },
});

const world: BotWorld = {
  map: botMap,
  actors,
  damage,
  tracer(from, to) {
    tracer(from, lowered(to));
    shotSound(0.5 / (1 + from.distanceTo(player.pos) * 0.12), 1200);
  },
  goal(bot) {
    return botGoal(bot, { mode, map, actors: actors(), attackers, targetSite, planted });
  },
};

const near = (a: Actor, p: THREE.Vector3, r: number) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r;

function canUse(a: Actor): boolean {
  if (!bombMode() || !a.alive || freeze > 0 || roundOver > 0) return false;
  if (planted) return a.team !== attackers && near(a, planted, 2);
  return a.team === attackers && map.sites.some((s) => near(a, s.center, s.radius));
}

function updateRounds(dt: number): void {
  if (roundOver > 0) {
    roundOver -= dt;
    if (roundOver <= 0) {
      if (score.ally >= 5 || score.enemy >= 5) finish(score.ally > score.enemy);
      else startRound();
    }
    return;
  }
  if (freeze > 0) {
    freeze -= dt;
    if (freeze <= 0) {
      $('btn-buy').hidden = true;
      $('buy-menu').hidden = true;
      ui.notice('Вперёд!');
    }
    return;
  }

  if (mode === 'duel') {
    time -= dt;
    if (!teamAlive('ally')) endRound('enemy', 'Команда уничтожена');
    else if (!teamAlive('enemy')) endRound('ally', 'Противники уничтожены');
    else if (time <= 0) {
      const hp = (t: Team) => actors().filter((a) => a.team === t && a.alive).reduce((s, a) => s + a.hp, 0);
      endRound(hp('ally') >= hp('enemy') ? 'ally' : 'enemy', 'Время вышло');
    }
    return;
  }

  const playerUses = [...roles.values()].includes('use');
  const active = (a: Actor) => canUse(a) && (a === player ? playerUses : !(a as Bot).target);
  if (!worker || !active(worker)) {
    worker = actors().find(active) ?? null;
    progress = 0;
  }
  if (worker) {
    progress += dt;
    const need = planted ? 5 : 3;
    if (worker === player) ui.notice(`${planted ? 'Разминирование' : 'Установка'} ${Math.min(100, Math.round((progress / need) * 100))}%`, 300);
    if (progress >= need) {
      if (planted) {
        if (worker === player) extras.defused(fuse);
        endRound(enemyOf(attackers), 'Бомба обезврежена');
      } else {
        planted = worker.pos.clone();
        bomb.position.copy(planted).setY(planted.y + 0.13);
        bomb.visible = true;
        fuse = 35;
        ui.notice('Бомба установлена', 3000);
      }
      worker = null;
      progress = 0;
    }
  }

  if (planted) {
    fuse -= dt;
    time = fuse;
    if (fuse <= 0) endRound(attackers, 'Взрыв');
    else if (!teamAlive(enemyOf(attackers))) endRound(attackers, 'Защита уничтожена');
  } else {
    time -= dt;
    if (!teamAlive(attackers)) endRound(enemyOf(attackers), 'Атака уничтожена');
    else if (!teamAlive(enemyOf(attackers))) endRound(attackers, 'Защита уничтожена');
    else if (time <= 0) endRound(enemyOf(attackers), 'Время вышло');
  }
}

// ---------- стрельба ----------
const raycaster = new THREE.Raycaster();
/** обратный луч: ищет дальнюю грань препятствия, чтобы измерить его толщину */
const exitRay = new THREE.Raycaster();

// ---------- гранаты ----------
/** выдёргивание чеки и замах, секунды */
const PIN_TIME = 0.45;
const SWING_TIME = 0.22;
const SMOKE_TIME = 12;
const BLAST_COLORS: Record<GrenadeId, [string, string]> = {
  he: ['#4d5d3a', '#a3a86b'], flash: ['#8b94a5', '#e2e8f0'], smoke: ['#475569', '#94a3b8'],
};

/** модель под надетый скин; чека — отдельная группа с именем pin */
function buildGrenade(id: GrenadeId): THREE.Group {
  const skin: Skin | undefined = eco.equippedGrenadeSkin(id);
  const colors = skin?.colors ?? BLAST_COLORS[id];
  const paint = patterned(colors, id === 'he' ? 3 : 2, undefined, skin?.style ?? 'solid', skin?.glow);
  const trim = pbr(skin?.glow ?? colors[1], 0.7, 0.3);
  const metal = brightSteel();
  const dark = gunMetal();
  const group = new THREE.Group();

  if (id === 'he') {
    add(group, new THREE.SphereGeometry(0.044, 24, 18), paint).scale.y = 1.18;
    for (const y of [-0.025, 0, 0.025]) {
      add(group, new THREE.TorusGeometry(0.044 * Math.sqrt(1 - (y / 0.052) ** 2), 0.0022, 6, 32), dark, 0, y).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 4; i++) {
      add(group, new THREE.TorusGeometry(0.0445, 0.0018, 6, 32), dark).rotation.y = (i * Math.PI) / 4;
      group.children[group.children.length - 1].scale.y = 1.18;
    }
  } else {
    const r = id === 'flash' ? 0.033 : 0.038;
    add(group, cyl(r, 0.108), paint);
    for (const y of [-0.056, 0.056]) add(group, cyl(r + 0.004, 0.012), id === 'flash' ? metal : dark, 0, y);
    for (const y of [-0.034, 0.034]) add(group, new THREE.TorusGeometry(r, 0.0028, 8, 28), trim, 0, y).rotation.x = Math.PI / 2;
    if (id === 'flash') {
      for (let i = 0; i < 16; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(group, new THREE.SphereGeometry(0.006, 8, 6), dark, Math.cos(a) * (r - 0.002), i < 8 ? -0.014 : 0.014, Math.sin(a) * (r - 0.002));
      }
    }
  }

  // запал и рычаг
  add(group, cyl(0.015, 0.02, 0.019), metal, 0, 0.067);
  add(group, cyl(0.009, 0.014), dark, 0, 0.083);
  add(group, soft(0.016, 0.007, 0.045), metal, 0, 0.088, 0.018);
  add(group, soft(0.016, 0.085, 0.007), metal, 0, 0.05, 0.045, 0.06);
  const pin = new THREE.Group();
  pin.name = 'pin';
  add(pin, cyl(0.003, 0.034), metal, -0.005, 0.08).rotation.z = Math.PI / 2;
  add(pin, new THREE.TorusGeometry(0.019, 0.0036, 8, 24), metal, -0.04, 0.08);
  group.add(pin);
  return group;
}

const flying: { id: GrenadeId; mesh: THREE.Group; vel: THREE.Vector3; fuse: number }[] = [];
const stunned = new Map<Bot, number>();
let blind = 0;
let shake = 0;
const effects: { obj: THREE.Object3D; age: number; life: number; tick(age: number): void; free(): void }[] = [];

const grenadeButton = document.createElement('button');
grenadeButton.id = 'btn-grenade';
grenadeButton.className = 'act';
grenadeButton.hidden = true;
grenadeButton.style.cssText = 'right:calc(100px + var(--sar));bottom:calc(185px + var(--sab));' +
  'width:60px;height:60px;font-size:12px;border-width:2px';
const blindScreen = document.createElement('div');
blindScreen.style.cssText = 'inset:0;pointer-events:none;background:#fffbeb;opacity:0';
const fogScreen = document.createElement('div');
fogScreen.style.cssText = 'inset:0;pointer-events:none;background:#9ca3af;opacity:0';
$('hud').prepend(fogScreen, blindScreen);
$('hud').append(grenadeButton);

/** владельцы скина Solar, как и раньше, получают одну Flash бесплатно */
function restock(survived: boolean): void {
  // в раундах выжившие сохраняют купленное
  for (const g of BUY_GRENADES) {
    if (mode === 'arms') nades[g] = 0;
    else if (!roundMode()) nades[g] = 1;
    else if (!survived) nades[g] = 0;
  }
  if (mode !== 'arms' && eco.data.items.some((i) => i.skinId === 'grenade-solar')) nades.flash = 1;
}

/** HE → Flash → Smoke → обратно к оружию */
function cycleGrenade(): void {
  if (throwTime >= 0) return;
  const next = BUY_GRENADES.slice(nade ? BUY_GRENADES.indexOf(nade) + 1 : 0).find((g) => nades[g] > 0);
  if (!next) {
    if (nade) setWeapon(player.weapon);
    return;
  }
  nade = next;
  aiming = false;
  reloading = 0;
  inspectTime = -1;
  flash = 0;
  drawTime = 0;
  cooldown = 0.25;
  buildViewModel();
}

function updateGrenadeButton(): void {
  const owned = BUY_GRENADES.some((g) => nades[g] > 0);
  grenadeButton.hidden = !player.alive || mode === 'arms' || !owned;
  const shown = nade ?? BUY_GRENADES.find((g) => nades[g] > 0);
  if (!shown) return;
  grenadeButton.textContent = GRENADES[shown].name;
  grenadeButton.style.borderColor = GRENADES[shown].color;
  grenadeButton.classList.toggle('on', !!nade);
}

function releaseGrenade(id: GrenadeId): void {
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const mesh = buildGrenade(id);
  mesh.remove(mesh.getObjectByName('pin')!);
  mesh.scale.setScalar(1.6);
  mesh.position.copy(camera.position).addScaledVector(dir, 0.4);
  scene.add(mesh);
  const vel = dir.multiplyScalar(16);
  vel.y += 3;
  flying.push({ id, mesh, vel, fuse: GRENADES[id].fuse });
  nades[id] = Math.max(0, nades[id] - 1);
  setWeapon(player.weapon);
  // палец остаётся на «Огонь»: не даём сразу начать стрелять
  for (const [touch, role] of roles) if (role === 'fire') roles.set(touch, 'look');
}

/** мягкое пятно для дыма, пламени и вспышки */
const puff = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  fill.addColorStop(0, 'rgba(255,255,255,1)');
  fill.addColorStop(0.55, 'rgba(255,255,255,.85)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

const sprite = (color: THREE.ColorRepresentation, additive = false) => new THREE.Sprite(new THREE.SpriteMaterial({
  map: puff, color, transparent: true, depthWrite: false,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
}));

/** набор спрайтов с общей анимацией; материалы освобождаются вместе с эффектом */
function burst(
  at: THREE.Vector3, sprites: THREE.Sprite[], life: number, tick: (s: THREE.Sprite, i: number, age: number) => void,
): void {
  const group = new THREE.Group();
  group.position.copy(at);
  group.add(...sprites);
  scene.add(group);
  const update = (age: number) => sprites.forEach((s, i) => tick(s, i, age));
  update(0);
  effects.push({ obj: group, age: 0, life, tick: update, free: () => sprites.forEach((s) => s.material.dispose()) });
}

/** равномерные направления на полусфере */
const spread = (i: number, n: number) => {
  const y = (i + 0.5) / n;
  const r = Math.sqrt(1 - y * y);
  return new THREE.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r);
};

function explode(at: THREE.Vector3): void {
  shotSound(1, 500);
  shotSound(0.8, 1800);
  const { radius, damage: power } = GRENADES.he;
  const center = at.clone().setY(at.y + 0.3);
  for (const b of bots) {
    const chest = b.pos.clone().setY(b.pos.y + 1.1);
    const d = chest.distanceTo(center);
    if (b.alive && b.team !== player.team && d < radius && map.lineOfSight(center, chest)) {
      damage(player, b, power * (1 - d / radius), {}, true);
    }
  }
  shake = Math.max(shake, 1 - at.distanceTo(player.pos) / 20);
  const count = 30;
  burst(center, Array.from({ length: count }, (_, i) => sprite(i % 3 ? 0xff8a1f : i % 2 ? 0xfff1b8 : 0x3f3a36, i % 3 > 0)),
    1.1, (s, i, age) => {
      const k = 1 - (1 - Math.min(1, age / 1.1)) ** 3;
      s.position.copy(spread(i, count)).multiplyScalar(k * (1.5 + (i % 4)));
      s.scale.setScalar(0.6 + k * 2.2);
      s.material.opacity = 1 - age / 1.1;
    });
}

function flashBang(at: THREE.Vector3): void {
  shotSound(1, 5000);
  for (const b of bots) {
    const head = b.pos.clone().setY(b.pos.y + 1.6);
    if (b.alive && b.team !== player.team && head.distanceTo(at) < GRENADES.flash.radius && botMap.lineOfSight(at, head)) {
      stunned.set(b, GRENADES.flash.duration);
    }
  }
  const eyes = player.pos.clone().setY(player.pos.y + eyeHeight);
  const to = at.clone().sub(eyes);
  const facing = camera.getWorldDirection(new THREE.Vector3()).dot(to.clone().normalize());
  if (player.alive && to.length() < GRENADES.flash.radius && facing > 0.3 && botMap.lineOfSight(eyes, at)) blind = 2;
  burst(at, [sprite(0xffffff, true)], 0.35, (s, _, age) => {
    s.scale.setScalar(1 + age * 22);
    s.material.opacity = 1 - age / 0.35;
  });
}

function smokeCloud(at: THREE.Vector3): void {
  shotSound(0.6, 900);
  const center = at.clone().setY(map.groundHeight(at, 0.35) + 1.2);
  smokes.push({ pos: center, age: 0 });
  const radius = GRENADES.smoke.radius;
  const count = 46;
  const tint = eco.equippedGrenadeSkin('smoke')?.colors[1];
  const grey = new THREE.Color(0xb8bcc4);
  if (tint) grey.lerp(new THREE.Color(tint), 0.25);
  burst(center, Array.from({ length: count }, (_, i) => sprite(grey.clone().multiplyScalar(0.82 + (i % 5) * 0.06))),
    SMOKE_TIME, (s, i, age) => {
      const grow = ease(clamp01(age / 1.2));
      const dir = spread(i, count);
      const drift = Math.sin(age * 0.7 + i) * 0.18;
      s.position.set(dir.x * radius * 0.72 * grow + drift, (dir.y * 2.6 - 0.9) * grow, dir.z * radius * 0.72 * grow - drift);
      s.scale.setScalar(0.4 + grow * (2.6 + (i % 3) * 0.4));
      s.material.opacity = 0.93 * clamp01((SMOKE_TIME - age) / 2);
      s.material.rotation = i + age * (i % 2 ? 0.15 : -0.15);
    });
}

function updateGrenades(dt: number): void {
  blind = Math.max(0, blind - dt);
  shake = Math.max(0, shake - dt * 2.5);
  if (throwTime >= 0 && nade && player.alive) {
    throwTime += dt;
    if (throwTime >= PIN_TIME + SWING_TIME) releaseGrenade(nade);
  }
  for (let i = flying.length - 1; i >= 0; i--) {
    const g = flying[i];
    g.vel.y -= 12 * dt;
    const step = g.vel.clone().multiplyScalar(dt);
    const length = step.length();
    exitRay.set(g.mesh.position, step.clone().normalize());
    exitRay.far = length + 0.08;
    const wall = exitRay.intersectObject(map.group, true)[0];
    if (wall?.face) {
      const normal = wall.face.normal.clone().transformDirection(wall.object.matrixWorld);
      g.vel.reflect(normal).multiplyScalar(0.45);
    } else g.mesh.position.add(step);
    g.mesh.rotation.x += dt * 9;
    g.mesh.rotation.z += dt * 4;
    if ((g.fuse -= dt) > 0) continue;
    const at = g.mesh.position.clone();
    flying.splice(i, 1);
    scene.remove(g.mesh);
    dispose(g.mesh);
    if (g.id === 'he') explode(at);
    else if (g.id === 'flash') flashBang(at);
    else smokeCloud(at);
  }
  for (const s of smokes) s.age += dt;
  while (smokes.length && smokes[0].age >= SMOKE_TIME) smokes.shift();
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.age += dt;
    if (e.age < e.life) { e.tick(e.age); continue; }
    scene.remove(e.obj);
    e.free();
    effects.splice(i, 1);
  }
}

function clearGrenades(): void {
  flying.forEach((g) => { scene.remove(g.mesh); dispose(g.mesh); });
  effects.forEach((e) => { scene.remove(e.obj); e.free(); });
  flying.length = effects.length = smokes.length = 0;
  stunned.clear();
  blind = shake = 0;
}

/** толщина препятствия, которую пуля ещё пробивает, в метрах карты */
const WALLBANG_THICKNESS = 1.2;

function reload(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (nade || w.melee || reloading > 0 || a.ammo >= w.mag || a.reserve <= 0) return;
  reloading = w.reload;
  aiming = false;
  inspectTime = -1;
}

// ---------- читы для теста: переключатели в меню разработчика ----------
const cheats = { wallhack: false, aimbot: false };
let cheatsRead = -1000;
function readCheats(): void {
  const now = performance.now();
  if (now - cheatsRead < 300) return;
  cheatsRead = now;
  try {
    const saved = JSON.parse(localStorage.getItem('standvibe-dev-cheats-v2') ?? '{}');
    cheats.wallhack = saved?.wallhack === true;
    cheats.aimbot = saved?.aimbot === true;
  } catch {
    cheats.wallhack = cheats.aimbot = false;
  }
}

const aliveEnemies = (): Bot[] => bots.filter((b) => b.alive && b.team !== player.team);

/** поворот на голову ближайшего врага; сначала берём тех, кого не закрывают стены */
function aimbot(): void {
  readCheats();
  if (!cheats.aimbot || !player.alive) return;
  const eyePos = player.pos.clone().setY(player.pos.y + eyeHeight);
  const near = aliveEnemies().sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos));
  const headOf = (bot: Bot): THREE.Vector3 => {
    const box = new THREE.Box3();
    bot.mesh.updateMatrixWorld(true);
    bot.mesh.traverse((o) => { if (o.userData.head) box.expandByObject(o); });
    return box.isEmpty() ? bot.pos.clone().setY(bot.pos.y + 1.5) : box.getCenter(new THREE.Vector3());
  };
  const target = near.find((b) => map.lineOfSight(eyePos, headOf(b))) ?? near[0];
  if (!target) return;
  const to = headOf(target).sub(eyePos);
  yaw = Math.atan2(-to.x, -to.z);
  pitch = THREE.MathUtils.clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -1.45, 1.45);
  pending.yaw = pending.pitch = 0;
  // выстрел идёт по камере в этом же кадре, поэтому поворачиваем её сразу
  camera.position.copy(eyePos);
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld();
}

const espCanvas = document.createElement('canvas');
espCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
$('hud').appendChild(espCanvas);

/** 2D-рамки поверх кадра: имя, дистанция и здоровье всех живых врагов */
function drawEsp(show: boolean): void {
  readCheats();
  const visible = show && cheats.wallhack;
  espCanvas.hidden = !visible;
  if (!visible) return;
  const width = espCanvas.clientWidth;
  const height = espCanvas.clientHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (espCanvas.width !== Math.round(width * ratio) || espCanvas.height !== Math.round(height * ratio)) {
    espCanvas.width = Math.round(width * ratio);
    espCanvas.height = Math.round(height * ratio);
  }
  const g = espCanvas.getContext('2d')!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  g.font = '700 11px sans-serif';
  g.textAlign = 'center';
  camera.updateMatrixWorld();

  const point = new THREE.Vector3();
  const project = (pos: THREE.Vector3, lift: number): { x: number; y: number } | null => {
    point.copy(pos);
    point.y += lift;
    point.applyMatrix4(camera.matrixWorldInverse);
    if (point.z > -0.1) return null; // за спиной
    point.applyMatrix4(camera.projectionMatrix);
    return { x: (point.x + 1) * 0.5 * width, y: (1 - point.y) * 0.5 * height };
  };

  for (const bot of aliveEnemies()) {
    const head = project(bot.pos, 1.85);
    const feet = project(bot.pos, 0);
    if (!head || !feet) continue;
    const h = Math.max(8, feet.y - head.y);
    const w = h * 0.45;
    const left = (head.x + feet.x) / 2 - w / 2;
    const mid = left + w / 2;

    g.strokeStyle = '#ff2020';
    g.lineWidth = 2;
    g.strokeRect(left, head.y, w, h);

    const hp = THREE.MathUtils.clamp(bot.hp / 100, 0, 1);
    g.fillStyle = 'rgba(0,0,0,.7)';
    g.fillRect(left - 7, head.y, 4, h);
    g.fillStyle = hp > 0.5 ? '#3dff6a' : hp > 0.25 ? '#ffd21f' : '#ff3b30';
    g.fillRect(left - 7, head.y + h * (1 - hp), 4, h * hp);

    const label = `${bot.name} · ${Math.round(bot.pos.distanceTo(player.pos))} м · ${Math.ceil(bot.hp)} HP`;
    g.lineWidth = 3;
    g.strokeStyle = '#000';
    g.strokeText(label, mid, head.y - 4);
    g.fillStyle = '#ff5c5c';
    g.fillText(label, mid, head.y - 4);
  }
}

function shoot(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (cooldown > 0 || reloading > 0 || freeze > 0) return;
  if (nade) {
    if (throwTime < 0) throwTime = 0;
    return;
  }
  if (!w.melee) {
    if (dev('ammo')) {
      if (a.ammo <= 0) a.ammo = w.mag;
    } else {
      a.ammo = Math.min(a.ammo, w.mag); // после выключения Infinite Ammo
      if (a.ammo <= 0) { reload(); return; }
      a.ammo--;
    }
    flash = 0.05;
    if (model?.flash) model.flash.rotation.z = Math.random() * Math.PI * 2;
    shotSound(w.id === 'val' || w.id === 'usp' ? 0.4 : 0.9, w.slot === 'pistol' ? 3200 : 2000);
  }
  cooldown = w.interval;
  attackTime = 0;
  attackCount++;
  inspectTime = -1;
  recoil = 1;
  charmSwing.vx += 3;

  const spread = w.spread * (aiming && w.zoomFov ? 0.3 : w.slot === 'sniper' ? 12 : 1)
    * (isCrouching ? 0.65 : 1);
  const jump = jumping;
  const noscope = w.slot === 'sniper' && !aiming;
  camera.updateMatrixWorld();
  raycaster.far = w.range;
  const targets = bots.filter((b) => b.alive && b.team !== player.team).map((b) => b.mesh);
  targets.forEach((m) => m.updateMatrixWorld(true));

  for (let i = 0; i < w.pellets; i++) {
    const aim = new THREE.Vector2((Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * spread * 2);
    raycaster.setFromCamera(aim, camera);
    const hits = raycaster.intersectObjects([map.group, ...targets], true);
    const botOf = (o: THREE.Object3D | null) => {
      while (o && !o.userData.bot) o = o.parent;
      return o?.userData.bot as Bot | undefined;
    };
    let hit = hits[0];
    // прострел: враг за препятствием, толщина которого не больше WALLBANG_THICKNESS
    let wallbang = false;
    if (hit && !w.melee && !botOf(hit.object)) {
      const behind = hits.find((h) => botOf(h.object));
      if (behind) {
        exitRay.set(behind.point, raycaster.ray.direction.clone().negate());
        exitRay.far = behind.distance;
        const exit = exitRay.intersectObject(map.group, true)[0];
        if (exit && behind.distance - exit.distance - hit.distance <= WALLBANG_THICKNESS) {
          hit = behind;
          wallbang = true;
        }
      }
    }
    if (!w.melee) {
      const from = camera.localToWorld(new THREE.Vector3(0.2, -0.15, -0.8));
      tracer(from, hit ? hit.point : raycaster.ray.at(w.range, new THREE.Vector3()));
    }
    const bot = botOf(hit?.object ?? null);
    if (hit?.face && !bot && !w.melee) extras.impact(hit.point, hit.face.normal.clone().transformDirection(hit.object.matrixWorld));
    if (bot) {
      const headshot = !!hit.object.userData.head;
      const amount = w.damage * (headshot ? 2.5 : 1) * (wallbang ? 0.5 : 1);
      damage(player, bot, amount, { headshot, jump, noscope, wallbang });
    }
  }
  pitch = Math.min(1.45, pitch + w.recoil);
}

// ---------- мультитач ----------
const roles = new Map<number, string>();
const last = new Map<number, { x: number; y: number }>();
const move = { x: 0, y: 0 };
let firePressed = false;

function releaseAll(): void {
  roles.clear();
  last.clear();
  move.x = move.y = 0;
  firePressed = false;
  $('knob').style.transform = '';
}

function onButton(id: string): void {
  if (id === 'btn-fire' || id === 'btn-fire-left') firePressed = true;
  if (!player.alive) return;
  if (id === 'btn-jump' && freeze <= 0 && player.pos.y <= map.groundHeight(player.pos, 0.35) + 0.01) {
    standUp();
    vy = 6.2;
    jumping = true;
  }
  if (id === 'btn-grenade') cycleGrenade();
  if (id === 'btn-reload') reload();
  if (id === 'btn-aim' && !nade) aimbot();
  if (id === 'btn-aim' && !nade && !WEAPONS[player.weapon].melee && reloading <= 0) {
    aiming = !aiming;
    inspectTime = -1;
  }
  if (id === 'btn-inspect' && !nade && reloading <= 0 && !aiming) inspectTime = 0;
  if (id === 'btn-knife' && mode !== 'arms') setWeapon(WEAPONS[player.weapon].melee ? primary : eco.data.knife);
}

/** состояние и подсветку кнопки ведёт ui.ts, поэтому переключаем через саму кнопку */
const toggleCrouch = (): void => {
  $('btn-crouch').dispatchEvent(new PointerEvent('pointerdown', { cancelable: true }));
};
function standUp(): void {
  if (ui.crouching) toggleCrouch();
}
window.addEventListener('so2-crouch', (e) => {
  isCrouching = (e as CustomEvent<boolean>).detail;
  if (isCrouching && jumping) standUp(); // в прыжке присесть нельзя
});
document.addEventListener('keydown', (e) => {
  if (!playing || !player.alive || e.repeat || (e.target as HTMLElement).closest('input, select')) return;
  if (e.code !== 'KeyC' && e.code !== 'ControlLeft' && e.code !== 'ControlRight') return;
  e.preventDefault();
  toggleCrouch();
});

const hud = $('hud');
hud.addEventListener('touchstart', (e) => {
  const el = e.target as HTMLElement;
  if (el.closest('#btn-exit, #btn-buy, #buy-menu')) return;
  e.preventDefault();
  unlockAudio();
  for (const t of Array.from(e.changedTouches)) {
    const button = el.closest<HTMLElement>('.act');
    let role = '';
    if (button) {
      const id = button.id;
      role = id === 'btn-use' ? 'use' : id.startsWith('btn-fire') ? 'fire' : 'button';
      onButton(id);
    } else if (el.closest('#joy-zone')) role = 'joy';
    else if (el.id === 'look-zone') role = 'look';
    if (!role) continue;
    roles.set(t.identifier, role);
    last.set(t.identifier, { x: t.clientX, y: t.clientY });
  }
}, { passive: false });

hud.addEventListener('touchmove', (e) => {
  for (const t of Array.from(e.changedTouches)) {
    const role = roles.get(t.identifier);
    const p = last.get(t.identifier);
    if (!role || !p) continue;
    if (role === 'joy') {
      let x = (t.clientX - p.x) / 50;
      let y = (t.clientY - p.y) / 50;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      move.x = x;
      move.y = y;
      $('knob').style.transform = `translate(${x * 40}px, ${y * 40}px)`;
    } else if (role === 'look' || role === 'fire') {
      const dx = t.clientX - p.x;
      const dy = t.clientY - p.y;
      // быстрый свайп поворачивает сильнее
      const boost = 1 + controls.accel * THREE.MathUtils.clamp((Math.hypot(dx, dy) - 6) / 30, 0, 1);
      const sens = aiming ? controls.ads : eco.data.settings.sensitivity;
      const k = 0.005 * (camera.fov / 75) * sens * boost;
      addLook(-dx * k, -dy * k);
      p.x = t.clientX;
      p.y = t.clientY;
    }
  }
}, { passive: false });

const touchEnd = (e: TouchEvent) => {
  for (const t of Array.from(e.changedTouches)) {
    if (roles.get(t.identifier) === 'joy') {
      move.x = move.y = 0;
      $('knob').style.transform = '';
    }
    roles.delete(t.identifier);
    last.delete(t.identifier);
  }
};
hud.addEventListener('touchend', touchEnd);
hud.addEventListener('touchcancel', touchEnd);

document.addEventListener('touchmove', (e) => {
  if (!(e.target as HTMLElement).closest('.scroll, .box, input')) e.preventDefault();
}, { passive: false });
for (const type of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('visibilitychange', releaseAll);

$('btn-buy').addEventListener('click', () => {
  if (!player.alive) return;
  const paid = roundMode();
  const held = WEAPONS[player.weapon].melee ? primary : player.weapon;
  ui.toggleBuyMenu(paid ? money : 99999, (w) => {
    if (paid) {
      if (freeze <= 0 || money < WEAPONS[w].buyPrice) return;
      money -= WEAPONS[w].buyPrice;
      ui.notice(`Куплено. Остаток $${money}`);
    }
    primary = w;
    ammo[w] = { ammo: WEAPONS[w].mag, reserve: WEAPONS[w].reserve };
    setWeapon(w);
  }, held, (g) => {
    if (nades[g] > 0) { ui.notice(`${GRENADES[g].name} уже есть`); return false; }
    if (paid) {
      if (freeze <= 0 || money < GRENADES[g].buyPrice) return false;
      money -= GRENADES[g].buyPrice;
    }
    nades[g] = 1;
    ui.notice(paid ? `Куплено: ${GRENADES[g].name}. Остаток $${money}` : `Получено: ${GRENADES[g].name}`);
    return true;
  });
});

ui.roster = () => actors().map((a) => {
  const bot = a === player ? null : (a as Bot);
  return {
    name: bot ? bot.name : $('nickname').textContent ?? '',
    side: bot ? bot.side : matchSide,
    you: !bot,
    alive: a.alive,
    kills: a.kills,
    weapon: a.weapon,
  };
});

$('btn-exit').addEventListener('click', () => {
  playing = false;
  releaseAll();
  ui.showLobby();
});

// ---------- игровой цикл ----------
function updatePlayer(dt: number): void {
  if (!player.alive) return;
  const speed = freeze > 0 ? 0 : aiming ? 2.5 : WEAPONS[player.weapon].melee ? 5.6 : 4.6;
  const speedScale = isCrouching ? 0.55 : 1;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  player.pos.x += (move.x * cos + move.y * sin) * speed * speedScale * dt;
  player.pos.z += (move.y * cos - move.x * sin) * speed * speedScale * dt;
  map.collide(player.pos, 0.4);

  const walking = Math.min(1, Math.hypot(move.x, move.y)) * (speed > 0 && vy === 0 ? 1 : 0);
  bobAmount += (walking - bobAmount) * Math.min(1, dt * 8);
  bobPhase += dt * speed * speedScale * 2 * walking;
  eyeHeight += ((isCrouching ? EYE_CROUCH : EYE_STAND) - eyeHeight) * Math.min(1, dt * 12);

  vy -= 18 * dt;
  // в полёте скорость падения не копится (высоту по взгляду ведёт dev.ts)
  if (dev('fly')) { vy = 0; jumping = false; }
  player.pos.y += vy * dt;
  const ground = map.groundHeight(player.pos, 0.35);
  if (player.pos.y <= ground && vy <= 0) {
    if (vy < -3) landDip = Math.min(1, -vy / 7);
    player.pos.y = ground;
    vy = 0;
    jumping = false;
  }

  if (reloading > 0) {
    reloading -= dt;
    if (reloading <= 0) {
      const a = ammo[player.weapon];
      const n = Math.min(WEAPONS[player.weapon].mag - a.ammo, a.reserve);
      a.ammo += n;
      a.reserve -= n;
    }
  }
  const held = [...roles.values()].includes('fire');
  if ((firePressed || held) && !nade) aimbot();
  if (firePressed || (held && WEAPONS[player.weapon].auto)) shoot();
}

const bestKills = (t: Team) => Math.max(0, ...actors().filter((a) => a.team === t).map((a) => a.kills));

function update(dt: number): void {
  cooldown -= dt;
  if (roundMode()) updateRounds(dt);
  else {
    time -= dt;
    if (time <= 0) {
      if (mode === 'arms') {
        score.ally = Math.floor(bestKills('ally') / KILLS_PER_LEVEL);
        score.enemy = Math.floor(bestKills('enemy') / KILLS_PER_LEVEL);
      }
      finish(score.ally > score.enemy);
    }
    for (const a of actors()) {
      if (!a.alive && (a.respawn -= dt) <= 0) spawn(a);
    }
  }
  if (!playing) return;

  if (dev('money')) money = 16000;
  updatePlayer(dt);
  firePressed = false;
  updateGrenades(dt);
  if (freeze <= 0) {
    for (const b of bots) {
      // ослеплённый бот стоит и не стреляет
      const left = stunned.get(b) ?? 0;
      if (left > 0) stunned.set(b, left - dt);
      else b.update(dt, world);
      armBot(b);
    }
  }
  if (!playing) return;

  $('btn-use').hidden = !canUse(player);
  $('btn-use').textContent = planted ? 'Разминировать' : 'Установить';
  $('btn-aim').classList.toggle('on', aiming);
  updateGrenadeButton();

  ui.updateHud({
    hp: player.hp,
    ammo: ammo[player.weapon].ammo,
    reserve: ammo[player.weapon].reserve,
    weapon: player.weapon,
    scoreA: mode === 'arms' ? 1 + Math.floor(bestKills('ally') / KILLS_PER_LEVEL) : score.ally,
    scoreB: mode === 'arms' ? 1 + Math.floor(bestKills('enemy') / KILLS_PER_LEVEL) : score.enemy,
    time: freeze > 0 ? freeze : time,
  });
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
/** плавный прогресс 0–1 на отрезке [from, to] */
const seg = (t: number, from: number, to: number) => ease(clamp01((t - from) / (to - from)));
/** поднялось и опустилось внутри отрезка */
const bump = (t: number, from: number, to: number) => Math.sin(clamp01((t - from) / (to - from)) * Math.PI);
const TURN = Math.PI * 2;

/** ключи осмотра ствола: время, сдвиг xyz, поворот xyz */
const GUN_INSPECT: number[][] = [
  [0, 0, 0, 0, 0, 0, 0],
  [0.18, -0.12, 0.05, 0.03, 0.1, 0.9, 0.3],
  [0.48, -0.14, 0.06, 0.05, 0.2, 1.1, 0.42],
  [0.68, -0.06, 0.07, 0.02, 0.35, -0.35, -0.9],
  [0.84, -0.07, 0.08, 0.03, 0.4, -0.45, -1.05],
  [1, 0, 0, 0, 0, 0, 0],
];

function sample(keys: number[][], t: number): number[] {
  const i = Math.max(1, keys.findIndex((k) => k[0] >= t));
  const a = keys[i - 1];
  const b = keys[i];
  const k = ease(clamp01((t - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, n) => v + (b[n + 1] - v) * k);
}

const charmSwing = { x: 0, z: 0, vx: 0, vz: 0 };
const swingQuat = new THREE.Quaternion();
const swingEuler = new THREE.Euler();

/** маятник: брелок всегда тянется вниз и раскачивается от движений */
function animateCharm(dt: number): void {
  const charm = model?.charm;
  if (!charm?.parent) return;
  const s = charmSwing;
  s.vx += (-70 * s.x - 3 * s.vx + Math.sin(bobPhase * 2) * bobAmount * 14 + jumpLag * 300 + landDip * 20) * dt;
  s.vz += (-70 * s.z - 3 * s.vz + swayX * 260 + Math.cos(bobPhase) * bobAmount * 10) * dt;
  s.x = THREE.MathUtils.clamp(s.x + s.vx * dt, -1.1, 1.1);
  s.z = THREE.MathUtils.clamp(s.z + s.vz * dt, -1.1, 1.1);
  swingQuat.setFromEuler(swingEuler.set(s.x, 0, s.z));
  charm.parent.updateWorldMatrix(true, false);
  charm.parent.getWorldQuaternion(charm.quaternion).invert().multiply(swingQuat);
}

interface Pose { pos: THREE.Vector3; rot: THREE.Euler; }

/** доводчик: разгон по дуге, удар в упор и короткий отскок назад (за упор не заходит) */
const latch = (t: number, from: number, to: number) => {
  const u = clamp01((t - from) / (to - from));
  return u < 0.8 ? ease(u / 0.8) : 1 - Math.sin(((u - 0.8) / 0.2) * Math.PI) * 0.05;
};

/** точка хвата, вокруг которой наклоняется клинок */
const GRIP = new THREE.Vector3(0, 0, 0.08);
const ringOffset = new THREE.Vector3();

/** у каждого ножа свои движения: доставание, удар и осмотр */
function animateKnife(m: Model, pose: Pose): void {
  const knife = player.weapon as KnifeId;
  const style = KNIFE_ANIMS[knife];
  const name = eco.equippedSkin(knife)?.baseName;
  const draw = clamp01(drawTime / ANIM_TIME.draw);
  const left = 1 - ease(draw);
  const hit = attackTime < ANIM_TIME.attack ? Math.sin((attackTime / ANIM_TIME.attack) * Math.PI) : 0;
  const t = inspectTime < 0 ? 0 : clamp01(inspectTime / ANIM_TIME.inspect);
  const show = inspectTime < 0 ? 0 : seg(t, 0, 0.15) - seg(t, 0.85, 1);

  // доставание: нож плавно поднимается из-под экрана
  pose.pos.y -= left * 0.2;
  pose.rot.x -= left * 0.35;

  if (style === 'dual') {
    m.spins.forEach((spin, hand) => {
      const dir = hand ? -1 : 1;
      // удары и выпады при осмотре по очереди правой и левой
      const stab = attackCount % 2 === hand ? hit : 0;
      const lunge = hand ? bump(t, 0.34, 0.56) + bump(t, 0.76, 0.96) : bump(t, 0.12, 0.34) + bump(t, 0.56, 0.76);
      const out = Math.max(stab, lunge);
      const holder = spin.parent!.parent!;
      holder.position.set((hand ? -0.54 : 0) - dir * 0.09 * out, 0.03 * out, -0.2 * out);
      holder.rotation.set(-0.25 * out, dir * 0.1 * out, dir * 0.35 * out);
      spin.position.y = 0;
      spin.rotation.set(0, 0, 0);
    });
    return;
  }

  // колющие ножи бьют вперёд, остальные рубят по дуге
  const stabbing = knife === 'stiletto' || knife === 'sting' || knife === 'tanto';
  const side = attackCount % 2 ? 1 : -1;
  const p = clamp01((attackTime / ANIM_TIME.attack) * 1.25);
  const strike = attackTime < ANIM_TIME.attack ? Math.sin(p * Math.PI) : 0;
  const sweep = Math.cos(ease(p) * Math.PI); // 1 → -1: замах и проход перед прицелом
  if (stabbing) {
    pose.pos.z -= strike * 0.28;
    pose.pos.x -= strike * 0.13;
    pose.pos.y += strike * 0.06;
    pose.rot.y += strike * 0.3;
  } else {
    pose.pos.x += strike * (side * sweep * 0.14 - 0.13);
    pose.pos.y += strike * (sweep * 0.05 + 0.06);
    pose.pos.z -= strike * 0.14;
    pose.rot.z += strike * side * sweep * 1.1;
    pose.rot.y += strike * (0.5 - side * sweep * 0.5);
    pose.rot.x -= strike * (knife === 'kukri' ? 0.4 : 0.15);
  }
  // осмотр: нож перед камерой, сначала одним боком, потом другим
  pose.pos.x += (0.07 - pose.pos.x) * show;
  pose.pos.y += (knifeRest.y + 0.025 - pose.pos.y) * show;
  pose.pos.z -= 0.08 * show; // дальше от камеры: вращение помещается целиком
  const flipSides = Math.sin(t * Math.PI * 2) * show;
  if (style !== 'flip') {
    pose.rot.y += flipSides * 0.8;
    pose.rot.z += flipSides * 0.35;
  }

  const spin = m.spins[0];
  const pivot = PIVOTS[knife] ?? [0, 0, 0.07];
  spin.position.set(...pivot);
  spin.rotation.set(0, 0, 0);

  if (style === 'flip') {
    const [held, free, edge] = m.handles;
    const drawing = drawTime < ANIM_TIME.draw;
    // свободная рукоять: 0° — прижата к той, что в ладони, 180° — раскрыта вперёд
    const open = drawing
      ? latch(draw, 0, 0.4) - latch(draw, 0.6, 1)
      : latch(t, 0.06, 0.24) - latch(t, 0.3, 0.48) + latch(t, 0.54, 0.7) - latch(t, 0.82, 0.98);
    // клинок: 180° — сложен в рукоять, 0° — раскрыт
    const folded = drawing ? 1 - latch(draw, 0.2, 0.75) : latch(t, 0.62, 0.74) - latch(t, 0.74, 0.86);
    // обе части идут по дуге над кулаком, а не сквозь пальцы
    held.rotation.x = 0;
    free.rotation.x = -Math.PI * open;
    edge.rotation.x = Math.PI * folded;
    pose.rot.z += show * 0.25;
  } else if ((knife === 'karambit' && name !== 'Fang') || knife === 'kunai') {
    // вращение только вокруг оси кольца: центр кольца стоит на месте
    spin.rotation.x = drawTime < ANIM_TIME.draw ? TURN * seg(draw, 0.1, 0.9) : TURN * 3 * seg(t, 0.14, 0.86);
    // кисть переходит к кольцу и чуть в сторону, чтобы клинок не проходил сквозь неё
    const onRing = drawTime < ANIM_TIME.draw ? seg(draw, 0, 0.2) - seg(draw, 0.8, 1) : show;
    ringOffset.set(0.055, pivot[1], pivot[2] - GRIP.z).multiplyScalar(1.2 * onRing).applyQuaternion(m.group.quaternion);
    rightArm.position.add(ringOffset);
  } else {
    // лёгкий крен клинка, чтобы грани ловили свет
    spin.rotation.set(0, 0, flipSides * 0.5);
    spin.position.sub(GRIP).applyEuler(spin.rotation).add(GRIP);
  }
}

function animateGun(m: Model, pose: Pose): void {
  const w = WEAPONS[player.weapon];
  const draw = 1 - seg(drawTime, 0, ANIM_TIME.draw * 0.7);
  pose.pos.z += recoil * 0.07;
  pose.rot.x += recoil * 0.12 * (1 - adsT * 0.85) - draw * 0.6;
  pose.pos.y -= draw * 0.22;
  leftArm.position.copy(leftRest);
  if (m.slide) {
    const bolt = w.slot === 'sniper' && w.id !== 'm110' ? bump(attackTime, 0.3, 1.2) * 0.09 : 0;
    // пустой пистолет остаётся с отведённым затвором
    const locked = w.slot === 'pistol' && ammo[w.id].ammo === 0 ? 0.045 : 0;
    m.slide.position.z = Math.max(recoil * 0.05, bolt, locked);
  }

  if (m.mag) m.mag.position.set(0, 0, 0);
  if (reloading > 0) {
    const p = 1 - reloading / w.reload;
    const tilt = seg(p, 0, 0.18) - seg(p, 0.82, 1);
    pose.rot.z += tilt * 0.55;
    pose.rot.x += tilt * 0.22 + bump(p, 0.74, 0.86) * 0.18;
    pose.pos.x -= tilt * 0.06;
    pose.pos.y += tilt * 0.02;
    const reach = seg(p, 0.08, 0.24) - seg(p, 0.8, 0.98);
    if (m.mag) {
      // магазин уходит вниз вместе с рукой и возвращается новым
      const out = seg(p, 0.24, 0.44) - seg(p, 0.54, 0.74);
      m.mag.position.y = -out * 0.4;
      const [x, y, z] = m.mag.userData.at as number[];
      leftArm.position.lerp(new THREE.Vector3(x, y - out * 0.4, z), reach);
    } else {
      // дробовик заряжается по одному патрону
      const feed = Math.abs(Math.sin(p * Math.PI * 6)) * reach;
      leftArm.position.lerp(new THREE.Vector3(-0.07, -0.14 + feed * 0.07, -0.08), reach);
    }
  } else if (w.id === 'mallard' && attackTime < 0.7) {
    leftArm.position.z += bump(attackTime, 0.2, 0.7) * 0.13; // передёргивание
    pose.rot.x += bump(attackTime, 0.2, 0.7) * 0.1;
  } else if ((w.id === 'fabm' || w.id === 'spas') && attackTime < w.interval) {
    // помпа: цевьё и левая рука уходят назад и возвращаются
    const pump = bump(attackTime, w.interval * 0.2, w.interval * 0.85) * 0.11;
    if (m.slide) m.slide.position.z = pump;
    leftArm.position.z += pump;
    pose.rot.x += pump * 0.7;
  } else if (w.slot === 'sniper' && w.id !== 'm110' && attackTime < 1.2) {
    const bolt = bump(attackTime, 0.3, 1.2);
    pose.rot.z -= bolt * 0.35;
    rightArm.position.set(rightRest.x - bolt * 0.02, rightRest.y + bolt * 0.1, rightRest.z - bolt * 0.12);
  }

  if (inspectTime >= 0) {
    const [x, y, z, rx, ry, rz] = sample(GUN_INSPECT, clamp01(inspectTime / ANIM_TIME.inspect));
    pose.pos.x += x;
    pose.pos.y += y;
    pose.pos.z += z;
    pose.rot.x += rx;
    pose.rot.y += ry;
    pose.rot.z += rz;
    const show = seg(inspectTime, 0, 0.5) - seg(inspectTime, ANIM_TIME.inspect - 0.5, ANIM_TIME.inspect);
    if (w.slot !== 'pistol') leftArm.position.y -= show * 0.06;
  }
}

/** левая рука берётся за кольцо и выдёргивает чеку, затем замах и бросок */
function animateThrow(m: Model, pose: Pose): void {
  pose.pos.y -= 0.2 * (1 - clamp01(drawTime / 0.3));
  pose.pos.x -= 0.04;
  const pin = m.group.getObjectByName('pin')!;
  const t = Math.max(0, throwTime);
  const reach = seg(t, 0, PIN_TIME * 0.5);
  const pull = seg(t, PIN_TIME * 0.55, PIN_TIME);
  pin.position.set(-pull * 0.17, -pull * 0.04, pull * 0.05);
  const ring = new THREE.Vector3(-0.055 - pull * 0.17, 0.065 - pull * 0.04, pull * 0.05);
  leftArm.position.copy(leftRest).lerp(ring, reach).lerp(leftRest, seg(t, PIN_TIME, PIN_TIME + SWING_TIME));
  const swing = clamp01((t - PIN_TIME) / SWING_TIME);
  const back = bump(swing, 0, 0.7);
  const forward = seg(swing, 0.55, 1);
  rightArm.position.copy(rightRest);
  pose.pos.z += back * 0.13 - forward * 0.32;
  pose.pos.y += back * 0.1 + forward * 0.06;
  pose.rot.x += back * 0.7 - forward * 0.9;
}

function animateViewModel(dt: number): void {
  if (!model || dt <= 0) return;
  drawTime += dt;
  attackTime += dt;
  recoil = Math.max(0, recoil - dt * 8);
  if (inspectTime >= 0 && (inspectTime += dt) > ANIM_TIME.inspect) inspectTime = -1;

  // пружина: оружие отстаёт от поворота камеры и с лёгким перелётом возвращается
  const smooth = Math.min(1, dt * 10);
  const aimX = THREE.MathUtils.clamp(((yaw - lastYaw) / dt) * 0.011, -0.05, 0.05);
  const aimY = THREE.MathUtils.clamp(((pitch - lastPitch) / dt) * 0.009, -0.038, 0.038);
  swayVX += ((aimX - swayX) * 170 - swayVX * 16) * dt;
  swayVY += ((aimY - swayY) * 170 - swayVY * 16) * dt;
  swayX += swayVX * dt;
  swayY += swayVY * dt;
  lastYaw = yaw;
  lastPitch = pitch;

  adsT += ((aiming ? 1 : 0) - adsT) * Math.min(1, dt * 14);
  // в прицеле покачивание гаснет, чтобы кольцо оставалось на крестике
  const calm = 1 - adsT * (hasReflex(player.weapon) ? 1 : 0.6);
  const breathe = Math.sin(clock.elapsedTime * 1.6) * 0.002;
  const blade = !nade && WEAPONS[player.weapon].melee;
  const pose: Pose = { pos: (blade ? knifeRest : GUN_POS).clone(), rot: blade ? KNIFE_TILT.clone() : new THREE.Euler() };
  if (!blade) pose.pos.lerp(adsPos, adsT);
  // ствол чуть довёрнут к центру, чтобы была видна левая рука на цевье
  if (!nade && !WEAPONS[player.weapon].melee) pose.rot.y += 0.06 * (1 - adsT);
  pose.pos.x += Math.sin(bobPhase) * 0.014 * bobAmount * calm - swayX * calm;
  pose.pos.y += (breathe - Math.abs(Math.cos(bobPhase)) * 0.016 * bobAmount) * calm - swayY * calm;
  pose.rot.z += Math.sin(bobPhase) * 0.02 * bobAmount * calm + swayX * 1.4 * calm;
  pose.rot.y -= swayX * 1.6 * calm;
  pose.rot.x += swayY * 1.4 * calm;
  // в прыжке оружие отстаёт, при приземлении проседает
  jumpLag += (THREE.MathUtils.clamp(-vy * 0.007, -0.035, 0.035) - jumpLag) * smooth;
  landDip = Math.max(0, landDip - dt * 4);
  const dip = Math.sin(landDip * Math.PI);
  pose.pos.y += (jumpLag - dip * 0.045) * calm;
  pose.rot.x += (jumpLag * 1.5 - dip * 0.06) * calm;
  if (nade) {
    animateThrow(model, pose);
  } else if (WEAPONS[player.weapon].melee) {
    if (player.weapon !== 'daggers') rightArm.position.copy(rightRest);
    animateKnife(model, pose);
  } else {
    rightArm.position.copy(rightRest);
    animateGun(model, pose);
  }
  viewModel.position.copy(pose.pos);
  viewModel.rotation.copy(pose.rot);
  animateCharm(dt);

  const lit = flash > 0 && !!model.flash;
  if (model.flash) model.flash.visible = lit;
  flashLight.intensity = 0;
  if (lit) {
    viewModel.updateMatrixWorld(true);
    model.flash!.getWorldPosition(flashLight.position);
    flashLight.intensity = 0.3;
  }
  flash -= dt;
}

// ---------- наблюдение после смерти ----------
let spectated: Bot | null = null;
let spectatorYaw = 0;
let spectatorPitch = 0;
let spectatorSnap = true;

const spectatorStyle = document.createElement('style');
spectatorStyle.textContent = `
#spectator { left: 50%; bottom: calc(34px + var(--sab)); transform: translateX(-50%); z-index: 7; display: flex; align-items: center;
  gap: 10px; padding: 6px; white-space: nowrap; background: rgba(10,5,24,.85); border-radius: 6px; font-size: 13px; }
#spectator[hidden] { display: none; }
#spectator button { min-height: 44px; min-width: 76px; touch-action: manipulation; }
#hud.spectating .act, #hud.spectating #crosshair { visibility: hidden; }`;
document.head.appendChild(spectatorStyle);

const spectatorBar = document.createElement('div');
spectatorBar.id = 'spectator';
spectatorBar.hidden = true;
spectatorBar.innerHTML = '<button data-step="-1">&lt; Пред.</button><span></span><button data-step="1">След. &gt;</button>';
$('hud').append(spectatorBar);

/** следующий живой союзник по кругу от текущего */
function nextMate(step: 1 | -1): Bot | null {
  const from = spectated ? bots.indexOf(spectated) : step > 0 ? -1 : 0;
  for (let i = 1; i <= bots.length; i++) {
    const b = bots[(from + step * i + bots.length * 2) % bots.length];
    if (b.team === 'ally' && b.alive) return b;
  }
  return null;
}

spectatorBar.addEventListener('pointerdown', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!button) return;
  e.preventDefault();
  spectated = nextMate(button.dataset.step === '1' ? 1 : -1);
  spectatorSnap = true;
});

/** ставит камеру в глаза союзника; false — наблюдать не за кем */
function updateSpectator(dt: number): boolean {
  const watching = playing && !player.alive;
  if (!watching) spectated = null;
  else if (!spectated?.alive || !bots.includes(spectated)) {
    spectated = nextMate(1);
    spectatorSnap = true;
  }
  // модель того, чьими глазами смотрим, прячем
  for (const b of bots) b.mesh.visible = b.alive && b !== spectated;
  spectatorBar.hidden = !spectated;
  $('hud').classList.toggle('spectating', watching);
  if (!spectated) return false;

  const label = `Наблюдение за: ${spectated.name}`;
  const text = spectatorBar.querySelector('span')!;
  if (text.textContent !== label) text.textContent = label;

  // модель бота смотрит по +Z, камера — по -Z
  const aim = spectated.target?.alive ? spectated.target.pos : null;
  const heading = spectated.mesh.rotation.y + Math.PI;
  const slope = aim ? Math.atan2(aim.y - spectated.pos.y, Math.hypot(aim.x - spectated.pos.x, aim.z - spectated.pos.z)) : 0;
  const k = spectatorSnap ? 1 : Math.min(1, dt * 10);
  spectatorYaw += Math.atan2(Math.sin(heading - spectatorYaw), Math.cos(heading - spectatorYaw)) * k;
  spectatorPitch += (slope - spectatorPitch) * k;
  spectatorSnap = false;
  camera.position.copy(spectated.pos).setY(spectated.pos.y + 1.6);
  camera.rotation.set(spectatorPitch, spectatorYaw, 0);
  return true;
}

let spectatorKey = '';
function syncSpectatorView(watching: boolean): void {
  const key = watching && spectated ? `${spectated.name}:${spectated.weapon}` : '';
  if (key !== spectatorKey) {
    spectatorKey = key;
    const own = player.weapon;
    const held = nade;
    if (watching && spectated) { player.weapon = spectated.weapon; nade = null; }
    buildViewModel();
    player.weapon = own;
    nade = held;
  }
  if (!key || !spectated) return;
  // пока есть цель, оружие поднято ближе к центру
  const aiming = !!spectated.target?.alive;
  const blade = WEAPONS[spectated.weapon].melee;
  viewModel.position.copy(blade ? knifeRest : GUN_POS);
  if (aiming) viewModel.position.x *= 0.7;
  viewModel.rotation.set(0, aiming ? 0.03 : 0.1, 0);
  if (blade) viewModel.rotation.copy(KNIFE_TILT);
}

// ---------- камера: сглаживание и гироскоп ----------
const pending = { yaw: 0, pitch: 0 };
function turn(dYaw: number, dPitch: number): void {
  yaw += dYaw;
  pitch = THREE.MathUtils.clamp(pitch + dPitch, -1.45, 1.45);
}
function addLook(dYaw: number, dPitch: number): void {
  if (!controls.smooth) return turn(dYaw, dPitch);
  pending.yaw += dYaw;
  pending.pitch += dPitch;
}
function applyLook(dt: number): void {
  const part = controls.smooth ? 1 - Math.exp(-dt * (60 - controls.smooth * 0.52)) : 1;
  turn(pending.yaw * part, pending.pitch * part);
  pending.yaw *= 1 - part;
  pending.pitch *= 1 - part;
}

// направление задней стороны телефона: не зависит от того, каким боком его держат
const gyroEuler = new THREE.Euler();
const gyroQuat = new THREE.Quaternion();
const gyroFix = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const gyroDir = new THREE.Vector3();
let gyroLast: { yaw: number; pitch: number; time: number } | null = null;
window.addEventListener('deviceorientation', (e) => {
  if (!controls.gyro || !playing || ui.paused || !player.alive || e.alpha === null) {
    gyroLast = null;
    return;
  }
  const rad = THREE.MathUtils.degToRad;
  gyroEuler.set(rad(e.beta ?? 0), rad(e.alpha), -rad(e.gamma ?? 0), 'YXZ');
  gyroQuat.setFromEuler(gyroEuler).multiply(gyroFix);
  gyroDir.set(0, 0, -1).applyQuaternion(gyroQuat);
  const now = { yaw: Math.atan2(-gyroDir.x, -gyroDir.z), pitch: Math.asin(THREE.MathUtils.clamp(gyroDir.y, -1, 1)), time: e.timeStamp };
  if (gyroLast && now.time - gyroLast.time < 200) {
    const dYaw = Math.atan2(Math.sin(now.yaw - gyroLast.yaw), Math.cos(now.yaw - gyroLast.yaw));
    // резкий скачок: телефон смотрит почти вертикально, такой кадр пропускаем
    if (Math.abs(dYaw) < 0.5) {
      const k = controls.gyroSens * (camera.fov / 75);
      turn(dYaw * k, (now.pitch - gyroLast.pitch) * k);
    }
  }
  gyroLast = now;
});

// ---------- свет и мягкие тени ----------
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xdcefff, 0x9a7a55, 0.45));
let litName = '';
function litMap(): void {
  // та же карта после пересборки тоже должна получить тени
  const built = map.group.children[0]?.uuid ?? '';
  if (litName === built) return;
  litName = built;
  map.group.traverse((o) => {
    if (o instanceof THREE.DirectionalLight) {
      o.color.lerp(new THREE.Color(0xffd9a0), 0.35);
      o.intensity *= 1.2;
      o.castShadow = true;
      o.position.set(50, 75, 25); // солнце дальше: тени накрывают всю арену
      o.shadow.mapSize.set(2048, 2048);
      const cam = o.shadow.camera;
      cam.left = cam.bottom = -80;
      cam.right = cam.top = 80;
      cam.far = 220;
      o.shadow.bias = -0.0005;
      o.shadow.normalBias = 0.04;
    } else if (o instanceof THREE.Mesh && !(o.material as THREE.Material).transparent
      && (o.material as THREE.Material).side !== THREE.BackSide) {
      o.castShadow = o.receiveShadow = true;
    }
  });
}

// ---------- размеры ботов: поверх значений из dev.ts ----------
scene.onBeforeRender = (...args) => {
  THREE.Scene.prototype.onBeforeRender.apply(scene, args);
  const inMatch = !$('hud').hidden;
  for (const bot of bots) {
    const enemy = inMatch && bot.team !== player.team;
    bot.mesh.scale.setScalar(enemy && dev('tiny') ? 0.6 : 1);
    (bot as unknown as { rig: { head: THREE.Object3D } }).rig.head.scale.setScalar(enemy && dev('bighead') ? 2.3 : 1);
  }
};

// ---------- кнопки меню тестера ----------
/** за спину ближайшего живого врага, лицом к нему */
function teleportBehind(): void {
  if (!playing || !player.alive) return;
  const target = aliveEnemies()
    .sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos))[0];
  if (!target) { ui.notice('Живых врагов нет', 1200); return; }
  const facing = target.mesh.rotation.y;
  player.pos.set(target.pos.x - Math.sin(facing) * 1.6, target.pos.y, target.pos.z - Math.cos(facing) * 1.6);
  map.collide(player.pos, 0.4);
  yaw = facing + Math.PI;
  pitch = 0;
  pending.yaw = pending.pitch = 0;
  vy = 0;
}

function instantBomb(): void {
  if (!playing || !bombMode()) { ui.notice('Только в режиме с бомбой', 1500); return; }
  if (freeze > 0 || roundOver > 0) { ui.notice('Дождитесь начала раунда', 1500); return; }
  worker = null;
  progress = 0;
  if (planted) { endRound(enemyOf(attackers), 'Бомба обезврежена'); return; }
  // на точке ставим под собой, иначе в центре выбранной точки
  const onSite = player.alive && map.sites.some((s) => near(player, s.center, s.radius));
  planted = (onSite ? player.pos : targetSite.center).clone();
  bomb.position.copy(planted).setY(planted.y + 0.13);
  bomb.visible = true;
  fuse = 35;
  ui.notice('Бомба установлена', 3000);
}

// перехватываем раньше обработчика из dev.ts
document.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>('#tm-panel button[data-run="teleport"], #tm-panel button[data-bomb]');
  if (!button) return;
  e.stopPropagation();
  if (button.dataset.run) teleportBehind();
  else instantBomb();
}, true);

// в dev.ts кнопка бомбы нарисована отключённой: включаем после каждой перерисовки окна
const testerPanel = document.getElementById('tm-panel');
if (testerPanel) {
  new MutationObserver(() => {
    const button = testerPanel.querySelector<HTMLButtonElement>('button[disabled]');
    if (!button) return;
    button.disabled = false;
    button.dataset.bomb = '1';
    button.textContent = 'Мгновенный плент/дефуз';
  }).observe(testerPanel, { childList: true });
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const paused = playing && ui.paused;
  if (paused) releaseAll();
  else if (playing) {
    applyLook(dt);
    update(dt);
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    if ((tracers[i].life -= dt) > 0) continue;
    scene.remove(tracers[i].line);
    tracers[i].line.geometry.dispose();
    tracers.splice(i, 1);
  }

  const inMatch = !$('hud').hidden;
  const scoped = inMatch && aiming && WEAPONS[player.weapon].slot === 'sniper';
  hero.visible = !inMatch;
  litMap();
  let fov = 40;
  const spectating = inMatch && updateSpectator(dt);
  if (spectating) {
    fov = 75;
  } else if (inMatch) {
    const bob = player.alive && !aiming ? Math.sin(bobPhase * 2) * 0.028 * bobAmount : 0;
    camera.position.copy(player.pos).setY(player.pos.y + eyeHeight + bob);
    camera.position.x += (Math.random() - 0.5) * shake * 0.12;
    camera.position.y += (Math.random() - 0.5) * shake * 0.12;
    camera.rotation.set(pitch, yaw, 0);
    const held = player.weapon;
    // приближение по прицелу только у снайперок и коллиматоров, у остальных лёгкое
    fov = !aiming ? (dev('fov') ? 110 : 75) : WEAPONS[held].slot === 'sniper' || hasReflex(held) ? WEAPONS[held].zoomFov : 58;
  } else {
    bots.forEach((b) => (b.mesh.visible = false));
    hero.rotation.y = heroYaw;
    if (setArenaMode()) rebuildMap(); // в лобби карта обычного размера
    camera.position.set(0, 1.3, HERO_Z + 3.4);
    camera.lookAt(0, 1.05, HERO_Z);
  }
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  $('scope').hidden = !scoped;
  blindScreen.style.opacity = String(playing && !dev('noflash') ? Math.min(1, blind) : 0);
  // внутри облака почти ничего не видно
  const inside = playing ? smokes.reduce((most, s) => Math.max(most,
    clamp01((GRENADES.smoke.radius - camera.position.distanceTo(s.pos)) / 1.5)
    * clamp01(s.age / 1.2) * clamp01((SMOKE_TIME - s.age) / 2)), 0) : 0;
  fogScreen.style.opacity = String(dev('noflash') ? 0 : inside * 0.92);
  syncSpectatorView(spectating);
  if (inMatch && !paused && !spectating) animateViewModel(dt);

  extras.frame(paused ? 0 : dt, camera, playing && !paused ? bots : [], player.pos, yaw, inMatch);
  renderer.clear();
  renderer.render(scene, camera);
  if (inMatch && (spectating || (player.alive && !scoped))) {
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
  }
  drawEsp(inMatch);
});
