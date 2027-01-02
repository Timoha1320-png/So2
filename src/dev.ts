// Меню разработчика: 5 быстрых нажатий на аватар в лобби -> ключ -> создание промокодов.
// Сам ключ в коде не хранится: здесь только зашифрованная им подпись.
import * as THREE from 'three';
import type { Bot } from './bots';
import { CASES, SKINS, canStatTrak, getSkin, makeShareCode, priceDeltaOf, rewardLabel, saveCustomPromo, skinTitle } from './economy';
import type { Economy } from './economy';
import { CHARMS, ELO_MIN, RARITIES, STICKER_ART } from './types';
import type { CharmId, PromoResult, RankedMode, Reward } from './types';

const PUBLIC_KEY = 'BGQK9JLjDtYrLa0_bdaVyWn0olfqajncZY9KEw6J9ZouOQxQB7mklFCllZYGy_deistpITeVAW56ThBXs2UF3s0';
const SALT = 'ExYTWeoXMxb11wp66Z6f-w';
const IV = 'E72V8cueczDDt2UT';
const LOCKED_KEY = 'rXGn2logjZoO-dilkjyyFSbvYeJw45gWNOrfKIlm5AQjXpLtuxrNJSiNmGrTNy7SdkvXS4ERv9Z1swk3xYgOKd44v6KnbwLO1GMV-dbQ9o-20OiIuu6Hh6vQlSaLo08iiIQkw3pdSeotb_zc_GgeTL0xDQhCE4Uwum5DYyc3v766Bv9mtxDcwI6RbFrrha1S9v-FqRjPg2c5Wg';

const STORE = 'standvibe-dev-codes';
const PREFIX = 'SV1.';
const ALGO = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;
// подписанные коды SV1.* больше не создаются; ранее выданные всё ещё принимаются

const fromB64 = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const normalize = (name: string): string => name.trim().toUpperCase();

function localCodes(): Record<string, Reward> {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function saveCodes(codes: Record<string, Reward>): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(codes));
  } catch {
    // приватный режим: коды живут до перезагрузки
  }
}

/** проверить ключ разработчика расшифровкой; бросает ошибку, если ключ неверный */
async function unlock(input: string): Promise<void> {
  const secret = new TextEncoder().encode(normalize(input).replace(/[^A-Z0-9]/g, ''));
  const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(SALT), iterations: 250000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(IV) }, aes, fromB64(LOCKED_KEY));
}

async function readShareCode(code: string): Promise<{ n: string; r: Reward } | null> {
  try {
    const [body, signature] = code.slice(PREFIX.length).split('.');
    const payload = fromB64(body);
    const pub = await crypto.subtle.importKey('raw', fromB64(PUBLIC_KEY), ALGO, false, ['verify']);
    const ok = await crypto.subtle.verify(SIGN, pub, fromB64(signature), payload);
    return ok ? JSON.parse(new TextDecoder().decode(payload)) : null;
  } catch {
    return null;
  }
}

/** Единая точка ввода промокода: свои, подписанные и встроенные */
export async function redeemCode(eco: Economy, input: string): Promise<PromoResult> {
  const raw = input.replace(/\s+/g, '');
  if (raw.startsWith(PREFIX)) {
    const data = await readShareCode(raw);
    return data ? eco.redeemReward(`DEV:${normalize(data.n)}`, data.r) : { status: 'unknown' };
  }
  return eco.redeemPromo(input);
}

const CSS = `
#dev-modal { z-index: 40; }
#dev-modal[hidden] { display: none; }
#dev-modal input, #dev-modal textarea, #dev-modal select { -webkit-user-select: text; user-select: text;
  width: 100%; font: 16px/1.4 inherit; color: #fff; background: #2a2148; border: 1px solid #ffffff33;
  border-radius: 4px; padding: 8px; }
#dev-modal label { width: 100%; display: grid; grid-template-columns: 120px 1fr; gap: 8px; align-items: center; text-align: left; }
#dev-modal textarea { height: 80px; font-size: 12px; word-break: break-all; }
#dev-modal .dev-row { width: 100%; display: flex; gap: 8px; justify-content: space-between; align-items: center; text-align: left; }
`;

/** оформление поверх интерфейса: без прямой покупки брелков, яркий StatTrak */
const GAME_CSS = `
[data-act="buy-charm"], #cases .shop-group:has([data-act="buy-charm"]) { display: none !important; }
.card:has(> small[style*="ff8a1f"]) { outline: 2px solid #ff8a1f; box-shadow: 0 0 14px #ff8a1faa; }
.price-delta { font-weight: 700; }
`;

