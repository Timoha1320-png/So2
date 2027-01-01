import * as THREE from 'three';
import {
  Bot, allySlot, attackingTeam, botGoal, botWeapon, buildAgent, spawnFor,
} from './bots';
import type { Actor, BotWorld } from './bots';
import { DEFAULT_AGENTS, Economy, getSkin, patternTransform } from './economy';
import { buildMap } from './map';
import type { BombSite } from './map';
import {
  ANIM_TIME, ARMS_ORDER, CHARMS, DETAIL_PRESETS, KILLS_PER_LEVEL, KNIFE_ANIMS, MODES, RESOLUTION_PRESETS, SIDES,
  TDM_TARGET, WEAPONS, otherSide,
} from './types';
import type { CharmId, GameMode, GunId, KillEvent, KnifeId, PatternStyle, Side, Team, WeaponId } from './types';
import { initDevMenu } from './dev';
import { UI } from './ui';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const eco = new Economy();

// ---------- сцена ----------
const renderer = new THREE.WebGLRenderer({
  canvas: $('game') as HTMLCanvasElement,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.autoClear = false;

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
  camera.far = drawDistance;
  fog.near = drawDistance * 0.45;
  fog.far = drawDistance;
  resize();
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
applySettings();

const ui = new UI(eco, startMatch, applySettings);
initDevMenu(eco);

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
/** граната в руке; запас — одна на жизнь или раунд */
let holdingFlash = false;
let hasFlash = true;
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

/** узор по стилю скина; pattern сдвигает и поворачивает его так же, как на иконке */
function patterned(
  [a, b]: [string, string], repeat = 1, pattern?: number, style?: PatternStyle, glow = b,
): THREE.MeshLambertMaterial {
  const size = DETAIL_PRESETS[eco.data.settings.detail].textureSize;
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
  if (style === 'gradient' || style === 'gold') {
    // края совпадают, поэтому при повторе нет шва
    const stops = style === 'gold' ? [a, glow, b, a, b, glow, a] : [a, b, glow, b, a];
    const fill = g.createLinearGradient(0, 0, 64, 64);
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
    if (style === 'gold') for (let x = -64; x < 64; x += 16) line('rgba(255,255,255,.35)', 1.5, [x, 0, x + 64, 64]);
  } else if (style === 'neon') {
    for (let y = 8; y < 64; y += 32) {
      line(b, 5, [0, y + 12, 16, y, 32, y + 12, 48, y, 64, y + 12]);
      line(glow, 2, [0, y + 20, 64, y + 20]);
    }
  } else if (style === 'dragon') {
    g.strokeStyle = b;
    g.lineWidth = 3;
    for (let row = 0; row <= 5; row++) {
      for (let x = row % 2 ? 0 : 8; x <= 64; x += 16) {
        g.beginPath();
        g.arc(x, row * 13, 8, 0, Math.PI);
        g.stroke();
        g.fillStyle = glow;
        g.fillRect(x - 1.5, row * 13 + 2, 3, 3);
      }
    }
    line(glow, 3, [0, 32, 14, 20, 30, 40, 46, 24, 64, 32]);
  } else if (style === 'carbon') {
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        g.fillStyle = (x + y) % 16 ? b : 'rgba(0,0,0,.25)';
        g.fillRect(x, y, 7, 7);
      }
    }
    line(glow, 3, [0, 48, 64, 48]);
  } else if (style !== 'solid') {
    for (let x = -96; x <= 96; x += 32) line(b, 9, [x - 8, -8, x + 72, 72]);
  } else {
    line(b, 10, [0, 44, 64, 44]);
    line(glow, 3, [0, 55, 64, 55]);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (pattern !== undefined) {
    const t = patternTransform(pattern);
    tex.center.set(0.5, 0.5);
    tex.rotation = t.rotation;
    tex.offset.set(t.offsetX, t.offsetY);
  }
  const material = new THREE.MeshLambertMaterial({ map: tex });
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

/** Плоский клинок: x контура идёт вперёд, y вверх */
function blade(draw: (s: THREE.Shape) => void): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  draw(shape);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
  geo.translate(0, 0, -0.006);
  geo.rotateY(Math.PI / 2);
  return geo;
}

const polygon = (points: number[][]) =>
  blade((s) => {
    s.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  });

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
  const black = lambert(0x14161b);
  const edge = lambert(0x565c68);
  const grip = lambert(0x0a0b0e);
  add(body, polygon([[0, -0.024], [0.2, -0.024], [0.285, 0.018], [0.2, 0.027], [0, 0.027]]), black);
  add(body, polygon([[0.012, -0.027], [0.2, -0.027], [0.285, 0.018], [0.196, -0.017], [0.012, -0.017]]), edge).scale.x = 1.15;
  add(body, box(0.004, 0.007, 0.14), edge, 0.007, 0.01, -0.09); // дол
  add(body, box(0.004, 0.007, 0.14), edge, -0.007, 0.01, -0.09);
  add(body, box(0.026, 0.085, 0.016), edge, 0, 0, 0.008);
  add(body, box(0.03, 0.042, 0.13), grip, 0, 0, 0.08);
  for (let i = 0; i < 5; i++) add(body, box(0.034, 0.046, 0.008), black, 0, 0, 0.038 + i * 0.022);
  add(body, box(0.034, 0.05, 0.022), edge, 0, 0, 0.156);
}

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
  const brass = lambert(0xd4a017);
  const red = lambert(0xc0262d);
  const part = (to: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
    add(to, box(w, h, d), mat, x, y, z, rx);
  const tube = (to: THREE.Object3D, mat: THREE.Material, r: number, length: number, y: number, z: number, x = 0) =>
    add(to, new THREE.CylinderGeometry(r, r, length, 10), mat, x, y, z, Math.PI / 2);
  const grip = () => {
    part(body, dark, 0.048, 0.12, 0.062, 0, -0.098, 0.065, -0.28);
    add(body, new THREE.TorusGeometry(0.03, 0.005, 6, 14), dark, 0, -0.065, 0.005).rotation.y = Math.PI / 2;
  };
  const magazine = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
    mag = new THREE.Group();
    part(mag, mat, w, h, d, x, y, z, rx);
    mag.userData.at = [x, y, z];
    body.add(mag);
    return mag as THREE.Group;
  };
  /** патроны в боковом патронташе дробовика */
  const shells = (x: number) => {
    for (let i = 0; i < 4; i++) {
      add(body, new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8), red, x, 0.008, 0.04 - i * 0.03);
      add(body, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8), brass, x, -0.022, 0.04 - i * 0.03);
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
      shells(-0.046);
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
      shells(-0.048);
      return { mag, slide, tip: -0.53, side: 0.042, flash: 1.4, charmZ: -0.1 };
    }
    case 'm60': {
      part(body, paint, 0.09, 0.105, 0.36, 0, 0, -0.07);
      part(body, paint, 0.075, 0.03, 0.2, 0, 0.066, -0.08);
      tube(body, dark, 0.024, 0.36, 0.015, -0.43);
      tube(body, steel, 0.014, 0.26, -0.028, -0.38);
      tube(body, steel, 0.031, 0.05, 0.015, -0.62);
      for (const z of [-0.33, -0.27]) part(body, dark, 0.01, 0.07, 0.01, 0, 0.065, z);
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
      tube(body, lambert(0x38bdf8), 0.032, 0.004, 0.108, -0.257);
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
  const dark = lambert(0x23252b);
  const steel = lambert(0xaab0bc);
  const melee = WEAPONS[id].melee;
  const skin = eco.equippedSkin(id);
  const item = eco.equippedItem(id);
  const colors = skin?.colors ?? (melee ? ['#c9ced8', '#8a909c'] : ['#4a4f58', '#2b2f36']) as [string, string];
  const paint = skin ? patterned(colors, melee ? 5 : 1, item?.pattern, skin.style, skin.glow) : lambert(colors[0]);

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
      stickers.forEach((sid, i) => {
        const color = getSkin(sid)?.colors[0] ?? '#ffffff';
        add(body, new THREE.CircleGeometry(0.022, 12), lambert(color), -parts.side - 0.002, 0, 0.05 - i * 0.055)
          .rotation.y = -Math.PI / 2;
      });
      if (item?.charm) {
        charm = buildCharm(item.charm);
        charm.position.set(-parts.side - 0.012, -0.025, parts.charmZ);
        body.add(charm);
      }
      break;
    }
    case 'butterfly':
      add(body, polygon([[0, -0.022], [0.2, -0.022], [0.27, 0.005], [0.2, 0.022], [0, 0.022]]), paint);
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        add(pivot, box(0.02, 0.018, 0.19), dark, 0, side * 0.016, 0.095);
        add(pivot, box(0.024, 0.008, 0.13), paint, 0, side * 0.016, 0.095);
        add(pivot, box(0.028, 0.022, 0.02), steel, 0, side * 0.016, 0.19);
        body.add(pivot);
        handles.push(pivot);
      }
      break;
    case 'karambit': {
      add(body, blade((s) => {
        s.moveTo(0, 0.025);
        s.quadraticCurveTo(0.17, 0.07, 0.23, -0.11);
        s.quadraticCurveTo(0.12, 0.005, 0, -0.022);
      }), paint);
      add(body, box(0.032, 0.048, 0.08), dark, 0, 0, 0.04);
      add(body, box(0.03, 0.044, 0.07), dark, 0, -0.012, 0.105, 0.3);
      add(body, new THREE.TorusGeometry(0.034, 0.01, 8, 20), steel, 0, -0.035, 0.17).rotation.y = Math.PI / 2;
      break;
    }
    case 'm9':
      add(body, polygon([[0, -0.028], [0.23, -0.028], [0.3, 0.012], [0.22, 0.012], [0.19, 0.03],
        [0.15, 0.03], [0.135, 0.018], [0.12, 0.03], [0.105, 0.018], [0.09, 0.03], [0, 0.03]]), paint);
      add(body, box(0.03, 0.095, 0.018), steel, 0, 0.004, 0.008);
      add(body, new THREE.TorusGeometry(0.018, 0.005, 6, 14), steel, 0, 0.062, 0.008);
      add(body, new THREE.CylinderGeometry(0.022, 0.022, 0.13, 10), dark, 0, 0, 0.08, Math.PI / 2);
      break;
    case 'sting':
      add(body, polygon([[0, -0.018], [0.32, 0], [0, 0.018]]), paint);
      add(body, box(0.025, 0.08, 0.015), steel);
      add(body, new THREE.CylinderGeometry(0.018, 0.022, 0.13, 8), dark, 0, 0, 0.07, Math.PI / 2);
      add(body, new THREE.SphereGeometry(0.025, 10, 8), steel, 0, 0, 0.15);
      break;
    case 'daggers':
      for (let hand = 0; hand < 2; hand++) {
        const dagger = new THREE.Group();
        add(dagger, polygon([[0, -0.035], [0.08, -0.02], [0.17, 0], [0.08, 0.02], [0, 0.035]]), paint);
        add(dagger, box(0.02, 0.025, 0.05), steel, 0, 0, 0.02);
        add(dagger, box(0.1, 0.03, 0.03), dark, 0, 0, 0.055);
        const spin = new THREE.Group();
        spin.position.z = 0.055;
        dagger.position.z = -0.055;
        spin.add(dagger);
        spins.push(spin);
      }
      break;
    case 'jkommando':
      add(body, polygon([[0, -0.028], [0.19, -0.028], [0.26, 0.032], [0, 0.028]]), paint);
      add(body, box(0.032, 0.056, 0.15), dark, 0, -0.004, 0.075);
      add(body, box(0.036, 0.018, 0.1), paint, 0, -0.004, 0.08);
      break;
    case 'mantis':
      add(body, blade((s) => {
        s.moveTo(0, 0.02);
        s.quadraticCurveTo(0.06, 0.13, 0.27, 0.07);
        s.quadraticCurveTo(0.14, 0.06, 0.1, 0);
        s.lineTo(0, -0.025);
      }), paint);
      add(body, box(0.03, 0.045, 0.14), dark, 0, -0.012, 0.07, 0.15);
      add(body, new THREE.TorusGeometry(0.028, 0.009, 8, 18), paint, 0, -0.035, 0.165).rotation.y = Math.PI / 2;
      break;
    case 'kunai':
      add(body, polygon([[0, -0.012], [0.06, -0.038], [0.25, 0], [0.06, 0.038], [0, 0.012]]), paint);
      add(body, new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), dark, 0, 0, 0.065, Math.PI / 2);
      add(body, new THREE.CylinderGeometry(0.018, 0.018, 0.035, 8), paint, 0, 0, 0.07, Math.PI / 2);
      add(body, new THREE.TorusGeometry(0.03, 0.008, 8, 20), steel, 0, 0, 0.16).rotation.y = Math.PI / 2;
      break;
    case 'tanto':
      add(body, polygon([[0, -0.022], [0.24, -0.022], [0.3, 0.024], [0, 0.022]]), paint);
      add(body, new THREE.CylinderGeometry(0.038, 0.038, 0.012, 12), steel, 0, 0, 0.005, Math.PI / 2);
      add(body, box(0.028, 0.042, 0.16), dark, 0, 0, 0.09);
      add(body, box(0.032, 0.046, 0.03), paint, 0, 0, 0.155);
      break;
    case 'kukri':
      add(body, blade((s) => {
        s.moveTo(0, 0.018);
        s.quadraticCurveTo(0.1, 0.055, 0.19, 0.035);
        s.quadraticCurveTo(0.28, 0.01, 0.31, -0.085);
        s.quadraticCurveTo(0.23, -0.045, 0.12, -0.046);
        s.quadraticCurveTo(0.05, -0.04, 0, -0.02);
      }), paint);
      add(body, box(0.03, 0.044, 0.14), dark, 0, -0.005, 0.07, 0.1);
      add(body, box(0.036, 0.056, 0.022), steel, 0, -0.012, 0.145, 0.1);
      break;
    case 'stiletto':
      add(body, polygon([[0, -0.013], [0.28, -0.004], [0.33, 0], [0.28, 0.004], [0, 0.013]]), paint);
      add(body, box(0.02, 0.085, 0.012), steel);
      add(body, new THREE.CylinderGeometry(0.015, 0.018, 0.14, 8), dark, 0, 0, 0.075, Math.PI / 2);
      add(body, new THREE.CylinderGeometry(0.019, 0.019, 0.03, 8), paint, 0, 0, 0.14, Math.PI / 2);
      break;
    default: {
      const [len, barrel, magazine, stock, scope] = GUNS[id as GunId];
      const front = -len + 0.1;
      add(body, box(0.075, 0.095, len), paint, 0, 0, -len / 2 + 0.1);
      add(body, box(0.035, 0.035, barrel), dark, 0, 0.02, front - barrel / 2);
      add(body, box(0.05, 0.13, 0.065), dark, 0, -0.095, 0.06, -0.25); // рукоять
      if (WEAPONS[id].slot !== 'shotgun') {
        mag = new THREE.Group();
        if (magazine) {
          add(mag, box(0.05, magazine[1], magazine[0]), id === 'akr' ? paint : dark, 0, -0.05 - magazine[1] / 2, -0.11, magazine[2]);
          mag.userData.at = [0, -0.05 - magazine[1] / 2, -0.11];
        } else {
          add(mag, box(0.036, 0.11, 0.045), steel, 0, -0.095, 0.06, -0.25); // спрятан в рукояти
          mag.userData.at = [0, -0.095, 0.06];
        }
        body.add(mag);
      }
      slide = new THREE.Group();
      if (WEAPONS[id].slot === 'pistol') {
        add(slide, box(0.079, 0.032, len), paint, 0, 0.036, -len / 2 + 0.1);
        add(slide, box(0.082, 0.016, 0.035), dark, 0, 0.04, 0.07); // насечка
        add(slide, box(0.012, 0.014, 0.012), dark, 0, 0.058, front + 0.02); // мушка
      } else {
        add(body, box(0.004, 0.024, 0.12), dark, -0.039, 0.028, -0.08); // окно затвора
        add(slide, box(0.022, 0.018, 0.045), steel, -0.047, 0.028, -0.11);
      }
      body.add(slide);
      const tip = id === 'val' ? front - 0.32 : front - barrel;
      muzzle = buildFlash(id === 'val' || id === 'usp' ? 0.5 : ['shotgun', 'sniper'].includes(WEAPONS[id].slot) ? 1.4 : 1);
      muzzle.position.set(0, 0.02, tip - 0.01);
      body.add(muzzle);
      if (stock) add(body, box(0.065, 0.085, 0.19), paint, 0, -0.025, 0.19);
      if (scope) add(body, box(0.045, 0.05, 0.2), dark, 0, 0.085, -0.1);
      if (id === 'val') add(body, box(0.065, 0.065, 0.3), dark, 0, 0.02, front - 0.17);
      if (WEAPONS[id].slot === 'shotgun') add(body, box(0.06, 0.05, 0.16), paint, 0, -0.035, front - 0.12);
      stickers.forEach((sid, i) => {
        const color = getSkin(sid)?.colors[0] ?? '#ffffff';
        add(body, new THREE.CircleGeometry(0.022, 12), lambert(color), -0.039, 0, 0.04 - i * 0.055).rotation.y = -Math.PI / 2;
      });
      if (item?.charm) {
        charm = buildCharm(item.charm);
        charm.position.set(-0.047, -0.025, -0.06);
        body.add(charm);
      }
    }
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
  return { group, handles, spins, mag, charm, slide, flash: muzzle };
}

