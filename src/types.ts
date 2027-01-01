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

export type ItemKind = 'weapon' | 'knife' | 'gloves' | 'agent' | 'sticker' | 'grenade';
export const KIND_LABELS: Record<ItemKind, string> = {
  weapon: 'Оружие', knife: 'Ножи', gloves: 'Перчатки', agent: 'Агенты', sticker: 'Стикеры', grenade: 'Гранаты',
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
  mallard: gun('mallard', 'Mallard', 'shotgun', false, 17, 0.9, 7, 28, 3.0, 0.07, 0.05, 30, 0, 1800, 8),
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
  { id: 'defuse', name: 'Обезвреживание', hint: '5×5, бомба, до 5 раундов', allies: 5, enemies: 5, colors: ['#1f5f8b', '#8fd3ff'] },
  { id: 'duel', name: 'Дуэль 2×2', hint: 'Раунды на выбывание', allies: 2, enemies: 2, colors: ['#8b1f4f', '#ff8fb8'] },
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
}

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
