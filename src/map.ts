import * as THREE from 'three';

export interface BombSite { id: 'A' | 'B'; center: THREE.Vector3; radius: number; }

export interface GameMap {
  /** название текущей карты */
  name: string;
  group: THREE.Group;
  colliders: THREE.Box3[];
  spawns: { ally: THREE.Vector3[]; enemy: THREE.Vector3[] };
  sites: BombSite[];
  covers: THREE.Vector3[];
  collide(pos: THREE.Vector3, radius: number): void;
  groundHeight(pos: THREE.Vector3, radius: number): number;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[];
}

/** половина стороны арены */
const HALF = 54; // арена 108×108 м, в 1.8 раза больше прежней
/** клетка навигации */
const CELL = 1.25;
const GRID = Math.ceil((HALF * 2) / CELL);

type Pattern = 'brick' | 'stone' | 'planks' | 'metal' | 'concrete' | 'crate' | 'logs' | 'ice' | 'panel' | 'noise' | 'tiles' | 'grass' | 'snow';

/** Рисуем в координатах 128×128, реальный размер зависит от детализации */
function texture(size: number, base: string, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.scale(size / 128, size / 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < size * 8; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.1)';
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  draw(g);
  // мягкий свет сверху и тень снизу дают объём
  const shade = g.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(255,245,210,.14)');
  shade.addColorStop(1, 'rgba(40,10,70,.14)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawPattern(g: CanvasRenderingContext2D, pattern: Pattern, line: string): void {
  g.strokeStyle = line;
  g.fillStyle = line;
  g.lineWidth = 3;
  const seg = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  const r = (n: number) => Math.random() * n;
  const tint = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = `hsla(${Math.random() < 0.5 ? 15 : 48},95%,${35 + r(40)}%,${0.08 + r(0.2)})`;
    g.fillRect(x, y, w, h);
    g.fillStyle = line;
  };
  if (pattern === 'brick') {
    for (let y = 0; y < 4; y++) for (let x = y % 2 ? -32 : 0; x < 128; x += 64) tint(x, y * 32, 64, 32);
  } else if (pattern === 'tiles') {
    for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) tint(x, y, 32, 32);
  } else if (pattern === 'stone') {
    for (let y = 0; y < 3; y++) for (let x = 0; x < 128; x += 43) tint(x, y * 43, 43, 43);
  } else if (pattern === 'planks' || pattern === 'crate' || pattern === 'logs') {
    for (let x = 0; x < 128; x += 21) tint(x, 0, 21, 128);
    g.lineWidth = 1;
    g.globalAlpha = 0.45;
    for (let i = 0; i < 40; i++) {
      const x = r(128);
      const y = r(128);
      if (pattern === 'logs') seg(x, y, x + 10 + r(25), y + r(2));
      else seg(x, y, x + r(2), y + 10 + r(25));
    }
    g.globalAlpha = 1;
    g.lineWidth = 3;
  } else if (pattern === 'concrete' || pattern === 'metal' || pattern === 'panel') {
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(60,35,20,.1)';
      g.beginPath();
      g.arc(r(128), r(128), 4 + r(18), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = line;
  }
  switch (pattern) {
    case 'grass':
      g.lineWidth = 1.5;
      for (let i = 0; i < 650; i++) {
        const x = r(128);
        const y = r(128);
        g.strokeStyle = `hsl(${80 + r(55)},75%,${28 + r(35)}%)`;
        seg(x, y, x + r(4) - 2, y - 3 - r(5));
      }
      for (let i = 0; i < 14; i++) {
        g.fillStyle = ['#ffe83d', '#ffffff', '#ff6fa8'][i % 3];
        g.fillRect(r(126), r(126), 2, 2);
      }
      break;
    case 'snow':
      for (let i = 0; i < 160; i++) {
        g.fillStyle = i % 3 ? '#ffffff' : 'rgba(110,175,255,.35)';
        g.fillRect(r(126), r(126), 1 + r(2), 1 + r(2));
      }
      break;
    case 'brick':
      for (let y = 0; y < 4; y++) {
        seg(0, y * 32, 128, y * 32);
        for (let x = y % 2 ? 32 : 0; x <= 128; x += 64) seg(x, y * 32, x, y * 32 + 32);
      }
      break;
    case 'stone':
      for (let y = 0; y < 3; y++) {
        seg(0, y * 43, 128, y * 43);
        for (let x = (y * 27) % 50; x < 128; x += 50) seg(x, y * 43, x + 8, y * 43 + 43);
      }
      break;
    case 'planks':
      for (let x = 0; x <= 128; x += 21) seg(x, 0, x, 128);
      seg(0, 20, 128, 20);
      seg(0, 108, 128, 108);
      break;
    case 'logs':
      g.lineWidth = 6;
      for (let y = 0; y <= 128; y += 26) seg(0, y, 128, y);
      break;
    case 'metal':
      g.lineWidth = 5;
      for (let x = 8; x < 128; x += 16) seg(x, 0, x, 128);
      break;
    case 'concrete':
      g.lineWidth = 2;
      seg(0, 64, 128, 64);
      seg(64, 0, 64, 128);
      for (const [x, y] of [[10, 10], [118, 10], [10, 118], [118, 118]]) g.fillRect(x - 2, y - 2, 5, 5);
      break;
    case 'crate':
      g.lineWidth = 10;
      g.strokeRect(5, 5, 118, 118);
      seg(10, 10, 118, 118);
      break;
    case 'ice':
      g.lineWidth = 2;
      seg(10, 0, 50, 60); seg(50, 60, 30, 128); seg(50, 60, 128, 80); seg(90, 0, 80, 40);
      break;
    case 'panel':
      g.lineWidth = 6;
      g.strokeRect(3, 3, 122, 122);
      g.fillRect(0, 96, 128, 14);
      break;
    case 'tiles':
      g.lineWidth = 2;
      for (let p = 0; p <= 128; p += 32) { seg(p, 0, p, 128); seg(0, p, 128, p); }
      break;
    default:
      break;
  }
}

interface Surface { base: string; line: string; pattern: Pattern; }
const surf = (base: string, line: string, pattern: Pattern): Surface => ({ base, line, pattern });