function dispose(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshLambertMaterial;
    mesh.geometry.dispose();
    mat.map?.dispose();
    mat.dispose();
  });
}

let model: Model | null = null;
let rightArm = new THREE.Group();
let leftArm = new THREE.Group();
/** исходное положение левой руки */
const leftRest = new THREE.Vector3();

const GUN_POS = new THREE.Vector3(0.22, -0.18, -0.45);

function buildArm(): THREE.Group {
  const side = playing ? matchSide : eco.data.side;
  const gloves = eco.equippedGloves();
  const glovePattern = eco.data.items.find((i) => i.uid === eco.data.gloves)?.pattern;
  const glovePaint = () => gloves
    ? patterned(gloves.colors, 2, glovePattern, gloves.style, gloves.glow)
    : lambert(SIDES[side].glove);
  const agent = eco.equippedAgent(side);
  const sleeve = agent === DEFAULT_AGENTS[side] ? SIDES[side].sleeve : agent.colors[0];
  const arm = new THREE.Group();
  add(arm, box(0.082, 0.082, 0.11), glovePaint());
  if (gloves?.glow) add(arm, box(0.086, 0.014, 0.03), lambert(gloves.glow), 0, 0.044, -0.025); // накладка на костяшках
  add(arm, box(0.1, 0.1, 0.35), lambert(sleeve), 0.04, -0.07, 0.21);
  return arm;
}

