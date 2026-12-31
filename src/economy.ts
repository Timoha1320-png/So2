import { RARITIES, WEAPONS } from './types';
import type { CaseDef, CaseResult, Currency, Item, Rarity, SaveData, Skin, WeaponId } from './types';

const KEY = 'barkhan-save-v1';
export const MARKET_FEE = 0.2;

export const PRICES: Record<Rarity, number> = {
  Common: 40, Uncommon: 100, Rare: 250, Epic: 700, Legendary: 2000, Arcane: 6000,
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
  skin('m4-tile', 'm4', 'Изразец', 'Rare', '#2fb5a8', '#f3ead8'),
  skin('deagle-indigo', 'deagle', 'Индиго', 'Rare', '#3730a3', '#a5b4fc'),
  skin('karambit-jade', 'karambit', 'Нефрит', 'Rare', '#12805c', '#a7f3d0'),
  skin('akr-scorpion', 'akr', 'Скорпион', 'Epic', '#4c1d95', '#f59e0b'),
  skin('awm-mirage', 'awm', 'Марево', 'Epic', '#7e22ce', '#f9a8d4'),
  skin('butterfly-orchid', 'butterfly', 'Орхидея', 'Epic', '#a21caf', '#fae8ff'),
  skin('m4-sunset', 'm4', 'Закат', 'Legendary', '#db2777', '#fbbf24'),
  skin('deagle-sultan', 'deagle', 'Султан', 'Legendary', '#d4a017', '#7f1d1d'),
  skin('karambit-ruby', 'karambit', 'Рубин', 'Legendary', '#be123c', '#fecdd3'),
  skin('awm-phoenix', 'awm', 'Жар-птица', 'Arcane', '#dc2626', '#fde047'),
  skin('akr-djinn', 'akr', 'Джинн', 'Arcane', '#0f172a', '#22d3ee'),
  skin('butterfly-comet', 'butterfly', 'Комета', 'Arcane', '#111827', '#fb923c'),
];

export const CASES: CaseDef[] = [
  { id: 'caravan', name: 'Караванный', price: 200, currency: 'silver', weights: [55, 28, 12, 4, 0.8, 0.2] },
  { id: 'oasis', name: 'Оазис', price: 400, currency: 'silver', weights: [30, 35, 23, 9, 2.5, 0.5] },
  { id: 'storm', name: 'Песчаная буря', price: 700, currency: 'silver', weights: [0, 40, 35, 19, 4.8, 1.2] },
  { id: 'sultan', name: 'Султанский', price: 50, currency: 'gold', weights: [0, 0, 55, 32, 10, 3] },
];

export const getSkin = (id: string): Skin | undefined => SKINS.find((s) => s.id === id);

const fresh = (): SaveData => ({
  version: 1, gold: 0, silver: 0, items: [], equipped: {}, knife: 'karambit',
  startClaimed: false, pendingSilver: 0, pendingGold: 0,
});

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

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
      knife: d.knife === 'butterfly' ? 'butterfly' : 'karambit',
      startClaimed: d.startClaimed === true,
      pendingSilver: num(d.pendingSilver),
      pendingGold: num(d.pendingGold),
    };
  } catch {
    return fresh();
  }
}

const newItem = (skinId: string): Item => ({
  uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  skinId,
});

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

  private commit(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим или переполнение: играем без сохранения
    }
    this.listeners.forEach((fn) => fn());
  }

  private spend(amount: number, currency: Currency): boolean {
    if (this.data[currency] < amount) return false;
    this.data[currency] -= amount;
    return true;
  }

  claimStartBonus(): boolean {
    if (this.data.startClaimed) return false;
    this.data.startClaimed = true;
    this.data.silver += 2000;
    this.data.gold += 100;
    this.commit();
    return true;
  }

  recordMatch(kills: number, won: boolean): void {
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

  /** Предмет сохраняется сразу, рулетка только показывает результат */
  openCase(caseId: string): CaseResult | null {
    const def = CASES.find((c) => c.id === caseId);
    if (!def || !this.spend(def.price, def.currency)) return null;
    const won = roll(def);
    const item = newItem(won.id);
    this.data.items.push(item);
    const winIndex = 34;
    const strip = Array.from({ length: 40 }, (_, i) => (i === winIndex ? won : roll(def)));
    this.commit();
    return { item, skin: won, strip, winIndex };
  }

  buy(skinId: string): boolean {
    const s = getSkin(skinId);
    if (!s || !this.spend(PRICES[s.rarity], 'silver')) return false;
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
    this.data.silver += this.sellValue(item.skinId);
    const s = getSkin(item.skinId);
    if (s && this.data.equipped[s.weapon] === uid) delete this.data.equipped[s.weapon];
    this.commit();
    return true;
  }

  equip(uid: string): boolean {
    const item = this.data.items.find((i) => i.uid === uid);
    const s = item && getSkin(item.skinId);
    if (!s) return false;
    this.data.equipped[s.weapon] = uid;
    if (WEAPONS[s.weapon].melee) this.data.knife = s.weapon as SaveData['knife'];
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
}