interface Kit {
  mat(s: Surface): THREE.MeshLambertMaterial;
  flat(color: number): THREE.MeshLambertMaterial;
  glow(color: number): THREE.MeshBasicMaterial;
  /** препятствие; y — высота основания */
  block(x: number, z: number, w: number, h: number, d: number, m: THREE.Material, y?: number): void;
  /** декорация без столкновений */
  deco(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh;
  box(x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material): THREE.Mesh;
  /** круглое препятствие */
  pillar(x: number, z: number, r: number, h: number, m: THREE.Material): void;
  /** ящики: x, z, размер */
  crates(list: [number, number, number][], s: Surface): void;
}

interface Theme {
  name: string;
  sky: number;
  floor: Surface;
  wall: Surface;
  wallHeight: number;
  light: [sky: number, ground: number, intensity: number, sun: number, sunIntensity: number];
  sites: [[number, number], [number, number]];
  build(k: Kit): void;
}

/** пленты одинаковы на всех картах */
const SITES: [number, number][] = [[-32, -28], [32, -28]];

/** общая тактическая планировка; T на юге (z > 0), CT на севере */
function layout(k: Kit, wallS: Surface, height: number): void {
  const wall = k.mat(wallS);
  const h = Math.max(4.5, height);
  const crate = surf('#9a6b3d', '#5d3d20', 'crate');
  const seg = (x1: number, x2: number, z1: number, z2: number) =>
    k.block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1), h, Math.abs(z2 - z1), wall);

  // щиты у баз: прострела со спавна на спавн нет
  for (const z of [-38, 38]) seg(-14, 14, z - 0.75, z + 0.75);
  // мид: центральный блок, окна и перегородка перед вторым плентом
  seg(-4.5, 4.5, 0, 7);
  seg(-6, 6, -18.75, -17.25);
  seg(-5, 5, 21.25, 22.75);
  seg(-1.5, 1.5, -34, -23);

  for (const s of [-1, 1]) {
    // границы мида с проходами на шорт
    seg(s * 16.25, s * 17.75, -16, -4);
    seg(s * 16.25, s * 17.75, 4, 30);
    // зигзаг лонга и туннеля
    seg(s * 17.75, s * 38, 9.25, 10.75);
    seg(s * 34, s * 54, -6.75, -5.25);

    // плент: входы с юга (у края), с севера (у мида) и сбоку
    seg(s * 23, s * 34, -19.75, -18.25);
    seg(s * 39, s * 42, -19.75, -18.25);
    seg(s * 29, s * 42, -38.75, -37.25);
    seg(s * 41, s * 42.5, -37.25, -19.75);
    seg(s * 22.25, s * 23.75, -37.25, -31);
    seg(s * 22.25, s * 23.75, -25, -19.75);
    for (const [dx, dz] of [[-5, -5], [5, 5]]) k.pillar(s * 32 + dx, -28 + dz, 0.9, h, wall);

    // ящики и угловые укрытия
    k.crates([
      [s * 37, -31, 2.4], [s * 27, -24, 2.4], [s * 32, -34, 1.6], [s * 39.5, -22, 1.4],
      [s * 46, 20, 2.4], [s * 43, 4, 1.6], [s * 50, -14, 2.4], [s * 24, 2, 1.6], [s * 29, -12, 2.4],
      [s * 26, 22, 2.4], [s * 37, 32, 1.6], [s * 48, -32, 2.4], [s * 20, -30, 1.4],
      [s * 13, 13, 1.6], [s * 9, -8, 2.4], [s * 13, -27, 1.4], [s * 20, 42, 2.4], [s * 20, -44, 2.4],
    ], crate);
    // Г-образные углы
    seg(s * 44, s * 50, 31.25, 32.75);
    seg(s * 44, s * 45.5, 32.75, 37);
  }
  // крыша туннеля B (без столкновений)
  k.box(45, h + 0.2, -6, 18, 0.4, 20, wall);
  k.box(28, h + 0.2, 10, 22, 0.4, 8, wall);
}

// ---------- общие декорации ----------
const palm = (k: Kit, x: number, z: number) => {
  k.pillar(x, z, 0.3, 6, k.flat(0x7a5a34));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = k.deco(new THREE.ConeGeometry(0.45, 3, 4), k.flat(0x4f8a3a),
      x + Math.cos(a) * 1.3, 5.9, z + Math.sin(a) * 1.3);
    leaf.rotation.set(Math.sin(a) * 1.8, 0, -Math.cos(a) * 1.8);
  }
};

const fir = (k: Kit, x: number, z: number) => {
  k.pillar(x, z, 0.3, 2, k.flat(0x5a3d28));
  [[1.8, 2.4], [1.4, 3.6], [1, 4.7]].forEach(([r, y]) => {
    k.deco(new THREE.ConeGeometry(r, 1.8, 8), k.flat(0x24503a), x, y, z);
    k.deco(new THREE.ConeGeometry(r * 0.5, 0.7, 8), k.flat(0xf2f7ff), x, y + 0.65, z);
  });
};

const sakura = (k: Kit, x: number, z: number) => {
  k.pillar(x, z, 0.35, 3, k.flat(0x4a2f2a));
  [[0, 4, 0, 1.8], [1.3, 3.6, 0.5, 1.2], [-1.2, 3.7, -0.6, 1.3], [0.2, 4.9, 0.3, 1.1]].forEach(([dx, y, dz, r], i) => {
    k.deco(new THREE.IcosahedronGeometry(r, 0), k.flat(i % 2 ? 0xffc4dc : 0xf78fb8), x + dx, y, z + dz);
  });
};

/** дом: коробка с четырёхскатной крышей */
const house = (k: Kit, x: number, z: number, w: number, d: number, wall: Surface, roof: number) => {
  k.block(x, z, w, 3.4, d, k.mat(wall));
  const top = k.deco(new THREE.ConeGeometry(0.72, 2, 4).rotateY(Math.PI / 4), k.flat(roof), x, 4.4, z);
  top.scale.set(w + 0.6, 1, d + 0.6);
  k.box(x, 1, z + d / 2 + 0.03, 1.1, 2, 0.05, k.flat(0x3b2a20));
  for (const dx of [-w / 3, w / 3]) k.box(x + dx, 2.1, z + d / 2 + 0.03, 0.8, 0.7, 0.05, k.glow(0xffe29a));
};

