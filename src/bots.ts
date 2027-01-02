import * as THREE from 'three';
import { DEFAULT_AGENTS, SKINS } from './economy';
import { shuffleMap } from './map';
import type { BombSite, GameMap } from './map';
import { ELO_START, RANKED_MODES, WEAPONS, faceitLevel, otherSide, sideOfTeam } from './types';
import type { GameMode, Side, Skin, Team, WeaponId } from './types';

export interface Actor {
  team: Team;
  pos: THREE.Vector3;
  hp: number;
  alive: boolean;
  weapon: WeaponId;
  kills: number;
  respawn: number;
}

export interface BotWorld {
  map: GameMap;
  actors(): Actor[];
  damage(attacker: Actor, victim: Actor, amount: number): void;
  goal(bot: Bot): THREE.Vector3 | null;
  tracer(from: THREE.Vector3, to: THREE.Vector3): void;
}

// ---------- фигура агента ----------
const materials = new Map<string, THREE.MeshLambertMaterial>();
const mat = (color: string) => {
  let m = materials.get(color);
  if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color })));
  return m;
};
const geometries = new Map<string, THREE.BoxGeometry>();
/** dy сдвигает геометрию, чтобы ноги качались от бедра */
const boxGeo = (w: number, h: number, d: number, dy = 0) => {
  const key = `${w},${h},${d},${dy}`;
  let g = geometries.get(key);
  if (!g) geometries.set(key, (g = new THREE.BoxGeometry(w, h, d).translate(0, dy, 0)));
  return g;
};
const domeGeo = new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);

export interface AgentRig {
  group: THREE.Group;
  legs: THREE.Object3D[];
  /** сюда кладётся оружие */
  hand: THREE.Group;
  /** шарнир головы: поворачивается отдельно от корпуса */
  head: THREE.Group;
}

export function buildAgent(look: Skin, team?: Team, gloves?: [string, string]): AgentRig {
  const group = new THREE.Group();
  const [suit, gear] = look.colors;
  const skin = '#c98e62';
  const black = '#1c1d22';
  const [glove, gloveTrim] = gloves ?? [black, black];

  const part = (
    w: number, h: number, d: number, x: number, y: number, z: number,
    color: string, rx = 0, dy = 0,
  ) => {
    const mesh = new THREE.Mesh(boxGeo(w, h, d, dy), mat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    group.add(mesh);
    return mesh;
  };

  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const leg = part(0.19, 0.84, 0.22, side * 0.13, 0.92, 0, gear, 0, -0.42);
    const boot = new THREE.Mesh(boxGeo(0.21, 0.14, 0.32, -0.85), mat(black));
    boot.position.z = 0.04;
    leg.add(boot);
    legs.push(leg);
    part(0.15, 0.38, 0.17, side * 0.34, 1.28, 0.03, suit, -0.3);
    part(0.12, 0.12, 0.32, side * 0.28, 1.08, 0.18, suit);
    part(0.12, 0.11, 0.12, side * 0.2, 1.09, 0.36, glove);
    part(0.125, 0.03, 0.125, side * 0.2, 1.14, 0.36, gloveTrim);
  }

  part(0.5, 0.1, 0.29, 0, 0.93, 0, black);
  part(0.52, 0.56, 0.28, 0, 1.25, 0, suit);
  part(0.44, 0.38, 0.34, 0, 1.28, 0, gear); // бронежилет
  for (const x of [-0.13, 0, 0.13]) part(0.1, 0.13, 0.05, x, 1.14, 0.19, black);
  if (team) {
    const band = team === 'ally' ? '#2fd0c0' : '#ff6a20';
    part(0.17, 0.09, 0.19, -0.34, 1.36, 0.01, band, -0.3);
    part(0.45, 0.05, 0.35, 0, 1.45, 0, band);
  }

  // mask: чёрная балаклава под шлемом, капюшоном или арафаткой
  const faceColor = look.head === 'balaclava' ? suit : look.mask ? black : skin;
  const head: THREE.Mesh[] = [part(0.27, 0.28, 0.26, 0, 1.72, 0, faceColor)];
  const eyes = () => {
    head.push(part(0.2, 0.065, 0.02, 0, 1.75, 0.132, skin));
    head.push(part(0.18, 0.025, 0.02, 0, 1.755, 0.145, black));
  };
  if (look.head === 'helmet') {
    const dome = new THREE.Mesh(domeGeo, mat(gear));
    dome.position.y = 1.79;
    group.add(dome);
    head.push(dome, part(0.34, 0.05, 0.3, 0, 1.8, -0.01, gear));
    if (look.mask) {
      eyes(); // прорезь балаклавы, очки подняты на шлем
      head.push(part(0.24, 0.06, 0.04, 0, 1.84, 0.18, black));
    } else head.push(part(0.25, 0.07, 0.04, 0, 1.76, 0.14, suit)); // визор
  } else if (look.head === 'balaclava') {
    eyes();
  } else if (look.head === 'hood') {
    if (look.mask) eyes();
    head.push(part(0.34, 0.1, 0.34, 0, 1.9, -0.01, suit));
    head.push(part(0.34, 0.34, 0.08, 0, 1.72, -0.15, suit));
    for (const x of [-0.16, 0.16]) head.push(part(0.05, 0.32, 0.28, x, 1.72, 0, suit));
    head.push(part(0.27, 0.12, 0.03, 0, 1.65, 0.132, black));
  } else {
    head.push(part(0.29, 0.13, 0.28, 0, 1.65, 0.005, '#c9c6bd'));
    head.push(part(0.3, 0.09, 0.29, 0, 1.85, 0, '#c9c6bd'));
    part(0.2, 0.16, 0.05, 0, 1.51, 0.17, '#c9c6bd');
    head.push(part(0.22, 0.04, 0.02, 0, 1.75, 0.14, black));
  }
  const neck = new THREE.Group();
  group.add(neck);
  head.forEach((m) => {
    m.userData.head = true;
    neck.add(m);
  });

  const hand = new THREE.Group();
  hand.position.set(0.12, 1.13, 0.34);
  group.add(hand);
  return { group, legs, hand, head: neck };
}