function buildViewModel(): void {
  dispose(viewModel);
  viewModel.clear();
  const id = player.weapon;
  const w = WEAPONS[id];
  if (holdingFlash) {
    const group = buildSolar();
    model = { group, handles: [], spins: [], mag: null, charm: null, slide: null, flash: null };
    rightArm = buildArm();
    leftArm = buildArm();
    rightArm.position.set(0.01, -0.07, 0.06);
    leftArm.position.set(-0.24, -0.5, 0.05);
    viewModel.add(group, rightArm, leftArm);
    return;
  }
  model = buildWeapon(id, eco.equippedItem(id)?.stickers);
  rightArm = buildArm();
  leftArm = buildArm();
  rightArm.position.set(0.01, -0.07, 0.1);

  if (id === 'daggers') {
    // каждый кинжал в своей руке
    model.spins.forEach((spin, hand) => {
      const holder = new THREE.Group();
      holder.position.x = hand ? -0.36 : 0;
      spin.rotation.order = 'YXZ';
      const tilt = new THREE.Group();
      tilt.rotation.set(0.25, hand ? -0.35 : 0.45, 0);
      tilt.add(spin);
      const arm = hand ? leftArm : rightArm;
      arm.position.set(0.01, -0.06, 0.09);
      holder.add(tilt, arm);
      viewModel.add(holder);
    });
    leftRest.copy(leftArm.position);
    return;
  }
  if (w.melee) {
    model.group.rotation.set(0.15, 0.75, -0.2);
    model.group.scale.setScalar(1.2);
  }
  // у пистолетов и ножей левая рука ждёт под экраном
  if (w.melee || w.slot === 'pistol') leftRest.set(-0.24, -0.5, 0.05);
  else leftRest.set(-0.06, -0.07, -0.2);
  leftArm.position.copy(leftRest);
  viewModel.add(model.group, rightArm, leftArm);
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
  holdingFlash = false;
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
  player.pos.copy(at);
  player.hp = 100;
  player.alive = true;
  yaw = lastYaw = matchSide === 'T' ? 0 : Math.PI;
  pitch = lastPitch = 0;
  vy = 0;
  jumping = false;
  hasFlash = true;
  jumpLag = landDip = 0;
  for (const w of Object.values(WEAPONS)) ammo[w.id] = { ammo: w.mag, reserve: w.reserve };
  setWeapon(player.weapon);
}

