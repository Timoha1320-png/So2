import {
  CHARMS, CRAFT_COST, CROSSHAIR_COLORS, DISMANTLE_YIELD, FRAGMENT_PRICES, HUD_BUTTONS, LAYOUT_SCALE, RARITIES,
  RARITY_COLORS, WEAPONS,
} from './types';
import type {
  ButtonLayout, CaseDef, CaseResult, CharmId, Crosshair, Currency, Headgear, HudButtonId, HudLayout,
  Item, ItemKind, KnifeId, LevelInfo, PassReward, PassStatus, PromoResult, Quality, Rarity, Reward,
  SaveData, Settings, Side, Skin, WeaponId,
} from './types';

const KEY = 'barkhan-save-v1'; // ключ не меняем, чтобы не потерять прогресс
export const MARKET_FEE = 0.2;
export const XP_PER_LEVEL = 1000;
export const MAX_STICKERS = 4;

// ---------- каталог ----------
type Row = [string, string, Rarity, string, string];

const weapons = (weapon: WeaponId, ...rows: Row[]): Skin[] =>
  rows.map(([id, name, rarity, a, b]) => ({
    id: `${weapon}-${id}`, kind: WEAPONS[weapon].melee ? 'knife' : 'weapon',
    weapon, name, rarity, colors: [a, b],
  }));

const extras = (kind: ItemKind, ...rows: Row[]): Skin[] =>
  rows.map(([id, name, rarity, a, b]) => ({ id: `${kind}-${id}`, kind, name, rarity, colors: [a, b] }));

const agent = (
  id: string, name: string, side: Side, rarity: Rarity, head: Headgear, a: string, b: string, mask = false,
): Skin => ({ id: `agent-${id}`, kind: 'agent', name, side, rarity, head, mask, colors: [a, b] });

