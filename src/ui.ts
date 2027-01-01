import { CASES, MARKET_FEE, PASS_REWARDS, PRICES, SKINS, getSkin } from './economy';
import type { Economy } from './economy';
import { CROSSHAIR_COLORS, RARITIES, WEAPONS } from './types';
import type { CaseDef, CaseResult, Crosshair, CrosshairColor, GameMode, PassReward, Skin, WeaponId } from './types';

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

// ---------- иконки ----------
/** [основная часть, акцент (цвет узора), тёмные детали] */
const SHAPES: Record<WeaponId, [string, string, string]> = {
  akr: ['M4 16L24 14H68V23H40L36 25H24L6 30Z', 'M27 16H39V21H27ZM52 16H66V21H52Z', 'M68 16H96V19H68ZM46 23H55Q57 31 64 35L56 38Q48 32 46 23ZM32 24H39L36 34H29Z'],
  m4: ['M4 15H22L26 13H66V23H26L22 21L6 27Z', 'M48 15H66V21H48ZM8 17H20V20H8Z', 'M66 16H96V19H66ZM32 9H52V13H32ZM42 23H51V37H42ZM30 23H37L34 33H27Z'],
  awm: ['M2 17L26 15H66V23H34L30 31H22L24 24L3 31Z', 'M8 20L22 18V22L8 25ZM42 17H62V21H42Z', 'M66 17H99V20H66ZM28 6H62V12H28ZM36 12H40V15H36ZM52 12H56V15H52ZM42 23H52V30H42Z'],
  deagle: ['M22 9H80V20H22Z', 'M27 11H52V14H27ZM58 11H76V14H58Z', 'M30 20H62V24H46L41 38H28L33 24H30ZM80 11H84V15H80Z'],
  karambit: ['M40 18Q66 2 90 24Q70 14 48 28Z', 'M50 17Q68 9 82 19Q66 14 52 22Z', 'M28 22L42 17L49 28L35 33ZM20 24a8 8 0 1 0 .1 0ZM20 28a4 4 0 1 1-.1 0Z'],
  butterfly: ['M48 17H86L96 20L86 23H48Z', 'M52 19H84V21H52Z', 'M4 8L46 16V20L3 13ZM4 32L46 24V20L3 27ZM46 16H50V24H46Z'],
  m9: ['M38 16H78L96 18L84 26H38Z', 'M44 18H74V21H44Z', 'M8 17H34V25H8ZM34 11H39V30H34ZM4 16H8V26H4Z'],
  daggers: ['M34 12L62 4L48 18ZM34 28L62 36L48 22Z', 'M39 13L56 8L47 16ZM39 27L56 32L47 24Z', 'M16 8H34V16H16ZM16 24H34V32H16ZM10 8H16V32H10Z'],
};

export function weaponIcon(weapon: WeaponId, colors: [string, string] = ['#8a8f9c', '#c3c8d4']): string {
  const [body, accent, dark] = SHAPES[weapon];
  return `<svg class="wicon" viewBox="0 0 100 40" width="96" height="38" aria-hidden="true">` +
    `<path d="${dark}" fill="#1c1b26" stroke="#8d86a8" stroke-width=".6" fill-rule="evenodd"/>` +
    `<path d="${body}" fill="${colors[0]}" stroke="#0008" stroke-width=".8"/>` +
    `<path d="${accent}" fill="${colors[1]}"/></svg>`;
}

const PATTERNS: Record<string, string> = {
  caravan: 'M12 26V44M22 26V44M42 26V44M52 26V44',
  oasis: 'M8 32q6-6 12 0t12 0t12 0t12 0M8 40q6-6 12 0t12 0t12 0t12 0',
  storm: 'M8 42L18 28L26 40M38 40L46 28L56 42',
  sultan: 'M14 28l6 7-6 7-6-7ZM50 28l6 7-6 7-6-7Z',
};

export function caseIcon(def: CaseDef): string {
  const [base, trim] = def.colors;
  return `<svg class="cicon" viewBox="0 0 64 52" width="84" height="68" aria-hidden="true">` +
    `<path d="M6 20L12 6H52L58 20Z" fill="${base}" stroke="${trim}" stroke-width="2"/>` +
    `<rect x="4" y="20" width="56" height="28" rx="3" fill="${base}" stroke="${trim}" stroke-width="2"/>` +
    `<path d="${PATTERNS[def.id] ?? ''}" fill="none" stroke="${trim}" stroke-width="2" opacity=".7"/>` +
    `<path d="M27 24v-4a5 5 0 0 1 10 0v4" fill="none" stroke="${trim}" stroke-width="2.5"/>` +
    `<rect x="24" y="23" width="16" height="14" rx="2" fill="${trim}"/>` +
    `<path d="M32 27a2.5 2.5 0 0 1 1 4.800V34h-2v-2.200A2.5 2.5 0 0 1 32 27Z" fill="#1c1b26"/></svg>`;
}

