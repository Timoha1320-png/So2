export type Team = 'ally' | 'enemy';
/** сторона игрока: террористы или спецназ */
export type Side = 'T' | 'CT';
export type GameMode = 'tdm' | 'defuse' | 'duel' | 'arms' | 'allies';

export type GunId =
  | 'akr' | 'akr12' | 'm4' | 'm4a1' | 'm16' | 'val' | 'awm'
  | 'deagle' | 'fiveseven' | 'usp' | 'g22' | 'tec9' | 'mac10' | 'mallard'
  | 'famas' | 'mp7' | 'mp5' | 'sm1014' | 'm40' | 'fnfal'
  | 'p350' | 'ump45' | 'fabm' | 'spas' | 'm60' | 'm110';
export type KnifeId =
  | 'butterfly' | 'karambit' | 'm9' | 'sting' | 'daggers' | 'jkommando' | 'mantis'
  | 'kunai' | 'tanto' | 'kukri' | 'stiletto';
export type WeaponId = GunId | KnifeId;
export type Slot = 'rifle' | 'sniper' | 'pistol' | 'smg' | 'shotgun' | 'knife';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Arcane' | 'Nameless';
export const RARITIES: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Arcane', 'Nameless'];
export const RARITY_COLORS: Record<Rarity, string> = {
  Common: '#9aa5b8', Uncommon: '#5aa9ff', Rare: '#6c6cff', Epic: '#b25cff',
  Legendary: '#ff4fa8', Arcane: '#ff4b42', Nameless: '#ffb020',
};

export type ItemKind = 'weapon' | 'knife' | 'gloves' | 'agent' | 'sticker' | 'grenade' | 'charm';
export const KIND_LABELS: Record<ItemKind, string> = {
  weapon: 'Оружие', knife: 'Ножи', gloves: 'Перчатки', agent: 'Агенты', sticker: 'Стикеры', grenade: 'Гранаты', charm: 'Брелки',
};

export type Headgear = 'helmet' | 'balaclava' | 'hood' | 'shemagh';
export type Currency = 'gold' | 'silver';
export type Quality = 'low' | 'medium' | 'high';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  slot: Slot;
  melee: boolean;
  auto: boolean;
  damage: number;
  /** секунды между выстрелами */
  interval: number;
  mag: number;
  reserve: number;
  reload: number;
  spread: number;
  recoil: number;
  range: number;
  /** FOV в прицеле, 0 = прицела нет */
  zoomFov: number;
  /** цена в раунде */
  buyPrice: number;
  /** дробин за выстрел */
  pellets: number;
}

const gun = (
  id: GunId, name: string, slot: Slot, auto: boolean, damage: number, interval: number,
  mag: number, reserve: number, reload: number, spread: number, recoil: number,
  range: number, zoomFov: number, buyPrice: number, pellets = 1,
): WeaponDef => ({
  id, name, slot, melee: false, auto, damage, interval, mag, reserve, reload,
  spread, recoil, range, zoomFov, buyPrice, pellets,
});