/** дорисовывает формы новых стикеров и стрелки ▲/▼ на Рынке */
function initDecorations(): void {
  const art = new Map<string, string>();
  for (const [id, body] of Object.entries(STICKER_ART)) {
    const skin = getSkin(id);
    if (!skin) continue;
    const drawn = body.replaceAll('{a}', skin.colors[0]).replaceAll('{b}', skin.colors[1]);
    art.set(skinTitle(skin), drawn); // карточки
    art.set(skin.name, drawn); // рулетка
  }

  const decorate = (card: Element): void => {
    const title = card.querySelector(':scope > b, :scope > span')?.textContent ?? '';
    const drawn = art.get(title);
    const icon = card.querySelector('svg.wicon');
    if (drawn && icon) icon.innerHTML = drawn;

    if (card.parentElement?.id !== 'market' || card.querySelector('.price-delta')) return;
    const id = card.querySelector<HTMLElement>('button[data-act="buy"]')?.dataset.id;
    if (!id) return;
    const delta = priceDeltaOf(id);
    const mark = document.createElement('small');
    mark.className = 'price-delta';
    mark.style.color = delta > 0 ? '#39ff6a' : delta < 0 ? '#ff5a5a' : '#9aa5b8';
    mark.textContent = delta > 0 ? `▲ +${delta}%` : delta < 0 ? `▼ ${delta}%` : '• 0%';
    card.appendChild(mark);
  };

  const selector = '.card, #strip .item';
  const scan = (root: Element): void => {
    if (root.matches(selector)) decorate(root);
    root.querySelectorAll(selector).forEach(decorate);
  };
  new MutationObserver((changes) => {
    for (const change of changes) {
      change.addedNodes.forEach((node) => { if (node instanceof Element) scan(node); });
    }
  }).observe(document.body, { childList: true, subtree: true });
  scan(document.body);
}

// ---------- чит-меню (тест) ----------
const CHEATS = 'standvibe-dev-cheats';
type Cheat = 'wallhack' | 'aimbot';
const CHEAT_NAMES: Record<Cheat, string> = { wallhack: 'Wallhack (WH)', aimbot: 'Aimbot' };
const cheats: Record<Cheat, boolean> = { wallhack: false, aimbot: false };

function loadCheats(): void {
  try {
    const saved = JSON.parse(localStorage.getItem(CHEATS) ?? '{}');
    cheats.wallhack = saved?.wallhack === true;
    cheats.aimbot = saved?.aimbot === true;
  } catch {
    // нет сохранения: всё выключено
  }
}

function toggleCheat(name: Cheat): void {
  cheats[name] = !cheats[name];
  try {
    localStorage.setItem(CHEATS, JSON.stringify(cheats));
  } catch {
    // приватный режим: переключатель живёт до перезагрузки
  }
}

const cheatLabel = (name: Cheat): string => `${CHEAT_NAMES[name]}: ${cheats[name] ? 'ВКЛ' : 'ВЫКЛ'}`;

/** рамка с полупрозрачной заливкой, видимая сквозь стены */
function buildMarker(): THREE.Group {
  const marker = new THREE.Group();
  marker.name = 'wh-marker';
  const shape = new THREE.BoxGeometry(0.8, 1.85, 0.8);
  const common = { color: 0xff2d2d, transparent: true, depthTest: false, depthWrite: false, fog: false };
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial(common));
  const fill = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ ...common, opacity: 0.18 }));
  for (const part of [edges, fill]) {
    part.renderOrder = 999;
    part.raycast = () => {}; // пули и прицел проходят сквозь рамку
    marker.add(part);
  }
  marker.position.y = 0.925;
  return marker;
}

/**
 * main.ts не отдаёт наружу ни ботов, ни камеру, поэтому подключаемся к three.js:
 * перед кадром берём сцену и камеру, а луч выстрела доворачиваем на цель.
 */
