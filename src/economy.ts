import { CROSSHAIR_COLORS, KNIVES, RARITIES, WEAPONS } from './types';
import type {
  CaseDef, CaseResult, Crosshair, Currency, Item, KnifeId, LevelInfo, PassReward,
  PassStatus, Rarity, SaveData, Settings, Skin, WeaponId,
} from './types';

const KEY = 'barkhan-save-v1'; // ключ не меняем, чтобы не потерять прогресс
export const MARKET_FEE = 0.2;
export const XP_PER_LEVEL = 1000;
export const XP_KILL = 50;
export const XP_WIN = 200;
export const XP_LOSS = 100;

/** Цены скинов в Gold */
export const PRICES: Record<Rarity, number> = {
  Common: 4, Uncommon: 10, Rare: 25, Epic: 70, Legendary: 200, Arcane: 600,
};

const skin = (id: string, weapon: WeaponId, name: string, rarity: Rarity, a: string, b: string): Skin =>
  ({ id, weapon, name, rarity, colors: [a, b] });

export const SKINS: Skin[] = [
  skin('akr-clay', 'akr', 'Глина', 'Common', '#a9714b', '#6e4a33'),
  skin('m4-dust', 'm4', 'Пыль', 'Common', '#b8a98a', '#7d715c'),
  skin('deagle-slate', 'deagle', 'Сланец', 'Common', '#6b7280', '#3f4550'),
  skin('awm-reed', 'awm', 'Камыш', 'Uncommon', '#8a9a5b', '#4f5d34'),
  skin('akr-wave', 'akr', 'Прибой', 'Uncommon', '#2f7fb5', '#bfe3ef'),
  skin('butterfly-ash', 'butterfly', 'Пепел', 'Uncommon', '#9ca3af', '#374151'),
  skin('daggers-rust', 'daggers', 'Ржавчина', 'Uncommon', '#b45309', '#57534e'),
  skin('m4-tile', 'm4', 'Изразец', 'Rare', '#2fb5a8', '#f3ead8'),
  skin('deagle-indigo', 'deagle', 'Индиго', 'Rare', '#3730a3', '#a5b4fc'),
  skin('karambit-jade', 'karambit', 'Нефрит', 'Rare', '#12805c', '#a7f3d0'),
  skin('m9-frost', 'm9', 'Иней', 'Rare', '#38bdf8', '#f0f9ff'),
  skin('akr-scorpion', 'akr', 'Скорпион', 'Epic', '#4c1d95', '#f59e0b'),
  skin('awm-mirage', 'awm', 'Марево', 'Epic', '#7e22ce', '#f9a8d4'),
  skin('butterfly-orchid', 'butterfly', 'Орхидея', 'Epic', '#a21caf', '#fae8ff'),
  skin('daggers-venom', 'daggers', 'Яд', 'Epic', '#3f6212', '#a3e635'),
  skin('m4-sunset', 'm4', 'Закат', 'Legendary', '#db2777', '#fbbf24'),
  skin('deagle-sultan', 'deagle', 'Султан', 'Legendary', '#d4a017', '#7f1d1d'),
  skin('karambit-ruby', 'karambit', 'Рубин', 'Legendary', '#be123c', '#fecdd3'),
  skin('m9-tiger', 'm9', 'Тигр', 'Legendary', '#f97316', '#1c1917'),
  skin('awm-phoenix', 'awm', 'Жар-птица', 'Arcane', '#dc2626', '#fde047'),
  skin('akr-djinn', 'akr', 'Джинн', 'Arcane', '#0f172a', '#22d3ee'),
  skin('butterfly-comet', 'butterfly', 'Комета', 'Arcane', '#111827', '#fb923c'),
];

export const CASES: CaseDef[] = [
  { id: 'caravan', name: 'Караванный', price: 200, currency: 'silver', weights: [55, 28, 12, 4, 0.8, 0.2], colors: ['#a9714b', '#f3d9a4'] },
  { id: 'oasis', name: 'Оазис', price: 400, currency: 'silver', weights: [30, 35, 23, 9, 2.5, 0.5], colors: ['#0f8f83', '#a7f3d0'] },
  { id: 'storm', name: 'Песчаная буря', price: 700, currency: 'silver', weights: [0, 40, 35, 19, 4.8, 1.2], colors: ['#6d3fb0', '#f9a8d4'] },
  { id: 'sultan', name: 'Султанский', price: 90, currency: 'gold', weights: [0, 0, 55, 32, 10, 3], colors: ['#9f1239', '#ffd257'] },
];