const knife = (id: KnifeId, name: string): WeaponDef => ({
  id, name, slot: 'knife', melee: true, auto: false, damage: 55, interval: 0.5, mag: 0, reserve: 0,
  reload: 0, spread: 0, recoil: 0, range: 2.2, zoomFov: 0, buyPrice: 0, pellets: 1,
});

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  akr: gun('akr', 'AKR', 'rifle', true, 34, 0.1, 30, 90, 2.4, 0.022, 0.014, 90, 55, 2700),
  akr12: gun('akr12', 'AKR12', 'rifle', true, 32, 0.095, 30, 90, 2.3, 0.018, 0.012, 90, 52, 2900),
  m4: gun('m4', 'M4', 'rifle', true, 29, 0.085, 30, 90, 2.2, 0.016, 0.01, 90, 50, 3100),
  m4a1: gun('m4a1', 'M4A1', 'rifle', true, 30, 0.09, 25, 75, 2.3, 0.012, 0.008, 95, 50, 3100),
  m16: gun('m16', 'M16', 'rifle', true, 31, 0.09, 30, 90, 2.4, 0.015, 0.011, 100, 45, 3000),
  val: gun('val', 'VAL', 'rifle', true, 36, 0.09, 20, 80, 2.1, 0.02, 0.012, 60, 48, 2900),
  awm: gun('awm', 'AWM', 'sniper', false, 115, 1.4, 5, 25, 3.2, 0.002, 0.06, 160, 22, 4750),
  deagle: gun('deagle', 'Desert Eagle', 'pistol', false, 52, 0.3, 7, 35, 1.9, 0.014, 0.035, 70, 60, 700),
  fiveseven: gun('fiveseven', 'F/S', 'pistol', false, 27, 0.15, 20, 100, 1.9, 0.012, 0.012, 60, 60, 500),
  usp: gun('usp', 'USP', 'pistol', false, 30, 0.17, 12, 48, 1.8, 0.01, 0.012, 60, 60, 300),
  g22: gun('g22', 'G22', 'pistol', false, 25, 0.13, 20, 100, 1.8, 0.016, 0.01, 55, 60, 250),
  tec9: gun('tec9', 'TEC-9', 'pistol', false, 28, 0.12, 24, 96, 2.1, 0.024, 0.016, 50, 0, 500),
  mac10: gun('mac10', 'MAC10', 'smg', true, 24, 0.07, 30, 120, 2.0, 0.035, 0.009, 45, 0, 1050),
  mallard: gun('mallard', 'Mallard', 'shotgun', false, 17, 0.9, 2, 28, 3.0, 0.07, 0.05, 30, 0, 1800, 8),
  famas: gun('famas', 'FAMAS', 'rifle', true, 28, 0.08, 25, 90, 2.3, 0.017, 0.01, 85, 52, 2050),
  fnfal: gun('fnfal', 'FN FAL', 'rifle', false, 44, 0.18, 20, 80, 2.5, 0.01, 0.022, 110, 45, 2800),
  mp7: gun('mp7', 'MP7', 'smg', true, 23, 0.07, 30, 120, 2.1, 0.025, 0.007, 50, 0, 1500),
  mp5: gun('mp5', 'MP5', 'smg', true, 25, 0.08, 30, 120, 2.0, 0.022, 0.007, 50, 0, 1400),
  sm1014: gun('sm1014', 'SM1014', 'shotgun', false, 16, 0.35, 7, 32, 2.8, 0.075, 0.04, 30, 0, 2000, 8),
  m40: gun('m40', 'M40', 'sniper', false, 90, 1.1, 5, 30, 2.8, 0.002, 0.045, 150, 25, 1700),
  // имена совпадают с ячейками закупки
  p350: gun('p350', 'P350', 'pistol', false, 36, 0.18, 13, 52, 1.9, 0.012, 0.018, 60, 60, 400),
  ump45: gun('ump45', 'UMP45', 'smg', true, 30, 0.095, 25, 100, 2.2, 0.024, 0.01, 50, 0, 1200),
  fabm: gun('fabm', 'FabM', 'shotgun', false, 20, 0.8, 8, 32, 3.0, 0.065, 0.05, 32, 0, 1700, 8),
  spas: gun('spas', 'SPAS', 'shotgun', false, 18, 0.5, 8, 32, 2.9, 0.07, 0.045, 32, 0, 2200, 8),
  m60: gun('m60', 'M60', 'shotgun', true, 30, 0.1, 100, 200, 4.5, 0.035, 0.012, 90, 55, 5200),
  m110: gun('m110', 'M110', 'sniper', false, 72, 0.4, 10, 40, 3.0, 0.004, 0.035, 150, 28, 4200),
  butterfly: knife('butterfly', 'Butterfly'),
  karambit: knife('karambit', 'Karambit'),
  m9: knife('m9', 'M9 Bayonet'),
  sting: knife('sting', 'Sting'),
  daggers: knife('daggers', 'Dual Daggers'),
  jkommando: knife('jkommando', 'jKommando'),
  mantis: knife('mantis', 'Mantis'),
  kunai: knife('kunai', 'Kunai'),
  tanto: knife('tanto', 'Tanto'),
  kukri: knife('kukri', 'Kukri'),
  stiletto: knife('stiletto', 'Stiletto'),
};

/** чьё это оружие: для тематических кейсов; без записи — общее */
export const WEAPON_SIDES: Partial<Record<GunId, Side>> = {
  m4: 'CT', m4a1: 'CT', m16: 'CT', famas: 'CT', usp: 'CT', fiveseven: 'CT', mp7: 'CT', mp5: 'CT',
  sm1014: 'CT', awm: 'CT', m40: 'CT',
  akr: 'T', akr12: 'T', val: 'T', fnfal: 'T', g22: 'T', tec9: 'T', mac10: 'T',
};

export const ARMS_ORDER: WeaponId[] = ['g22', 'deagle', 'mallard', 'mac10', 'm4', 'akr', 'awm', 'karambit'];
export const KILLS_PER_LEVEL = 2;
export const TDM_TARGET = 30;

export interface ModeDef {
  id: GameMode;
  name: string;
  hint: string;
  /** союзников вместе с игроком */
  allies: number;
  enemies: number;
  /** цвета превью-карточки */
  colors: [string, string];
}

export const MODES: ModeDef[] = [
  { id: 'tdm', name: 'Командный бой', hint: '5×5 до 30 убийств', allies: 5, enemies: 5, colors: ['#b8603a', '#f2c078'] },
  { id: 'defuse', name: 'Соревновательный', hint: '5×5, бомба, до 5 раундов', allies: 5, enemies: 5, colors: ['#1f5f8b', '#8fd3ff'] },
  { id: 'duel', name: 'Дуэль 1×1', hint: 'Раунды на выбывание', allies: 1, enemies: 1, colors: ['#8b1f4f', '#ff8fb8'] },
  { id: 'arms', name: 'Гонка вооружений', hint: 'Новое оружие за 2 убийства', allies: 5, enemies: 5, colors: ['#3f7a2a', '#c6f16a'] },
  { id: 'allies', name: 'Союзники', hint: '2×2 с бомбой', allies: 2, enemies: 2, colors: ['#4b2a8f', '#c49bff'] },
];

