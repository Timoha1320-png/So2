import { CASES, DEFAULT_AGENT, MAX_STICKERS, PASS_REWARDS, SKINS, getSkin, odds, priceOf } from './economy';
import type { Economy } from './economy';
import { CROSSHAIR_COLORS, KIND_LABELS, MODES, RARITIES, RARITY_COLORS, WEAPONS } from './types';
import type {
  CaseDef, CaseResult, Crosshair, CrosshairColor, GameMode, Item, ItemKind, ModeDef,
  PassReward, Quality, Skin, WeaponId,
} from './types';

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
/** [корпус, узор, тёмные детали] */
const SHAPES: Record<WeaponId, [string, string, string]> = {
  akr: ['M4 16L24 14H68V23H40L36 25H24L6 30Z', 'M27 16H39V21H27ZM52 16H66V21H52Z', 'M68 16H96V19H68ZM46 23H55Q57 31 64 35L56 38Q48 32 46 23ZM32 24H39L36 34H29Z'],
  akr12: ['M3 14H22L26 13H70V23H26L22 26H6Z', 'M30 15H44V21H30ZM52 15H68V21H52Z', 'M70 16H97V19H70ZM44 23H53L60 37L51 39ZM30 23H37L34 34H27ZM40 9H58V13H40Z'],
  m4: ['M4 15H22L26 13H66V23H26L22 21L6 27Z', 'M48 15H66V21H48ZM8 17H20V20H8Z', 'M66 16H96V19H66ZM32 9H52V13H32ZM42 23H51V37H42ZM30 23H37L34 33H27Z'],
  m4a1: ['M4 15H22L26 13H62V23H26L22 21L6 27Z', 'M44 15H60V21H44Z', 'M62 14H92V21H62ZM42 23H51V36H42ZM30 23H37L34 33H27ZM34 9H48V13H34Z'],
  m16: ['M2 15L24 13H74V22H26L4 27Z', 'M50 15H72V20H50Z', 'M74 16H99V19H74ZM34 8H60L64 13H30ZM44 22H52L55 34H47ZM30 23H37L34 33H27Z'],
  val: ['M4 15L26 13H52V23H28L24 28L6 30Z', 'M30 15H50V20H30Z', 'M52 13H96V22H52ZM40 23H50V33H40ZM30 23H37L34 34H27ZM32 7H52V13H32Z'],
  awm: ['M2 17L26 15H66V23H34L30 31H22L24 24L3 31Z', 'M8 20L22 18V22L8 25ZM42 17H62V21H42Z', 'M66 17H99V20H66ZM28 6H62V12H28ZM36 12H40V15H36ZM52 12H56V15H52ZM42 23H52V30H42Z'],
  deagle: ['M22 9H80V20H22Z', 'M27 11H52V14H27ZM58 11H76V14H58Z', 'M30 20H62V24H46L41 38H28L33 24H30ZM80 11H84V15H80Z'],
  fiveseven: ['M26 11H74L78 20H26Z', 'M32 13H68V16H32Z', 'M32 20H62L60 24H46L42 37H30L35 24Z'],
  usp: ['M26 11H68V20H26Z', 'M30 13H48V17H30Z', 'M68 12H90V19H68ZM32 20H60V24H45L41 37H29L34 24Z'],
  g22: ['M28 11H74V19H28Z', 'M56 13H70V16H56Z', 'M32 19H68V24H46L42 37H29L35 24H32Z'],
  tec9: ['M22 12H66V22H22Z', 'M26 14H46V20H26Z', 'M66 14H88V20H66ZM52 22H60L62 38H53ZM28 22H36L32 36H24Z'],
  mac10: ['M24 10H70V23H24Z', 'M28 13H50V19H28Z', 'M70 14H82V19H70ZM42 23H52V39H42ZM8 12H24V15H12V24H8Z'],
  mallard: ['M2 18L26 14H58V23H30L6 31Z', 'M36 16H56V21H36Z', 'M58 14H96V18H58ZM58 20H88V23H58ZM64 19H78V27H64ZM32 23H39L36 33H29Z'],
  butterfly: ['M48 17H86L96 20L86 23H48Z', 'M52 19H84V21H52Z', 'M4 8L46 16V20L3 13ZM4 32L46 24V20L3 27ZM46 16H50V24H46Z'],
  karambit: ['M40 18Q66 2 90 24Q70 14 48 28Z', 'M50 17Q68 9 82 19Q66 14 52 22Z', 'M28 22L42 17L49 28L35 33ZM20 24a8 8 0 1 0 .1 0ZM20 28a4 4 0 1 1-.1 0Z'],
  m9: ['M38 16H78L96 18L84 26H38Z', 'M44 18H74V21H44Z', 'M8 17H34V25H8ZM34 11H39V30H34ZM4 16H8V26H4Z'],
  sting: ['M38 18L96 20L38 25Z', 'M42 20L78 21L42 23Z', 'M12 17H34V25H12ZM34 13H38V29H34ZM6 21a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z'],
  daggers: ['M34 12L62 4L48 18ZM34 28L62 36L48 22Z', 'M39 13L56 8L47 16ZM39 27L56 32L47 24Z', 'M16 8H34V16H16ZM16 24H34V32H16ZM10 8H16V32H10Z'],
  jkommando: ['M36 15H74Q92 16 96 12Q92 27 72 26H36Z', 'M42 19H72V22H42Z', 'M10 16H32V26H10ZM32 11H36V30H32Z'],
  mantis: ['M40 18Q70 0 96 8Q72 10 66 20Q58 30 44 27Z', 'M50 18Q66 7 84 8Q66 13 58 22Z', 'M12 30L36 18L43 27L20 38ZM8 31a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z'],
};