export const PASS_REWARDS: PassReward[] = [
  { level: 1, silver: 300 },
  { level: 2, gold: 10 },
  { level: 3, caseId: 'caravan' },
  { level: 4, silver: 500 },
  { level: 5, gold: 25 },
  { level: 6, caseId: 'oasis' },
  { level: 7, silver: 700 },
  { level: 8, gold: 35 },
  { level: 9, caseId: 'oasis' },
  { level: 10, caseId: 'storm' },
  { level: 11, silver: 1000 },
  { level: 12, gold: 50 },
  { level: 13, caseId: 'storm' },
  { level: 14, gold: 75 },
  { level: 15, caseId: 'sultan' },
];

export const getSkin = (id: string): Skin | undefined => SKINS.find((s) => s.id === id);

const defaultSettings = (): Settings => ({
  sensitivity: 1,
  crosshair: { color: 'green', size: 7, thickness: 2, gap: 4, dot: false },
});

const fresh = (): SaveData => ({
  version: 1, gold: 0, silver: 0, items: [], equipped: {}, knife: 'karambit',
  startClaimed: false, pendingSilver: 0, pendingGold: 0,
  xp: 0, passClaimed: [], freeCases: {}, lastDaily: '', settings: defaultSettings(),
});

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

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
  };
}

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as Partial<SaveData>;
    return {
      version: 1,
      gold: num(d.gold),
      silver: num(d.silver),
      items: Array.isArray(d.items) ? d.items.filter((i) => i && getSkin(i.skinId)) : [],
      equipped: d.equipped ?? {},
      knife: KNIVES.includes(d.knife as KnifeId) ? (d.knife as KnifeId) : 'karambit',
      startClaimed: d.startClaimed === true,
      pendingSilver: num(d.pendingSilver),
      pendingGold: num(d.pendingGold),
      xp: num(d.xp),
      passClaimed: Array.isArray(d.passClaimed) ? d.passClaimed.filter((n) => typeof n === 'number') : [],
      freeCases: d.freeCases ?? {},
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

const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function roll(def: CaseDef): Skin {
  const total = def.weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  let index = 0;
  for (let i = 0; i < def.weights.length; i++) {
    if (def.weights[i] <= 0) continue;
    index = i;
    r -= def.weights[i];
    if (r < 0) break;
  }
  const pool = SKINS.filter((s) => s.rarity === RARITIES[index]);
  return pool[Math.floor(Math.random() * pool.length)];
}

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
    this.data.xp += num(kills) * XP_KILL + (won ? XP_WIN : XP_LOSS);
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
    if (reward.caseId) {
      this.data.freeCases[reward.caseId] = this.freeCount(reward.caseId) + 1;
    }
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

  /** Сначала тратится бесплатный кейс из пропуска */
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
    if (!s || !this.spend(PRICES[s.rarity], 'gold')) return false;
    this.data.items.push(newItem(s.id));
    this.commit();
    return true;
  }

  sellValue(skinId: string): number {
    const s = getSkin(skinId);
    return s ? Math.floor(PRICES[s.rarity] * (1 - MARKET_FEE)) : 0;
  }

  sell(uid: string): boolean {
    const index = this.data.items.findIndex((i) => i.uid === uid);
    if (index < 0) return false;
    const [item] = this.data.items.splice(index, 1);
    this.data.gold += this.sellValue(item.skinId);
    const s = getSkin(item.skinId);
    if (s && this.data.equipped[s.weapon] === uid) delete this.data.equipped[s.weapon];
    this.commit();
    return true;
  }

  // ---------- экипировка ----------
  equip(uid: string): boolean {
    const item = this.data.items.find((i) => i.uid === uid);
    const s = item && getSkin(item.skinId);
    if (!s) return false;
    this.data.equipped[s.weapon] = uid;
    if (WEAPONS[s.weapon].melee) this.data.knife = s.weapon as KnifeId;
    this.commit();
    return true;
  }

  isEquipped(uid: string): boolean {
    return Object.values(this.data.equipped).includes(uid);
  }

  equippedSkin(weapon: WeaponId): Skin | undefined {
    const uid = this.data.equipped[weapon];
    const item = this.data.items.find((i) => i.uid === uid);
    return item && getSkin(item.skinId);
  }

  // ---------- настройки ----------
  /** Без уведомления подписчиков, чтобы ползунки не перерисовывали всё лобби */
  setSettings(patch: { sensitivity?: number; crosshair?: Partial<Crosshair> }): Settings {
    const s = this.data.settings;
    this.data.settings = cleanSettings({
      sensitivity: patch.sensitivity ?? s.sensitivity,
      crosshair: { ...s.crosshair, ...patch.crosshair },
    });
    this.save();
    return this.data.settings;
  }
}