const startPistol = (): WeaponId => (matchSide === 'T' ? 'g22' : 'usp');

function showObjective(): string {
  const task = mode === 'duel' ? 'уничтожьте противников'
    : bombMode() ? SIDES[matchSide].bombTask
      : mode === 'arms' ? 'пройдите всё оружие первым' : `наберите ${TDM_TARGET} убийств`;
  $('objective').textContent = `${matchSide}: ${task}`;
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
    bot.weapon = botWeapon(botSide, m);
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
  attackers = attackingTeam(side);
  round = 0;
  money = 800;
  time = 600;
  freeze = roundOver = 0;
  bomb.visible = false;
  planted = null;
  releaseAll();
  clearGrenades();
  playing = true;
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
  if (!player.alive) primary = startPistol();
  player.weapon = primary;
  freeze = 7;
  roundOver = 0;
  time = mode === 'duel' ? 60 : 100;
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
  eco.recordMatch(player.kills, won);
  ui.showResult(won ? 'Победа' : 'Поражение', `Счёт ${score.ally}:${score.enemy}, ваших убийств: ${player.kills}. Заберите награду в лобби.`);
}

function damage(attacker: Actor, victim: Actor, amount: number, flags: KillEvent['flags'] = {}): void {
  if (!playing || !victim.alive || freeze > 0 || roundOver > 0) return;
  victim.hp -= amount;
  if (victim === player) ui.damageFlash();
  if (victim.hp > 0) return;

  victim.alive = false;
  victim.respawn = victim === player ? 0.8 : 1;
  if (victim !== player) (victim as Bot).mesh.visible = false;
  else { releaseAll(); ui.notice('Вы убиты'); }
  attacker.kills++;
  const nameOf = (a: Actor) => (a === player ? $('nickname').textContent ?? '' : (a as Bot).name);
  ui.killFeed({
    killer: nameOf(attacker), victim: nameOf(victim), killerTeam: attacker.team, victimTeam: victim.team,
    weapon: attacker.weapon, flags,
  });
  if (victim === player) matchDeaths++;
  if (attacker === player) {
    eco.recordKill(player.weapon);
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

const world: BotWorld = {
  map,
  actors,
  damage,
  tracer(from, to) {
    tracer(from, to);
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
      if (planted) endRound(enemyOf(attackers), 'Бомба обезврежена');
      else {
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

// ---------- граната Flash «Solar» ----------
/** граната есть только у владельцев скина Solar; false — выдавать всем */
const FLASH_NEEDS_SKIN = true;
const FUSE = 1.6;
const STUN = 3;
const FLASH_RANGE = 18;

function buildSolar(): THREE.Group {
  const group = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: 0xd4a017, emissive: 0x4a3200 });
  const light = new THREE.MeshLambertMaterial({ color: 0xfef3c7, emissive: 0x8a7a40 });
  add(group, new THREE.CylinderGeometry(0.038, 0.038, 0.11, 14), gold);
  for (const y of [-0.035, 0.035]) add(group, new THREE.CylinderGeometry(0.041, 0.041, 0.012, 14), light, 0, y);
  add(group, new THREE.CylinderGeometry(0.018, 0.024, 0.03, 10), light, 0, 0.07);
  add(group, box(0.012, 0.075, 0.018), gold, 0, 0.045, 0.043);
  add(group, new THREE.TorusGeometry(0.018, 0.004, 6, 14), light, 0.024, 0.088);
  return group;
}

const grenades: { mesh: THREE.Group; vel: THREE.Vector3; fuse: number }[] = [];
const stunned = new Map<Bot, number>();
let blind = 0;

const flashButton = document.createElement('button');
flashButton.id = 'btn-grenade';
flashButton.className = 'act';
flashButton.textContent = 'Solar';
flashButton.hidden = true;
flashButton.style.cssText = 'right:calc(100px + var(--sar));bottom:calc(185px + var(--sab));' +
  'width:56px;height:56px;border-color:#facc15;color:#fde68a';
const blindScreen = document.createElement('div');
blindScreen.style.cssText = 'inset:0;pointer-events:none;background:#fffbeb;opacity:0';
$('hud').prepend(blindScreen);
$('hud').append(flashButton);

const canFlash = (): boolean =>
  hasFlash && mode !== 'arms' && (!FLASH_NEEDS_SKIN || eco.data.items.some((i) => i.skinId === 'grenade-solar'));

function toggleFlash(): void {
  if (holdingFlash) return setWeapon(player.weapon);
  if (!canFlash()) return;
  holdingFlash = true;
  aiming = false;
  reloading = 0;
  inspectTime = -1;
  flash = 0;
  drawTime = 0;
  buildViewModel();
}

function throwFlash(): void {
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const mesh = buildSolar();
  mesh.scale.setScalar(1.6);
  mesh.position.copy(camera.position).addScaledVector(dir, 0.4);
  scene.add(mesh);
  const vel = dir.multiplyScalar(16);
  vel.y += 3;
  grenades.push({ mesh, vel, fuse: FUSE });
  hasFlash = false;
  setWeapon(player.weapon);
  // палец остаётся на «Огонь»: не даём сразу начать стрелять
  for (const [touch, role] of roles) if (role === 'fire') roles.set(touch, 'look');
}

function detonate(at: THREE.Vector3): void {
  shotSound(1, 5000);
  for (const b of bots) {
    const head = b.pos.clone().setY(b.pos.y + 1.6);
    if (b.alive && b.team !== player.team && head.distanceTo(at) < FLASH_RANGE && map.lineOfSight(at, head)) stunned.set(b, STUN);
  }
  const eyes = player.pos.clone().setY(player.pos.y + 1.6);
  const to = at.clone().sub(eyes);
  const facing = camera.getWorldDirection(new THREE.Vector3()).dot(to.clone().normalize());
  if (player.alive && to.length() < FLASH_RANGE && facing > 0.3 && map.lineOfSight(eyes, at)) blind = 2;
}

function updateGrenades(dt: number): void {
  blind = Math.max(0, blind - dt);
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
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
    if ((g.fuse -= dt) > 0) continue;
    detonate(g.mesh.position);
    scene.remove(g.mesh);
    dispose(g.mesh);
    grenades.splice(i, 1);
  }
}

function clearGrenades(): void {
  grenades.forEach((g) => { scene.remove(g.mesh); dispose(g.mesh); });
  grenades.length = 0;
  stunned.clear();
  blind = 0;
}

/** толщина препятствия, которую пуля ещё пробивает, в метрах карты */
const WALLBANG_THICKNESS = 1.2;

function reload(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (holdingFlash || w.melee || reloading > 0 || a.ammo >= w.mag || a.reserve <= 0) return;
  reloading = w.reload;
  aiming = false;
  inspectTime = -1;
}

function shoot(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (cooldown > 0 || reloading > 0 || freeze > 0) return;
  if (holdingFlash) return throwFlash();
  if (!w.melee) {
    if (a.ammo <= 0) { reload(); return; }
    a.ammo--;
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

  const spread = w.spread * (aiming ? 0.3 : w.slot === 'sniper' ? 12 : 1);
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
    vy = 6.2;
    jumping = true;
  }
  if (id === 'btn-grenade') toggleFlash();
  if (id === 'btn-reload') reload();
  if (id === 'btn-aim' && !holdingFlash && WEAPONS[player.weapon].zoomFov && reloading <= 0) {
    aiming = !aiming;
    inspectTime = -1;
  }
  if (id === 'btn-inspect' && !holdingFlash && reloading <= 0 && !aiming) inspectTime = 0;
  if (id === 'btn-knife' && mode !== 'arms') setWeapon(WEAPONS[player.weapon].melee ? primary : eco.data.knife);
}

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
      const k = 0.005 * (camera.fov / 75) * eco.data.settings.sensitivity;
      yaw -= (t.clientX - p.x) * k;
      pitch = THREE.MathUtils.clamp(pitch - (t.clientY - p.y) * k, -1.45, 1.45);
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
  }, held);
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
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  player.pos.x += (move.x * cos + move.y * sin) * speed * dt;
  player.pos.z += (move.y * cos - move.x * sin) * speed * dt;
  map.collide(player.pos, 0.4);

  const walking = Math.min(1, Math.hypot(move.x, move.y)) * (speed > 0 && vy === 0 ? 1 : 0);
  bobAmount += (walking - bobAmount) * Math.min(1, dt * 8);
  bobPhase += dt * speed * 2 * walking;

  vy -= 18 * dt;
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

  updatePlayer(dt);
  firePressed = false;
  updateGrenades(dt);
  if (freeze <= 0) {
    for (const b of bots) {
      // ослеплённый бот стоит и не стреляет
      const left = stunned.get(b) ?? 0;
      if (left > 0) stunned.set(b, left - dt);
      else b.update(dt, world);
    }
  }
  if (!playing) return;

  $('btn-use').hidden = !canUse(player);
  $('btn-use').textContent = planted ? 'Разминировать' : 'Установить';
  $('btn-aim').classList.toggle('on', aiming);
  flashButton.hidden = !player.alive || !canFlash();
  flashButton.classList.toggle('on', holdingFlash);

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

