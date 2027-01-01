import { CROSSHAIR_COLORS, RARITIES, WEAPONS } from './types';
import type {
  CaseDef, CaseResult, Crosshair, Currency, Headgear, Item, ItemKind, KnifeId, LevelInfo,
  PassReward, PassStatus, Quality, Rarity, SaveData, Settings, Skin, WeaponId,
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

const agent = (id: string, name: string, rarity: Rarity, head: Headgear, a: string, b: string): Skin =>
  ({ id: `agent-${id}`, kind: 'agent', name, rarity, head, colors: [a, b] });

export const SKINS: Skin[] = [
  ...weapons('akr', ['clay', 'Глина', 'Common', '#a9714b', '#6e4a33'], ['wave', 'Прибой', 'Uncommon', '#2f7fb5', '#bfe3ef'],
    ['scorpion', 'Скорпион', 'Epic', '#4c1d95', '#f59e0b'], ['djinn', 'Джинн', 'Arcane', '#0f172a', '#22d3ee']),
  ...weapons('akr12', ['moss', 'Мох', 'Common', '#4d5d3a', '#8a9a6b'], ['relic', 'Реликвия', 'Legendary', '#7c5a12', '#fde68a']),
  ...weapons('m4', ['dust', 'Пыль', 'Common', '#b8a98a', '#7d715c'], ['tile', 'Изразец', 'Rare', '#2fb5a8', '#f3ead8'],
    ['sunset', 'Закат', 'Legendary', '#db2777', '#fbbf24']),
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
  agent('ranger', 'Инспектор', 'Uncommon', 'helmet', '#5b6b4a', '#2f3528'),
  agent('polar', 'Полярник', 'Rare', 'balaclava', '#dbe4ee', '#475569'),
  agent('assault', 'Штурмовик', 'Epic', 'helmet', '#1f2937', '#0ea5e9'),
  agent('raven', 'Ворон', 'Legendary', 'hood', '#18181b', '#7c3aed'),
  agent('mirage', 'Призрак пустыни', 'Nameless', 'shemagh', '#c08a3e', '#ffd978'),
  ...extras('sticker', ['imp', 'Бесёнок', 'Rare', '#dc2626', '#1c1917'], ['wing', 'Крылан', 'Rare', '#6d28d9', '#c4b5fd'],
    ['santa', 'Злой Мороз', 'Epic', '#b91c1c', '#ffffff'], ['acid', 'Кислота', 'Legendary', '#65a30d', '#d9f99d'],
    ['ammo', 'Сладкий патрон', 'Arcane', '#ec4899', '#fde047']),
];

/** Агент по умолчанию, в инвентаре не лежит */
export const DEFAULT_AGENT: Skin = agent('default', 'Новобранец', 'Common', 'shemagh', '#a94f30', '#4a4b38');

// ---------- цены в Gold ----------
export const PRICES: Record<Rarity, number> = {
  Common: 5, Uncommon: 12, Rare: 30, Epic: 80, Legendary: 250, Arcane: 800, Nameless: 5000,
};
const KIND_PRICE: Record<ItemKind, number> = { weapon: 1, knife: 2.5, gloves: 2, agent: 1.5, sticker: 0.5 };

export const getSkin = (id: string): Skin | undefined => SKINS.find((s) => s.id === id);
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
];

const poolOf = (def: CaseDef, rarity: Rarity): Skin[] =>
  SKINS.filter((s) => s.rarity === rarity && def.pool.includes(s.kind));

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
});

const fresh = (): SaveData => ({
  version: 1, gold: 0, silver: 0, items: [], equipped: {}, knife: 'karambit', gloves: '', agent: '',
  startClaimed: false, pendingSilver: 0, pendingGold: 0,
  xp: 0, passClaimed: [], freeCases: {}, lastDaily: '', settings: defaultSettings(),
});

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const quality = (v: unknown, fallback: Quality): Quality =>
  v === 'low' || v === 'medium' || v === 'high' ? v : fallback;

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
  };
}

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as Partial<SaveData>;
    const items = Array.isArray(d.items) ? d.items.filter((i) => i && getSkin(i.skinId)) : [];
    const freeCases = { ...(d.freeCases ?? {}) };
    if (freeCases.sultan) { // старый премиум-кейс
      freeCases.division = num(freeCases.division) + num(freeCases.sultan);
      delete freeCases.sultan;
    }
    return {
      version: 1,
      gold: num(d.gold),
      silver: num(d.silver),
      items,
      equipped: d.equipped ?? {},
      knife: d.knife && WEAPONS[d.knife]?.melee ? d.knife : 'karambit',
      gloves: typeof d.gloves === 'string' ? d.gloves : '',
      agent: typeof d.agent === 'string' ? d.agent : '',
      startClaimed: d.startClaimed === true,
      pendingSilver: num(d.pendingSilver),
      pendingGold: num(d.pendingGold),
      xp: num(d.xp),
      passClaimed: Array.isArray(d.passClaimed) ? d.passClaimed.filter((n) => typeof n === 'number') : [],
      freeCases,
      lastDaily: typeof d.lastDaily === 'string' ? d.lastDaily : '',
      settings: cleanSettings(d.settings),
    };
  } catch {
    return fresh();
  }
}