/** стиль узора: как раскрашивать модель и иконку */
export type PatternStyle = 'solid' | 'gradient' | 'neon' | 'dragon' | 'carbon' | 'gold';
export const PATTERN_STYLE_LABELS: Record<PatternStyle, string> = {
  solid: 'Матовый', gradient: 'Градиент', neon: 'Неон', dragon: 'Дракон', carbon: 'Карбон', gold: 'Золото',
};

export type GloveModel = 'stream' | 'artificer' | 'dragonglass' | 'mimicry' | 'firmgrip' | 'lincoln';
export const GLOVE_NAMES: Record<GloveModel, string> = {
  stream: 'Stream', artificer: 'Artificer', dragonglass: 'Dragon Glass',
  mimicry: 'Mimicry', firmgrip: 'Firm Grip', lincoln: 'Lincoln',
};

export interface Skin {
  id: string;
  kind: ItemKind;
  name: string;
  rarity: Rarity;
  /** основной цвет и акцент */
  colors: [string, string];
  /** третий цвет: блики, свечение, прожилки */
  glow?: string;
  style?: PatternStyle;
  /** паттерн 000–999 есть только у таких скинов */
  hasPattern?: boolean;
  /** только для скинов гранат: на какую гранату надевается */
  grenade?: GrenadeId;
  /** только для перчаток */
  glove?: GloveModel;
  /** это не скин, а кейс, выпавший из другого кейса */
  caseId?: string;
  /** это не скин, а брелок из чарм-пака */
  charmId?: CharmId;
  /** только для оружия и ножей */
  weapon?: WeaponId;
  /** только для агентов */
  head?: Headgear;
  /** только для агентов: за какую сторону играет */
  side?: Side;
  /** только для агентов: балаклава под головным убором */
  mask?: boolean;
  /** не предмет, а фрагмент из фрагмент-кейса */
  fragment?: boolean;
  /** своё название ножа вместо названия модели (Scorpion, Fang) */
  baseName?: string;
  /** стартовый предмет: нельзя продать, разобрать или купить */
  starter?: boolean;
  /** LIMITED: выдаётся только пассом этого сезона */
  limited?: SeasonId;
}

export interface Item {
  uid: string;
  skinId: string;
  /** id стикеров на оружии, не больше MAX_STICKER_SLOTS */
  stickers: string[];
  /** паттерн 0–999: смещение и поворот узора; только при Skin.hasPattern */
  pattern?: number;
  /** брелок на оружии, один */
  charm?: CharmId;
  /** StatTrak: считает убийства этим предметом */
  stattrak?: boolean;
  /** счётчик StatTrak, есть только вместе со stattrak */
  kills?: number;
}

export const MAX_STICKER_SLOTS = 4;
export const STATTRAK_CHANCE = 0.2;
/** на чём бывает StatTrak */
export const STATTRAK_KINDS: ItemKind[] = ['weapon', 'knife'];

export interface CaseDef {
  id: string;
  name: string;
  group: 'case' | 'box' | 'stickers' | 'fragments';
  price: number;
  currency: Currency;
  /** веса в порядке RARITIES */
  weights: number[];
  pool: ItemKind[];
  /** точный список скинов; если задан, pool не используется */
  skins?: string[];
  /** кейсы и боксы, которые тоже могут выпасть (Gift Box) */
  cases?: string[];
  /** чарм-пак: из него выпадают только эти брелки */
  charms?: CharmId[];
  /** тематический кейс стороны */
  side?: Side;
  colors: [string, string];
}

export interface CaseResult {
  item: Item;
  skin: Skin;
  strip: Skin[];
  winIndex: number;
}

export interface LevelInfo { level: number; current: number; need: number; }
export interface PassReward { level: number; silver?: number; gold?: number; caseId?: string; }
export type PassStatus = 'locked' | 'ready' | 'claimed';

export const CROSSHAIR_COLORS = {
  green: '#39ff6a', cyan: '#3ee8ff', yellow: '#ffe63e', red: '#ff4040', white: '#ffffff',
} as const;
export type CrosshairColor = keyof typeof CROSSHAIR_COLORS;

export interface Crosshair {
  color: CrosshairColor;
  size: number;
  thickness: number;
  gap: number;
  dot: boolean;
}