const card = (s: Skin, extra: string): string =>
  `<div class="card" data-rarity="${s.rarity}"><b>${WEAPONS[s.weapon].name} | ${s.name}</b><small>${s.rarity}</small>${weaponIcon(s.weapon, s.colors)}${extra}</div>`;

const rewardText = (r: PassReward): string =>
  r.caseId ? `Кейс «${CASES.find((c) => c.id === r.caseId)!.name}»` : r.gold ? `${r.gold} Gold` : `${r.silver} Silver`;

function drawCrosshair(el: HTMLElement, c: Crosshair): void {
  const color = CROSSHAIR_COLORS[c.color];
  const line = (x: number, y: number, w: number, h: number) =>
    `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${color};box-shadow:0 0 1px #000"></i>`;
  const { size: s, thickness: t, gap: g } = c;
  el.innerHTML =
    line(g, -t / 2, s, t) + line(-g - s, -t / 2, s, t) +
    line(-t / 2, g, t, s) + line(-t / 2, -g - s, t, s) +
    (c.dot ? line(-t / 2, -t / 2, t, t) : '');
}

export class UI {
  private noticeTimer = 0;
  private spinning = false;
  private passModal = document.createElement('div');

  constructor(private eco: Economy, private onStart: (mode: GameMode) => void) {
    this.buildPass();
    this.buildSettings();
    this.bindTabs();
    this.bindActions();
    this.fillFilters();
    this.applyCrosshair();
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
    $('btn-daily').addEventListener('click', () => this.eco.claimDaily());
    $('btn-friends').addEventListener('click', () => this.findFriends());

    $('lobby').addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('.pass')) {
        this.passModal.hidden = false;
        return;
      }
      const btn = target.closest<HTMLButtonElement>('button[data-act]');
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

  private findFriends(): void {
    const names = ['Барс', 'Лис', 'Сокол', 'Рысь', 'Беркут', 'Варан', 'Филин', 'Шакал'];
    const picked = names.sort(() => Math.random() - 0.5).slice(0, 4);
    $('friends-list').innerHTML = picked
      .map((n) => `<li><i>${n[0]}</i><div>${n}<small>Бот, в сети</small></div></li>`)
      .join('');
  }