export const SKINS: Skin[] = [
  ...weapons('akr', ['clay', 'Глина', 'Common', '#a9714b', '#6e4a33'], ['wave', 'Прибой', 'Uncommon', '#2f7fb5', '#bfe3ef'],
    ['scorpion', 'Скорпион', 'Epic', '#4c1d95', '#f59e0b'], ['djinn', 'Джинн', 'Arcane', '#0f172a', '#22d3ee']),
  ...weapons('akr12', ['moss', 'Мох', 'Common', '#4d5d3a', '#8a9a6b'], ['relic', 'Реликвия', 'Legendary', '#7c5a12', '#fde68a']),
  ...weapons('m4', ['dust', 'Пыль', 'Common', '#b8a98a', '#7d715c'], ['tile', 'Изразец', 'Rare', '#2fb5a8', '#f3ead8'],
    ['sunset', 'Закат', 'Legendary', '#db2777', '#fbbf24'],
    ['necromancer', 'Necromancer', 'Arcane', '#12261c', '#5cff9d']),
  ...weapons('m4a1', ['nebula', 'Туманность', 'Arcane', '#1e1b4b', '#e879f9'], ['steel', 'Сталь', 'Uncommon', '#64748b', '#cbd5e1']),
  ...weapons('m16', ['skier', 'Лыжник', 'Rare', '#e0f2fe', '#dc2626'], ['crypt', 'Склеп', 'Epic', '#14342b', '#7cff9b']),
  ...weapons('val', ['glass', 'Витраж', 'Legendary', '#0e7490', '#f0abfc'], ['shade', 'Тень', 'Uncommon', '#27272a', '#71717a']),
  ...weapons('awm', ['reed', 'Камыш', 'Uncommon', '#8a9a5b', '#4f5d34'], ['mirage', 'Марево', 'Epic', '#7e22ce', '#f9a8d4'],
    ['phoenix', 'Жар-птица', 'Arcane', '#dc2626', '#fde047'], ['sovereign', 'Государь', 'Nameless', '#ffb020', '#fff3c4']),
  ...weapons('deagle', ['slate', 'Сланец', 'Common', '#6b7280', '#3f4550'], ['indigo', 'Индиго', 'Rare', '#3730a3', '#a5b4fc'],
    ['sultan', 'Султан', 'Legendary', '#d4a017', '#7f1d1d']),
  ...weapons('fiveseven', ['coral', 'Коралл', 'Uncommon', '#f87171', '#fff1f2'], ['circuit', 'Схема', 'Epic', '#064e3b', '#34d399']),
  ...weapons('usp', ['sand', 'Бархан', 'Common', '#d9b57c', '#8a6a45'], ['frost', 'Изморозь', 'Rare', '#7dd3fc', '#ffffff']),
  ...weapons('g22', ['asphalt', 'Асфальт', 'Common', '#44403c', '#a8a29e'], ['neon', 'Неон', 'Epic', '#18181b', '#f0f']),
  ...weapons('tec9', ['brick', 'Кирпич', 'Common', '#9a3412', '#fdba74'], ['hive', 'Улей', 'Rare', '#ca8a04', '#1c1917']),
  ...weapons('mac10', ['tag', 'Граффити', 'Uncommon', '#2563eb', '#f472b6'], ['toxin', 'Токсин', 'Epic', '#365314', '#bef264']),
  ...weapons('mallard', ['marsh', 'Болото', 'Common', '#57534e', '#84cc16'], ['drake', 'Селезень', 'Rare', '#065f46', '#fbbf24']),
  ...weapons('butterfly', ['ash', 'Пепел', 'Uncommon', '#9ca3af', '#374151'], ['orchid', 'Орхидея', 'Epic', '#a21caf', '#fae8ff'],
    ['comet', 'Комета', 'Arcane', '#111827', '#fb923c'], ['sunlord', 'Солнцеликий', 'Nameless', '#f59e0b', '#fff7d6']),
  ...weapons('karambit', ['jade', 'Нефрит', 'Rare', '#12805c', '#a7f3d0'], ['ruby', 'Рубин', 'Legendary', '#be123c', '#fecdd3'],
    ['eclipse', 'Затмение', 'Nameless', '#ff9d00', '#1c1003']),
  ...weapons('m9', ['frost', 'Иней', 'Rare', '#38bdf8', '#f0f9ff'], ['tiger', 'Тигр', 'Legendary', '#f97316', '#1c1917']),
  ...weapons('sting', ['wasp', 'Оса', 'Epic', '#eab308', '#18181b']),
  ...weapons('daggers', ['rust', 'Ржавчина', 'Uncommon', '#b45309', '#57534e'], ['venom', 'Яд', 'Epic', '#3f6212', '#a3e635']),
  ...weapons('jkommando', ['night', 'Полночь', 'Legendary', '#172554', '#60a5fa']),
  ...weapons('mantis', ['leaf', 'Богомол', 'Arcane', '#15803d', '#d9f99d']),
  ...extras('gloves', ['field', 'Полевые', 'Uncommon', '#57533e', '#a8a29e'], ['claws', 'Царапины', 'Rare', '#1f2937', '#ef4444'],
    ['prism', 'Грани', 'Epic', '#312e81', '#22d3ee'], ['champion', 'Триумф', 'Legendary', '#7f1d1d', '#fbbf24'],
    ['aurum', 'Золотая пыль', 'Nameless', '#ffb020', '#3b2600']),
  agent('ranger', 'Инспектор', 'CT', 'Uncommon', 'helmet', '#5b6b4a', '#2f3528'),
  agent('polar', 'Полярник', 'CT', 'Rare', 'balaclava', '#dbe4ee', '#475569'),
  agent('assault', 'Штурмовик', 'CT', 'Epic', 'helmet', '#1f2937', '#0ea5e9', true),
  agent('raven', 'Ворон', 'T', 'Legendary', 'hood', '#18181b', '#7c3aed'),
  agent('mirage', 'Призрак пустыни', 'T', 'Nameless', 'shemagh', '#c08a3e', '#ffd978'),
  ...extras('sticker', ['imp', 'Бесёнок', 'Rare', '#dc2626', '#1c1917'], ['wing', 'Крылан', 'Rare', '#6d28d9', '#c4b5fd'],
    ['santa', 'Злой Мороз', 'Epic', '#b91c1c', '#ffffff'], ['acid', 'Кислота', 'Legendary', '#65a30d', '#d9f99d'],
    ['ammo', 'Сладкий патрон', 'Arcane', '#ec4899', '#fde047']),
];

/** Агенты по умолчанию, в инвентаре не лежат. T: оранжевая куртка и арафатка */
export const DEFAULT_AGENT: Skin = agent('default', 'Новобранец', 'T', 'Common', 'shemagh', '#b4552f', '#4a4b38');
/** CT: шлем и балаклава */
export const DEFAULT_AGENT_CT: Skin =
  agent('default-ct', 'Боец спецназа', 'CT', 'Common', 'helmet', '#26334f', '#6b6a4a', true);
export const DEFAULT_AGENTS: Record<Side, Skin> = { T: DEFAULT_AGENT, CT: DEFAULT_AGENT_CT };

// ---------- цены в Gold ----------
export const PRICES: Record<Rarity, number> = {
  Common: 5, Uncommon: 12, Rare: 30, Epic: 80, Legendary: 250, Arcane: 800, Nameless: 5000,
};
const KIND_PRICE: Record<ItemKind, number> = { weapon: 1, knife: 2.5, gloves: 2, agent: 1.5, sticker: 0.5 };