/** кнопки боя, которые можно двигать в редакторе управления */
export const HUD_BUTTONS = {
  'joy-zone': 'Джойстик',
  'btn-fire': 'Огонь (правый)',
  'btn-fire-left': 'Огонь (левый)',
  'btn-aim': 'Прицел',
  'btn-jump': 'Прыжок',
  'btn-reload': 'Перезарядка',
  'btn-knife': 'Нож / оружие',
  'btn-inspect': 'Осмотр',
  'btn-use': 'Бомба',
  'btn-buy': 'Закупка',
} as const;
export type HudButtonId = keyof typeof HUD_BUTTONS;

export interface ButtonLayout {
  /** центр кнопки в долях ширины и высоты экрана (0–1) */
  x: number;
  y: number;
  /** множитель размера */
  scale: number;
}
export type HudLayout = Partial<Record<HudButtonId, ButtonLayout>>;
export const LAYOUT_SCALE = { min: 0.6, max: 1.8 } as const;

export interface Settings {
  sensitivity: number;
  crosshair: Crosshair;
  detail: Quality;
  resolution: Quality;
  volume: number;
  /** пустой объект = расположение из CSS */
  layout: HudLayout;
}

export const RESOLUTION_PRESETS: Record<Quality, { pixelRatio: number; drawDistance: number }> = {
  low: { pixelRatio: 1, drawDistance: 60 },
  medium: { pixelRatio: 1.5, drawDistance: 90 },
  high: { pixelRatio: 2, drawDistance: 130 },
};
export const DETAIL_PRESETS: Record<Quality, { textureSize: number; effects: boolean }> = {
  low: { textureSize: 32, effects: false },
  medium: { textureSize: 64, effects: true },
  high: { textureSize: 128, effects: true },
};

export interface PlayerStats {
  kills: number;
  deaths: number;
  matches: number;
  wins: number;
  losses: number;
  /** убийства по каждому оружию и ножу */
  weaponKills: Partial<Record<WeaponId, number>>;
}
export const emptyStats = (): PlayerStats =>
  ({ kills: 0, deaths: 0, matches: 0, wins: 0, losses: 0, weaponKills: {} });
/** K/D; без смертей равен числу убийств */
export const kdRatio = (s: PlayerStats): number => s.kills / Math.max(1, s.deaths);

export interface SaveData {
  version: 1;
  gold: number;
  silver: number;
  items: Item[];
  /** оружие -> uid предмета */
  equipped: Partial<Record<WeaponId, string>>;
  knife: KnifeId;
  /** uid или пустая строка */
  gloves: string;
  /** выбранная сторона (персонаж в лобби и в матче) */
  side: Side;
  /** граната -> uid скина */
  equippedGrenades: Partial<Record<GrenadeId, string>>;
  /** живой рынок: остатки и спрос за текущее окно обновления */
  market: MarketState;
  /** сторона -> uid агента */
  agents: Partial<Record<Side, string>>;
  startClaimed: boolean;
  pendingSilver: number;
  pendingGold: number;
  xp: number;
  passClaimed: number[];
  /** кейсы и стикер-паки в инвентаре: id -> количество */
  cases: Record<string, number>;
  lastDaily: string;
  /** использованные промокоды */
  promoUsed: string[];
  /** уровни, за которые награда уже забрана */
  levelClaimed: number[];
  /** брелки, не надетые на оружие: id -> количество */
  charms: Partial<Record<CharmId, number>>;
  fragments: Record<Rarity, number>;
  pendingFragments: Partial<Record<Rarity, number>>;
  settings: Settings;
  stats: PlayerStats;
  /** копия ELO выбранного рейтингового режима: её читают bots.ts и main.ts */
  elo: number;
  /** отдельный рейтинг каждого режима */
  ratings: Record<RankedMode, ModeRating>;
  /** последний выбранный рейтинговый режим */
  rankedMode: RankedMode;
}

// ---------- ранги FACEIT ----------
export const RANKED_MODES: GameMode[] = ['duel', 'allies', 'defuse'];
export type RankedMode = 'defuse' | 'allies' | 'duel';
export interface ModeRating { elo: number; level: number }
export const MAX_ACCOUNTS = 3;
export interface AccountInfo { id: string; nickname: string; active: boolean }
export const ELO_START = 100;
export const ELO_MIN = 100;
export const ELO_WIN = 50;
export const ELO_LOSS = 20;
/** минимальный ELO для уровней 1–10 */
export const FACEIT_THRESHOLDS = [100, 200, 300, 450, 600, 750, 900, 1100, 1300, 1500];
/** старая шкала: нужна только для переноса уровня из прежних сохранений */
export const LEGACY_FACEIT_THRESHOLDS = [100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001];
export const faceitLevel = (elo: number): number => Math.max(1, FACEIT_THRESHOLDS.filter((min) => elo >= min).length);
export const faceitColor = (level: number): string =>
  level >= 9 ? '#ef4444' : level >= 6 ? '#f97316' : level >= 4 ? '#facc15' : '#a8a29e';