const barrels = (k: Kit, list: [number, number][], colors: number[]) =>
  list.forEach(([x, z], i) => k.pillar(x, z, 0.5, 1.2, k.flat(colors[i % colors.length])));

// ---------- карты ----------
// Свободными остаются: спавны (|x| ≤ 10, |z| от 23 до 28) и круги точек A/B.
const THEMES: Theme[] = [
  {
    name: 'Sandstone', sky: 0xbfe4ff, wallHeight: 6,
    floor: surf('#f2c66d', '#d99a3d', 'noise'), wall: surf('#e8934a', '#fff0c8', 'brick'),
    light: [0xfff1d6, 0x8a6a45, 1.8, 0xffe2b0, 1.4],
    sites: [[-20, -16], [20, -16]],
    build(k) {
      const brick = k.mat(this.wall);
      for (const x of [-9, 9]) {
        k.block(x, -9, 1.5, 4, 10, brick);
        k.block(x, 12, 1.5, 4, 12, brick);
        k.box(x, 3.8, 1, 1.7, 0.8, 10, brick);
      }
      k.crates([[-25, -20, 2.4], [-15, -21, 1.2], [25, -20, 2.4], [15, -21, 1.2], [-16, 12, 2.4],
        [23, 8, 1.6], [-24, 2, 1.2], [15, -4, 1.6], [-4, 6, 1.2], [4, -5, 2.4], [4, -20, 1.6], [-4, 17, 2.4]],
        surf('#9a6b3d', '#5d3d20', 'crate'));
      barrels(k, [[-27, -4], [27, 14], [-12, 22], [12, -23], [-5, -13]], [0x9c3d2a, 0x1f7a70]);
      for (const x of [-27, 27]) for (const z of [-27, 27]) palm(k, x, z);
      [[-29, 10, 0xb9482f], [29, -6, 0x2a6f97]].forEach(([x, z, c]) => {
        k.box(x, 3.2, z, 2.6, 0.12, 5, k.flat(c)).rotation.z = x < 0 ? -0.25 : 0.25;
      });
    },
  },
  {
    name: 'Province', sky: 0xbde6ff, wallHeight: 5,
    floor: surf('#5fbf3a', '#3f9a2a', 'grass'), wall: surf('#d8c3a0', '#7a5a48', 'stone'),
    light: [0xeaf6ff, 0x586040, 1.9, 0xfff6dd, 1.3],
    sites: [[-19, -17], [19, -15]],
    build(k) {
      const plaster = surf('#e6d6b4', '#b09a70', 'noise');
      house(k, -12, -4, 7, 8, plaster, 0xa8452f);
      house(k, 12, 4, 7, 8, surf('#d9a06a', '#a06c40', 'noise'), 0x6d3b2c);
      house(k, -22, 12, 8, 6, surf('#c9d2c0', '#8e9a85', 'noise'), 0x3f6a7a);
      house(k, 23, -3, 6, 6, plaster, 0x7a2f2f);
      // колодец в центре
      k.pillar(0, -1, 1.5, 1.1, k.mat(this.wall));
      k.box(0, 2.4, -1, 0.15, 2.6, 0.15, k.flat(0x5a3d28));
      k.deco(new THREE.ConeGeometry(2, 1, 4), k.flat(0xa8452f), 0, 4.1, -1);
      const hedge = k.flat(0x3f6b30);
      for (const [x, z, w, d] of [[-5, 13, 6, 1], [7, -11, 8, 1], [-9, -17, 1, 6], [19, 15, 7, 1]]) {
        k.block(x, z, w, 1.3, d, hedge);
      }
      k.crates([[5, 17, 1.6], [-16, -24, 1.4], [14, -22, 2], [26, 8, 1.4], [3, -18, 1.2]],
        surf('#c9a24a', '#8a6a25', 'planks'));
      for (const [x, z] of [[-27, -26], [27, -26], [-27, 25], [27, 22], [-15, 20], [27, -12]]) {
        k.pillar(x, z, 0.35, 3, k.flat(0x6a4a2c));
        k.deco(new THREE.IcosahedronGeometry(2, 0), k.flat(0x5c9438), x, 4.2, z);
      }
    },
  },
  {
    name: 'Rust', sky: 0xffa45c, wallHeight: 4,
    floor: surf('#b8663a', '#8f4524', 'noise'), wall: surf('#c2502e', '#7a2412', 'metal'),
    light: [0xffc89a, 0x4a2a1c, 1.7, 0xff9a4a, 1.6],
    sites: [[-19, -18], [19, -18]],
    build(k) {
      const steel = k.flat(0x5a4038);
      for (const x of [-4, 4]) for (const z of [-4, 4]) k.pillar(x, z, 0.45, 12, steel);
      for (const y of [4, 8, 12]) k.box(0, y, 0, 9.4, 0.4, 9.4, steel);
      k.deco(new THREE.CylinderGeometry(0.7, 0.7, 14, 10), k.flat(0xb0522c), 0, 7, 0);
      const colors = [surf('#a0462a', '#6a2a18', 'metal'), surf('#2f6670', '#1c434a', 'metal'),
        surf('#b08a2c', '#735a18', 'metal')];
      [[-14, -6, 3, 8], [14, -7, 3, 8], [-16, 11, 8, 3], [15, 10, 8, 3], [0, -15, 8, 3], [0, 14, 7, 3],
        [-25, -6, 3, 6], [25, 2, 3, 6]].forEach(([x, z, w, d], i) => k.block(x, z, w, 2.8, d, k.mat(colors[i % 3])));
      barrels(k, [[-8, -9], [-7, -10], [9, 8], [10, 7], [-22, 19], [22, -8], [7, -21], [-6, 19], [20, 20]],
        [0xc0522a, 0x35383d, 0x8a6a25]);
      // трубы вдоль стен
      for (const x of [-28.5, 28.5]) {
        k.deco(new THREE.CylinderGeometry(0.5, 0.5, 56, 10).rotateX(Math.PI / 2), k.flat(0x8a5a40), x, 3.4, 0);
      }
    },
  },
  {
    name: 'Dune', sky: 0xffe3a8, wallHeight: 3,
    floor: surf('#ffcf62', '#eda83c', 'noise'), wall: surf('#f0a84a', '#b8651f', 'stone'),
    light: [0xfff8e0, 0xb08040, 2.1, 0xfff0c0, 1.5],
    sites: [[-18, -15], [18, -17]],
    build(k) {
      const rock = k.flat(0xb07a48);
      for (const [x, z, r] of [[-8, -6, 2.6], [10, 3, 3], [-18, 8, 2.4], [0, 12, 2], [2, -17, 2.2],
        [24, -6, 2.2], [-26, -6, 2], [19, 17, 2]]) {
        k.block(x, z, r * 1.4, r * 1.1, r * 1.4, rock);
        const stone = k.deco(new THREE.DodecahedronGeometry(r, 0), rock, x, r * 0.5, z);
        stone.rotation.set(x, z, r);
      }
      // руины колоннады
      const marble = k.flat(0xe8d4a8);
      [[-6, 5, 4.5], [-2, 2, 2], [4, -6, 3.5], [8, -9, 1.4], [-12, -22, 4], [11, -24, 4]]
        .forEach(([x, z, h]) => k.pillar(x, z, 0.7, h, marble));
      // брошенный грузовик
      k.block(-3, -10, 5, 1.8, 2.4, k.flat(0x6a7048));
      k.block(0.5, -10, 1.8, 2.6, 2.4, k.flat(0x50563a));
      for (const x of [-4.5, -1.5, 0.8]) for (const z of [-11.3, -8.7]) {
        k.deco(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateX(Math.PI / 2), k.flat(0x222222), x, 0.55, z);
      }
      for (const [x, z, s] of [[-40, -20, 9], [43, 5, 11], [-40, 22, 8], [10, -43, 12], [-12, 42, 10]]) {
        k.deco(new THREE.SphereGeometry(s, 12, 8), k.flat(0xe3b768), x, -s * 0.35, z).scale.y = 0.8;
      }
    },
  },
  {
    name: 'Hanami', sky: 0xffd0e4, wallHeight: 4,
    floor: surf('#e8cfae', '#c49a78', 'tiles'), wall: surf('#fff3dc', '#c0283a', 'panel'),
    light: [0xfff0f4, 0x7a5a60, 1.9, 0xffd8c8, 1.2],
    sites: [[-19, -16], [19, -16]],
    build(k) {
      const paper = k.mat(this.wall);
      const red = k.flat(0xc8372d);
      for (const [x, z, w, d] of [[-10, 8, 1, 14], [10, 8, 1, 14], [-10, -12, 1, 8], [10, -12, 1, 8],
        [-22, -3, 10, 1], [22, -3, 10, 1]]) {
        k.block(x, z, w, 3, d, paper);
        k.box(x, 3.15, z, w + 0.6, 0.3, d + 0.6, k.flat(0x2f3440));
      }
      // тории над центральным проходом
      for (const z of [8, -8]) {
        for (const x of [-4, 4]) k.pillar(x, z, 0.4, 5, red);
        k.box(0, 5.2, z, 11, 0.45, 0.8, red);
        k.box(0, 4.2, z, 9, 0.3, 0.4, red);
      }
      // пруд и мостки
      k.deco(new THREE.CircleGeometry(4.5, 20).rotateX(-Math.PI / 2), k.flat(0x5aa6c8), 0, 0.02, -1);
      for (const z of [-3, -1, 1]) k.box(0, 0.06, z, 2.4, 0.1, 1.4, k.flat(0x8a5a3a));
      for (const [x, z] of [[-5, -5], [5, 3], [-14, 14], [14, -8], [-6, -20], [6, 17]]) {
        k.block(x, z, 1, 1.4, 1, k.flat(0x8c8c88));
        k.box(x, 1.65, z, 0.7, 0.5, 0.7, k.glow(0xffd070));
        k.box(x, 2.05, z, 1.3, 0.25, 1.3, k.flat(0x6e6e6a));
      }
      for (const [x, z] of [[-26, -24], [26, -24], [-25, 9], [25, 9], [-18, 22], [18, 22], [0, -18]]) sakura(k, x, z);
      k.crates([[-17, 4, 1.6], [17, 5, 2.2], [-25, -10, 1.2], [25, -11, 1.2]], surf('#a8784a', '#6a4426', 'planks'));
    },
  },
  {
    name: 'Prison', sky: 0xbfe0ff, wallHeight: 7,
    floor: surf('#8f9bb0', '#5d6a85', 'tiles'), wall: surf('#b9b4c8', '#5a4f78', 'concrete'),
    light: [0xd8e0ee, 0x303238, 1.7, 0xc8d4ff, 1],
    sites: [[-21, -17], [21, -17]],
    build(k) {
      const wall = k.mat(this.wall);
      const bar = k.flat(0x2a2c30);
      // два тюремных блока с решётками
      for (const x of [-11, 11]) {
        for (const [z, len] of [[-10, 8], [3, 10], [16, 6]]) k.block(x, z, 1, 3.6, len, wall);
        for (let z = -5.5; z <= -2.5; z += 0.6) k.box(x, 3.1, z, 0.08, 1, 0.08, bar);
        k.box(x, 3.7, 2, 1.2, 0.2, 32, bar);
        const dir = x < 0 ? -1 : 1;
        for (const z of [-6, 2, 10]) {
          k.block(x + dir * 5, z, 6, 2.8, 0.5, wall);
          for (let dx = 1; dx <= 5.5; dx += 0.9) k.box(x + dir * dx, 3.4, z, 0.08, 1.2, 0.08, bar);
        }
      }
      // вышки по углам
      for (const x of [-27, 27]) for (const z of [-27, 27]) {
        k.block(x, z, 2.4, 7, 2.4, wall);
        k.box(x, 8, z, 3.2, 1.6, 3.2, k.flat(0x4a4d55));
        k.box(x, 8.1, z, 3.3, 0.5, 3.3, k.glow(0xfff2b0));
      }
      // столы во дворе
      for (const [x, z] of [[-4, -4], [4, 4], [-3, 11], [4, -13], [0, -21]]) k.block(x, z, 3, 1.1, 1.2, k.flat(0x9a6b3d));
      k.crates([[-23, 20, 2], [23, 20, 2], [-26, -8, 1.4], [26, -8, 1.4]], surf('#5f6a4a', '#353d28', 'crate'));
      barrels(k, [[6, -6], [-7, 18], [8, 19], [-15, -22], [15, -22]], [0xd07a20, 0x44474f]);
    },
  },
  {
    name: 'Breeze', sky: 0xaeeaff, wallHeight: 2.6,
    floor: surf('#fff0c4', '#e0bd7a', 'tiles'), wall: surf('#fffaf0', '#4ab8d8', 'stone'),
    light: [0xffffff, 0x4aa0a8, 2, 0xfff4d0, 1.3],
    sites: [[-19, -17], [19, -17]],
    build(k) {
      const white = k.mat(this.wall);
      const blue = k.flat(0x2478b8);
      // море за стенами
      k.deco(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), k.flat(0x1f9fc4), 0, -0.15, 0);
      // центральная площадка с куполом
      for (const x of [-6, 6]) for (const z of [-6, 6]) k.pillar(x, z, 0.8, 5, white);
      k.box(0, 5.2, 0, 14, 0.5, 14, white);
      k.deco(new THREE.SphereGeometry(4.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), blue, 0, 5.4, 0);
      k.block(0, 0, 3, 1.1, 3, white);
      // бассейны
      for (const x of [-17, 17]) {
        k.deco(new THREE.PlaneGeometry(7, 10).rotateX(-Math.PI / 2), k.flat(0x38c8d8), x, 0.02, 5);
        k.block(x, -1, 8, 1.2, 1, white);
        k.block(x, 11, 8, 1.2, 1, white);
      }
      for (const [x, z, w, d] of [[-9, 15, 5, 2], [9, -15, 5, 2], [0, -19, 2, 5], [-26, -6, 5, 2], [26, -6, 5, 2]]) {
        k.block(x, z, w, 2.4, d, white);
        k.box(x, 2.5, z, w + 0.2, 0.2, d + 0.2, blue);
      }
      k.crates([[4, 11, 1.4], [-4, -12, 1.4], [25, 19, 2], [-25, 19, 2]], surf('#c89858', '#8a6030', 'crate'));
      for (const [x, z] of [[-27, -26], [27, -26], [-27, 5], [27, 5], [-14, 24], [14, 24], [-9, -24]]) palm(k, x, z);
    },
  },
  {
    name: 'Winter Village', sky: 0xd6eaff, wallHeight: 3,
    floor: surf('#f2f8ff', '#c8dcf5', 'snow'), wall: surf('#a8632f', '#57280f', 'logs'),
    light: [0xe4efff, 0x6a7890, 1.8, 0xfff0e0, 1],
    sites: [[-19, -16], [19, -16]],
    build(k) {
      const logs = surf('#8a5c3a', '#52331f', 'logs');
      house(k, -11, 7, 7, 7, logs, 0xeef4fb);
      house(k, 11, -7, 7, 7, logs, 0xeef4fb);
      house(k, 12, 12, 6, 6, surf('#9a4a38', '#5c2a20', 'logs'), 0xe6eef8);
      house(k, -12, -9, 6, 6, surf('#5c6a78', '#36414c', 'logs'), 0xe6eef8);
      house(k, -24, 2, 6, 8, logs, 0xdfe9f5);
      house(k, 24, 2, 6, 8, logs, 0xdfe9f5);
      // ёлка на площади с гирляндой
      fir(k, 0, -2);
      [0xff4040, 0xffd040, 0x40e060, 0x40a0ff].forEach((c, i) => {
        const a = i * 1.7;
        k.deco(new THREE.SphereGeometry(0.18, 6, 6), k.glow(c), Math.cos(a) * 1.5, 2.2 + i * 0.7, -2 + Math.sin(a) * 1.5);
      });
      for (const [x, z] of [[-27, -26], [27, -26], [-27, 20], [27, 20], [-16, 22], [16, -25], [0, -15], [-27, -10]]) fir(k, x, z);
      // снеговики
      for (const [x, z] of [[5, 5], [-6, -19]]) {
        k.pillar(x, z, 0.6, 1.2, k.flat(0xffffff));
        k.deco(new THREE.SphereGeometry(0.45, 10, 8), k.flat(0xffffff), x, 1.55, z);
        k.deco(new THREE.ConeGeometry(0.1, 0.5, 6).rotateX(Math.PI / 2), k.flat(0xff8020), x, 1.6, z + 0.6);
      }
      k.crates([[-4, 13, 1.6], [4, -12, 1.6], [20, -6, 1.2], [-18, -2, 1.2], [6, 19, 1.4]],
        surf('#9a7048', '#5d3d20', 'crate'));
    },
  },
  {
    name: 'Frosty Pyramid', sky: 0x27428a, wallHeight: 5,
    floor: surf('#a8dcff', '#4f9fe0', 'ice'), wall: surf('#4f8fd0', '#1f4f90', 'stone'),
    light: [0xa8d0ff, 0x1c2c50, 1.9, 0x90ffe0, 1.1],
    sites: [[-21, -18], [21, -18]],
    build(k) {
      const ice = k.mat(surf('#bfe2f6', '#6fa0c4', 'ice'));
      // ступенчатая пирамида: на ступени можно запрыгнуть
      [14, 11, 8, 5, 2].forEach((s, i) => k.block(0, -1, s, 0.9, s, ice, i * 0.9));
      k.deco(new THREE.OctahedronGeometry(0.9), k.glow(0x7ff6ff), 0, 5.8, -1);
      const crystal = (x: number, z: number, h: number) => {
        k.block(x, z, 1.4, h * 0.7, 1.4, k.flat(0x6fb8e0));
        k.deco(new THREE.OctahedronGeometry(1), k.glow(0x9fe8ff), x, h * 0.7, z).scale.set(0.8, h * 0.4, 0.8);
      };
      for (const [x, z, h] of [[-14, 9, 3], [14, -10, 3], [-13, -12, 2.4], [13, 10, 2.4], [-26, -2, 4],
        [26, -2, 4], [0, -18, 2.4], [0, 15, 2.4]]) crystal(x, z, h);
      const wall = k.mat(this.wall);
      for (const [x, z, w, d] of [[-19, 2, 1.2, 10], [19, 2, 1.2, 10], [-10, -22, 1.2, 6], [10, -22, 1.2, 6]]) {
        k.block(x, z, w, 3, d, wall);
      }
      k.crates([[-23, 14, 2], [23, 14, 2], [-9, 19, 1.4], [9, 19, 1.4], [-16, -6, 1.4], [16, 2, 1.4]],
        surf('#c8e4f8', '#5f86ac', 'crate'));
      for (let i = 0; i < 40; i++) {
        k.deco(new THREE.OctahedronGeometry(0.15), k.glow(0xffffff),
          Math.random() * 80 - 40, 12 + Math.random() * 12, Math.random() * 80 - 40);
      }
    },
  },
  {
    name: 'Training Outside', sky: 0xc8edff, wallHeight: 3,
    floor: surf('#55c238', '#378f26', 'grass'), wall: surf('#c9ced8', '#4f6690', 'concrete'),
    light: [0xffffff, 0x4a6a38, 1.9, 0xffffff, 1.3],
    sites: [[-18, -16], [18, -16]],
    build(k) {
      const ply = surf('#d9b477', '#a88248', 'planks');
      const orange = k.flat(0xff7a1a);
      for (const [x, z, w, d] of [[-10, 11, 8, 0.6], [10, 11, 8, 0.6], [0, 3, 10, 0.6], [-17, -3, 0.6, 9],
        [17, -3, 0.6, 9], [-7, -9, 0.6, 7], [7, -9, 0.6, 7], [0, -19, 7, 0.6]]) {
        k.block(x, z, w, 2.6, d, k.mat(ply));
        k.box(x, 2.7, z, w + 0.1, 0.2, d + 0.1, orange);
      }
      // мешки с песком
      for (const [x, z] of [[-4, 16], [4, -3], [-12, -13], [12, -13], [-24, 8], [24, 8]]) {
        k.block(x, z, 3.2, 1.1, 0.9, k.flat(0xa89868));
      }
      // мишени у боковых стен
      for (const x of [-28.8, 28.8]) for (const z of [-20, -8, 4, 16]) {
        [[1, 0xffffff], [0.66, 0xd02828], [0.33, 0xffffff]].forEach(([r, c], i) => {
          const m = k.deco(new THREE.CircleGeometry(r, 16), k.glow(c), x - Math.sign(x) * i * 0.03, 1.7, z);
          m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
        });
      }
      for (let z = -18; z <= 18; z += 6) {
        for (const x of [-22, 22]) k.deco(new THREE.ConeGeometry(0.3, 0.8, 8), orange, x, 0.4, z);
      }
      k.crates([[-23, -22, 2], [23, -22, 2], [-22, 19, 1.4], [22, 19, 1.4], [0, -6, 1.4]],
        surf('#5f7a4a', '#33452a', 'crate'));
    },
  },
];