const svg = (body: string, cls = 'wicon', viewBox = '0 0 100 40', w = 96, h = 38): string =>
  `<svg class="${cls}" viewBox="${viewBox}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;

export function weaponIcon(weapon: WeaponId, colors: [string, string] = ['#8a8f9c', '#c3c8d4']): string {
  const [body, accent, dark] = SHAPES[weapon];
  return svg(
    `<path d="${dark}" fill="#1c1b26" stroke="#8d86a8" stroke-width=".6" fill-rule="evenodd"/>` +
    `<path d="${body}" fill="${colors[0]}" stroke="#0008" stroke-width=".8"/><path d="${accent}" fill="${colors[1]}"/>`,
  );
}

function itemArt(s: Skin): string {
  const [a, b] = s.colors;
  if (s.weapon) return weaponIcon(s.weapon, s.colors);
  if (s.kind === 'gloves') {
    return svg(`<path d="M30 38V20L24 12l4-3 8 7V5h5v11h2V3h5v13h2V5h5v12h2V9h5v19l-6 10Z" fill="${a}" stroke="${b}"/><path d="M34 24h22M34 29h20" stroke="${b}" stroke-width="2"/>`);
  }
  if (s.kind === 'agent') {
    return svg(`<circle cx="50" cy="13" r="10" fill="${a}"/><path d="M28 40q2-18 22-18t22 18Z" fill="${a}"/><path d="M40 28h20v12H40Z" fill="${b}"/><path d="M43 11h14v5H43Z" fill="${b}"/>`);
  }
  return svg(`<circle cx="50" cy="20" r="18" fill="${a}" stroke="#fff" stroke-width="2"/><path d="M50 8l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="${b}"/>`);
}

export function caseIcon(def: CaseDef): string {
  const [base, trim] = def.colors;
  const marks = def.group === 'stickers'
    ? 'M14 30a5 5 0 1 0 .1 0M50 36a5 5 0 1 0 .1 0'
    : def.group === 'box' ? 'M12 26V44M22 26V44M42 26V44M52 26V44' : 'M8 42L18 28L26 40M38 40L46 28L56 42';
  return svg(
    `<path d="M6 20L12 6H52L58 20Z" fill="${base}" stroke="${trim}" stroke-width="2"/>` +
    `<rect x="4" y="20" width="56" height="28" rx="3" fill="${base}" stroke="${trim}" stroke-width="2"/>` +
    `<path d="${marks}" fill="none" stroke="${trim}" stroke-width="2" opacity=".7"/>` +
    `<path d="M27 24v-4a5 5 0 0 1 10 0v4" fill="none" stroke="${trim}" stroke-width="2.5"/>` +
    `<rect x="24" y="23" width="16" height="14" rx="2" fill="${trim}"/><circle cx="32" cy="30" r="3" fill="#1c1b26"/>`,
    'cicon', '0 0 64 52', 84, 68,
  );
}

function modeArt(m: ModeDef): string {
  const [a, b] = m.colors;
  const man = (x: number, y: number, k: number) =>
    `<path transform="translate(${x} ${y}) scale(${k})" d="M0-30a8 8 0 1 0 .1 0ZM-14 28L-11-10H11L14 28H5L0 8L-5 28ZM4-2L26 2V7L4 5Z" fill="#160c2b"/>`;
  const count = Math.min(3, m.allies);
  const figures = Array.from({ length: count }, (_, i) => man(110 + (i - (count - 1) / 2) * 46, 66, i === 1 ? 1.1 : 0.9)).join('');
  return `<svg viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="220" height="100" fill="${a}"/><circle cx="170" cy="30" r="22" fill="${b}"/>` +
    `<path d="M0 100V62H30V46H62V70H150V52H180V64H220V100Z" fill="${b}" opacity=".45"/>${figures}</svg>`;
}