const newItem = (skinId: string): Item => ({
  uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  skinId,
});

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
    this.commit();
  }

  claimMatchRewards(): { silver: number; gold: number } {
    const reward = { silver: this.data.pendingSilver, gold: this.data.pendingGold };
    this.data.silver += reward.silver;
    this.data.gold += reward.gold;
    this.data.pendingSilver = 0;
    this.data.pendingGold = 0;
    this.commit();
    return reward;
  }

  passStatus(level: number): PassStatus {
    if (this.data.passClaimed.includes(level)) return 'claimed';
    return this.levelInfo().level >= level ? 'ready' : 'locked';
  }

  claimPass(level: number): boolean {
    const reward = PASS_REWARDS.find((r) => r.level === level);
    if (!reward || this.passStatus(level) !== 'ready') return false;
    this.data.passClaimed.push(level);
    this.data.silver += reward.silver ?? 0;
    this.data.gold += reward.gold ?? 0;
    if (reward.caseId) this.data.freeCases[reward.caseId] = this.freeCount(reward.caseId) + 1;
    this.commit();
    return true;
  }

  // ---------- кейсы ----------
  freeCount(caseId: string): number {
    return num(this.data.freeCases[caseId]);
  }

  canOpen(caseId: string): boolean {
    const def = CASES.find((c) => c.id === caseId);
    return !!def && (this.freeCount(caseId) > 0 || this.data[def.currency] >= def.price);
  }

  openCase(caseId: string): CaseResult | null {
    const def = CASES.find((c) => c.id === caseId);
    if (!def) return null;
    if (this.freeCount(caseId) > 0) this.data.freeCases[caseId] = this.freeCount(caseId) - 1;
    else if (!this.spend(def.price, def.currency)) return null;

    const won = roll(def);
    const item = newItem(won.id);
    this.data.items.push(item);
    const winIndex = 34;
    const strip = Array.from({ length: 40 }, (_, i) => (i === winIndex ? won : roll(def)));
    this.commit();
    return { item, skin: won, strip, winIndex };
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

  /** Наклеенные стикеры уходят вместе с оружием */
  sell(uid: string): boolean {
    const index = this.data.items.findIndex((i) => i.uid === uid);
    if (index < 0) return false;
    const [item] = this.data.items.splice(index, 1);
    this.data.gold += this.sellValue(item.skinId);
    const weapon = getSkin(item.skinId)?.weapon;
    if (weapon && this.data.equipped[weapon] === uid) delete this.data.equipped[weapon];
    if (this.data.gloves === uid) this.data.gloves = '';
    if (this.data.agent === uid) this.data.agent = '';
    this.commit();
    return true;
  }

  // ---------- экипировка ----------
  equip(uid: string): boolean {
    const item = this.find(uid);
    const s = item && getSkin(item.skinId);
    if (!s || s.kind === 'sticker') return false;
    if (s.kind === 'gloves') this.data.gloves = uid;
    else if (s.kind === 'agent') this.data.agent = uid;
    else if (s.weapon) {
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
    return this.data.gloves === uid || this.data.agent === uid || Object.values(this.data.equipped).includes(uid);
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

  equippedAgent(): Skin {
    const item = this.find(this.data.agent);
    return (item && getSkin(item.skinId)) || DEFAULT_AGENT;
  }

  // ---------- настройки ----------
  setSettings(patch: Partial<Omit<Settings, 'crosshair'>> & { crosshair?: Partial<Crosshair> }): Settings {
    const s = this.data.settings;
    this.data.settings = cleanSettings({ ...s, ...patch, crosshair: { ...s.crosshair, ...patch.crosshair } });
    this.save();
    return this.data.settings;
  }
}