let reshuffle: () => void = () => {};
/** сменить карту на случайную другую; вызывается на старте матча */
export const shuffleMap = (): void => reshuffle();

/** цвет неба в зените; у горизонта — theme.sky */
const ZENITH: Record<string, string> = {
  Sandstone: '#1e7fe8', Province: '#1268e0', Rust: '#5a2a9a', Dune: '#148fe8', Hanami: '#5a9cf5',
  Prison: '#1f6fd0', Breeze: '#0a6fe0', 'Winter Village': '#3a7fe0', 'Frosty Pyramid': '#050a2e',
  'Training Outside': '#1a78ee',
};
const noRaycast = () => {};

/** купол неба с облаками (ночью — со звёздами и сиянием) */
function skyDome(horizon: number, zenith: string, night: boolean): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  const low = `#${horizon.toString(16).padStart(6, '0')}`;
  const grad = g.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, zenith);
  grad.addColorStop(1, low);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  const puff = (x: number, y: number, r: number, color: string) => {
    // копии по краям, чтобы не было шва
    for (const dx of [-1024, 0, 1024]) {
      const p = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      p.addColorStop(0, color);
      p.addColorStop(0.6, color);
      p.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = p;
      g.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  };
  if (night) {
    for (let i = 0; i < 500; i++) {
      g.fillStyle = '#ffffff';
      g.fillRect(Math.random() * 1024, Math.random() * 220, 2, 2);
    }
    for (let x = 0; x < 1024; x += 16) {
      puff(x, 150 + Math.sin((x / 1024) * Math.PI * 6) * 35, 40, 'rgba(60,255,180,.09)');
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const x = Math.random() * 1024;
      const y = 90 + Math.random() * 120;
      const size = 16 + Math.random() * 20;
      for (let j = 0; j < 7; j++) puff(x + (j - 3) * size * 0.8, y + 8, size, 'rgba(190,205,240,.45)');
      for (let j = 0; j < 7; j++) {
        puff(x + (j - 3) * size * 0.75, y - Math.random() * size * 0.7, size * 0.9, 'rgba(255,255,255,.8)');
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(140, 32, 16),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  mesh.renderOrder = -1;
  mesh.raycast = noRaycast; // пули небо не задевают
  return mesh;
}

/** граффити на внешней стене */
function graffiti(word: string, color: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `hsla(${Math.random() * 360},95%,60%,.55)`;
    g.beginPath();
    g.arc(60 + Math.random() * 390, 40 + Math.random() * 110, 3 + Math.random() * 20, 0, Math.PI * 2);
    g.fill();
  }
  g.font = 'italic 900 120px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 18;
  g.strokeStyle = '#1b1030';
  g.strokeText(word, 256, 100, 470);
  g.fillStyle = color;
  g.fillText(word, 256, 100, 470);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 2.4),
    new THREE.MeshLambertMaterial({ map, transparent: true }),
  );
  mesh.raycast = noRaycast;
  return mesh;
}