export const getSkin = (id: string): Skin | undefined => SKINS.find((s) => s.id === id);

const KIND_NAMES: Record<ItemKind, string> = {
  weapon: 'Оружие', knife: 'Нож', gloves: 'Перчатки', agent: 'Агент', sticker: 'Стикер',
};
/** точное название, например: M4 "Necromancer" */
export const skinTitle = (s: Skin): string =>
  s.fragment ? `${s.name} ${s.rarity}` : `${s.weapon ? WEAPONS[s.weapon].name : KIND_NAMES[s.kind]} "${s.name}"`;

// ---------- паттерн ----------
export interface PatternTransform {
  /** смещение узора в долях плитки, 0–1 */
  offsetX: number;
  offsetY: number;
  /** поворот в радианах */
  rotation: number;
}

/** Один и тот же номер всегда даёт один и тот же вид: и на 3D-модели, и на иконке */
export function patternTransform(pattern = 0): PatternTransform {
  const p = ((Math.floor(pattern) % 1000) + 1000) % 1000;
  return {
    offsetX: ((p * 137) % 1000) / 1000,
    offsetY: ((p * 271) % 1000) / 1000,
    rotation: (((p * 73) % 1000) / 1000) * Math.PI * 2,
  };
}
export const formatPattern = (pattern = 0): string => String(pattern).padStart(3, '0');

const hasPattern = (s: Skin): boolean => s.kind === 'weapon' || s.kind === 'knife' || s.kind === 'gloves';
export const priceOf = (s: Skin): number => Math.round(PRICES[s.rarity] * KIND_PRICE[s.kind]);

// ---------- кейсы ----------
const GOLD_WEIGHTS = [0, 45, 38, 12, 4, 0.95, 0.05];
const BOX_WEIGHTS = [70, 24, 5, 0.9, 0.1, 0, 0];

const goldCase = (id: string, name: string, pool: ItemKind[], a: string, b: string): CaseDef =>
  ({ id, name, group: 'case', price: 100, currency: 'gold', weights: GOLD_WEIGHTS, pool, colors: [a, b] });
const box = (id: string, name: string, a: string, b: string): CaseDef =>
  ({ id, name, group: 'box', price: 100, currency: 'silver', weights: BOX_WEIGHTS, pool: ['weapon'], colors: [a, b] });

export const CASES: CaseDef[] = [
  goldCase('division', 'Гарнизон', ['weapon'], '#3f6212', '#d9f99d'),
  goldCase('valor', 'Доблесть', ['weapon', 'gloves'], '#9f1239', '#ffd257'),
  goldCase('dynasty', 'Династия', ['weapon', 'knife'], '#6d28d9', '#fde68a'),
  goldCase('chameleon', 'Хамелеон', ['weapon', 'knife', 'gloves', 'agent'], '#0f766e', '#f0abfc'),
  box('caravan', 'Караванный', '#a9714b', '#f3d9a4'),
  box('oasis', 'Оазис', '#0f8f83', '#a7f3d0'),
  box('storm', 'Песчаная буря', '#6d3fb0', '#f9a8d4'),
  { id: 'stickers', name: 'Стикер-пак', group: 'stickers', price: 50, currency: 'gold',
    weights: [0, 0, 70, 22, 6, 2, 0], pool: ['sticker'], colors: ['#db2777', '#fef08a'] },
  // один фрагмент за открытие; средняя цена выпавшего (≈10.4 Gold) ниже цены кейса
  { id: 'fragments', name: 'Фрагмент-кейс', group: 'fragments', price: 12, currency: 'gold',
    weights: [40, 28, 18, 9, 3.5, 1.2, 0.3], pool: [], colors: ['#0e7490', '#a5f3fc'] },
];

/** «скин», которым фрагмент показывается в рулетке и в списке содержимого */
const fragmentSkin = (rarity: Rarity): Skin => ({
  id: `fragment-${rarity}`, kind: 'sticker', name: 'Фрагмент', rarity, fragment: true,
  colors: [RARITY_COLORS[rarity], '#ffffff'],
});

const poolOf = (def: CaseDef, rarity: Rarity): Skin[] =>
  def.group === 'fragments'
    ? [fragmentSkin(rarity)]
    : SKINS.filter((s) => s.rarity === rarity && def.pool.includes(s.kind));

/** Реальные шансы в процентах по порядку RARITIES */
export function odds(def: CaseDef): number[] {
  const w = def.weights.map((x, i) => (poolOf(def, RARITIES[i]).length ? x : 0));
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((x) => (x / total) * 100);
}