/** у каждого ножа свои движения: доставание, удар и осмотр */
function animateKnife(m: Model, pose: Pose): void {
  const style = KNIFE_ANIMS[player.weapon as KnifeId];
  const draw = clamp01(drawTime / ANIM_TIME.draw);
  const hit = attackTime < ANIM_TIME.attack ? Math.sin((attackTime / ANIM_TIME.attack) * Math.PI) : 0;
  const t = inspectTime < 0 ? 0 : clamp01(inspectTime / ANIM_TIME.inspect);
  const show = inspectTime < 0 ? 0 : seg(t, 0, 0.15) - seg(t, 0.85, 1);

  if (style === 'dual') {
    m.spins.forEach((spin, hand) => {
      const dir = hand ? -1 : 1;
      // удары по очереди правой и левой
      const stab = attackCount % 2 === hand ? hit : 0;
      const holder = spin.parent!.parent!;
      holder.position.set((hand ? -0.36 : 0) + dir * (-0.1 * stab - 0.08 * show), 0.05 * show, -0.17 * stab);
      holder.rotation.set(-0.25 * stab, dir * 0.15 * show, dir * 0.4 * stab);
      spin.rotation.set(
        dir * TURN * 2 * (1 - ease(draw)) + TURN * 2 * seg(t, 0.1 + hand * 0.08, 0.42 + hand * 0.08),
        dir * bump(t, 0.5, 0.9) * 0.9,
        dir * TURN * seg(t, 0.6, 0.85),
      );
    });
    return;
  }

  pose.pos.x -= hit * 0.18 + show * 0.1;
  pose.pos.y += show * 0.04;
  pose.pos.z -= hit * 0.15;
  pose.rot.x -= hit * 0.4;
  pose.rot.y += hit * 0.8;
  pose.rot.z += hit * 0.5 * (attackCount % 2 ? 1 : -1);

  const spin = m.spins[0];
  spin.rotation.set(0, 0, 0);
  const pivot = PIVOTS[player.weapon as KnifeId] ?? [0, 0, 0.07];
  spin.position.set(...pivot);

  if (style === 'flip') {
    const open = seg(drawTime, 0.1, ANIM_TIME.draw);
    const fold = (1 - open) * Math.PI;
    const right = TURN * (seg(t, 0.05, 0.3) + seg(t, 0.55, 0.75));
    const left = TURN * (seg(t, 0.3, 0.5) + seg(t, 0.75, 0.95));
    const flick = attackTime < ANIM_TIME.attack ? hit * 2.2 : 0;
    m.handles[0].rotation.x = -fold - left;
    m.handles[1].rotation.x = fold + right + flick;
    spin.rotation.z = TURN * seg(t, 0.4, 0.65);
    spin.rotation.y = show * 0.5;
  } else if (style === 'ring') {
    // прокрутка на пальце вокруг кольца
    spin.rotation.x = TURN * (1 - ease(draw)) + TURN * 3 * seg(t, 0.08, 0.35) - TURN * 2 * seg(t, 0.68, 0.92);
    spin.rotation.z = show * 0.4 * Math.sin(t * TURN * 1.5);
    spin.rotation.y = bump(t, 0.35, 0.68) * 1.1;
  } else {
    const air = clamp01((t - 0.45) / 0.33);
    spin.rotation.x = (1 - ease(draw)) * Math.PI + TURN * 2 * ease(air);
    spin.rotation.z = bump(t, 0.1, 0.45) * 1.4 - bump(t, 0.8, 0.97) * 0.4;
    spin.rotation.y = bump(t, 0.12, 0.45) * 0.8;
    spin.position.y += Math.sin(air * Math.PI) * 0.17;
  }
}