/** Упрощённое оружие в руках, ствол вдоль +Z */
export function buildProp(weapon: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const w = WEAPONS[weapon];
  const add = (x: number, y: number, z: number, color: string, py: number, pz: number) => {
    const mesh = new THREE.Mesh(boxGeo(x, y, z), mat(color));
    mesh.position.set(0, py, pz);
    g.add(mesh);
  };
  if (w.melee) {
    add(0.03, 0.06, 0.24, '#c9ced8', 0, 0.2);
    add(0.04, 0.05, 0.12, '#222222', 0, 0.02);
    return g;
  }
  const len = w.slot === 'sniper' ? 0.95 : w.slot === 'pistol' ? 0.26 : w.slot === 'smg' ? 0.42 : 0.68;
  add(0.08, 0.11, len, '#30333b', 0.02, len / 2 - 0.1);
  add(0.04, 0.04, len * 0.4, '#15161a', 0.04, len);
  add(0.06, 0.15, 0.08, '#15161a', -0.08, w.slot === 'pistol' ? -0.04 : 0.14);
  if (w.slot === 'sniper') add(0.06, 0.07, 0.28, '#15161a', 0.12, 0.18);
  return g;
}

// ---------- стороны ----------
/** T всегда начинают на юге (z > 0), CT — на севере, рядом с точками закладки */
export const spawnPoints = (map: GameMap, side: Side): THREE.Vector3[] =>
  side === 'T' ? map.spawns.ally : map.spawns.enemy;

export const spawnFor = (map: GameMap, side: Side, slot: number): THREE.Vector3 => {
  const list = spawnPoints(map, side);
  return list[slot % list.length];
};

/** поворот фигуры лицом к противнику */
export const facingOf = (side: Side): number => (side === 'T' ? Math.PI : 0);

/**
 * Какая команда атакует (ставит бомбу) при выбранной стороне игрока.
 * main.ts вызывает это ровно один раз на старте матча, до первого спавна,
 * поэтому здесь же выбирается случайная карта.
 */
export const attackingTeam = (player: Side): Team => {
  shuffleMap();
  return player === 'T' ? 'ally' : 'enemy';
};

/** слоты союзников: слот 2 в ряду спавна занимает игрок */
export const allySlot = (i: number): number => (i < 2 ? i : i + 1);

const PISTOLS: Record<Side, WeaponId[]> = {
  T: ['g22', 'tec9', 'deagle'],
  CT: ['usp', 'p350'],
};
const LOADOUTS: Record<Side, WeaponId[]> = {
  T: ['mac10', 'mp7', 'ump45', 'mallard', 'sm1014', 'akr', 'val', 'awm', 'm40'],
  CT: ['mp5', 'mp7', 'ump45', 'sm1014', 'spas', 'm4', 'm4a1', 'famas', 'awm', 'm40'],
};

/** вызывается для каждого бота отдельно, каждый раунд заново */
export const botWeapon = (side: Side, mode: GameMode, pistolRound = false): WeaponId => {
  applyFaceit(mode);
  const list = (pistolRound ? PISTOLS : faceit >= 5 ? ELITE : LOADOUTS)[side];
  return list[Math.floor(Math.random() * list.length)];
};