const DUEL_SCALE = 0.62;
let arenaScale = 1;
let reload = (): void => {};

/** размер арены для следующей сборки; true, если он изменился */
export const setArenaMode = (mode?: string): boolean => {
  const next = mode === 'duel' ? DUEL_SCALE : 1;
  if (next === arenaScale) return false;
  arenaScale = next;
  return true;
};
/** пересобрать ту же карту в новом размере */
export const rebuildMap = (): void => reload();

export function buildMap(textureSize = 128, mode?: string): GameMap {
  setArenaMode(mode);
  const group = new THREE.Group();
  const colliders: THREE.Box3[] = [];
  const covers: THREE.Vector3[] = [];
  const sites: BombSite[] = [];
  const spawnRow = (z: number) => [-8, -4, 0, 4, 8].map((x) => new THREE.Vector3(x, 0, z));
  const spawns = { ally: spawnRow(47), enemy: spawnRow(-47) };
  const blockedCells = new Uint8Array(GRID * GRID);
  let wide: THREE.Box3[] = [];
  let current = -1;

  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const blocked = (a: THREE.Vector3, b: THREE.Vector3, boxes: THREE.Box3[]): boolean => {
    const len = a.distanceTo(b);
    ray.origin.copy(a);
    ray.direction.subVectors(b, a).normalize();
    return boxes.some((box) => ray.intersectBox(box, hit) !== null && hit.distanceTo(a) < len);
  };
  const from3 = new THREE.Vector3();
  const to3 = new THREE.Vector3();
  const walkable = (a: THREE.Vector3, b: THREE.Vector3) =>
    !blocked(from3.set(a.x, 0.5, a.z), to3.set(b.x, 0.5, b.z), wide);

  // ---------- сборка ----------
  const clear = () => {
    const done = new Set<{ dispose(): void }>();
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      done.add(o.geometry);
      const m = o.material as THREE.MeshLambertMaterial;
      done.add(m);
      if (m.map) done.add(m.map);
    });
    done.forEach((r) => r.dispose());
    group.clear();
    colliders.length = covers.length = sites.length = 0;
  };

  const makeKit = (): Kit => {
    const cache = new Map<string, THREE.Material>();
    const cached = <T extends THREE.Material>(key: string, make: () => T): T => {
      let m = cache.get(key) as T | undefined;
      if (!m) cache.set(key, (m = make()));
      return m;
    };
    const deco: Kit['deco'] = (geo, m, x, y, z) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const kit: Kit = {
      deco,
      mat: (s) => cached(`t${s.base}${s.pattern}`, () => new THREE.MeshLambertMaterial({
        map: texture(textureSize, s.base, (g) => drawPattern(g, s.pattern, s.line)),
      })),
      flat: (color) => cached(`f${color}`, () => {
        const m = new THREE.MeshLambertMaterial({ color });
        const hsl = m.color.getHSL({ h: 0, s: 0, l: 0 });
        // цветное делаем сочнее, серое не трогаем
        if (hsl.s > 0.12) m.color.offsetHSL(0, 0.2, 0.03);
        return m;
      }),
      glow: (color) => cached(`g${color}`, () => new THREE.MeshBasicMaterial({ color })),
      box: (x, y, z, w, h, d, m) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        // повтор текстуры каждые 3 м, на ящиках — один раз на грань
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        const tile = w === d && w <= 2.4 ? Math.max(w, h) : 3;
        for (let i = 0; i < uv.count; i++) {
          const [u, v] = faces[Math.floor(i / 4)];
          uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
        }
        return deco(geo, m, x, y, z);
      },
      block: (x, z, w, h, d, m, y = 0) => {
        kit.box(x, y + h / 2, z, w, h, d, m);
        colliders.push(new THREE.Box3(
          new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2),
        ));
      },
      pillar: (x, z, r, h, m) => {
        deco(new THREE.CylinderGeometry(r, r, h, 10), m, x, h / 2, z);
        colliders.push(new THREE.Box3(new THREE.Vector3(x - r, 0, z - r), new THREE.Vector3(x + r, h, z + r)));
      },
      crates: (list, s) => {
        const m = kit.mat(s);
        for (const [x, z, size] of list) kit.block(x, z, size, size >= 2 ? 2.2 : 1.2, size, m);
      },
    };
    return kit;
  };

  const applySky = (color: number) => {
    const scene = group.parent;
    if (!(scene instanceof THREE.Scene)) return;
    if (scene.background instanceof THREE.Color) scene.background.set(color);
    scene.fog?.color.set(color);
  };

  const load = (index: number) => {
    clear();
    current = index;
    const theme = THEMES[index];
    const k = makeKit();

    const floorTex = texture(textureSize, theme.floor.base, (g) => drawPattern(g, theme.floor.pattern, theme.floor.line));
    floorTex.repeat.set(29, 29);
    k.deco(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: floorTex }), 0, 0, 0);

    const wall = k.mat(theme.wall);
    const h = theme.wallHeight;
    k.block(0, -HALF - 0.5, HALF * 2 + 2, h, 1, wall);
    k.block(0, HALF + 0.5, HALF * 2 + 2, h, 1, wall);
    k.block(-HALF - 0.5, 0, 1, h, HALF * 2, wall);
    k.block(HALF + 0.5, 0, 1, h, HALF * 2, wall);
    layout(k, theme.wall, h);
    group.add(skyDome(theme.sky, ZENITH[theme.name] ?? '#1e7fe8', theme.name === 'Frosty Pyramid'));
    const tags: [string, string][] = [['RUSH B', '#ffd21f'], ['SO2', '#22e0ff'], ['GG WP', '#ff3d9a'], ['A SITE', '#7dff3a']];
    const height = Math.min(2.4, h - 0.2);
    tags.forEach(([word, color], i) => {
      const art = graffiti(word, color);
      art.scale.setScalar(height / 2.4);
      const along = i % 2 ? 13 : -13;
      const edge = HALF - 0.03;
      if (i < 2) {
        art.position.set(along, height / 2 + 0.1, i ? edge : -edge);
        art.rotation.y = i ? Math.PI : 0;
      } else {
        art.position.set(i === 2 ? -edge : edge, height / 2 + 0.1, along);
        art.rotation.y = i === 2 ? Math.PI / 2 : -Math.PI / 2;
      }
      group.add(art);
    });

    // точки закладки
    SITES.forEach(([x, z], i) => {
      const id = i ? 'B' : 'A';
      const mark = texture(textureSize, '#b9482f', (g) => {
        g.fillStyle = '#f3ead8';
        g.font = 'bold 90px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(id, 64, 68);
      });
      k.deco(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: mark, transparent: true, opacity: 0.7 }), x, 0.03, z);
      sites.push({ id, center: new THREE.Vector3(x, 0, z), radius: 4 });
    });

    const [sky, ground, intensity, sunColor, sunIntensity] = theme.light;
    group.add(new THREE.HemisphereLight(sky, ground, intensity));
    const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
    sun.position.set(20, 30, 10);
    group.add(sun);

    // X/Z стен, ящиков, границ, точек и спавнов; высота Y не меняется
    const k2 = arenaScale;
    const half = HALF * k2;
    group.scale.set(k2, 1, k2);
    group.updateMatrixWorld(true);
    for (const b of colliders) {
      b.min.x *= k2; b.min.z *= k2; b.max.x *= k2; b.max.z *= k2;
    }
    for (const site of sites) {
      site.center.x *= k2; site.center.z *= k2; site.radius *= k2;
    }
    [spawns.ally, spawns.enemy].forEach((row, i) =>
      row.forEach((p, j) => p.set((j - 2) * 4 * k2, 0, (i ? -47 : 47) * k2)));

    // укрытия: по четыре стороны каждого невысокого или узкого препятствия
    wide = colliders.filter((b) => b.min.y < 0.5)
      .map((b) => b.clone().expandByVector(new THREE.Vector3(0.45, 0, 0.45)));
    const free = (x: number, z: number) =>
      Math.abs(x) < half - 0.5 && Math.abs(z) < half - 0.5 &&
      !wide.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z);
    for (const b of colliders) {
      if (b.min.y > 0.5 || b.max.y < 1 || b.max.x - b.min.x > 12 || b.max.z - b.min.z > 16) continue;
      const cx = (b.min.x + b.max.x) / 2;
      const cz = (b.min.z + b.max.z) / 2;
      for (const [x, z] of [[cx, b.min.z - 0.7], [cx, b.max.z + 0.7], [b.min.x - 0.7, cz], [b.max.x + 0.7, cz]]) {
        if (free(x, z)) covers.push(new THREE.Vector3(x, 0, z));
      }
    }
    for (let z = 0; z < GRID; z++) {
      for (let x = 0; x < GRID; x++) {
        blockedCells[z * GRID + x] = free(-HALF + (x + 0.5) * CELL, -HALF + (z + 0.5) * CELL) ? 0 : 1;
      }
    }

    map.name = theme.name;
    applySky(theme.sky);
  };

  // ---------- навигация ----------
  const cellOf = (v: number) => THREE.MathUtils.clamp(Math.floor((v + HALF) / CELL), 0, GRID - 1);
  const centerOf = (i: number) =>
    new THREE.Vector3(-HALF + ((i % GRID) + 0.5) * CELL, 0, -HALF + (Math.floor(i / GRID) + 0.5) * CELL);

  /** поиск в ширину по клеткам; если цель занята, идём к ближайшей достижимой */
  const search = (from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] => {
    const start = cellOf(from.z) * GRID + cellOf(from.x);
    const prev = new Int32Array(GRID * GRID).fill(-1);
    prev[start] = start;
    const queue = [start];
    let best = start;
    let bestDist = Infinity;
    for (let head = 0; head < queue.length; head++) {
      const n = queue[head];
      const x = n % GRID;
      const z = Math.floor(n / GRID);
      const d = Math.hypot(-HALF + (x + 0.5) * CELL - to.x, -HALF + (z + 0.5) * CELL - to.z);
      if (d < bestDist) { bestDist = d; best = n; }
      if (d < CELL * 0.75) break;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
          const next = nz * GRID + nx;
          if (prev[next] >= 0 || blockedCells[next]) continue;
          // по диагонали не срезаем углы
          if (dx && dz && (blockedCells[z * GRID + nx] || blockedCells[nz * GRID + x])) continue;
          prev[next] = n;
          queue.push(next);
        }
      }
    }
    const cells: THREE.Vector3[] = [];
    for (let n = best; n !== start; n = prev[n]) cells.push(centerOf(n));
    cells.reverse();
    // выпрямляем: пропускаем точки, до которых видно напрямую
    const path: THREE.Vector3[] = [];
    let anchor = from;
    for (let i = 0; i < cells.length; i++) {
      if (i + 1 < cells.length && walkable(anchor, cells[i + 1])) continue;
      path.push(cells[i]);
      anchor = cells[i];
    }
    return path;
  };

  const map: GameMap = {
    name: '',
    group,
    colliders,
    covers,
    sites,
    spawns,

    collide(pos, radius) {
      for (const b of colliders) {
        if (b.max.y <= pos.y + 0.35 || b.min.y >= pos.y + 1.7) continue;
        const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x);
        const cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const dist = Math.hypot(dx, dz);
        if (dist >= radius) continue;
        if (dist > 0.0001) {
          pos.x = cx + (dx / dist) * radius;
          pos.z = cz + (dz / dist) * radius;
        } else {
          const exits = [pos.x - b.min.x, b.max.x - pos.x, pos.z - b.min.z, b.max.z - pos.z];
          const side = exits.indexOf(Math.min(...exits));
          if (side === 0) pos.x = b.min.x - radius;
          else if (side === 1) pos.x = b.max.x + radius;
          else if (side === 2) pos.z = b.min.z - radius;
          else pos.z = b.max.z + radius;
        }
      }
    },

    groundHeight(pos, radius) {
      let h = 0;
      for (const b of colliders) {
        const inside = pos.x > b.min.x - radius && pos.x < b.max.x + radius &&
          pos.z > b.min.z - radius && pos.z < b.max.z + radius;
        if (inside && b.max.y <= pos.y + 0.35) h = Math.max(h, b.max.y);
      }
      return h;
    },

    lineOfSight: (a, b) => !blocked(a, b, colliders),

    findPath(from, to) {
      if (walkable(from, to)) return [to.clone()];
      const path = search(from, to);
      if (path.length && walkable(path[path.length - 1], to)) path.push(to.clone());
      return path;
    },
  };

  const random = () => {
    let i = Math.floor(Math.random() * THEMES.length);
    if (i === current) i = (i + 1) % THEMES.length;
    load(i);
  };
  reshuffle = random;
  reload = () => load(current);
  random();
  // на первой сборке group ещё не в сцене: небо красим сразу после добавления
  queueMicrotask(() => applySky(THEMES[current].sky));
  return map;
}