// ---------- стороны ----------
export interface SideDef {
  id: Side;
  name: string;
  short: string;
  color: string;
  /** задача в режимах с бомбой */
  bombTask: string;
  /** рукава и перчатки от первого лица по умолчанию */
  sleeve: string;
  glove: string;
}

export const SIDES: Record<Side, SideDef> = {
  T: { id: 'T', name: 'Террористы', short: 'T', color: '#f2b84b', bombTask: 'заложите бомбу',
    sleeve: '#b4552f', glove: '#26231f' },
  CT: { id: 'CT', name: 'Спецназ', short: 'CT', color: '#8fb0ff', bombTask: 'защитите точки и разминируйте бомбу',
    sleeve: '#26334f', glove: '#3d3a30' },
};

export const otherSide = (s: Side): Side => (s === 'T' ? 'CT' : 'T');
/** сторона команды 'ally' / 'enemy' относительно выбора игрока */
export const sideOfTeam = (team: Team, player: Side): Side => (team === 'ally' ? player : otherSide(player));

// ---------- анимации ножей ----------
/** flip: бабочка, ring: прокрутка на кольце, dual: две руки, toss: взмах и подброс */
export type KnifeAnim = 'flip' | 'ring' | 'dual' | 'toss';
export const KNIFE_ANIMS: Record<KnifeId, KnifeAnim> = {
  butterfly: 'flip', karambit: 'ring', daggers: 'dual',
  m9: 'toss', sting: 'toss', mantis: 'toss', jkommando: 'toss',
  kunai: 'ring', tanto: 'toss', kukri: 'toss', stiletto: 'toss',
};
/** длительность в секундах */
export const ANIM_TIME = { draw: 0.6, attack: 0.4, inspect: 3.2 } as const;

// ---------- брелки ----------
export type CharmId = 'dice' | 'skull' | 'star' | 'snowflake' | 'bullet' | 'heart' | 'crown'
  | 'blackspot' | 'ochpochmak' | 'v2'
  | 'kitsune' | 'frostfir' | 'calavera' | 'champcup' | 'gear' | 'nightmoon' | 'syndmark' | 'preyclaw'
  | 'sunny' | 'paraeye';
export type CharmShape = 'cube' | 'sphere' | 'star' | 'crystal' | 'capsule' | 'heart' | 'crown';

export interface CharmDef {
  id: CharmId;
  name: string;
  rarity: Rarity;
  shape: CharmShape;
  colors: [string, string];
  /** цена в Gold */
  price: number;
}

export const CHARMS: Record<CharmId, CharmDef> = {
  dice: { id: 'dice', name: 'Кубик', rarity: 'Uncommon', shape: 'cube', colors: ['#f4f4f5', '#dc2626'], price: 15 },
  bullet: { id: 'bullet', name: 'Патрон', rarity: 'Uncommon', shape: 'capsule', colors: ['#d4a017', '#8a6a25'], price: 15 },
  snowflake: { id: 'snowflake', name: 'Снежинка', rarity: 'Rare', shape: 'crystal', colors: ['#bae6fd', '#ffffff'], price: 35 },
  heart: { id: 'heart', name: 'Сердце', rarity: 'Epic', shape: 'heart', colors: ['#ec4899', '#fbcfe8'], price: 90 },
  skull: { id: 'skull', name: 'Черепок', rarity: 'Legendary', shape: 'sphere', colors: ['#e7e5e4', '#1c1917'], price: 250 },
  star: { id: 'star', name: 'Звезда', rarity: 'Arcane', shape: 'star', colors: ['#ff4b42', '#fde047'], price: 700 },
  crown: { id: 'crown', name: 'Корона', rarity: 'Nameless', shape: 'crown', colors: ['#ffb020', '#fff3c4'], price: 2500 },
  blackspot: { id: 'blackspot', name: 'Black Spot', rarity: 'Nameless', shape: 'sphere', colors: ['#3f3f46', '#84cc16'], price: 5000 },
  ochpochmak: { id: 'ochpochmak', name: 'Ochpochmak', rarity: 'Nameless', shape: 'crystal', colors: ['#eab308', '#a16207'], price: 5000 },
  v2: { id: 'v2', name: 'V2', rarity: 'Nameless', shape: 'cube', colors: ['#0f766e', '#5eead4'], price: 5000 },
  kitsune: { id: 'kitsune', name: 'Кицунэ', rarity: 'Epic', shape: 'star', colors: ['#f97316', '#fff7ed'], price: 90 },
  frostfir: { id: 'frostfir', name: 'Зимняя ель', rarity: 'Rare', shape: 'crystal', colors: ['#16a34a', '#e0f2fe'], price: 35 },
  calavera: { id: 'calavera', name: 'Калавера', rarity: 'Epic', shape: 'sphere', colors: ['#fdf4ff', '#d946ef'], price: 90 },
  champcup: { id: 'champcup', name: 'Кубок чемпиона', rarity: 'Legendary', shape: 'crown', colors: ['#facc15', '#fffbeb'], price: 250 },
  gear: { id: 'gear', name: 'Шестерня', rarity: 'Rare', shape: 'cube', colors: ['#64748b', '#f97316'], price: 35 },
  nightmoon: { id: 'nightmoon', name: 'Луна кошмара', rarity: 'Epic', shape: 'sphere', colors: ['#4c1d95', '#a3e635'], price: 90 },
  syndmark: { id: 'syndmark', name: 'Знак Syndicate', rarity: 'Legendary', shape: 'crystal', colors: ['#dc2626', '#111827'], price: 250 },
  preyclaw: { id: 'preyclaw', name: 'Коготь', rarity: 'Rare', shape: 'capsule', colors: ['#84cc16', '#1a2e05'], price: 35 },
  sunny: { id: 'sunny', name: 'Солнышко', rarity: 'Rare', shape: 'star', colors: ['#fde047', '#fb923c'], price: 35 },
  paraeye: { id: 'paraeye', name: 'Всевидящий глаз', rarity: 'Epic', shape: 'heart', colors: ['#0ea5e9', '#f0abfc'], price: 90 },
};