function roll(def: CaseDef): Skin {
  const chances = odds(def);
  let r = Math.random() * 100;
  let index = 0;
  for (let i = 0; i < chances.length; i++) {
    if (chances[i] <= 0) continue;
    index = i;
    r -= chances[i];
    if (r < 0) break;
  }
  const pool = poolOf(def, RARITIES[index]);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Всё, что может выпасть из кейса: по редкостям, от редких к частым */
export function caseContents(caseId: string): { rarity: Rarity; chance: number; skins: Skin[] }[] {
  const def = CASES.find((c) => c.id === caseId);
  if (!def) return [];
  return odds(def)
    .map((chance, i) => ({ rarity: RARITIES[i], chance, skins: poolOf(def, RARITIES[i]) }))
    .filter((g) => g.chance > 0)
    .reverse();
}

// ---------- награды за уровень ----------
export function levelReward(level: number): Reward {
  const bonus: Reward = level % 5 === 0 ? { fragments: { [level % 10 === 0 ? 'Legendary' : 'Epic']: 3 } } : {};
  if (level % 3 === 2) return { gold: 15 + Math.min(level, 60), ...bonus };
  if (level % 3 === 0) return { silver: 300 + level * 20, ...bonus };
  const boxes = ['caravan', 'oasis', 'storm'];
  return { caseId: boxes[Math.floor(level / 3) % boxes.length], ...bonus };
}

export function rewardLabel(r: Reward): string {
  const parts: string[] = [];
  if (r.gold) parts.push(`${r.gold} Gold`);
  if (r.silver) parts.push(`${r.silver} Silver`);
  if (r.caseId) parts.push(CASES.find((c) => c.id === r.caseId)?.name ?? r.caseId);
  const skin = r.skinId ? getSkin(r.skinId) : undefined;
  if (skin) parts.push(skinTitle(skin));
  if (r.charmId) parts.push(`брелок «${CHARMS[r.charmId].name}»`);
  for (const rarity of RARITIES) {
    const n = r.fragments?.[rarity];
    if (n) parts.push(`${n} фрагм. ${rarity}`);
  }
  return parts.join(' + ');
}

// ---------- промокоды ----------
const PROMO_CODES: Record<string, Reward> = {
  STANDVIBE: { gold: 100, silver: 1000 },
  NEWYEAR2027: { gold: 270, charmId: 'snowflake' },
  SILVERRUSH: { silver: 3000 },
  CASEHUNT: { caseId: 'chameleon' },
  NECRO: { skinId: 'm4-necromancer' },
  LUCKYDICE: { charmId: 'dice', silver: 500 },
  CRAFTER: { fragments: { Rare: 10, Epic: 10 } },
};

export const PASS_REWARDS: PassReward[] = [
  { level: 1, silver: 300 }, { level: 2, gold: 10 }, { level: 3, caseId: 'caravan' },
  { level: 4, silver: 500 }, { level: 5, gold: 25 }, { level: 6, caseId: 'oasis' },
  { level: 7, silver: 700 }, { level: 8, gold: 35 }, { level: 9, caseId: 'stickers' },
  { level: 10, caseId: 'storm' }, { level: 11, silver: 1000 }, { level: 12, gold: 50 },
  { level: 13, caseId: 'division' }, { level: 14, gold: 75 }, { level: 15, caseId: 'dynasty' },
];

// ---------- сохранение ----------
const defaultSettings = (): Settings => ({
  sensitivity: 1,
  crosshair: { color: 'green', size: 7, thickness: 2, gap: 4, dot: false },
  detail: 'medium',
  resolution: 'medium',
  volume: 0.7,
  layout: {},
});

const noFragments = (): Record<Rarity, number> =>
  ({ Common: 0, Uncommon: 0, Rare: 0, Epic: 0, Legendary: 0, Arcane: 0, Nameless: 0 });

const fresh = (): SaveData => ({
  version: 1, gold: 0, silver: 0, items: [], equipped: {}, knife: 'karambit', gloves: '',
  side: 'CT', agents: {},
  startClaimed: false, pendingSilver: 0, pendingGold: 0,
  xp: 0, passClaimed: [], cases: {}, lastDaily: '', settings: defaultSettings(),
  promoUsed: [], levelClaimed: [], charms: {}, fragments: noFragments(), pendingFragments: {},
});

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const quality = (v: unknown, fallback: Quality): Quality =>
  v === 'low' || v === 'medium' || v === 'high' ? v : fallback;

function cleanLayout(layout: unknown): HudLayout {
  const result: HudLayout = {};
  if (!layout || typeof layout !== 'object') return result;
  for (const id of Object.keys(HUD_BUTTONS) as HudButtonId[]) {
    const b = (layout as HudLayout)[id];
    if (!b) continue;
    result[id] = {
      x: clamp(b.x, 0.03, 0.97, 0.5),
      y: clamp(b.y, 0.05, 0.95, 0.5),
      scale: clamp(b.scale, LAYOUT_SCALE.min, LAYOUT_SCALE.max, 1),
    };
  }
  return result;
}

const isSide = (v: unknown): v is Side => v === 'T' || v === 'CT';
const isCharm = (v: unknown): v is CharmId =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(CHARMS, v);

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []);