/** с 5 уровня: только штурмовые и снайперские винтовки */
const ELITE: Record<Side, WeaponId[]> = {
  T: ['akr', 'akr', 'val', 'val', 'awm', 'm110'],
  CT: ['m4', 'm4', 'm4a1', 'm4a1', 'awm', 'm110'],
};

// ---------- компактная арена для дуэли ----------
const DUEL_SCALE = 1 / 1.5;
let baseSpawns: THREE.Vector3[][] | undefined;
let basePath: GameMap['findPath'] | undefined;

/**
 * Вызывать сразу после смены карты (attackingTeam): коллайдеры, укрытия и точки тогда свежие.
 * Высота не меняется, поэтому за ящиками по-прежнему можно прятаться.
 */
export function fitArena(map: GameMap, mode: GameMode): void {
  const k = mode === 'duel' ? DUEL_SCALE : 1;
  const rows = [map.spawns.ally, map.spawns.enemy];
  baseSpawns ??= rows.map((row) => row.map((p) => p.clone()));
  rows.forEach((row, i) => row.forEach((p, j) => p.set(baseSpawns![i][j].x * k, 0, baseSpawns![i][j].z * k)));

  map.group.scale.set(k, 1, k);
  map.group.updateMatrixWorld(true);
  const squeeze = (p: THREE.Vector3): void => { p.x *= k; p.z *= k; };
  for (const box of map.colliders) { squeeze(box.min); squeeze(box.max); }
  map.covers.forEach(squeeze);
  for (const site of map.sites) { squeeze(site.center); site.radius *= k; }

  // сетка путей построена по большой карте: ищем в её координатах и сжимаем ответ
  basePath ??= map.findPath;
  const find = basePath;
  const grow = (p: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(p.x / k, p.y, p.z / k);
  map.findPath = k === 1 ? find : (from, to) => find(grow(from), grow(to)).map((p) => {
    squeeze(p);
    return p;
  });
}


// ---------- сложность (под телефон) ----------
export const BOT_SKILL = {
  /** задержка перед первым выстрелом по новой цели, секунды */
  reactionMin: 0.7,
  reactionMax: 0.9,
  /** шанс попадания: вплотную, падение на метр, пределы */
  hitBase: 0.52,
  hitPerMeter: 0.011,
  hitMin: 0.08,
  hitMax: 0.45,
  meleeHit: 0.65,
  /** разлёт трассера при промахе, метры */
  missSpread: 3.2,
  /** было 0.5 урона оружия и 2.5 интервала; урон и темп ниже на 30% */
  damage: 0.5 * 0.7,
  damageCap: 60 * 0.7,
  interval: 2.5 / 0.7,
  minInterval: 0.25 / 0.7,
} as const;

// ---------- сложность по уровню FACEIT ----------
interface Tier {
  reaction: [number, number];
  hitBase: number; hitMax: number; perMeter: number;
  spread: number; damage: number; head: number;
  /** шанс перебежки во время боя */
  move: number;
  turn: number; speed: number; sight: number;
}
const tier = (
  reaction: [number, number], hitBase: number, hitMax: number, perMeter: number, spread: number,
  damage: number, head: number, move: number, turn: number, speed: number, sight: number,
): Tier => ({ reaction, hitBase, hitMax, perMeter, spread, damage, head, move, turn, speed, sight });

const NORMAL = tier([BOT_SKILL.reactionMin, BOT_SKILL.reactionMax], BOT_SKILL.hitBase, BOT_SKILL.hitMax,
  BOT_SKILL.hitPerMeter, BOT_SKILL.missSpread, BOT_SKILL.damage, 0, 1, 9, 3.6, 45);
const EASY = tier([0.9, 1.1], 0.4, 0.32, 0.01, 5, 0.3, 0, 0.2, 7, 3.3, 40);
const MEDIUM = tier([0.6, 0.7], 0.58, 0.5, 0.01, 2.8, 0.38, 0.03, 1, 10, 3.8, 85);
const HARD = tier([0.31, 0.39], 0.7, 0.62, 0.008, 1.8, 0.45, 0.12, 1, 14, 4.2, 95);
const PRO = tier([0.16, 0.2], 0.82, 0.76, 0.006, 1.1, 0.5, 0.3, 1, 20, 4.5, 100);

let skill = NORMAL;
let faceit = 0; // 0 — не соревновательный режим

/** рейтинг читаем из сохранения; вне Дуэли, Союзников и 5×5 боты обычные */
function applyFaceit(mode: GameMode): void {
  faceit = 0;
  skill = NORMAL;
  if (!RANKED_MODES.includes(mode)) {
    const level = localStorage.getItem('so2-difficulty');
    if (level === 'easy') skill = EASY;
    if (level === 'hard') skill = HARD;
    return;
  }
  let elo = ELO_START;
  try {
    // рейтинг именно выбранного режима
    const save = JSON.parse(localStorage.getItem('barkhan-save-v1') ?? '{}');
    const key = mode === 'defuse' ? 'competitive' : mode;
    elo = Number(save.ranks?.[key]?.elo ?? save.elo) || ELO_START;
  } catch { /* нет сохранения */ }
  faceit = faceitLevel(elo);
  skill = faceit >= 9 ? PRO : faceit >= 6 ? HARD : faceit >= 4 ? MEDIUM : EASY;
}

// ---------- задачи ботов по режимам ----------
export interface BotPlan {
  mode: GameMode;
  map: GameMap;
  /** все участники, включая игрока */
  actors: Actor[];
  /** команда, которая ставит бомбу */
  attackers: Team;
  targetSite: BombSite;
  planted: THREE.Vector3 | null;
}

/** точка на кольце вокруг center, своя для каждого номера бота */
const around = (center: THREE.Vector3, index: number, radius: number): THREE.Vector3 => {
  const a = index * 2.4;
  return new THREE.Vector3(center.x + Math.cos(a) * radius, 0, center.z + Math.sin(a) * radius);
};

const flatDistance = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Куда идти боту без видимой цели. null — свободное патрулирование (TDM, гонка) */
export function botGoal(bot: Bot, plan: BotPlan): THREE.Vector3 | null {
  const { mode, map, planted } = plan;
  applyFaceit(mode);

  // с 5 уровня в дуэли не стоят на позиции, а идут искать игрока
  if (mode === 'duel' && faceit >= 5) return null;
  if (mode === 'duel') {
    // пара расходится по двум флангам и сходится в центре
    const lane = bot.index % 2 ? 11 : -11;
    const depth = bot.side === 'T' ? 2 : -1;
    return new THREE.Vector3(lane * DUEL_SCALE, 0, depth * DUEL_SCALE);
  }
  if (mode !== 'defuse' && mode !== 'allies') return null;

  const attacking = bot.team === plan.attackers;
  const mates = plan.actors.filter((a): a is Bot => a.alive && a.team === bot.team && a instanceof Bot);
  if (planted) {
    if (attacking) return around(planted, bot.index, 5); // T держат бомбу
    const closest = mates.every((a) => a === bot || flatDistance(a.pos, planted) >= flatDistance(bot.pos, planted));
    return closest ? planted.clone() : around(planted, bot.index, 3.5); // один разминирует, остальные прикрывают
  }
  if (attacking) {
    // T: младший из живых идёт прямо на точку (он и ставит), остальные прикрывают рядом
    const carrier = mates.every((a) => a.index >= bot.index);
    if (carrier) return plan.targetSite.center.clone();
    // 9–10: нечётные делают фейк на другой плент, пока несущий бомбу далеко от цели
    const lead = mates.reduce((a, b) => (a.index < b.index ? a : b));
    if (faceit >= 9 && bot.index % 2 && flatDistance(lead.pos, plan.targetSite.center) > 25) {
      const other = map.sites.find((s) => s.id !== plan.targetSite.id)!;
      return around(other.center, bot.index, 12);
    }
    // 6+: плотный раш
    return around(plan.targetSite.center, bot.index, faceit >= 6 ? 2 : 3);
  }
  // CT: оборона делится между A и B
  const site = map.sites[bot.index % map.sites.length].center;
  // 9–10: держат дальние углы плента и смотрят на входы
  if (faceit >= 9) {
    const s = Math.sign(site.x);
    return new THREE.Vector3(site.x + s * (bot.index % 4 < 2 ? 6 : -6), 0, site.z - 7);
  }
  return around(site, bot.index, 2.5);
}

// ---------- бот ----------
const angleDiff = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const lerpAngle = (from: number, to: number, t: number) => from + angleDiff(from, to) * t;
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
/** отклонения от курса при обходе препятствия, радианы */
const AVOID = [0, 0.5, 1, 1.5, 2.1];
const eye = (a: Actor) => a.pos.clone().setY(a.pos.y + 1.5);
const AGENTS: Record<Side, Skin[]> = {
  T: [DEFAULT_AGENTS.T, ...SKINS.filter((s) => s.kind === 'agent' && s.side === 'T')],
  CT: [DEFAULT_AGENTS.CT, ...SKINS.filter((s) => s.kind === 'agent' && s.side === 'CT')],
};
const BOT_NAMES: Record<Side, string[]> = {
  T: ['Варан', 'Шакал', 'Беркут', 'Скорпион', 'Кобра', 'Гриф'],
  CT: ['Барс', 'Сокол', 'Рысь', 'Филин', 'Лис', 'Ястреб'],
};

export class Bot implements Actor {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  hp = 100;
  alive = true;
  weapon: WeaponId = 'akr';
  kills = 0;
  respawn = 0;
  target: Actor | null = null;
  readonly side: Side;
  readonly name: string;

  private rig: AgentRig;
  private shownWeapon: WeaponId | null = null;
  private walk = 0;
  /** размах шага 0..1, меняется плавно */
  private gait = 0;
  private path: THREE.Vector3[] = [];
  private lastGoal = new THREE.Vector3(999, 0, 999);
  private wander = new THREE.Vector3();
  private think = Math.random() * 0.2;
  private reaction = 0;
  private cooldown = 0;
  private shots = 0;
  private reloading = 0;
  private stuck = 0;
  private strafe = 1;
  private velocity = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private probe = new THREE.Vector3();
  private lastSeen: THREE.Vector3 | null = null;
  private memory = 0;
  private dash: THREE.Vector3 | null = null;
  private dashTime = 0;
  private avoidSide = 1;
  private avoidTime = 0;
  private burst = 0;
  private burstSize = 1;
  private repath = 0;

  constructor(public team: Team, public index: number, side: Side = sideOfTeam(team, 'CT'), look?: Skin) {
    this.side = side;
    this.name = BOT_NAMES[side][index % BOT_NAMES[side].length];
    this.weapon = side === 'T' ? 'akr' : 'm4';
    this.rig = buildAgent(look ?? AGENTS[side][index % AGENTS[side].length], team);
    this.mesh = this.rig.group;
    this.pos = this.mesh.position;
    this.mesh.userData.bot = this;
    this.mesh.traverse((o) => (o.userData.bot = this));
  }

  private showWeapon(): void {
    if (this.shownWeapon === this.weapon) return;
    this.shownWeapon = this.weapon;
    this.rig.hand.clear();
    this.rig.hand.add(buildProp(this.weapon));
  }

  spawn(at: THREE.Vector3): void {
    this.pos.copy(at);
    this.hp = 100;
    this.alive = true;
    this.mesh.visible = true;
    this.target = null;
    this.path = [];
    this.lastGoal.set(999, 0, 999);
    this.wander.copy(at);
    this.shots = 0;
    this.reloading = 0;
    this.cooldown = 0;
    this.stuck = 0;
    this.repath = 0;
    this.velocity.set(0, 0, 0);
    this.gait = 0;
    this.rig.legs[0].rotation.x = this.rig.legs[1].rotation.x = 0;
    this.lastSeen = null;
    this.dash = null;
    this.burst = 0;
    this.rig.head.rotation.y = 0;
    this.mesh.rotation.y = facingOf(this.side);
    this.showWeapon();
  }

  private pickTarget(world: BotWorld): void {
    const from = eye(this);
    let best: Actor | null = null;
    let dist = skill.sight;
    for (const a of world.actors()) {
      if (!a.alive || a.team === this.team) continue;
      const d = a.pos.distanceTo(this.pos);
      if (d < dist && world.map.lineOfSight(from, eye(a))) { best = a; dist = d; }
    }
    if (best && best !== this.target) {
      const [min, max] = skill.reaction;
      this.reaction = min + Math.random() * (max - min);
      // префайр: противник вышел там, где его только что видели
      if (faceit >= 9 && this.memory > 0 && this.lastSeen && flatDistance(best.pos, this.lastSeen) < 5) this.reaction *= 0.4;
    }
    this.target = best;
  }

  private findCover(world: BotWorld, threat: Actor): THREE.Vector3 | null {
    const from = eye(threat);
    const safe = world.map.covers
      .filter((c) => c.distanceTo(this.pos) < 14 && !world.map.lineOfSight(from, c.clone().setY(0.9)))
      .sort((a, b) => a.distanceTo(this.pos) - b.distanceTo(this.pos));
    return safe[0] ?? null;
  }

  /** задаёт желаемое направление по точкам пути; false — прибыли или пути нет */
  private moveTo(world: BotWorld, goal: THREE.Vector3): boolean {
    if (flatDistance(this.pos, goal) < 0.7) return false;
    if (this.lastGoal.distanceTo(goal) > 2.5 || (!this.path.length && this.repath <= 0)) {
      this.repath = 0.8;
      this.lastGoal.copy(goal);
      this.path = world.map.findPath(this.pos, goal);
    }
    while (this.path.length && flatDistance(this.pos, this.path[0]) < 0.7) this.path.shift();
    const next = this.path[0];
    if (!next) return false;
    this.desired.set(next.x - this.pos.x, 0, next.z - this.pos.z).normalize();
    return true;
  }

  /** свободен ли шаг вперёд под углом angle к направлению (x, z) */
  private clearAhead(world: BotWorld, x: number, z: number, angle: number): boolean {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = x * c - z * s;
    const dz = x * s + z * c;
    return [0.45, 0.9].every((len) => {
      this.probe.set(this.pos.x + dx * len, this.pos.y, this.pos.z + dz * len);
      const px = this.probe.x;
      const pz = this.probe.z;
      world.map.collide(this.probe, 0.4);
      return Math.hypot(this.probe.x - px, this.probe.z - pz) < 0.08;
    });
  }

  /**
   * Один шаг ногами. Коллизии только подправляют его вдоль стены:
   * за кадр бот никогда не смещается дальше, чем может пробежать.
   */
  private walkStep(world: BotWorld, sx: number, sz: number, limit: number): void {
    const { x, z } = this.pos;
    const out = this.probe.copy(this.pos);
    world.map.collide(out, 0.4);
    const depth = Math.hypot(out.x - x, out.z - z);
    // уже внутри препятствия (например, после расстановки): выходим из него шагом, а не рывком
    if (depth > 0.001) {
      const part = Math.min(1, limit / depth);
      this.pos.x += (out.x - x) * part;
      this.pos.z += (out.z - z) * part;
      return;
    }
    const length = Math.hypot(sx, sz);
    // полный шаг, а если его выталкивает слишком далеко, то скольжение по одной из осей
    for (const [dx, dz] of [[sx, sz], [sx, 0], [0, sz]]) {
      const next = this.probe.set(x + dx, this.pos.y, z + dz);
      world.map.collide(next, 0.4);
      if (Math.hypot(next.x - x, next.z - z) <= length + 0.001) {
        this.pos.x = next.x;
        this.pos.z = next.z;
        return;
      }
    }
    this.velocity.set(0, 0, 0);
  }

  /** плавное движение: обход по касательной, расталкивание, инерция */
  private steer(world: BotWorld, dt: number, speed: number): void {
    const { x, z } = this.desired;
    let vx = 0;
    let vz = 0;
    if (x || z) {
      this.avoidTime -= dt;
      let angle = 0;
      for (const a of AVOID) {
        // сторону обхода держим, чтобы бот не метался влево-вправо
        if (this.clearAhead(world, x, z, a * this.avoidSide)) { angle = a * this.avoidSide; break; }
        if (a && this.avoidTime <= 0 && this.clearAhead(world, x, z, -a * this.avoidSide)) {
          this.avoidSide *= -1;
          this.avoidTime = 0.8;
          angle = a * this.avoidSide;
          break;
        }
      }
      vx = (x * Math.cos(angle) - z * Math.sin(angle)) * speed;
      vz = (x * Math.sin(angle) + z * Math.cos(angle)) * speed;
    }
    for (const a of world.actors()) {
      if (a === this || !a.alive) continue;
      const d = flatDistance(this.pos, a.pos);
      if (d > 0.01 && d < 1.1) {
        vx += ((this.pos.x - a.pos.x) / d) * (1.1 - d) * 3;
        vz += ((this.pos.z - a.pos.z) / d) * (1.1 - d) * 3;
      }
    }
    // расталкивание не разгоняет бота быстрее его бега
    const pace = Math.hypot(vx, vz);
    if (pace > speed) {
      vx *= speed / pace;
      vz *= speed / pace;
    }
    const k = damp(10, dt);
    this.velocity.x += (vx - this.velocity.x) * k;
    this.velocity.z += (vz - this.velocity.z) * k;
    const bx = this.pos.x;
    const bz = this.pos.z;
    this.walkStep(world, this.velocity.x * dt, this.velocity.z * dt, speed * dt);

    const wanted = Math.hypot(vx, vz) * dt;
    const done = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    this.stuck = wanted > 0 && done < wanted * 0.25 ? this.stuck + dt : 0;
    if (this.stuck > 0.8) {
      this.stuck = 0;
      this.path = [];
      this.dash = null;
      this.repath = 0;
      this.avoidSide *= -1;
      this.wander.copy(this.pos);
    }
  }

  /** следующая перебежка: укрытие для отхода, позиция для огня или смещение вбок */
  private planDash(world: BotWorld, t: Actor): void {
    // слабые боты чаще стоят на месте
    if (Math.random() > skill.move && this.reloading <= 0) {
      this.dash = this.pos.clone();
      this.dashTime = 2;
      return;
    }
    const retreat = this.hp < (this.side === 'CT' ? 55 : 35) || this.reloading > 0;
    let spot = retreat ? this.findCover(world, t) : null;
    if (!spot) {
      const from = eye(t);
      const spots = world.map.covers.filter((c) => {
        const d = flatDistance(this.pos, c);
        return d > 2 && d < 10 && flatDistance(c, t.pos) > 5 && world.map.lineOfSight(from, c.clone().setY(1.5));
      });
      // 6+ чаще стрейфят, чем бегут к новому укрытию
      if (spots.length && Math.random() < (faceit >= 6 ? 0.25 : 0.6)) spot = spots[Math.floor(Math.random() * spots.length)];
    }
    if (!spot) {
      const dx = t.pos.x - this.pos.x;
      const dz = t.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      this.strafe *= -1;
      spot = new THREE.Vector3(this.pos.x - (dz / d) * this.strafe * 3, 0, this.pos.z + (dx / d) * this.strafe * 3);
      world.map.collide(spot, 0.5);
    }
    this.dash = spot.clone();
    this.dashTime = faceit >= 6 ? 0.5 + Math.random() * 0.5 : 1.6 + Math.random() * 1.4;
  }

  /** дальность огня: с 5 уровня винтовки достают на всю карту */
  private reach(): number {
    const w = WEAPONS[this.weapon];
    return faceit >= 5 && (w.slot === 'rifle' || w.slot === 'sniper') ? Math.max(w.range, 100) : w.range;
  }

  /** широкий выход: быстрый стрейф влево-вправо с продвижением к цели */
  private peek(world: BotWorld, t: Actor, d: number): void {
    const arrived = this.dash !== null && flatDistance(this.pos, this.dash) < 0.6;
    if (!this.dash || this.dashTime <= 0 || arrived) {
      const dx = (t.pos.x - this.pos.x) / d;
      const dz = (t.pos.z - this.pos.z) / d;
      const push = d > 14 ? 1.5 : 0;
      const side = 2.5 + Math.random() * 1.5;
      const from = eye(t);
      this.strafe *= -1;
      const spotAt = (dir: number): THREE.Vector3 => {
        const p = new THREE.Vector3(this.pos.x - dz * dir * side + dx * push, this.pos.y, this.pos.z + dx * dir * side + dz * push);
        world.map.collide(p, 0.5);
        return p;
      };
      let spot = spotAt(this.strafe);
      // не уходим за стену: если оттуда цель не видна, шагаем в другую сторону
      if (!world.map.lineOfSight(from, spot.clone().setY(this.pos.y + 1.5))) spot = spotAt(-this.strafe);
      this.dash = spot;
      this.dashTime = 0.35 + Math.random() * 0.4;
    }
    this.desired.set(this.dash.x - this.pos.x, 0, this.dash.z - this.pos.z).normalize();
  }

  update(dt: number, world: BotWorld): void {
    if (!this.alive) return;
    this.showWeapon();
    const startX = this.pos.x;
    const startZ = this.pos.z;
    this.act(dt, world);
    const speed = Math.hypot(this.pos.x - startX, this.pos.z - startZ) / Math.max(dt, 0.001);
    const amp = Math.min(1, speed / 3);
    this.gait += (amp - this.gait) * damp(12, dt);
    this.walk += dt * 9 * this.gait;
    const swing = Math.sin(this.walk) * 0.55 * this.gait;
    this.rig.legs[0].rotation.x = swing;
    this.rig.legs[1].rotation.x = -swing;
  }

  private act(dt: number, world: BotWorld): void {
    this.cooldown -= dt;
    this.think -= dt;
    this.repath -= dt;
    this.dashTime -= dt;
    this.memory -= dt;
    if (this.think <= 0) {
      this.think = 0.2;
      this.pickTarget(world);
    }
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) this.shots = 0;
    }

    const w = WEAPONS[this.weapon];
    const t = this.target && this.target.alive ? this.target : null;
    this.desired.set(0, 0, 0);
    let face: number | null = null;
    let speed = skill.speed;

    if (t) {
      const d = flatDistance(this.pos, t.pos) || 1;
      face = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      this.lastSeen = (this.lastSeen ?? new THREE.Vector3()).copy(t.pos);
      this.memory = faceit >= 5 ? 7 : 4;
      if (w.melee || d > this.reach() * (faceit >= 5 ? 0.95 : 0.7)) this.moveTo(world, t.pos);
      else if (faceit >= 5 && this.reloading <= 0) this.peek(world, t, d);
      else {
        if (!this.dash || this.dashTime <= 0) this.planDash(world, t);
        // добежав, бот стоит и стреляет до следующей перебежки
        if (this.dash) this.moveTo(world, this.dash);
        speed = skill.speed - 0.4;
      }
    } else {
      this.dash = null;
      this.burst = 0;
      // с 5 уровня сначала проверяют место, где видели врага
      const hunt = faceit >= 5 && this.lastSeen && this.memory > 0 && flatDistance(this.pos, this.lastSeen) > 2;
      let goal = hunt ? this.lastSeen : world.goal(this);
      if (!goal && this.lastSeen && this.memory > 0 && flatDistance(this.pos, this.lastSeen) > 1) {
        goal = this.lastSeen;
      }
      if (!goal) {
        if (flatDistance(this.pos, this.wander) < 1.5) {
          // патруль смещён в сторону спавна противника
          const enemySide = spawnPoints(world.map, otherSide(this.side));
          const points = [...world.map.covers, ...enemySide, ...enemySide];
          this.wander.copy(points[Math.floor(Math.random() * points.length)]);
          this.repath = 0;
        }
        goal = this.wander;
      }
      if (!this.moveTo(world, goal)) {
        if (goal === this.wander) this.wander.copy(this.pos);
        else face = facingOf(this.side);
      }
    }

    this.steer(world, dt, speed);

    if (face === null && this.velocity.lengthSq() > 0.4) face = Math.atan2(this.velocity.x, this.velocity.z);
    let headTurn = 0;
    if (face !== null) {
      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, face, damp(skill.turn, dt));
      headTurn = THREE.MathUtils.clamp(angleDiff(this.mesh.rotation.y, face), -0.9, 0.9);
    }
    this.rig.head.rotation.y = lerpAngle(this.rig.head.rotation.y, headTurn, damp(14, dt));
    if (t) this.shoot(dt, world, t, face ?? 0);
  }

  /** стрельба очередями; средний темп тот же, что и при одиночном огне */
  private shoot(dt: number, world: BotWorld, t: Actor, aim: number): void {
    const w = WEAPONS[this.weapon];
    this.reaction -= dt;
    const d = flatDistance(this.pos, t.pos);
    if (this.reaction > 0 || this.cooldown > 0 || this.reloading > 0 || d > this.reach()) return;
    if (Math.abs(angleDiff(this.mesh.rotation.y, aim)) > 0.3) return; // ещё доворачивается

    const single = Math.max(w.interval * BOT_SKILL.interval, BOT_SKILL.minInterval);
    const one = w.melee || w.slot === 'sniper' || w.slot === 'pistol';
    if (this.burst <= 0) {
      this.burstSize = one ? 1 : faceit >= 5 ? 2 + Math.floor(Math.random() * 2) : 3;
      this.burst = this.burstSize;
    }
    const size = this.burstSize;
    this.burst--;
    this.cooldown = this.burst > 0 ? single * 0.35 : single * (size - 0.35 * (size - 1));

    // прицельный огонь вдаль: у сильных ботов шанс не падает до минимума
    const floor = faceit >= 9 ? 0.3 : faceit >= 6 ? 0.22 : faceit >= 5 ? 0.16 : BOT_SKILL.hitMin;
    // дальний разброс: 0 до 25 м, дальше растёт и к 60 м достигает предела
    const far = THREE.MathUtils.clamp((d - 25) / 35, 0, 1);
    // снайперские винтовки теряют меньше
    const drift = w.slot === 'sniper' ? far * 0.4 : far;
    const chance = w.melee ? BOT_SKILL.meleeHit : THREE.MathUtils.clamp(
      skill.hitBase - d * skill.perMeter, floor, skill.hitMax,
    ) * (1 - 0.55 * drift);
    const hit = Math.random() < chance;
    if (!w.melee) {
      const end = eye(t);
      if (!hit) {
        // угол разброса растёт с дистанцией, поэтому промах в метрах растёт ещё быстрее
        const spread = skill.spread * (1 + Math.max(0, d - 25) * 0.04) + d * drift * 0.05;
        end.x += (Math.random() - 0.5) * spread;
        end.y += (Math.random() - 0.5) * spread * 0.4;
        end.z += (Math.random() - 0.5) * spread;
      }
      world.tracer(eye(this).setY(this.pos.y + 1.2), end);
      if (++this.shots >= w.mag) {
        this.reloading = w.reload;
        this.burst = 0;
        this.dashTime = 0; // на перезарядке сразу уходим в укрытие
      }
    }
    if (!hit) return;
    const base = Math.min(BOT_SKILL.damageCap, w.damage * w.pellets * skill.damage);
    // вдаль хедшоты редкие: на пределе остаётся четверть обычного шанса
    const head = !w.melee && Math.random() < skill.head * (1 - 0.75 * drift);
    world.damage(this, t, head ? Math.min(100, base * 2.5) : base);
  }
}