// ---------- фрагменты ----------
export const CRAFT_COST = 10;
/** фрагментов за разбор одного скина */
export const DISMANTLE_YIELD = 3;
/** цена одного фрагмента в Gold: 10 штук не дешевле выручки с любого созданного скина */
export const FRAGMENT_PRICES: Record<Rarity, number> = {
  Common: 1, Uncommon: 3, Rare: 6, Epic: 16, Legendary: 50, Arcane: 160, Nameless: 1000,
};

// ---------- награды, промокоды ----------
export interface Reward {
  gold?: number;
  silver?: number;
  caseId?: string;
  skinId?: string;
  charmId?: CharmId;
  fragments?: Partial<Record<Rarity, number>>;
  /** обнулить баланс Gold (промокод ZEROGOLD) */
  resetGold?: boolean;
}

export type PromoResult =
  | { status: 'ok'; reward: Reward }
  | { status: 'used' | 'unknown' | 'empty' };

// ---------- меню закупки ----------
export const BUY_COLUMNS: { name: string; slot: Slot }[] = [
  { name: 'Пистолеты', slot: 'pistol' },
  { name: 'ПП', slot: 'smg' },
  { name: 'Винтовки', slot: 'rifle' },
  { name: 'Тяжёлое', slot: 'shotgun' },
  { name: 'Снайперские', slot: 'sniper' },
];

// ---------- гранаты ----------
export type GrenadeId = 'he' | 'flash' | 'smoke';
export interface GrenadeDef {
  id: GrenadeId;
  name: string;
  /** цена в раунде */
  buyPrice: number;
  /** секунды до срабатывания */
  fuse: number;
  /** радиус действия */
  radius: number;
  /** HE: урон в центре взрыва */
  damage: number;
  /** Flash: оглушение, Smoke: время жизни дыма (секунды) */
  duration: number;
  color: string;
}
export const GRENADES: Record<GrenadeId, GrenadeDef> = {
  he: { id: 'he', name: 'HE', buyPrice: 300, fuse: 1.6, radius: 8, damage: 98, duration: 0, color: '#f97316' },
  flash: { id: 'flash', name: 'Flash', buyPrice: 200, fuse: 1.6, radius: 18, damage: 0, duration: 3, color: '#facc15' },
  smoke: { id: 'smoke', name: 'Smoke', buyPrice: 300, fuse: 1.8, radius: 5, damage: 0, duration: 15, color: '#94a3b8' },
};
/** ячейки гранат в меню закупки */
export const BUY_GRENADES: GrenadeId[] = ['he', 'flash', 'smoke'];

// ---------- живой рынок ----------
export const MARKET_RULES = {
  /** как часто обновляется рынок */
  refreshMs: 30 * 60 * 1000,
  minStock: 2,
  maxStock: 30,
  /** одна сделка меняет цену на 5–15% */
  minStep: 0.05,
  maxStep: 0.15,
  /** ниже этой доли базовой цены лот не дешевеет: иначе перепродажа после обновления даёт бесконечный Gold */
  floor: 0.85,
} as const;
export interface MarketLot {
  stock: number;
  /** чистый спрос: +1 за покупку, −1 за продажу */
  demand: number;
}
export interface MarketState {
  /** номер окна обновления */
  epoch: number;
  /** только лоты, с которыми были сделки */
  lots: Record<string, MarketLot>;
}

// ---------- формы значков ----------
/** SVG в поле 100×40; {a} и {b} заменяются цветами скина (рисует dev.ts) */
const badge = (inner: string): string =>
  `<circle cx="50" cy="20" r="18" fill="{a}" stroke="#fff" stroke-width="2"/>${inner}`;
const skullArt = (extra = ''): string => badge(
  `<path d="M40 19a10 10 0 0 1 20 0q0 5-4 7v5H44v-5q-4-2-4-7Z" fill="{b}"/>` +
  `<circle cx="46" cy="19" r="3" fill="{a}"/><circle cx="54" cy="19" r="3" fill="{a}"/>${extra}`);
