export type GameMode = 'tdm' | 'defuse' | 'arms';
export type Team = 'ally' | 'enemy';
export type KnifeId = 'karambit' | 'butterfly' | 'm9' | 'daggers';
export type GunId = 'akr' | 'm4' | 'awm' | 'deagle';
export type WeaponId = GunId | KnifeId;
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Arcane';
export type Currency = 'gold' | 'silver';

export const RARITIES: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Arcane'];
export const KNIVES: KnifeId[] = ['karambit', 'butterfly', 'm9', 'daggers'];

export interface WeaponDef {
  id: WeaponId;
  name: string;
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
  /** цена в раунде режима Defuse */
  buyPrice: number;
}

const knife = (id: KnifeId, name: string): WeaponDef => ({
  id, name, melee: true, auto: false, damage: 55, interval: 0.5, mag: 0, reserve: 0,
  reload: 0, spread: 0, recoil: 0, range: 2.2, zoomFov: 0, buyPrice: 0,
});

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  akr: { id: 'akr', name: 'AKR', melee: false, auto: true, damage: 34, interval: 0.1, mag: 30, reserve: 90, reload: 2.4, spread: 0.022, recoil: 0.014, range: 90, zoomFov: 55, buyPrice: 2700 },
  m4: { id: 'm4', name: 'M4', melee: false, auto: true, damage: 29, interval: 0.085, mag: 30, reserve: 90, reload: 2.2, spread: 0.016, recoil: 0.01, range: 90, zoomFov: 50, buyPrice: 3100 },
  awm: { id: 'awm', name: 'AWM', melee: false, auto: false, damage: 115, interval: 1.4, mag: 5, reserve: 25, reload: 3.2, spread: 0.002, recoil: 0.06, range: 160, zoomFov: 22, buyPrice: 4750 },
  deagle: { id: 'deagle', name: 'Desert Eagle', melee: false, auto: false, damage: 52, interval: 0.3, mag: 7, reserve: 35, reload: 1.9, spread: 0.014, recoil: 0.035, range: 70, zoomFov: 60, buyPrice: 700 },
  karambit: knife('karambit', 'Керамбит'),
  butterfly: knife('butterfly', 'Бабочка'),
  m9: knife('m9', 'Штык M9'),
  daggers: knife('daggers', 'Тычковые'),
};

export const ARMS_ORDER: WeaponId[] = ['deagle', 'm4', 'akr', 'awm', 'karambit'];
export const KILLS_PER_LEVEL = 2;
export const TDM_TARGET = 30;

export interface Skin {
  id: string;
  weapon: WeaponId;
  name: string;
  rarity: Rarity;
  /** основной цвет и цвет узора */
  colors: [string, string];
}

export interface Item {
  uid: string;
  skinId: string;
}

export interface CaseDef {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  /** веса в порядке RARITIES */
  weights: [number, number, number, number, number, number];
  /** основной цвет и цвет замка для иконки */
  colors: [string, string];
}

export interface CaseResult {
  item: Item;
  skin: Skin;
  strip: Skin[];
  winIndex: number;
}

export interface LevelInfo {
  level: number;
  current: number;
  need: number;
}

export interface PassReward {
  level: number;
  silver?: number;
  gold?: number;
  caseId?: string;
}

export type PassStatus = 'locked' | 'ready' | 'claimed';

export const CROSSHAIR_COLORS = {
  green: '#39ff6a',
  cyan: '#3ee8ff',
  yellow: '#ffe63e',
  red: '#ff4040',
  white: '#ffffff',
} as const;

export type CrosshairColor = keyof typeof CROSSHAIR_COLORS;

export interface Crosshair {
  color: CrosshairColor;
  /** длина линии, px */
  size: number;
  thickness: number;
  gap: number;
  dot: boolean;
}

export interface Settings {
  sensitivity: number;
  crosshair: Crosshair;
}

export interface SaveData {
  version: 1;
  gold: number;
  silver: number;
  items: Item[];
  /** оружие -> uid предмета */
  equipped: Partial<Record<WeaponId, string>>;
  knife: KnifeId;
  startClaimed: boolean;
  pendingSilver: number;
  pendingGold: number;
  xp: number;
  passClaimed: number[];
  /** id кейса -> количество бесплатных открытий */
  freeCases: Record<string, number>;
  lastDaily: string;
  settings: Settings;
}
