export type Team = 'ally' | 'enemy';
export type GameMode = 'tdm' | 'defuse' | 'duel' | 'arms' | 'allies';

export type GunId =
  | 'akr' | 'akr12' | 'm4' | 'm4a1' | 'm16' | 'val' | 'awm'
  | 'deagle' | 'fiveseven' | 'usp' | 'g22' | 'tec9' | 'mac10' | 'mallard';
export type KnifeId = 'butterfly' | 'karambit' | 'm9' | 'sting' | 'daggers' | 'jkommando' | 'mantis';
export type WeaponId = GunId | KnifeId;
export type Slot = 'rifle' | 'sniper' | 'pistol' | 'smg' | 'shotgun' | 'knife';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Arcane' | 'Nameless';
export const RARITIES: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Arcane', 'Nameless'];
export const RARITY_COLORS: Record<Rarity, string> = {
  Common: '#9aa5b8', Uncommon: '#5aa9ff', Rare: '#6c6cff', Epic: '#b25cff',
  Legendary: '#ff4fa8', Arcane: '#ff4b42', Nameless: '#ffb020',
};

export type ItemKind = 'weapon' | 'knife' | 'gloves' | 'agent' | 'sticker';
export const KIND_LABELS: Record<ItemKind, string> = {
  weapon: 'Оружие', knife: 'Ножи', gloves: 'Перчатки', agent: 'Агенты', sticker: 'Стикеры',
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
  butterfly: knife('butterfly', 'Бабочка'),
  karambit: knife('karambit', 'Керамбит'),
  m9: knife('m9', 'Штык M9'),
  sting: knife('sting', 'Sting'),
  daggers: knife('daggers', 'Dual Daggers'),
  jkommando: knife('jkommando', 'jKommando'),
  mantis: knife('mantis', 'Mantis'),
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

export interface Skin {
  id: string;
  kind: ItemKind;
  name: string;
  rarity: Rarity;
  /** основной цвет и цвет узора */
  colors: [string, string];
  /** только для оружия и ножей */
  weapon?: WeaponId;
  /** только для агентов */
  head?: Headgear;
}

export interface Item {
  uid: string;
  skinId: string;
  /** id стикеров на оружии, максимум 4 */
  stickers?: string[];
}

export interface CaseDef {
  id: string;
  name: string;
  group: 'case' | 'box' | 'stickers';
  price: number;
  currency: Currency;
  /** веса в порядке RARITIES */
  weights: number[];
  pool: ItemKind[];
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

export interface Settings {
  sensitivity: number;
  crosshair: Crosshair;
  detail: Quality;
  resolution: Quality;
  volume: number;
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
  agent: string;
  startClaimed: boolean;
  pendingSilver: number;
  pendingGold: number;
  xp: number;
  passClaimed: number[];
  freeCases: Record<string, number>;
  lastDaily: string;
  settings: Settings;
}