const nade = (body: string): string =>
  `<path d="M46 3h9v6h-9ZM55 4l9 3-2 14-4-1 2-11-5-2Z" fill="{b}"/>${body}`;
const heArt = nade('<ellipse cx="50" cy="24" rx="14" ry="15" fill="{a}" stroke="{b}" stroke-width="2"/>' +
  '<path d="M37 19h26M36 27h28M50 10v28" stroke="{b}" stroke-width="1.5" opacity=".8"/>');
const flashArt = nade('<rect x="41" y="9" width="18" height="30" rx="4" fill="{a}" stroke="{b}" stroke-width="2"/>' +
  '<path d="M52 14l-7 11h5l-2 10 8-13h-5Z" fill="{b}"/>');
const smokeArt = nade('<rect x="39" y="9" width="22" height="30" rx="3" fill="{a}" stroke="{b}" stroke-width="2"/>' +
  '<path d="M39 15h22M39 33h22" stroke="{b}" stroke-width="3"/>' +
  '<circle cx="47" cy="25" r="4" fill="{b}" opacity=".7"/><circle cx="53" cy="22" r="5" fill="{b}" opacity=".5"/>');

export const STICKER_ART: Record<string, string> = {
  'sticker-goldskull': skullArt(),
  'sticker-metalrat': badge('<circle cx="40" cy="12" r="6" fill="{b}"/><circle cx="60" cy="12" r="6" fill="{b}"/>' +
    '<path d="M38 16h24L50 34Z" fill="{b}"/><circle cx="45" cy="20" r="2" fill="{a}"/><circle cx="55" cy="20" r="2" fill="{a}"/>'),
  'sticker-z9mask': badge('<path d="M37 10h26v12L50 35 37 22Z" fill="{b}"/><path d="M40 16h8v4h-8ZM52 16h8v4h-8Z" fill="{a}"/>' +
    '<path d="M44 25h12l-12 6h12" fill="none" stroke="{a}" stroke-width="2"/>'),
  'sticker-snowqueen': badge('<path d="M37 27l-1-16 8 8 6-13 6 13 8-8-1 16Z" fill="{b}"/><path d="M38 31h24" stroke="{b}" stroke-width="3"/>'),
  'sticker-punisher': skullArt('<path d="M46 26v5M50 26v5M54 26v5" stroke="{a}" stroke-width="2"/>'),
  'sticker-devilish': badge('<path d="M37 7l8 9h10l8-9-2 17-11 11-11-11Z" fill="{b}"/><path d="M43 21l6 3M57 21l-6 3" stroke="{a}" stroke-width="3"/>'),
  'sticker-neoncolor': badge('<path d="M38 28L50 8l12 20Z" fill="none" stroke="{b}" stroke-width="3"/><circle cx="50" cy="23" r="4" fill="#fff"/>'),
  'sticker-radiateheat': badge('<circle cx="50" cy="20" r="6" fill="{b}"/>' +
    '<path d="M50 5v6M50 29v6M35 20h6M59 20h6M40 10l4 4M56 26l4 4M60 10l-4 4M44 26l-4 4" stroke="{b}" stroke-width="3"/>'),
  'sticker-infernalskull': skullArt('<path d="M38 12q4-2 3-9 6 3 5 8 4-3 4-9 7 5 5 10 4-1 5-6 5 7 2 12" fill="none" stroke="{b}" stroke-width="2"/>'),
  'sticker-hurryghost': badge('<path d="M39 34V18a11 11 0 0 1 22 0v16l-5-4-6 4-6-4Z" fill="{b}"/><circle cx="46" cy="18" r="2.5" fill="{a}"/>' +
    '<circle cx="54" cy="18" r="2.5" fill="{a}"/><path d="M24 16h10M22 22h10M26 28h8" stroke="{b}" stroke-width="2"/>'),
  'sticker-batrider': badge('<path d="M34 14l10 4 2-7 4 6 4-6 2 7 10-4-4 14-6-4-6 8-6-8-6 4Z" fill="{b}"/>'),
  'sticker-madsanta': badge('<path d="M37 18q10-18 26-6l-2 8Z" fill="{b}"/><circle cx="63" cy="12" r="3.5" fill="#fff"/>' +
    '<path d="M37 18h26v4H37ZM40 27q10 14 20 0Z" fill="#fff"/><path d="M42 23l6 2M58 23l-6 2" stroke="#111" stroke-width="2"/>'),
  'grenade-solar': flashArt,
  'grenade-neonpulse': flashArt,
  'grenade-prism': flashArt,
  'grenade-frostbite': flashArt,
  'grenade-dragonfire': heArt,
  'grenade-aureate': heArt,
  'grenade-magma': heArt,
  'grenade-cybermist': smokeArt,
  'grenade-toxiccloud': smokeArt,
  'grenade-sakurahaze': smokeArt,
};