  // ---------- Free Pass ----------
  private buildPass(): void {
    this.passModal.id = 'pass-modal';
    this.passModal.className = 'modal';
    this.passModal.hidden = true;
    document.body.appendChild(this.passModal);
    this.passModal.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.level) this.eco.claimPass(Number(btn.dataset.level));
      else this.passModal.hidden = true;
    });
  }

  private renderPass(): void {
    const info = this.eco.levelInfo();
    const scroll = this.passModal.querySelector('.box')?.scrollTop ?? 0;
    const labels = { locked: 'Закрыто', ready: 'Забрать', claimed: 'Получено' };
    const rows = PASS_REWARDS.map((r) => {
      const status = this.eco.passStatus(r.level);
      return `<div class="pass-row ${status}"><b>Ур. ${r.level}</b><span>${rewardText(r)}</span>` +
        `<button data-level="${r.level}" ${status === 'ready' ? '' : 'disabled'}>${labels[status]}</button></div>`;
    }).join('');
    this.passModal.innerHTML =
      `<div class="box"><h2>Free Pass</h2><p>Уровень ${info.level}: ${info.current} / ${info.need} XP</p>${rows}<button>Закрыть</button></div>`;
    this.passModal.querySelector('.box')!.scrollTop = scroll;
  }

  // ---------- настройки ----------
  private buildSettings(): void {
    const { sensitivity, crosshair: c } = this.eco.data.settings;
    const range = (key: string, label: string, min: number, max: number, step: number, value: number) =>
      `<label class="set-row">${label} <b id="val-${key}">${value}</b>` +
      `<input data-set="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="touch-action:none"></label>`;
    const colors = Object.entries(CROSSHAIR_COLORS)
      .map(([id, hex]) => `<button class="swatch-btn" data-color="${id}" aria-label="${id}" style="background:${hex};width:32px;height:32px"></button>`)
      .join('');

    const tab = $('tab-settings');
    tab.innerHTML =
      `<h2>Настройки</h2>` +
      `<div id="cross-preview" style="position:relative;height:90px;background:#6b6252"><div id="cross-anchor" style="position:absolute;left:50%;top:50%"></div></div>` +
      range('sensitivity', 'Чувствительность', 0.2, 3, 0.1, sensitivity) +
      `<div class="set-row">Цвет прицела <div class="colors">${colors}</div></div>` +
      range('size', 'Длина линий', 2, 20, 1, c.size) +
      range('thickness', 'Толщина', 1, 6, 1, c.thickness) +
      range('gap', 'Зазор', 0, 15, 1, c.gap) +
      `<label class="set-row">Точка по центру <input data-set="dot" type="checkbox" ${c.dot ? 'checked' : ''}></label>`;

    tab.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.set;
      if (!key) return;
      if (key === 'dot') {
        this.eco.setSettings({ crosshair: { dot: input.checked } });
      } else {
        const value = Number(input.value);
        $(`val-${key}`).textContent = String(value);
        this.eco.setSettings(key === 'sensitivity' ? { sensitivity: value } : { crosshair: { [key]: value } });
      }
      this.applyCrosshair();
    });
    tab.addEventListener('click', (e) => {
      const color = (e.target as HTMLElement).dataset.color as CrosshairColor | undefined;
      if (!color) return;
      this.eco.setSettings({ crosshair: { color } });
      this.applyCrosshair();
    });
  }

  private applyCrosshair(): void {
    const c = this.eco.data.settings.crosshair;
    const game = $('crosshair');
    game.style.cssText = 'width:0;height:0;margin:0;background:none';
    drawCrosshair(game, c);
    drawCrosshair($('cross-anchor'), c);
    document.querySelectorAll<HTMLElement>('.swatch-btn').forEach((b) => {
      b.style.outline = b.dataset.color === c.color ? '3px solid #e9ae45' : 'none';
    });
  }

  // ---------- лобби ----------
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
    const info = this.eco.levelInfo();
    $('gold').textContent = String(d.gold);
    $('silver').textContent = String(d.silver);
    $('level').textContent = String(info.level);
    $('pass-level').textContent = String(info.level);
    $('xp-text').textContent = `${info.current} / ${info.need}`;
    $('xp-fill').style.width = `${(info.current / info.need) * 100}%`;
    $('inv-badge').textContent = String(d.items.length);
    $('inv-badge').hidden = !d.items.length;

    $<HTMLButtonElement>('bonus-start').disabled = d.startClaimed;
    const daily = $<HTMLButtonElement>('btn-daily');
    daily.disabled = !this.eco.canClaimDaily();
    daily.textContent = daily.disabled ? 'Ежедневная получена' : 'Забрать 150 Silver и 3 Gold';

    const match = $<HTMLButtonElement>('bonus-match');
    match.disabled = !d.pendingSilver && !d.pendingGold;
    match.textContent = match.disabled
      ? 'Наград за матчи пока нет'
      : `Забрать ${d.pendingSilver} Silver и ${d.pendingGold} Gold`;

    this.renderCases();
    this.renderInventory();
    this.renderMarket();
    this.renderPass();
  }

  private renderCases(): void {
    $('cases').innerHTML = CASES.map((c) => {
      const total = c.weights.reduce((a, b) => a + b, 0);
      const odds = c.weights
        .map((w, i) => (w ? `<small data-rarity="${RARITIES[i]}" style="color:var(--r)">${RARITIES[i]} ${((w / total) * 100).toFixed(1)}%</small>` : ''))
        .join('');
      const free = this.eco.freeCount(c.id);
      const label = free ? `Открыть бесплатно (${free})` : `Открыть за ${c.price} ${c.currency === 'gold' ? 'Gold' : 'Silver'}`;
      return `<div class="card"><b>${c.name}</b>${caseIcon(c)}${odds}<button data-act="open" data-id="${c.id}" ${this.eco.canOpen(c.id) ? '' : 'disabled'}>${label}</button></div>`;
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
            `<button data-act="sell" data-id="${item.uid}">Продать за ${this.eco.sellValue(s.id)} Gold</button>`);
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
          const off = this.eco.data.gold < price ? 'disabled' : '';
          return card(s,
            `<button data-act="buy" data-id="${s.id}" ${off}>Купить за ${price} Gold</button>` +
            `<small>Продажа: ${Math.floor(price * (1 - MARKET_FEE))} Gold</small>`);
        }).join('')
      : '<p>Таких скинов нет. Измените фильтры.</p>';
  }

  // ---------- рулетка ----------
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
      .map((s) => `<div class="item" data-rarity="${s.rarity}">${weaponIcon(s.weapon, s.colors)}<span>${s.name}</span></div>`)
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

  // ---------- матч ----------
  showMatch(): void {
    $('lobby').hidden = true;
    $('hud').hidden = false;
    this.passModal.hidden = true;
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
      b.innerHTML = `${weaponIcon(w.id, this.eco.equippedSkin(w.id)?.colors)}<br>${w.name}: $${w.buyPrice}`;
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
