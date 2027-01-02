// Меню разработчика: 5 быстрых нажатий на аватар в лобби -> ключ -> создание промокодов.
// Сам ключ в коде не хранится: здесь только зашифрованная им подпись.
import * as THREE from 'three';
import { Bot, buildAgent } from './bots';
import type { Actor, AgentRig, BotWorld } from './bots';
import {
  CASES, DEFAULT_AGENTS, SKINS, canStatTrak, getSkin, makeShareCode, priceDeltaOf, rewardLabel, saveCustomPromo, skinTitle,
} from './economy';
import type { Economy } from './economy';
import type { GameMap } from './map';
import { CHARMS, ELO_MIN, GRENADES, RARITIES, STICKER_ART, WEAPONS } from './types';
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
#dev-modal .dev-big { width: 100%; padding: 14px; font-size: 17px; font-weight: 800; }
#dev-modal .dev-big.on { background: #1f7a36; }
#dev-modal textarea { height: 80px; font-size: 12px; word-break: break-all; }
#dev-modal .dev-row { width: 100%; display: flex; gap: 8px; justify-content: space-between; align-items: center; text-align: left; }
`;

/** оформление поверх интерфейса: без прямой покупки брелков, яркий StatTrak */
const GAME_CSS = `
[data-act="buy-charm"], #cases .shop-group:has([data-act="buy-charm"]) { display: none !important; }
.card:has(> small[style*="ff8a1f"]) { outline: 2px solid #ff8a1f; box-shadow: 0 0 14px #ff8a1faa; }
.price-delta { font-weight: 700; }
/* кнопка DEV из прежней версии ui.ts: обычным игрокам не показываем */
#btn-dev, [data-pause="dev"] { display: none !important; }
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

// ---------- режим тестера ----------
const TESTER = 'standvibe-tester';
/** этот ключ читает main.ts: оттуда работает аимбот в голову */
const MAIN_CHEATS = 'standvibe-dev-cheats-v2';

const TABS: [string, [string, string][]][] = [
  ['Бой', [['aimbot', 'Aimbot (в голову)'], ['silent', 'Silent Aim'], ['trigger', 'Triggerbot'], ['autofire', 'Auto Fire'],
    ['wallbang', 'Wallbang All'], ['oneshot', 'One-Shot Kill'], ['norecoil', 'No Recoil'], ['nospread', 'No Spread'],
    ['ammo', 'Infinite Ammo (с возрождения)'], ['rapid', 'Rapid Fire ×2.5'], ['explosive', 'Explosive Bullets']]],
  ['Визуал', [['box', 'Wallhack Box'], ['headdot', 'Head Dot'], ['tracers', 'Tracers'], ['skeleton', 'Skeleton ESP'],
    ['noflash', 'No Flash / No Smoke'], ['fov', 'FOV 110°'], ['third', 'Third Person'], ['rainbow', 'Rainbow Skin'], ['night', 'Night Mode']]],
  ['Движение', [['god', 'God Mode'], ['speed', 'Speedhack ×1.8'], ['jump', 'Super Jump ×1.8'], ['bhop', 'BunnyHop'],
    ['fly', 'Fly / Air Walk'], ['noclip', 'Noclip'], ['spin', 'Spinbot (от 3-го лица)'], ['lowgrav', 'Low Gravity']]],
  ['Мир', [['freeze', 'Freeze Bots'], ['bighead', 'Big Heads'], ['tiny', 'Tiny Enemies'], ['money', 'Всё в закупке бесплатно']]],
];

const state: { tester: boolean; on: Record<string, boolean> } = { tester: false, on: {} };
const active = (id: string): boolean => state.tester && state.on[id] === true;

function saveTester(): void {
  try {
    localStorage.setItem(TESTER, JSON.stringify(state));
    localStorage.setItem(MAIN_CHEATS, JSON.stringify({ aimbot: active('aimbot'), wallhack: false }));
  } catch {
    // приватный режим: настройки живут до перезагрузки
  }
}

function loadTester(): void {
  try {
    const saved = JSON.parse(localStorage.getItem(TESTER) ?? '{}');
    state.tester = saved?.tester === true;
    state.on = saved?.on && typeof saved.on === 'object' ? saved.on : {};
  } catch {
    // нет сохранения: всё выключено
  }
  saveTester();
}

const testerLabel = (): string => `Режим тестера (Показать кнопку «Меню» в бою): ${state.tester ? 'ВКЛ' : 'ВЫКЛ'}`;

/**
 * main.ts не отдаёт наружу своё состояние, поэтому подключаемся снаружи: к ботам (через них виден мир и игрок),
 * к коллизиям карты, к лучу выстрела, к характеристикам оружия и к кадру three.js.
 */
function initTester(eco: Economy): void {
  loadTester();
  const baseWeapons = Object.values(WEAPONS).map((w) => ({ ...w }));
  const baseGrenades = Object.values(GRENADES).map((g) => ({ ...g }));
  const probe = new THREE.Raycaster();
  let world: BotWorld | null = null;
  let map: GameMap | null = null;
  let player: Actor | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let mainScene: THREE.Scene | null = null;
  let foes: Bot[] = [];
  let shotRay: THREE.Raycaster | null = null;
  const look = new THREE.Euler(0, 0, 0, 'YXZ');
  const last = new THREE.Vector3();
  const moved = new THREE.Vector3();
  let lastY = 0;
  let holding = false;
  let heldAt = 0;
  let autoAim = false;
  let jumpHeld = false;
  let body: AgentRig | null = null;
  let bodySide = '';

  const inMatch = (): boolean => document.getElementById('hud')?.hidden === false;
  const paused = (): boolean => document.getElementById('pause-menu')?.hidden === false;
  const alive = (): Bot[] => foes.filter((b) => b.alive);
  const rigOf = (bot: Bot): AgentRig => (bot as unknown as { rig: AgentRig }).rig;

  function applyWeapons(): void {
    for (const base of baseWeapons) {
      const w = Object.assign(WEAPONS[base.id], base);
      if (active('money')) w.buyPrice = 0;
      if (w.melee && !active('oneshot')) continue;
      if (active('oneshot')) w.damage = 9999;
      if (active('norecoil')) w.recoil = 0;
      if (active('nospread')) w.spread = 0;
      if (active('rapid')) w.interval = base.interval / 2.5;
      if (active('rapid') || active('autofire') || active('trigger')) w.auto = true;
      if (active('ammo') && !w.melee) w.mag = w.reserve = 9999;
    }
    for (const base of baseGrenades) {
      const g = Object.assign(GRENADES[base.id], base);
      if (active('money')) g.buyPrice = 0;
    }
  }
  /** боты должны стрелять обычным оружием */
  function restoreWeapons(): void {
    for (const base of baseWeapons) Object.assign(WEAPONS[base.id], base);
  }

  // ---------- игрок: скорость, noclip, прыжки, полёт ----------
  function hookMap(real: GameMap): void {
    const collide = real.collide.bind(real);
    real.collide = (pos, radius) => {
      if (pos !== player?.pos) return collide(pos, radius);
      moved.set(pos.x - last.x, 0, pos.z - last.z);
      if (moved.length() > 2) moved.set(0, 0, 0); // возрождение или телепорт
      else if (active('speed')) {
        pos.x += moved.x * 0.8;
        pos.z += moved.z * 0.8;
        moved.multiplyScalar(1.8);
      }
      if (active('noclip')) {
        pos.x = THREE.MathUtils.clamp(pos.x, -75, 75);
        pos.z = THREE.MathUtils.clamp(pos.z, -75, 75);
      } else collide(pos, radius);
      last.x = pos.x;
      last.z = pos.z;
    };
    const ground = real.groundHeight.bind(real);
    real.groundHeight = (pos, radius) => {
      if (pos !== player?.pos) return ground(pos, radius);
      let delta = pos.y - lastY;
      if (Math.abs(delta) > 3) delta = 0;
      else if (active('fly')) {
        // высота меняется по взгляду: вперёд и вверх — летим выше
        const forward = -moved.x * Math.sin(look.y) - moved.z * Math.cos(look.y);
        pos.y = lastY = THREE.MathUtils.clamp(lastY + Math.sin(look.x) * forward * 1.5, 0, 25);
        moved.set(0, 0, 0);
        return pos.y;
      } else if (delta > 0) pos.y = lastY + delta * (active('jump') ? 1.8 : active('lowgrav') ? 1.4 : 1);
      else if (active('lowgrav')) pos.y = lastY + delta * 0.35;
      lastY = pos.y;
      return ground(pos, radius);
    };
  }

  const update = Bot.prototype.update;
  Bot.prototype.update = function (this: Bot, dt, botWorld) {
    if (!world) {
      world = botWorld;
      player = botWorld.actors()[0];
      // world.map — обёртка над настоящей картой, а игрок ходит по настоящей
      map = Object.getPrototypeOf(botWorld.map) as GameMap;
      last.copy(player.pos);
      lastY = player.pos.y;
      hookMap(map);
      const damage = botWorld.damage.bind(botWorld);
      botWorld.damage = (attacker, victim, amount) => {
        if (victim === player && active('god')) return;
        damage(attacker, victim, amount);
      };
    }
    if (active('freeze')) return;
    restoreWeapons();
    update.call(this, dt, botWorld);
    applyWeapons();
  };

  // ---------- выстрел ----------
  const headOf = (bot: Bot): THREE.Vector3 => {
    const box = new THREE.Box3();
    bot.mesh.updateMatrixWorld(true);
    bot.mesh.traverse((o) => { if (o.userData.head) box.expandByObject(o); });
    return box.isEmpty() ? bot.pos.clone().setY(bot.pos.y + 1.5) : box.getCenter(new THREE.Vector3());
  };
  /** видимый враг, ближайший к центру экрана, внутри конуса (радианы) */
  function inCone(from: THREE.Vector3, dir: THREE.Vector3, cone: number): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let angle = cone;
    for (const bot of alive()) {
      const head = headOf(bot);
      const a = dir.angleTo(head.clone().sub(from));
      if (a < angle && map?.lineOfSight(from, head)) { angle = a; best = head; }
    }
    return best;
  }

  const setFromCamera = THREE.Raycaster.prototype.setFromCamera;
  THREE.Raycaster.prototype.setFromCamera = function (this: THREE.Raycaster, coords, cam) {
    setFromCamera.call(this, coords, cam);
    if (cam !== camera || !state.tester || !inMatch()) return;
    shotRay = this;
    const cone = autoAim ? 1 : active('silent') ? 0.3 : 0;
    const target = cone ? inCone(this.ray.origin, this.ray.direction, cone) : null;
    if (target) this.ray.direction.copy(target).sub(this.ray.origin).normalize();
  };

  const intersect = THREE.Raycaster.prototype.intersectObjects;
  THREE.Raycaster.prototype.intersectObjects = function <T extends THREE.Object3D>(
    this: THREE.Raycaster, objects: THREE.Object3D[], recursive?: boolean, into?: THREE.Intersection<T>[],
  ): THREE.Intersection<T>[] {
    if (this !== shotRay) return intersect.call(this, objects, recursive, into) as THREE.Intersection<T>[];
    shotRay = null;
    const list = active('wallbang') ? objects.filter((o) => o.userData.bot) : objects;
    const hits = intersect.call(this, list, recursive, into) as THREE.Intersection<T>[];
    if (active('explosive') && hits[0]) {
      const at = hits[0].point.clone();
      const direct = hits[0].object.userData.bot;
      // после выстрела, чтобы не менять ботов посреди расчёта попадания
      setTimeout(() => {
        for (const bot of alive()) {
          const d = bot.pos.clone().setY(bot.pos.y + 1).distanceTo(at);
          if (bot !== direct && d < 3 && world && player) world.damage(player, bot, 80 * (1 - d / 3));
        }
      }, 0);
    }
    return hits;
  };

  /** нажатие боевой кнопки так же, как пальцем: main.ts читает только changedTouches */
  function press(id: string, type: 'touchstart' | 'touchend'): void {
    const event = new Event(type, { bubbles: true, cancelable: true });
    // у огня и прыжка разные «пальцы», чтобы отпускание одного не отпускало другой
    Object.defineProperty(event, 'changedTouches', { value: [{ identifier: id === 'btn-fire' ? -701 : -702, clientX: 0, clientY: 0 }] });
    document.getElementById(id)?.dispatchEvent(event);
  }
  const jumpButton = (e: Event, down: boolean): void => {
    if (e.isTrusted && (e.target as HTMLElement).closest?.('#btn-jump')) jumpHeld = down;
  };
  document.addEventListener('touchstart', (e) => jumpButton(e, true), true);
  document.addEventListener('touchend', (e) => jumpButton(e, false), true);
  document.addEventListener('touchcancel', (e) => jumpButton(e, false), true);

  function autoActions(cam: THREE.PerspectiveCamera): void {
    const dir = cam.getWorldDirection(new THREE.Vector3());
    let want = false;
    autoAim = false;
    if (player?.alive && !paused()) {
      const range = WEAPONS[player.weapon].range;
      if (active('autofire')) {
        const target = inCone(cam.position, dir, 0.9);
        want = autoAim = !!target && target.distanceTo(cam.position) < range;
      }
      if (!want && active('trigger')) {
        probe.set(cam.position, dir);
        probe.far = range;
        const hit = intersect.call(probe, alive().map((b) => b.mesh), true)[0];
        want = !!hit && !!map?.lineOfSight(cam.position, hit.point);
      }
      if (active('bhop') && jumpHeld && map && player.pos.y <= map.groundHeight(player.pos, 0.35) + 0.01) {
        press('btn-jump', 'touchstart');
        press('btn-jump', 'touchend');
      }
    }
    const now = performance.now();
    if (want && !holding) {
      holding = true;
      heldAt = now;
      press('btn-fire', 'touchstart');
    } else if (holding && (!want || now - heldAt > 150)) {
      holding = false;
      press('btn-fire', 'touchend');
    }
  }

  // ---------- визуал ----------
  const canvas = document.createElement('canvas');
  canvas.id = 'tm-esp';
  document.getElementById('hud')?.appendChild(canvas);

  function drawEsp(cam: THREE.PerspectiveCamera): void {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, width, height);
    if (!active('box') && !active('headdot') && !active('tracers') && !active('skeleton')) return;
    const project = (world3: THREE.Vector3): [number, number] | null => {
      const p = world3.clone().applyMatrix4(cam.matrixWorldInverse);
      if (p.z > -0.1) return null;
      p.applyMatrix4(cam.projectionMatrix);
      return [(p.x + 1) * 0.5 * width, (1 - p.y) * 0.5 * height];
    };
    const line = (a: [number, number] | null, b: [number, number] | null): void => {
      if (!a || !b) return;
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
    };
    g.font = '700 10px sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 1.5;
    for (const bot of alive()) {
      const feet = project(bot.pos);
      const top = project(bot.pos.clone().setY(bot.pos.y + 1.85 * bot.mesh.scale.y));
      if (active('tracers')) {
        g.strokeStyle = '#ff3b30';
        line([width / 2, height], feet);
      }
      if (active('box') && feet && top) {
        const h = feet[1] - top[1];
        const left = top[0] - h * 0.23;
        g.strokeStyle = '#ff2020';
        g.strokeRect(left, top[1], h * 0.46, h);
        g.fillStyle = '#3dff6a';
        g.fillRect(left - 5, feet[1], 3, -h * THREE.MathUtils.clamp(bot.hp / 100, 0, 1));
        g.fillStyle = '#fff';
        g.fillText(`${bot.name} ${Math.ceil(bot.hp)} HP · ${Math.round(bot.pos.distanceTo(cam.position))} м`, top[0], top[1] - 3);
      }
      if (active('headdot')) {
        const head = project(headOf(bot));
        if (head) {
          g.fillStyle = '#ff0000';
          g.beginPath();
          g.arc(head[0], head[1], 3.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (active('skeleton')) {
        bot.mesh.updateMatrixWorld(true);
        const at = (x: number, y: number, z: number) => project(bot.mesh.localToWorld(new THREE.Vector3(x, y, z)));
        const swing = Math.sin(rigOf(bot).legs[0].rotation.x) * 0.85;
        g.strokeStyle = '#fff';
        line(at(0, 1.7, 0), at(0, 0.9, 0));
        line(at(-0.33, 1.4, 0), at(0.33, 1.4, 0));
        for (const side of [-1, 1]) {
          line(at(side * 0.33, 1.4, 0), at(side * 0.3, 1.08, 0.1));
          line(at(side * 0.3, 1.08, 0.1), at(side * 0.2, 1.09, 0.36));
          line(at(0, 0.9, 0), at(side * 0.13, 0.05, side * swing));
        }
      }
    }
  }

  const tinted = new Map<THREE.MeshLambertMaterial, THREE.Color>();
  function viewModel(scene: THREE.Scene): void {
    const third = active('third') && !!player?.alive;
    for (const child of scene.children) if ((child as THREE.Group).isGroup) child.visible = !third;
    if (active('rainbow')) {
      const color = new THREE.Color().setHSL((performance.now() / 2000) % 1, 0.9, 0.6);
      scene.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
        if (!material?.color || (material as THREE.Material).blending === THREE.AdditiveBlending) return;
        if (!tinted.has(material)) tinted.set(material, material.color.clone());
        material.color.copy(color);
      });
    } else if (tinted.size) {
      tinted.forEach((color, material) => material.color.copy(color));
      tinted.clear();
    }
  }

  function thirdPerson(scene: THREE.Scene, cam: THREE.PerspectiveCamera): void {
    const on = active('third') && !!player?.alive;
    if (!on) {
      if (body) body.group.visible = false;
      return;
    }
    if (!body || bodySide !== eco.data.side || body.group.parent !== scene) {
      body?.group.removeFromParent();
      bodySide = eco.data.side;
      body = buildAgent(DEFAULT_AGENTS[eco.data.side], 'ally');
      body.group.traverse((o) => (o.raycast = () => {}));
      scene.add(body.group);
    }
    body.group.visible = true;
    body.group.position.copy(player!.pos);
    body.group.rotation.y = active('spin') ? performance.now() / 60 : look.y + Math.PI;
    body.group.updateMatrixWorld(true);
    // камера отъезжает назад, но не за стену
    const back = cam.getWorldDirection(new THREE.Vector3()).negate();
    probe.set(cam.position, back);
    probe.far = 3.2;
    const hit = map ? intersect.call(probe, [map.group], true)[0] : undefined;
    cam.position.addScaledVector(back, Math.max(0, (hit ? hit.distance : 3.2) - 0.25));
    cam.position.y += 0.25;
  }

  THREE.Scene.prototype.onBeforeRender = function (this: THREE.Scene, _renderer, _scene, cam) {
    const bots = this.children.map((o) => o.userData.bot as Bot | undefined).filter((b): b is Bot => !!b);
    if (!bots.length) {
      if (this !== mainScene && inMatch()) viewModel(this);
      return;
    }
    mainScene = this;
    camera = cam as THREE.PerspectiveCamera;
    foes = bots.filter((b) => b.team !== 'ally');
    const playing = inMatch();
    const on = (id: string): boolean => playing && active(id);
    applyWeapons();

    button.hidden = !(playing && state.tester);
    if (button.hidden) panel.hidden = true;
    canvas.hidden = !(playing && state.tester);
    document.body.classList.toggle('tm-night', on('night'));
    document.body.classList.toggle('tm-noflash', on('noflash'));
    if (on('noflash')) {
      this.traverse((o) => {
        const sprite = o as THREE.Sprite;
        if (sprite.isSprite && sprite.material.blending !== THREE.AdditiveBlending) sprite.visible = false;
      });
    }
    for (const bot of bots) {
      const enemy = bot.team !== 'ally';
      bot.mesh.scale.setScalar(enemy && on('tiny') ? 0.5 : 1);
      rigOf(bot).head.scale.setScalar(enemy && on('bighead') ? 2.5 : 1);
      bot.mesh.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
        if (!material?.emissive) return;
        // трогаем только то, что сами подсветили
        if (on('night')) {
          material.emissive.setHex(0x555555);
          material.userData.night = true;
        } else if (material.userData.night) {
          material.emissive.setHex(0);
          material.userData.night = false;
        }
      });
    }
    if (!playing || !state.tester) {
      if (holding) { holding = false; press('btn-fire', 'touchend'); }
      return;
    }

    look.setFromQuaternion(camera.quaternion, 'YXZ');
    if (player?.alive) {
      if (active('god')) player.hp = 100;
      // 75 — обычный обзор; при прицеливании main.ts ставит меньше, его не трогаем
      if (active('fov') && camera.fov === 75) {
        camera.fov = 110;
        camera.updateProjectionMatrix();
      }
    }
    autoActions(camera);
    thirdPerson(this, camera);
    camera.updateMatrixWorld();
    drawEsp(camera);
  };

  // ---------- мгновенные действия ----------
  const actions: Record<string, () => void> = {
    killall: () => {
      if (world && player) for (const bot of alive()) world.damage(player, bot, 99999);
    },
    teleport: () => {
      const bot = alive()[0];
      if (!bot || !player?.alive || !map) return;
      player.pos.set(bot.pos.x, bot.pos.y, bot.pos.z + 2);
      last.copy(player.pos);
      lastY = player.pos.y;
      map.collide(player.pos, 0.4);
    },
  };

  // ---------- кнопка «Меню» и окно ----------
  const button = document.createElement('button');
  button.id = 'tm-btn';
  button.textContent = 'Меню';
  button.hidden = true;
  const panel = document.createElement('div');
  panel.id = 'tm-panel';
  panel.className = 'scroll';
  panel.hidden = true;
  document.body.append(button, panel);

  let tab = 0;
  function render(): void {
    const scroll = panel.scrollTop;
    const actionRows = tab === 3
      ? `<button data-run="killall">Убить всех врагов</button><button data-run="teleport">Телепорт к врагу</button>` +
        `<button disabled>Мгновенный плент/дефуз: нужна правка main.ts</button>`
      : '';
    panel.innerHTML =
      `<nav>${TABS.map(([name], i) => `<button data-tab="${i}" class="${i === tab ? 'on' : ''}">${name}</button>`).join('')}</nav>` +
      TABS[tab][1].map(([id, name]) =>
        `<button data-id="${id}" class="${state.on[id] ? 'on' : ''}"><span>${name}</span><b>${state.on[id] ? 'ВКЛ' : 'ВЫКЛ'}</b></button>`).join('') +
      actionRows;
    panel.scrollTop = scroll;
  }
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) render();
  });
  panel.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!el) return;
    if (el.dataset.tab) {
      tab = Number(el.dataset.tab);
      panel.scrollTop = 0;
    } else if (el.dataset.run) actions[el.dataset.run]();
    else if (el.dataset.id) {
      state.on[el.dataset.id] = !state.on[el.dataset.id];
      saveTester();
      applyWeapons();
    }
    render();
  });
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
  initTester(eco);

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

  /** режим тестера и рейтинг: часть окна разработчика, то есть только после ключа */
  function cheatPanel(): string {
    const current = eco.data.rankedMode;
    return `<button class="dev-big${state.tester ? ' on' : ''}" data-do="tester">${testerLabel()}</button>` +
      `<h2>Управление MMR / FACEIT</h2>` +
      `<label for="dev-elo-mode">Режим<select id="dev-elo-mode">${ELO_MODES.map(([id, text]) =>
        `<option value="${id}"${id === current ? ' selected' : ''}>${text}</option>`).join('')}</select></label>` +
      `<p id="dev-elo">${eloText(current)}</p>` +
      `<button data-do="elo" data-delta="-200">-200 ELO</button>` +
      `<button data-do="elo" data-delta="-50">-50 ELO</button>` +
      `<button data-do="elo" data-delta="100">+100 ELO</button>` +
      `<button data-do="elo">Сброс на 1 lvl (${ELO_MIN} ELO)</button>`;
  }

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
      case 'tester':
        state.tester = !state.tester;
        saveTester();
        btn.textContent = testerLabel();
        btn.classList.toggle('on', state.tester);
        break;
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