function animateGun(m: Model, pose: Pose): void {
  const w = WEAPONS[player.weapon];
  const draw = 1 - seg(drawTime, 0, ANIM_TIME.draw * 0.7);
  pose.pos.z += recoil * 0.07;
  pose.rot.x += recoil * 0.12 - draw * 0.6;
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
      leftArm.position.lerp(new THREE.Vector3(x - 0.04, y - 0.05 - out * 0.4, z), reach);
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
    rightArm.position.set(0.01, -0.07 + bolt * 0.08, 0.1 - bolt * 0.14);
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

function animateViewModel(dt: number): void {
  if (!model || dt <= 0) return;
  drawTime += dt;
  attackTime += dt;
  recoil = Math.max(0, recoil - dt * 8);
  if (inspectTime >= 0 && (inspectTime += dt) > ANIM_TIME.inspect) inspectTime = -1;

  // отставание оружия от поворота камеры
  const smooth = Math.min(1, dt * 10);
  swayX += (THREE.MathUtils.clamp((yaw - lastYaw) * 0.35, -0.035, 0.035) - swayX) * smooth;
  swayY += (THREE.MathUtils.clamp((pitch - lastPitch) * 0.35, -0.03, 0.03) - swayY) * smooth;
  lastYaw = yaw;
  lastPitch = pitch;

  const calm = aiming ? 0.25 : 1;
  const breathe = Math.sin(clock.elapsedTime * 1.6) * 0.002;
  const pose: Pose = { pos: GUN_POS.clone(), rot: new THREE.Euler() };
  if (aiming) pose.pos.x = 0.05;
  pose.pos.x += Math.sin(bobPhase) * 0.014 * bobAmount * calm - swayX * calm;
  pose.pos.y += (breathe - Math.abs(Math.cos(bobPhase)) * 0.016 * bobAmount) * calm - swayY * calm;
  pose.rot.z += Math.sin(bobPhase) * 0.02 * bobAmount * calm;
  // в прыжке оружие отстаёт, при приземлении проседает
  jumpLag += (THREE.MathUtils.clamp(-vy * 0.007, -0.035, 0.035) - jumpLag) * smooth;
  landDip = Math.max(0, landDip - dt * 4);
  const dip = Math.sin(landDip * Math.PI);
  pose.pos.y += (jumpLag - dip * 0.045) * calm;
  pose.rot.x += (jumpLag * 1.5 - dip * 0.06) * calm;
  if (!holdingFlash) rightArm.position.y = player.weapon === 'daggers' ? -0.06 : -0.07;

  if (holdingFlash) {
    // замах при доставании
    pose.pos.y -= 0.2 * (1 - clamp01(drawTime / 0.3));
  } else if (WEAPONS[player.weapon].melee) {
    if (player.weapon !== 'daggers') rightArm.position.set(0.01, -0.07, 0.1);
    animateKnife(model, pose);
  } else {
    rightArm.position.set(0.01, -0.07, 0.1);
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

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const paused = playing && ui.paused;
  if (paused) releaseAll();
  else if (playing) update(dt);

  for (let i = tracers.length - 1; i >= 0; i--) {
    if ((tracers[i].life -= dt) > 0) continue;
    scene.remove(tracers[i].line);
    tracers[i].line.geometry.dispose();
    tracers.splice(i, 1);
  }

  const inMatch = !$('hud').hidden;
  const scoped = inMatch && aiming && WEAPONS[player.weapon].slot === 'sniper';
  hero.visible = !inMatch;
  let fov = 40;
  if (inMatch) {
    const bob = player.alive && !aiming ? Math.sin(bobPhase * 2) * 0.028 * bobAmount : 0;
    camera.position.copy(player.pos).setY(player.pos.y + (player.alive ? 1.6 : 0.4) + bob);
    camera.rotation.set(pitch, yaw, 0);
    fov = aiming ? WEAPONS[player.weapon].zoomFov : 75;
  } else {
    bots.forEach((b) => (b.mesh.visible = false));
    hero.rotation.y = heroYaw;
    camera.position.set(0, 1.3, HERO_Z + 3.4);
    camera.lookAt(0, 1.05, HERO_Z);
  }
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  $('scope').hidden = !scoped;
  blindScreen.style.opacity = String(playing ? Math.min(1, blind) : 0);
  if (inMatch && !paused) animateViewModel(dt);

  renderer.clear();
  renderer.render(scene, camera);
  if (inMatch && player.alive && !scoped) {
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
  }
});