function initCheats(): void {
  loadCheats();
  const probe = new THREE.Raycaster();
  let gameScene: THREE.Scene | null = null;
  let gameCamera: THREE.PerspectiveCamera | null = null;
  let lastShot = -1000;

  const inMatch = (): boolean => document.getElementById('hud')?.hidden === false;
  // игрок всегда в команде ally (см. main.ts)
  const enemies = (scene: THREE.Scene): Bot[] => scene.children
    .map((o) => o.userData.bot as Bot | undefined)
    .filter((b): b is Bot => !!b && b.team === 'enemy');

  /** всё непрозрачное, кроме ботов: для проверки, виден ли враг */
  const obstacles = (scene: THREE.Scene): THREE.Object3D[] => {
    const list: THREE.Object3D[] = [];
    const collect = (o: THREE.Object3D): void => {
      if (!o.visible || o.userData.bot) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !(mesh.material as THREE.Material).transparent) list.push(mesh);
      o.children.forEach(collect);
    };
    scene.children.forEach(collect);
    return list;
  };

  /** голова ближайшего врага, которого не закрывает стена */
  function findTarget(scene: THREE.Scene, camera: THREE.Camera): THREE.Vector3 | null {
    const from = camera.position;
    const targets = enemies(scene).filter((b) => b.alive)
      .sort((a, b) => a.pos.distanceToSquared(from) - b.pos.distanceToSquared(from));
    if (!targets.length) return null;
    const walls = obstacles(scene);
    for (const bot of targets) {
      let head: THREE.Object3D | null = null;
      bot.mesh.updateMatrixWorld(true);
      bot.mesh.traverse((o) => { if (!head && o.userData.head) head = o; });
      const point = head
        ? new THREE.Box3().setFromObject(head).getCenter(new THREE.Vector3())
        : bot.pos.clone().setY(bot.pos.y + 1.5);
      const dir = point.clone().sub(from);
      const distance = dir.length();
      probe.set(from, dir.normalize());
      probe.far = Math.max(0, distance - 0.3);
      if (!probe.intersectObjects(walls, false).length) return point;
    }
    return null;
  }

  function aimAt(camera: THREE.Camera, point: THREE.Vector3): void {
    const d = point.clone().sub(camera.position);
    camera.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0, 'YXZ');
    camera.updateMatrixWorld();
  }

  THREE.Scene.prototype.onBeforeRender = function (this: THREE.Scene, _renderer, _scene, camera) {
    const bots = enemies(this);
    if (!bots.length) return;
    gameScene = this;
    gameCamera = camera as THREE.PerspectiveCamera;
    const playing = inMatch();

    for (const bot of bots) {
      let marker = bot.mesh.getObjectByName('wh-marker');
      const show = cheats.wallhack && playing && bot.alive;
      if (!marker) {
        if (!show) continue;
        marker = buildMarker();
        bot.mesh.add(marker);
        marker.updateMatrixWorld(true);
      }
      marker.visible = show;
    }

    // прицел держится на цели во время прицеливания и сразу после выстрела
    const aiming = gameCamera.fov < 74;
    if (!cheats.aimbot || !playing || !(aiming || performance.now() - lastShot < 250)) return;
    const point = findTarget(this, camera);
    if (point) aimAt(camera, point);
  };

  const setFromCamera = THREE.Raycaster.prototype.setFromCamera;
  THREE.Raycaster.prototype.setFromCamera = function (this: THREE.Raycaster, coords, camera) {
    if (cheats.aimbot && camera === gameCamera && gameScene && inMatch()) {
      lastShot = performance.now();
      const point = findTarget(gameScene, camera);
      if (point) aimAt(camera, point);
    }
    setFromCamera.call(this, coords, camera);
  };
}

// ---------- рейтинг ----------
const ELO_MODES: [RankedMode, string][] = [['duel', 'Дуэль 1×1'], ['allies', 'Союзники 2×2'], ['defuse', 'Соревновательный']];

const STATUS = { used: 'Этот код уже использован', unknown: 'Код не найден', empty: 'Введите код' };