// ---------- килл-фид ----------
/** headshot: в голову, jump: в прыжке, noscope: без прицела, wallbang: прострелом */
export type KillFlag = 'headshot' | 'jump' | 'noscope' | 'wallbang';
export const KILL_FLAG_LABELS: Record<KillFlag, string> = {
  headshot: 'В голову', jump: 'В прыжке', noscope: 'Без прицела', wallbang: 'Прострелом',
};
export interface KillEvent {
  killer: string;
  victim: string;
  killerTeam: Team;
  victimTeam: Team;
  weapon: WeaponId;
  flags: Partial<Record<KillFlag, boolean>>;
}

// ---------- сезоны Battle Pass ----------
export type SeasonId = 1 | 2 | 3;
export interface SeasonDef {
  id: SeasonId;
  name: string;
  color: string;
}
export const SEASONS: SeasonDef[] = [
  { id: 1, name: 'WINTER SHINE', color: '#7dd3fc' },
  { id: 2, name: 'CYBER SYNDICATE', color: '#f0abfc' },
  { id: 3, name: 'DRAGON EMPIRE', color: '#fbbf24' },
];
/** прогресс одного сезона: полученные уровни и куплен ли Gold Pass */
export interface SeasonProgress {
  free: number[];
  gold: number[];
  goldPass: boolean;
}

// ---------- профиль игрока ----------
/** значок в поле 40×40, цвет берётся из currentColor */
const icon = (inner: string): string =>
  `<svg viewBox="0 0 40 40" width="78%" height="78%" fill="none" stroke="currentColor" stroke-width="2.6" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const AVATARS = [
  { id: 'crosshair', name: 'Прицел', color: '#3ddc97',
    art: icon('<circle cx="20" cy="20" r="12"/><path d="M20 3v10M20 27v10M3 20h10M27 20h10"/>') },
  { id: 'skull', name: 'Череп', color: '#e7e5e4',
    art: icon('<path d="M8 19a12 12 0 0 1 24 0q0 6-5 8v6H13v-6q-5-2-5-8Z"/><circle cx="15" cy="19" r="2.5"/><circle cx="25" cy="19" r="2.5"/><path d="M18 33v-4M22 33v-4"/>') },
  { id: 'helmet', name: 'Шлем', color: '#8fb0ff',
    art: icon('<path d="M6 24a14 14 0 0 1 28 0v3H6Z"/><path d="M11 27v5l9 3 9-3v-5M20 10v8"/>') },
  { id: 'balaclava', name: 'Балаклава', color: '#f2b84b',
    art: icon('<path d="M9 35V18a11 11 0 0 1 22 0v17"/><path d="M12 17h16v7H12ZM16 20.500h1M23 20.500h1"/>') },
  { id: 'knife', name: 'Клинок', color: '#67e8f9',
    art: icon('<path d="M34 5 14 22l4 4L32 12ZM10 20l10 10M13 27l-7 7"/>') },
  { id: 'grenade', name: 'Граната', color: '#a3e635',
    art: icon('<circle cx="19" cy="25" r="11"/><path d="M15 14V8h9v6M24 9l7 3v9"/>') },
  { id: 'shield', name: 'Щит', color: '#60a5fa',
    art: icon('<path d="M20 4 33 9v10q0 11-13 17Q7 30 7 19V9Z"/><path d="m14 19 5 5 8-9"/>') },
  { id: 'wolf', name: 'Волк', color: '#cbd5e1',
    art: icon('<path d="M7 5l8 8h10l8-8-2 17-11 14-11-14Z"/><path d="m13 20 5 2M27 20l-5 2M18 30h4"/>') },
  { id: 'eagle', name: 'Орёл', color: '#fbbf24',
    art: icon('<path d="M3 12q10 0 17 10 7-10 17-10-3 11-11 13l-6 10-6-10Q6 23 3 12Z"/><path d="M20 22v-9"/>') },
  { id: 'bolt', name: 'Молния', color: '#fde047',
    art: icon('<path d="M23 3 9 23h10l-3 14 15-21H21Z"/>') },
] as const;
export type AvatarId = (typeof AVATARS)[number]['id'];

export const FRAMES = [
  { id: 'bronze', name: 'Бронзовая', level: 1 },
  { id: 'silver', name: 'Серебряная', level: 5 },
  { id: 'gold', name: 'Золотая', level: 10 },
  { id: 'neon', name: 'Неоновая', level: 20 },
  { id: 'fire', name: 'Огненная', level: 35 },
  { id: 'nameless', name: 'Nameless', level: 50 },
] as const;
export type FrameId = (typeof FRAMES)[number]['id'];

export const NICKNAME_MAX = 16;
export interface PlayerProfile {
  nickname: string;
  /** 8 цифр, создаётся один раз */
  id: string;
  avatar: AvatarId;
  frame: FrameId;
}
