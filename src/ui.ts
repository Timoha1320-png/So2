import { CASES, MARKET_FEE, PRICES, SKINS, getSkin } from './economy';
import type { Economy } from './economy';
import { RARITIES, WEAPONS } from './types';
import type { CaseResult, GameMode, Skin, WeaponId } from './types';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface HudState {
  hp: number;
  ammo: number;
  reserve: number;
  weapon: WeaponId;
  scoreA: number;
  scoreB: number;
  time: number;
}

const swatch = (s: Skin): string =>
  `<div class="swatch" style="background:linear-gradient(135deg,${s.colors[0]} 55%,${s.colors[1]} 56% 70%,${s.colors[0]} 71%)"></div>`;

const card = (s: Skin, extra: string): string =>
  `<div class="card" data-rarity="${s.rarity}"><b>${WEAPONS[s.weapon].name} | ${s.name}</b><small>${s.rarity}</small>${swatch(s)}${extra}</div>`;

export class UI {
  private noticeTimer = 0;
  private spinning = false;

  constructor(private eco: Economy, private onStart: (mode: GameMode) => void) {
    this.bindTabs();
    this.bindActions();
    this.fillFilters();
    eco.onChange(() => this.render());
    this.render();
  }

  private bindTabs(): void {
    const tabs = document.querySelectorAll<HTMLButtonElement>('.tabs button');
    tabs.forEach((btn) =>
      btn.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.toggle('active', t === btn);
          $(`tab-${t.dataset.tab}`).hidden = t !== btn;
        });
      }),
    );
  }

  private bindActions(): void {
    document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) =>
      b.addEventListener('click', () => this.onStart(b.dataset.mode as GameMode)),
    );
    $('bonus-start').addEventListener('click', () => this.eco.claimStartBonus());
    $('bonus-match').addEventListener('click', () => this.eco.claimMatchRewards());

    $('lobby').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
      if (!btn) return;
      const id = btn.dataset.id as string;
      switch (btn.dataset.act) {
        case 'open': this.openCase(id); break;
        case 'equip': this.eco.equip(id); break;
        case 'sell': this.eco.sell(id); break;
        case 'buy': this.eco.buy(id); break;
      }
    });

    $('roulette-close').addEventListener('click', () => ($('roulette').hidden = true));
    $('result-ok').addEventListener('click', () => {
      $('result').hidden = true;
      this.showLobby();
    });
  }

  private fillFilters(): void {
    const rarity = $<HTMLSelectElement>('f-rarity');
    const weapon = $<HTMLSelectElement>('f-weapon');
    rarity.add(new Option('Все редкости', ''));
    RARITIES.forEach((r) => rarity.add(new Option(r, r)));
    weapon.add(new Option('Всё оружие', ''));
    Object.values(WEAPONS).forEach((w) => weapon.add(new Option(w.name, w.id)));
    rarity.addEventListener('change', () => this.renderMarket());
    weapon.addEventListener('change', () => this.renderMarket());
  }

  render(): void {
    const d = this.eco.data;
    $('gold').textContent = String(d.gold);
    $('silver').textContent = String(d.silver);
    $<HTMLButtonElement>('bonus-start').disabled = d.startClaimed;

    const match = $<HTMLButtonElement>('bonus-match');
    match.disabled = !d.pendingSilver && !d.pendingGold;
    match.textContent = match.disabled
      ? 'Наград за матчи пока нет'
      : `Забрать ${d.pendingSilver} Silver и ${d.pendingGold} Gold`;

    this.renderCases();
    this.renderInventory();
    this.renderMarket();
  }

  private renderCases(): void {
    $('cases').innerHTML = CASES.map((c) => {
      const total = c.weights.reduce((a, b) => a + b, 0);
      const odds = c.weights
        .map((w, i) => (w ? `<small data-rarity="${RARITIES[i]}" style="color:var(--r)">${RARITIES[i]} ${((w / total) * 100).toFixed(1)}%</small>` : ''))
        .join('');
      const off = this.eco.data[c.currency] < c.price ? 'disabled' : '';
      const cur = c.currency === 'gold' ? 'Gold' : 'Silver';
      return `<div class="card"><b>${c.name}</b>${odds}<button data-act="open" data-id="${c.id}" ${off}>Открыть за ${c.price} ${cur}</button></div>`;
    }).join('');
  }

  private renderInventory(): void {
    const items = [...this.eco.data.items].reverse();
    $('inventory').innerHTML = items.length
      ? items.map((item) => {
          const s = getSkin(item.skinId) as Skin;
          const on = this.eco.isEquipped(item.uid) && (!WEAPONS[s.weapon].melee || this.eco.data.knife === s.weapon);
          return card(s,
            `<button data-act="equip" data-id="${item.uid}" ${on ? 'disabled' : ''}>${on ? 'Экипировано' : 'Экипировать'}</button>` +
            `<button data-act="sell" data-id="${item.uid}">Продать за ${this.eco.sellValue(s.id)}</button>`);
        }).join('')
      : '<p>Инвентарь пуст. Откройте кейс или купите скин на рынке.</p>';
  }

  private renderMarket(): void {
    const rarity = $<HTMLSelectElement>('f-rarity').value;
    const weapon = $<HTMLSelectElement>('f-weapon').value;
    const list = SKINS.filter((s) => (!rarity || s.rarity === rarity) && (!weapon || s.weapon === weapon));
    $('market').innerHTML = list.length
      ? list.map((s) => {
          const price = PRICES[s.rarity];
          const off = this.eco.data.silver < price ? 'disabled' : '';
          return card(s,
            `<button data-act="buy" data-id="${s.id}" ${off}>Купить за ${price}</button>` +
            `<small>Продажа: ${Math.floor(price * (1 - MARKET_FEE))} Silver</small>`);
        }).join('')
      : '<p>Таких скинов нет. Измените фильтры.</p>';
  }

  private openCase(id: string): void {
    if (this.spinning) return;
    const result = this.eco.openCase(id);
    if (result) this.spin(result);
  }

  private spin({ strip, winIndex, skin }: CaseResult): void {
    this.spinning = true;
    const el = $('strip');
    const close = $<HTMLButtonElement>('roulette-close');
    const label = $('drop-name');
    close.disabled = true;
    label.textContent = '';
    el.style.transition = 'none';
    el.style.transform = 'translateX(0)';
    el.innerHTML = strip
      .map((s) => `<div class="item" data-rarity="${s.rarity}"><b>${WEAPONS[s.weapon].name}</b><span>${s.name}</span></div>`)
      .join('');
    $('roulette').hidden = false;

    void el.offsetWidth; // фиксируем стартовую позицию перед анимацией
    el.style.transition = '';
    const step = 114; // ширина .item и отступ
    const jitter = (Math.random() - 0.5) * 80;
    el.style.transform = `translateX(${el.parentElement!.clientWidth / 2 - (winIndex * step + 55 + jitter)}px)`;

    window.setTimeout(() => {
      this.spinning = false;
      close.disabled = false;
      label.textContent = `${WEAPONS[skin.weapon].name} | ${skin.name} (${skin.rarity})`;
    }, 5100);
  }

  showMatch(): void {
    $('lobby').hidden = true;
    $('hud').hidden = false;
    document.body.classList.add('in-match');
  }

  showLobby(): void {
    $('lobby').hidden = false;
    $('hud').hidden = true;
    $('buy-menu').hidden = true;
    $('scope').hidden = true;
    document.body.classList.remove('in-match');
    this.render();
  }

  updateHud(h: HudState): void {
    const set = (id: string, v: string) => {
      const el = $(id);
      if (el.textContent !== v) el.textContent = v;
    };
    const melee = WEAPONS[h.weapon].melee;
    const t = Math.max(0, Math.ceil(h.time));
    set('hp', String(Math.max(0, Math.ceil(h.hp))));
    set('ammo', melee ? '∞' : String(h.ammo));
    set('reserve', melee ? '∞' : String(h.reserve));
    set('weapon-name', WEAPONS[h.weapon].name);
    set('score-a', String(h.scoreA));
    set('score-b', String(h.scoreB));
    set('timer', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
  }

  notice(text: string, ms = 2000): void {
    $('notice').textContent = text;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => ($('notice').textContent = ''), ms);
  }

  damageFlash(): void {
    const el = $('damage');
    el.style.opacity = '1';
    window.setTimeout(() => (el.style.opacity = '0'), 120);
  }

  toggleBuyMenu(money: number, onBuy: (w: WeaponId) => void): void {
    const menu = $('buy-menu');
    menu.hidden = !menu.hidden;
    if (menu.hidden) return;
    menu.innerHTML = '';
    Object.values(WEAPONS).filter((w) => !w.melee).forEach((w) => {
      const b = document.createElement('button');
      b.textContent = `${w.name}: $${w.buyPrice}`;
      b.disabled = money < w.buyPrice;
      b.addEventListener('click', () => {
        menu.hidden = true;
        onBuy(w.id);
      });
      menu.appendChild(b);
    });
  }

  showResult(title: string, text: string): void {
    $('result-title').textContent = title;
    $('result-text').textContent = text;
    $('result').hidden = false;
  }
}