const options = (list: [string, string][]): string =>
  `<option value="">нет</option>` + list.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function initDevMenu(eco: Economy): void {
  const style = document.createElement('style');
  style.textContent = CSS + GAME_CSS;
  document.head.appendChild(style);
  initDecorations();
  initCheats();

  const modal = document.createElement('div');
  modal.id = 'dev-modal';
  modal.className = 'modal';
  modal.hidden = true;
  document.body.appendChild(modal);

  /** живёт только до перезагрузки страницы */
  let unlocked = false;

  const el = <T extends HTMLElement = HTMLInputElement>(id: string) => modal.querySelector(`#${id}`) as T;
  const value = (id: string): string => el(id).value.trim();
  const amount = (id: string): number => Math.min(1_000_000, Math.max(0, Math.floor(Number(value(id)) || 0)));
  const say = (text: string) => (el<HTMLElement>('dev-msg').textContent = text);

  function showLogin(): void {
    modal.innerHTML =
      `<div class="box"><h2>Разработчик</h2>` +
      `<input id="dev-key" type="password" placeholder="Ключ" autocomplete="off" autocapitalize="characters">` +
      `<p id="dev-msg"></p><button data-do="login">Войти</button><button data-do="close">Закрыть</button></div>`;
  }

  const eloText = (mode: RankedMode): string => {
    const { elo, level } = eco.rank(mode);
    return `Сейчас: ${elo} ELO, FACEIT ${level} lvl`;
  };

  /** delta === null — сброс до первого уровня */
  function changeElo(delta: number | null): void {
    const mode = value('dev-elo-mode') as RankedMode;
    eco.setElo(mode, delta === null ? ELO_MIN : eco.rank(mode).elo + delta);
    el<HTMLElement>('dev-elo').textContent = eloText(mode);
  }

  /** переключатели читов и рейтинг: доступны без ключа */
  function cheatPanel(): string {
    const current = eco.data.rankedMode;
    return `<h2>Чит-меню (Тест)</h2>` +
      (Object.keys(CHEAT_NAMES) as Cheat[])
        .map((name) => `<button data-do="cheat" data-name="${name}">${cheatLabel(name)}</button>`).join('') +
      `<h3>Рейтинг</h3>` +
      `<label for="dev-elo-mode">Режим<select id="dev-elo-mode">${ELO_MODES.map(([id, text]) =>
        `<option value="${id}"${id === current ? ' selected' : ''}>${text}</option>`).join('')}</select></label>` +
      `<p id="dev-elo">${eloText(current)}</p>` +
      `<button data-do="elo" data-delta="-50">-50 ELO</button>` +
      `<button data-do="elo" data-delta="-200">-200 ELO</button>` +
      `<button data-do="elo">Сбросить до 1 lvl (${ELO_MIN} ELO)</button>` +
      `<button data-do="elo" data-delta="100">+100 ELO</button>`;
  }

  /** окно по кнопке DEV; промокоды и выдача предметов остаются под ключом */
  function showCheats(): void {
    modal.innerHTML =
      `<div class="box">${cheatPanel()}` +
      `<button data-do="promo">Промокоды (нужен ключ)</button>` +
      `<button data-do="close">Закрыть</button></div>`;
    modal.hidden = false;
  }
  window.addEventListener('open-dev', showCheats);

  function showEditor(): void {
    const codes = Object.entries(localCodes());
    const field = (id: string, label: string, control: string) => `<label for="${id}">${label}${control}</label>`;
    const number = (id: string) => `<input id="${id}" type="number" inputmode="numeric" min="0" placeholder="0">`;
    const select = (id: string, list: [string, string][]) => `<select id="${id}">${options(list)}</select>`;
    modal.innerHTML =
      `<div class="box">${cheatPanel()}` +
      `<h2>Новый промокод</h2>` +
      field('dev-name', 'Название', `<input id="dev-name" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="mycode">`) +
      field('dev-gold', 'Gold', number('dev-gold')) +
      field('dev-silver', 'Silver', number('dev-silver')) +
      field('dev-case', 'Кейс', select('dev-case', CASES.map((c) => [c.id, c.name]))) +
      field('dev-skin', 'Скин', select('dev-skin', SKINS.filter((s) => !s.charmId).map((s) => [s.id, `${skinTitle(s)} (${s.rarity})`]))) +
      field('dev-charm', 'Брелок', select('dev-charm', Object.values(CHARMS).map((c) => [c.id, c.name]))) +
      field('dev-rarity', 'Фрагменты', select('dev-rarity', RARITIES.map((r) => [r, r]))) +
      field('dev-count', 'Сколько фрагм.', number('dev-count')) +
      `<button data-do="create">Создать</button>` +
      `<button data-do="share">Код для друга (SV2)</button><p id="dev-msg"></p>` +
      `<textarea id="dev-out" readonly placeholder="Здесь появится промокод"></textarea>` +
      `<button data-do="copy">Скопировать код</button>` +
      `<h3>Выдать StatTrak</h3>` +
      field('dev-st', 'Скин', select('dev-st', SKINS.filter(canStatTrak)
        .map((s) => [s.id, `${skinTitle(s)} (${s.rarity})`]))) +
      `<button data-do="give-st">Выдать ST-версию</button><p id="dev-st-msg"></p>` +
      `<h3>Мои коды на этом устройстве</h3>` +
      (codes.length
        ? codes.map(([name, r]) => `<div class="dev-row"><span><b>${escape(name)}</b><br><small>${escape(rewardLabel(r))}</small></span>` +
          `<button data-do="delete" data-name="${escape(name)}">Удалить</button></div>`).join('')
        : '<p>Пока нет</p>') +
      `<h3>Проверить код</h3><input id="dev-try" autocomplete="off" placeholder="Код">` +
      `<button data-do="try">Активировать</button><p id="dev-try-msg"></p>` +
      `<button data-do="close">Закрыть</button></div>`;
  }

  async function login(): Promise<void> {
    if (!crypto.subtle) return void say('Нужен HTTPS (GitHub Pages) или localhost');
    say('Проверка...');
    try {
      await unlock(value('dev-key'));
      unlocked = true;
      showEditor();
    } catch {
      say('Неверный ключ');
    }
  }

  function formReward(): Reward {
    const reward: Reward = {};
    if (amount('dev-gold')) reward.gold = amount('dev-gold');
    if (amount('dev-silver')) reward.silver = amount('dev-silver');
    if (value('dev-case')) reward.caseId = value('dev-case');
    if (value('dev-skin')) reward.skinId = value('dev-skin');
    if (value('dev-charm')) reward.charmId = value('dev-charm') as CharmId;
    if (value('dev-rarity') && amount('dev-count')) reward.fragments = { [value('dev-rarity')]: amount('dev-count') };
    return reward;
  }

  /** короткий код, который работает на чужом телефоне */
  function share(): void {
    const reward = formReward();
    if (!unlocked) return showLogin();
    const code = makeShareCode(reward);
    if (!code) return void say('Для SV2 выберите ровно одну награду (название не нужно)');
    // в коде сумма может округлиться вниз, поэтому показываем то, что получит друг
    el('dev-out').value = code;
    const sent = eco.previewCode(code);
    say(`${code} = ${sent ? rewardLabel(sent) : rewardLabel(reward)}`);
  }

  function create(): void {
    const name = value('dev-name');
    if (!/^[A-Za-zА-Яа-яЁё0-9_-]{3,24}$/.test(name)) return void say('Название: 3–24 буквы или цифры без пробелов');
    const reward = formReward();
    if (!Object.keys(reward).length) return void say('Выберите, что давать за код');
    if (!unlocked) return showLogin();

    // убираем прежний код с тем же словом в другом регистре и сохраняем слово как введено
    saveCodes(Object.fromEntries(Object.entries(localCodes()).filter(([word]) => normalize(word) !== normalize(name))));
    saveCustomPromo(name, reward);
    showEditor();
    el('dev-out').value = name;
    say(`Готово: ${name} = ${rewardLabel(reward)}`);
  }

  async function copy(): Promise<void> {
    const out = el<HTMLTextAreaElement>('dev-out');
    if (!out.value) return void say('Сначала создайте код');
    try {
      await navigator.clipboard.writeText(out.value);
      say('Скопировано');
    } catch {
      out.select();
      say('Выделите и скопируйте вручную');
    }
  }

  async function tryCode(): Promise<void> {
    const result = await redeemCode(eco, value('dev-try'));
    el<HTMLElement>('dev-try-msg').textContent =
      result.status === 'ok' ? `Получено: ${rewardLabel(result.reward)}` : STATUS[result.status];
  }

  modal.addEventListener('change', (e) => {
    const target = e.target as HTMLSelectElement;
    if (target.id === 'dev-elo-mode') el<HTMLElement>('dev-elo').textContent = eloText(target.value as RankedMode);
  });

  modal.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-do]');
    if (!btn) return;
    switch (btn.dataset.do) {
      case 'login': void login(); break;
      case 'promo': if (unlocked) showEditor(); else showLogin(); break;
      case 'cheat': {
        const name = btn.dataset.name as Cheat;
        toggleCheat(name);
        btn.textContent = cheatLabel(name);
        break;
      }
      case 'elo': changeElo(btn.dataset.delta ? Number(btn.dataset.delta) : null); break;
      case 'create': create(); break;
      case 'share': share(); break;
      case 'give-st': {
        const id = value('dev-st');
        el<HTMLElement>('dev-st-msg').textContent = id && eco.grantStatTrak(id)
          ? `Выдано: ST ${skinTitle(getSkin(id)!)}` : 'Выберите скин';
        break;
      }
      case 'copy': void copy(); break;
      case 'try': void tryCode(); break;
      case 'delete': {
        const codes = localCodes();
        delete codes[btn.dataset.name!];
        saveCodes(codes);
        showEditor();
        break;
      }
      case 'close': modal.hidden = true; break;
    }
  });

  // 5 нажатий на аватар, между нажатиями не больше 0.8 секунды
  let taps = 0;
  let lastTap = 0;
  document.querySelector('.avatar')?.addEventListener('pointerup', () => {
    const now = Date.now();
    taps = now - lastTap < 800 ? taps + 1 : 1;
    lastTap = now;
    if (taps < 5) return;
    taps = 0;
    if (unlocked) showEditor();
    else showLogin();
    modal.hidden = false;
  });
}