/** паттерн для предметов из старых сохранений: постоянный, от uid */
const hashPattern = (uid: string): number =>
  [...uid].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1000, 7);

function cleanItem(i: Item): Item {
  const item: Item = { ...i };
  if (hasPattern(getSkin(i.skinId)!)) {
    item.pattern = typeof i.pattern === 'number' && i.pattern >= 0 && i.pattern <= 999
      ? Math.floor(i.pattern) : hashPattern(String(i.uid));
  } else delete item.pattern;
  if (!isCharm(item.charm)) delete item.charm;
  return item;
}

function cleanSettings(s: Partial<Settings> | undefined): Settings {
  const d = defaultSettings();
  const c: Partial<Crosshair> = s?.crosshair ?? {};
  return {
    sensitivity: clamp(s?.sensitivity, 0.2, 3, d.sensitivity),
    crosshair: {
      color: c.color && Object.prototype.hasOwnProperty.call(CROSSHAIR_COLORS, c.color) ? c.color : d.crosshair.color,
      size: clamp(c.size, 2, 20, d.crosshair.size),
      thickness: clamp(c.thickness, 1, 6, d.crosshair.thickness),
      gap: clamp(c.gap, 0, 15, d.crosshair.gap),
      dot: c.dot === true,
    },
    detail: quality(s?.detail, d.detail),
    resolution: quality(s?.resolution, d.resolution),
    volume: clamp(s?.volume, 0, 1, d.volume),
    layout: cleanLayout(s?.layout),
  };
}

/** старые поля сохранения, которые переносим в новые */
type OldSave = Partial<SaveData> & { agent?: string; freeCases?: Record<string, number> };

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as OldSave;
    const items = Array.isArray(d.items) ? d.items.filter((i) => i && getSkin(i.skinId)).map(cleanItem) : [];

    const cases: Record<string, number> = {};
    for (const [key, count] of Object.entries(d.cases ?? d.freeCases ?? {})) {
      const id = key === 'sultan' ? 'division' : key; // старый премиум-кейс
      cases[id] = num(cases[id]) + num(count);
    }

    const agents: Partial<Record<Side, string>> = { ...(d.agents ?? {}) };
    const oldAgent = items.find((i) => i.uid === d.agent);
    const oldSide = oldAgent && getSkin(oldAgent.skinId)?.side;
    if (oldAgent && oldSide) agents[oldSide] = oldAgent.uid;

    const charms: Partial<Record<CharmId, number>> = {};
    for (const [id, count] of Object.entries(d.charms ?? {})) if (isCharm(id)) charms[id] = num(count);

    const fragments = noFragments();
    const pendingFragments: Partial<Record<Rarity, number>> = {};
    for (const r of RARITIES) {
      fragments[r] = num(d.fragments?.[r]);
      const pending = num(d.pendingFragments?.[r]);
      if (pending) pendingFragments[r] = pending;
    }

    return {
      version: 1,
      gold: num(d.gold),
      silver: num(d.silver),
      items,
      equipped: d.equipped ?? {},
      knife: d.knife && WEAPONS[d.knife]?.melee ? d.knife : 'karambit',
      gloves: typeof d.gloves === 'string' ? d.gloves : '',
      side: isSide(d.side) ? d.side : oldSide ?? 'CT',
      agents,
      startClaimed: d.startClaimed === true,
      pendingSilver: num(d.pendingSilver),
      pendingGold: num(d.pendingGold),
      xp: num(d.xp),
      passClaimed: numbers(d.passClaimed),
      cases,
      lastDaily: typeof d.lastDaily === 'string' ? d.lastDaily : '',
      settings: cleanSettings(d.settings),
      promoUsed: strings(d.promoUsed),
      levelClaimed: numbers(d.levelClaimed),
      charms,
      fragments,
      pendingFragments,
    };
  } catch {
    return fresh();
  }
}

const newItem = (skinId: string): Item => {
  const item: Item = { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), skinId };
  const skin = getSkin(skinId);
  if (skin && hasPattern(skin)) item.pattern = Math.floor(Math.random() * 1000);
  return item;
};

const today = (): string => new Date().toDateString();