const KIND_ONE: Record<ItemKind, string> = { weapon: 'Оружие', knife: 'Нож', gloves: 'Перчатки', agent: 'Агент', sticker: 'Стикер' };
const title = (s: Skin): string => `${s.weapon ? WEAPONS[s.weapon].name : KIND_ONE[s.kind]} | ${s.name}`;

const card = (s: Skin, extra: string): string =>
  `<div class="card" data-rarity="${s.rarity}" style="--r:${RARITY_COLORS[s.rarity]}"><b>${title(s)}</b><small>${s.rarity}</small>${itemArt(s)}${extra}</div>`;

const rewardText = (r: PassReward): string =>
  r.caseId ? `${CASES.find((c) => c.id === r.caseId)!.name} (бесплатно)` : r.gold ? `${r.gold} Gold` : `${r.silver} Silver`;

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

type SettingsTab = 'game' | 'video' | 'controls' | 'sound';

function modal(id: string): HTMLDivElement {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'modal';
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

export class UI {
  private noticeTimer = 0;
  private spinning = false;
  private mode: GameMode = 'tdm';
  private settingsTab: SettingsTab = 'game';
  private sticker = '';
  private passModal = modal('pass-modal');
  private modeScreen = modal('mode-screen');
  private picker = modal('sticker-modal');

  constructor(
    private eco: Economy,
    private onStart: (mode: GameMode) => void,
    private onSettings: () => void = () => {},
  ) {
    this.bindTabs();
    this.bindActions();
    this.bindModals();
    this.bindSettings();
    this.fillFilters();
    this.renderSettings();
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
    const on = (id: string, fn: () => void) => $(id).addEventListener('click', fn);
    on('bonus-start', () => this.eco.claimStartBonus());
    on('bonus-match', () => this.eco.claimMatchRewards());
    on('btn-daily', () => this.eco.claimDaily());
    on('btn-friends', () => this.findFriends());
    on('plus-silver', () => this.claimBonus());
    on('plus-gold', () => this.claimBonus());
    on('btn-play', () => this.onStart(this.mode));
    on('btn-mode', () => (this.modeScreen.hidden = false));
    on('roulette-close', () => ($('roulette').hidden = true));
    on('result-ok', () => {
      $('result').hidden = true;
      this.showLobby();
    });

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
        case 'stick': this.openPicker(id); break;
      }
    });
  }

  private claimBonus(): void {
    if (!this.eco.claimStartBonus()) this.eco.claimMatchRewards();
  }

  private findFriends(): void {
    const names = ['Барс', 'Лис', 'Сокол', 'Рысь', 'Беркут', 'Варан', 'Филин', 'Шакал'];
    $('friends-list').innerHTML = names
      .sort(() => Math.random() - 0.5)
      .slice(0, 4)
      .map((n) => `<li><i>${n[0]}</i><div>${n}<small>Бот, в сети</small></div></li>`)
      .join('');
  }

  // ---------- окна ----------
  private bindModals(): void {
    this.modeScreen.innerHTML =
      `<div class="box wide"><h2>Выберите режим</h2><div class="mode-grid">` +
      MODES.map((m) => `<button class="mode-card" data-mode-id="${m.id}">${modeArt(m)}<b>${m.name}</b><small>${m.hint}</small></button>`).join('') +
      `</div><button data-close>Назад</button></div>`;
    this.modeScreen.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const pick = target.closest<HTMLElement>('[data-mode-id]');
      if (pick) {
        this.mode = pick.dataset.modeId as GameMode;
        $('mode-name').textContent = MODES.find((m) => m.id === this.mode)!.name;
      }
      if (pick || target.closest('[data-close]')) this.modeScreen.hidden = true;
    });

    this.passModal.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.level) this.eco.claimPass(Number(btn.dataset.level));
      else this.passModal.hidden = true;
    });

    this.picker.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.uid) this.eco.applySticker(btn.dataset.uid, this.sticker);
      this.picker.hidden = true;
    });
  }

  private openPicker(stickerUid: string): void {
    this.sticker = stickerUid;
    const targets = this.eco.data.items.filter(
      (i) => getSkin(i.skinId)?.kind === 'weapon' && (i.stickers?.length ?? 0) < MAX_STICKERS,
    );
    this.picker.innerHTML =
      `<div class="box"><h2>Куда наклеить?</h2>` +
      (targets.length
        ? targets.map((i) => `<button data-uid="${i.uid}">${title(getSkin(i.skinId)!)} (${i.stickers?.length ?? 0}/${MAX_STICKERS})</button>`).join('')
        : '<p>Сначала получите скин на оружие.</p>') +
      `<button>Отмена</button></div>`;
    this.picker.hidden = false;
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
  private renderSettings(): void {
    const s = this.eco.data.settings;
    const c = s.crosshair;
    const range = (key: string, label: string, min: number, max: number, step: number, value: number) =>
      `<label class="set-row">${label} <b id="val-${key}">${value}</b>` +
      `<input data-set="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="touch-action:none"></label>`;
    const quality = (key: 'detail' | 'resolution', label: string) =>
      `<div class="set-row">${label}<div class="segment">` +
      ([['low', 'Низкое'], ['medium', 'Среднее'], ['high', 'Высокое']] as [Quality, string][])
        .map(([id, name]) => `<button data-quality="${key}" data-value="${id}" class="${s[key] === id ? 'active' : ''}">${name}</button>`)
        .join('') + `</div></div>`;

    const pages: Record<SettingsTab, [string, string]> = {
      game: ['ИГРА',
        `<div id="cross-preview"><div id="cross-anchor"></div></div>` +
        `<div class="set-row">Цвет прицела<div class="colors">` +
        Object.entries(CROSSHAIR_COLORS).map(([id, hex]) =>
          `<button class="swatch-btn ${c.color === id ? 'active' : ''}" data-color="${id}" aria-label="${id}" style="background:${hex};width:32px;height:32px"></button>`).join('') +
        `</div></div>` +
        range('size', 'Длина линий', 2, 20, 1, c.size) +
        range('thickness', 'Толщина', 1, 6, 1, c.thickness) +
        range('gap', 'Зазор', 0, 15, 1, c.gap) +
        `<label class="set-row">Точка по центру<input data-set="dot" type="checkbox" ${c.dot ? 'checked' : ''}></label>`],
      video: ['ВИДЕО',
        quality('detail', 'Детализация') + quality('resolution', 'Разрешение и дальность') +
        `<p>Текстуры карты меняются после перезапуска игры.</p>`],
      controls: ['УПРАВЛЕНИЕ', range('sensitivity', 'Чувствительность камеры', 0.2, 3, 0.1, s.sensitivity)],
      sound: ['ЗВУК', range('volume', 'Громкость', 0, 1, 0.1, s.volume)],
    };

    $('tab-settings').innerHTML =
      `<div class="set-tabs">` +
      (Object.keys(pages) as SettingsTab[])
        .map((id) => `<button data-page="${id}" class="${id === this.settingsTab ? 'active' : ''}">${pages[id][0]}</button>`)
        .join('') +
      `</div>${pages[this.settingsTab][1]}`;
    this.applyCrosshair();
  }

  private bindSettings(): void {
    const tab = $('tab-settings');
    tab.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.set;
      if (!key) return;
      if (key === 'dot') this.eco.setSettings({ crosshair: { dot: input.checked } });
      else {
        const value = Number(input.value);
        $(`val-${key}`).textContent = String(value);
        this.eco.setSettings(key === 'sensitivity' || key === 'volume' ? { [key]: value } : { crosshair: { [key]: value } });
      }
      this.applyCrosshair();
      this.onSettings();
    });
    tab.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      const { page, color, quality, value } = btn.dataset;
      if (page) this.settingsTab = page as SettingsTab;
      if (color) this.eco.setSettings({ crosshair: { color: color as CrosshairColor } });
      if (quality) this.eco.setSettings({ [quality]: value as Quality });
      this.renderSettings();
      this.onSettings();
    });
  }

  private applyCrosshair(): void {
    const c = this.eco.data.settings.crosshair;
    const game = $('crosshair');
    game.style.cssText = 'width:0;height:0;margin:0;background:none';
    drawCrosshair(game, c);
    const preview = document.getElementById('cross-anchor');
    if (preview) drawCrosshair(preview, c);
  }

  // ---------- лобби ----------
  private fillFilters(): void {
    const rarity = $<HTMLSelectElement>('f-rarity');
    const kind = $<HTMLSelectElement>('f-weapon');
    rarity.add(new Option('Все редкости', ''));
    RARITIES.forEach((r) => rarity.add(new Option(r, r)));
    kind.add(new Option('Все типы', ''));
    Object.entries(KIND_LABELS).forEach(([id, name]) => kind.add(new Option(name, id)));
    rarity.addEventListener('change', () => this.renderMarket());
    kind.addEventListener('change', () => this.renderMarket());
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
    const groups: [CaseDef['group'], string][] = [['case', 'Кейсы за Gold'], ['box', 'Боксы за Silver'], ['stickers', 'Стикер-паки']];
    $('cases').innerHTML = groups.map(([group, name]) =>
      `<h3 class="group">${name}</h3>` +
      CASES.filter((c) => c.group === group).map((c) => {
        const chances = odds(c)
          .map((p, i) => (p ? `<small style="color:${RARITY_COLORS[RARITIES[i]]}">${RARITIES[i]} ${p.toFixed(2)}%</small>` : ''))
          .join('');
        const free = this.eco.freeCount(c.id);
        const label = free ? `Открыть бесплатно (${free})` : `${c.price} ${c.currency === 'gold' ? 'Gold' : 'Silver'}`;
        return `<div class="card"><b>${c.name}</b>${caseIcon(c)}${chances}<button data-act="open" data-id="${c.id}" ${this.eco.canOpen(c.id) ? '' : 'disabled'}>${label}</button></div>`;
      }).join(''),
    ).join('');
  }

  private inventoryCard(item: Item): string {
    const s = getSkin(item.skinId) as Skin;
    const on = this.eco.isEquipped(item.uid) && (s.kind !== 'knife' || this.eco.data.knife === s.weapon);
    const stickers = (item.stickers ?? [])
      .map((id) => `<i style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${getSkin(id)?.colors[0]}"></i>`)
      .join(' ');
    const action = s.kind === 'sticker'
      ? `<button data-act="stick" data-id="${item.uid}">Наклеить</button>`
      : `<button data-act="equip" data-id="${item.uid}" ${on ? 'disabled' : ''}>${on ? 'Экипировано' : 'Экипировать'}</button>`;
    return card(s, `<div>${stickers}</div>${action}<button data-act="sell" data-id="${item.uid}">Продать за ${this.eco.sellValue(s.id)} Gold</button>`);
  }

  private renderInventory(): void {
    const items = [...this.eco.data.items].reverse();
    $('inventory').innerHTML = items.length
      ? items.map((i) => this.inventoryCard(i)).join('')
      : '<p>Инвентарь пуст. Откройте кейс или купите предмет на рынке.</p>';
  }

  private renderMarket(): void {
    const rarity = $<HTMLSelectElement>('f-rarity').value;
    const kind = $<HTMLSelectElement>('f-weapon').value;
    const list = SKINS
      .filter((s) => s.id !== DEFAULT_AGENT.id && (!rarity || s.rarity === rarity) && (!kind || s.kind === kind))
      .sort((a, b) => priceOf(a) - priceOf(b));
    $('market').innerHTML = list.length
      ? list.map((s) => card(s,
          `<button data-act="buy" data-id="${s.id}" ${this.eco.data.gold < priceOf(s) ? 'disabled' : ''}>Купить за ${priceOf(s)} Gold</button>` +
          `<small>Продажа: ${this.eco.sellValue(s.id)} Gold</small>`)).join('')
      : '<p>Таких предметов нет. Измените фильтры.</p>';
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
      .map((s) => `<div class="item" data-rarity="${s.rarity}" style="--r:${RARITY_COLORS[s.rarity]}">${itemArt(s)}<span>${s.name}</span></div>`)
      .join('');
    $('roulette').hidden = false;

    void el.offsetWidth;
    el.style.transition = '';
    const jitter = (Math.random() - 0.5) * 80;
    el.style.transform = `translateX(${el.parentElement!.clientWidth / 2 - (winIndex * 114 + 55 + jitter)}px)`;

    window.setTimeout(() => {
      this.spinning = false;
      close.disabled = false;
      label.textContent = `${title(skin)} (${skin.rarity})`;
      label.style.color = RARITY_COLORS[skin.rarity];
    }, 5100);
  }

  // ---------- матч ----------
  showMatch(): void {
    $('lobby').hidden = true;
    $('hud').hidden = false;
    this.passModal.hidden = this.modeScreen.hidden = this.picker.hidden = true;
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
      b.innerHTML = `${weaponIcon(w.id, this.eco.equippedSkin(w.id)?.colors)}${w.name}: $${w.buyPrice}`;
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