export class Economy {
  data: SaveData = load();
  private listeners: Array<() => void> = [];

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим или переполнение: играем без сохранения
    }
  }

  private commit(): void {
    this.save();
    this.listeners.forEach((fn) => fn());
  }

  private spend(amount: number, currency: Currency): boolean {
    if (this.data[currency] < amount) return false;
    this.data[currency] -= amount;
    return true;
  }

  private find(uid: string): Item | undefined {
    return this.data.items.find((i) => i.uid === uid);
  }

  // ---------- уровень и награды ----------
  levelInfo(): LevelInfo {
    return {
      level: Math.floor(this.data.xp / XP_PER_LEVEL) + 1,
      current: this.data.xp % XP_PER_LEVEL,
      need: XP_PER_LEVEL,
    };
  }

  claimStartBonus(): boolean {
    if (this.data.startClaimed) return false;
    this.data.startClaimed = true;
    this.data.silver += 2000;
    this.data.gold += 100;
    this.commit();
    return true;
  }

  canClaimDaily(): boolean {
    return this.data.lastDaily !== today();
  }

  claimDaily(): boolean {
    if (!this.canClaimDaily()) return false;
    this.data.lastDaily = today();
    this.data.silver += 150;
    this.data.gold += 3;
    this.commit();
    return true;
  }

  recordMatch(kills: number, won: boolean): void {
    this.data.xp += num(kills) * 50 + (won ? 200 : 100);
    this.data.pendingSilver += num(kills) * 20 + (won ? 300 : 100);
    this.data.pendingGold += won ? 10 : 0;
    // фрагменты: 1 за матч и ещё 1 за победу
    for (let i = 0; i < (won ? 2 : 1); i++) {
      const r = this.rollFragment();
      this.data.pendingFragments[r] = (this.data.pendingFragments[r] ?? 0) + 1;
    }
    this.commit();
  }

  private rollFragment(): Rarity {
    const weights = [40, 28, 18, 9, 3.5, 1.2, 0.3]; // в порядке RARITIES
    let r = Math.random() * 100;
    return RARITIES.find((_, i) => (r -= weights[i]) < 0) ?? 'Common';
  }

  claimMatchRewards(): { silver: number; gold: number; fragments: Partial<Record<Rarity, number>> } {
    const reward = {
      silver: this.data.pendingSilver,
      gold: this.data.pendingGold,
      fragments: this.data.pendingFragments,
    };
    this.grant(reward);
    this.data.pendingSilver = 0;
    this.data.pendingGold = 0;
    this.data.pendingFragments = {};
    this.commit();
    return reward;
  }

  /** начисляет награду; сохранение — на вызывающей стороне */
  private grant(r: Reward): void {
    this.data.gold += r.gold ?? 0;
    this.data.silver += r.silver ?? 0;
    if (r.caseId) this.data.cases[r.caseId] = this.ownedCount(r.caseId) + 1;
    if (r.skinId && getSkin(r.skinId)) this.data.items.push(newItem(r.skinId));
    if (r.charmId) this.addCharm(r.charmId);
    for (const rarity of RARITIES) this.data.fragments[rarity] += r.fragments?.[rarity] ?? 0;
  }

  /** уровни с незабранной наградой (начиная со 2-го) */
  pendingLevels(): number[] {
    const { level } = this.levelInfo();
    return Array.from({ length: level - 1 }, (_, i) => i + 2)
      .filter((l) => !this.data.levelClaimed.includes(l));
  }

  claimLevel(level: number): Reward | null {
    if (!this.pendingLevels().includes(level)) return null;
    const reward = levelReward(level);
    this.data.levelClaimed.push(level);
    this.grant(reward);
    this.commit();
    return reward;
  }

  redeemPromo(input: string): PromoResult {
    const code = input.trim().toUpperCase();
    if (!code) return { status: 'empty' };
    if (!Object.prototype.hasOwnProperty.call(PROMO_CODES, code)) return { status: 'unknown' };
    return this.redeemReward(code, PROMO_CODES[code]);
  }

  /** одноразовая выдача награды; id запоминается, повторно не сработает */
  redeemReward(id: string, reward: Reward): PromoResult {
    if (this.data.promoUsed.includes(id)) return { status: 'used' };
    this.data.promoUsed.push(id);
    this.grant(reward);
    this.commit();
    return { status: 'ok', reward };
  }

  passStatus(level: number): PassStatus {
    if (this.data.passClaimed.includes(level)) return 'claimed';
    return this.levelInfo().level >= level ? 'ready' : 'locked';
  }

  claimPass(level: number): boolean {
    const reward = PASS_REWARDS.find((r) => r.level === level);
    if (!reward || this.passStatus(level) !== 'ready') return false;
    this.data.passClaimed.push(level);
    this.grant(reward);
    this.commit();
    return true;
  }

  // ---------- кейсы ----------
  /** сколько таких кейсов лежит в инвентаре */
  ownedCount(caseId: string): number {
    return num(this.data.cases[caseId]);
  }

  /** старое имя ownedCount */
  freeCount(caseId: string): number {
    return this.ownedCount(caseId);
  }

  canBuyCase(caseId: string): boolean {
    const def = CASES.find((c) => c.id === caseId);
    return !!def && this.data[def.currency] >= def.price;
  }

  canOpen(caseId: string): boolean {
    return this.ownedCount(caseId) > 0 || this.canBuyCase(caseId);
  }

  /** купить кейс или стикер-пак в инвентарь */
  buyCase(caseId: string): boolean {
    const def = CASES.find((c) => c.id === caseId);
    if (!def || !this.spend(def.price, def.currency)) return false;
    this.data.cases[def.id] = this.ownedCount(def.id) + 1;
    this.commit();
    return true;
  }

  /** открыть только кейс из инвентаря (кнопка «Открыть») */
  openOwnedCase(caseId: string): CaseResult | null {
    const def = CASES.find((c) => c.id === caseId);
    if (!def || this.ownedCount(caseId) <= 0) return null;
    this.data.cases[caseId] = this.ownedCount(caseId) - 1;

    const won = roll(def);
    const item = newItem(won.id);
    // фрагмент идёт в счётчик, а не в список предметов
    if (won.fragment) this.data.fragments[won.rarity] += 1;
    else this.data.items.push(item);
    const winIndex = 34;
    const strip = Array.from({ length: 40 }, (_, i) => (i === winIndex ? won : roll(def)));
    this.commit();
    return { item, skin: won, strip, winIndex };
  }

  /** открыть, при пустом инвентаре сначала купить */
  openCase(caseId: string): CaseResult | null {
    if (this.ownedCount(caseId) <= 0 && !this.buyCase(caseId)) return null;
    return this.openOwnedCase(caseId);
  }

  // ---------- рынок (только Gold) ----------
  buy(skinId: string): boolean {
    const s = getSkin(skinId);
    if (!s || !this.spend(priceOf(s), 'gold')) return false;
    this.data.items.push(newItem(s.id));
    this.commit();
    return true;
  }

  sellValue(skinId: string): number {
    const s = getSkin(skinId);
    return s ? Math.max(1, Math.floor(priceOf(s) * (1 - MARKET_FEE))) : 0;
  }

  /** Снимает предмет с экипировки и убирает из инвентаря, брелок возвращается в коллекцию */
  private removeItem(uid: string): Item | undefined {
    const index = this.data.items.findIndex((i) => i.uid === uid);
    if (index < 0) return undefined;
    const [item] = this.data.items.splice(index, 1);
    const weapon = getSkin(item.skinId)?.weapon;
    if (weapon && this.data.equipped[weapon] === uid) delete this.data.equipped[weapon];
    if (this.data.gloves === uid) this.data.gloves = '';
    for (const side of ['T', 'CT'] as Side[]) {
      if (this.data.agents[side] === uid) delete this.data.agents[side];
    }
    if (item.charm) this.addCharm(item.charm);
    return item;
  }

  /** Наклеенные стикеры уходят вместе с оружием */
  sell(uid: string): boolean {
    const item = this.removeItem(uid);
    if (!item) return false;
    this.data.gold += this.sellValue(item.skinId);
    this.commit();
    return true;
  }

  // ---------- фрагменты и крафт ----------
  /** разобрать скин на фрагменты его редкости (стикеры не разбираются) */
  dismantle(uid: string): boolean {
    const found = this.find(uid);
    const skin = found && getSkin(found.skinId);
    if (!skin || skin.kind === 'sticker') return false;
    this.removeItem(uid);
    this.data.fragments[skin.rarity] += DISMANTLE_YIELD;
    this.commit();
    return true;
  }

  canBuyFragments(rarity: Rarity, count = 1): boolean {
    return Number.isInteger(count) && count > 0 && this.data.gold >= FRAGMENT_PRICES[rarity] * count;
  }

  /** купить фрагменты за Gold */
  buyFragments(rarity: Rarity, count = 1): boolean {
    if (!this.canBuyFragments(rarity, count) || !this.spend(FRAGMENT_PRICES[rarity] * count, 'gold')) return false;
    this.data.fragments[rarity] += count;
    this.commit();
    return true;
  }

  canCraft(rarity: Rarity): boolean {
    return this.data.fragments[rarity] >= CRAFT_COST;
  }

  /** 10 фрагментов -> случайный скин той же редкости */
  craft(rarity: Rarity): { item: Item; skin: Skin } | null {
    const pool = SKINS.filter((s) => s.rarity === rarity && s.kind !== 'sticker');
    if (!this.canCraft(rarity) || !pool.length) return null;
    const skin = pool[Math.floor(Math.random() * pool.length)];
    const item = newItem(skin.id);
    this.data.fragments[rarity] -= CRAFT_COST;
    this.data.items.push(item);
    this.commit();
    return { item, skin };
  }

  // ---------- брелки ----------
  charmCount(id: CharmId): number {
    return num(this.data.charms[id]);
  }

  private addCharm(id: CharmId): void {
    this.data.charms[id] = this.charmCount(id) + 1;
  }

  buyCharm(id: CharmId): boolean {
    if (!isCharm(id) || !this.spend(CHARMS[id].price, 'gold')) return false;
    this.addCharm(id);
    this.commit();
    return true;
  }

  /** повесить брелок на оружие; прежний вернётся в коллекцию */
  attachCharm(weaponUid: string, id: CharmId): boolean {
    const target = this.find(weaponUid);
    if (!target || getSkin(target.skinId)?.kind !== 'weapon' || this.charmCount(id) <= 0) return false;
    if (target.charm) this.addCharm(target.charm);
    this.data.charms[id] = this.charmCount(id) - 1;
    target.charm = id;
    this.commit();
    return true;
  }

  detachCharm(weaponUid: string): boolean {
    const target = this.find(weaponUid);
    if (!target?.charm) return false;
    this.addCharm(target.charm);
    delete target.charm;
    this.commit();
    return true;
  }

  // ---------- экипировка ----------
  setSide(side: Side): void {
    if (this.data.side === side) return;
    this.data.side = side;
    this.commit();
  }

  equip(uid: string): boolean {
    const item = this.find(uid);
    const s = item && getSkin(item.skinId);
    if (!s || s.kind === 'sticker') return false;
    if (s.kind === 'gloves') this.data.gloves = uid;
    else if (s.kind === 'agent') {
      // агент надевается на свою сторону и сразу показывается в лобби
      const side = s.side ?? this.data.side;
      this.data.agents[side] = uid;
      this.data.side = side;
    } else if (s.weapon) {
      this.data.equipped[s.weapon] = uid;
      if (s.kind === 'knife') this.data.knife = s.weapon as KnifeId;
    }
    this.commit();
    return true;
  }

  /** Стикер расходуется при наклейке */
  applySticker(weaponUid: string, stickerUid: string): boolean {
    const target = this.find(weaponUid);
    const sticker = this.find(stickerUid);
    if (!target || !sticker) return false;
    if (getSkin(target.skinId)?.kind !== 'weapon' || getSkin(sticker.skinId)?.kind !== 'sticker') return false;
    const list = target.stickers ?? [];
    if (list.length >= MAX_STICKERS) return false;
    target.stickers = [...list, sticker.skinId];
    this.data.items = this.data.items.filter((i) => i.uid !== stickerUid);
    this.commit();
    return true;
  }

  isEquipped(uid: string): boolean {
    return this.data.gloves === uid || Object.values(this.data.agents).includes(uid) ||
      Object.values(this.data.equipped).includes(uid);
  }

  equippedItem(weapon: WeaponId): Item | undefined {
    const uid = this.data.equipped[weapon];
    return uid ? this.find(uid) : undefined;
  }

  equippedSkin(weapon: WeaponId): Skin | undefined {
    const item = this.equippedItem(weapon);
    return item && getSkin(item.skinId);
  }

  equippedGloves(): Skin | undefined {
    const item = this.find(this.data.gloves);
    return item && getSkin(item.skinId);
  }

  equippedAgent(side: Side = this.data.side): Skin {
    const item = this.find(this.data.agents[side] ?? '');
    return (item && getSkin(item.skinId)) || DEFAULT_AGENTS[side];
  }

  // ---------- настройки ----------
  setSettings(patch: Partial<Omit<Settings, 'crosshair'>> & { crosshair?: Partial<Crosshair> }): Settings {
    const s = this.data.settings;
    this.data.settings = cleanSettings({ ...s, ...patch, crosshair: { ...s.crosshair, ...patch.crosshair } });
    this.save();
    return this.data.settings;
  }

  /** сохранить положение и размер одной кнопки боя */
  setButtonLayout(id: HudButtonId, layout: ButtonLayout): Settings {
    return this.setSettings({ layout: { ...this.data.settings.layout, [id]: layout } });
  }

  resetLayout(): Settings {
    return this.setSettings({ layout: {} });
  }
}
