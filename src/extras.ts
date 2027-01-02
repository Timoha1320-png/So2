// Дополнения: шаги, MVP, достижения, серии убийств, графика.
import * as THREE from 'three';
import type { Actor } from './bots';
import type { Bot } from './bots';
import type { Economy } from './economy';

let eco: Economy;
let scene: THREE.Scene;
let cam: THREE.PerspectiveCamera | null = null;
let sky: THREE.Mesh;
let audio: AudioContext | null = null;
const fx: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
const holes: THREE.Mesh[] = [];
const steps = new Map<Bot, { x: number; z: number; run: number }>();
const deaths = new Map<Actor, number>();
let hits = 0, headHits = 0, headRow = 0, multi = 0, lastKill = 0, roundKills = 0;

/** листаем сами: так прокрутка не зависит от touch-action и чужих обработчиков свайпа */
function swipeScroll(box: HTMLElement): void {
  box.style.touchAction = 'none';
  let lastY = 0, moved = 0;
  box.addEventListener('touchstart', (e) => {
    lastY = e.touches[0].clientY;
    moved = 0;
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const y = e.touches[0].clientY;
    box.scrollTop += lastY - y;
    moved += Math.abs(lastY - y);
    lastY = y;
  }, { passive: false });
  // после свайпа кнопка под пальцем не должна нажаться
  box.addEventListener('click', (e) => {
    if (moved > 10) { e.stopPropagation(); e.preventDefault(); }
    moved = 0;
  }, true);
}

const el = (tag: string, css: string, parent: HTMLElement = document.body): HTMLElement => {
  const node = document.createElement(tag);
  node.style.cssText = css;
  if (css.startsWith(PANEL) && !css.includes('touch-action:none')) swipeScroll(node);
  parent.appendChild(node);
  return node;
};
const PANEL = 'position:fixed;inset:0;z-index:50;background:#100a24f2;color:#fff;overflow:auto;padding:20px;text-align:center';
const BTN = '<button style="display:block;width:100%;margin:6px 0;padding:12px"';

function banner(text: string, color = '#ffd21f'): void {
  const b = el('div', `position:fixed;top:22%;left:0;right:0;text-align:center;z-index:30;pointer-events:none;font:900 28px sans-serif;color:${color};text-shadow:0 2px 6px #000`);
  b.textContent = text;
  b.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.15 }, { opacity: 0 }], 1600).onfinish = () => b.remove();
}

/** награда выдаётся один раз на каждый id */
function achieve(id: string, name: string, silver: number): void {
  if (eco.redeemReward(`ACH:${id}`, { silver }).status === 'ok') banner(`🏆 ${name} +${silver} Silver`, '#3dff6a');
}
// ---------- звук шагов ----------
function step(volume: number, pan: number): void {
  if (!audio) return;
  const buffer = audio.createBuffer(1, audio.sampleRate * 0.09, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.frequency.value = 500;
  const gain = audio.createGain();
  gain.gain.value = volume;
  const side = audio.createStereoPanner();
  side.pan.value = pan;
  source.connect(filter).connect(gain).connect(side).connect(audio.destination);
  source.start();
}

export const extras = {
  init(economy: Economy, world: THREE.Scene): void {
    eco = economy;
    scene = world;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const g = canvas.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 280);
    grad.addColorStop(0, '#2f6fc4');
    grad.addColorStop(1, '#e8c895');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#ffffff22';
    for (let i = 0; i < 160; i++) {
      g.beginPath();
      g.ellipse((i % 20) * 52 + Math.random() * 50, 60 + Math.floor(i / 40) * 40 + Math.random() * 20, 20 + Math.random() * 35, 8 + Math.random() * 8, 0, 0, 7);
      g.fill();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -1;
    scene.add(sky);
    localStorage.removeItem('so2-difficulty'); // выбора больше нет: боты обычные
    document.addEventListener('pointerdown', () => { audio ??= new AudioContext(); void audio.resume(); });
  },

  start(): void {
    deaths.clear();
    steps.clear();
    hits = headHits = headRow = multi = roundKills = 0;
  },
  round(): void { roundKills = 0; },

  impact(point: THREE.Vector3, normal: THREE.Vector3): void {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 8), new THREE.MeshBasicMaterial({ color: 0x17120e, polygonOffset: true, polygonOffsetFactor: -2 }));
    hole.position.copy(point).addScaledVector(normal, 0.01);
    hole.lookAt(point.clone().add(normal));
    scene.add(hole);
    holes.push(hole);
    if (holes.length > 40) scene.remove(holes.shift()!);
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0xffc04d }));
      mesh.position.copy(point);
      scene.add(mesh);
      const vel = new THREE.Vector3().randomDirection().add(normal).multiplyScalar(2);
      fx.push({ mesh, vel, life: 0.25 });
    }
  },

  /** урон по врагу: всплывающая цифра */
  hit(pos: THREE.Vector3, amount: number, head: boolean): void {
    hits++;
    if (head) headHits++;
    if (!cam) return;
    const p = pos.clone().setY(pos.y + 1.9).project(cam);
    if (p.z > 1) return;
    const n = el('div', `position:fixed;z-index:14;pointer-events:none;left:${(p.x + 1) * 50}%;top:${(1 - p.y) * 50}%;font:800 ${head ? 22 : 16}px sans-serif;color:${head ? '#ff3b30' : '#fff'};text-shadow:0 1px 3px #000`);
    n.textContent = String(Math.round(amount));
    n.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-40px)' }], 700).onfinish = () => n.remove();
  },

  /** откуда стреляют по игроку */
  hurt(from: THREE.Vector3, at: THREE.Vector3, yaw: number): void {
    const angle = yaw - Math.atan2(at.x - from.x, at.z - from.z);
    const a = el('div', 'position:fixed;left:50%;top:50%;z-index:13;pointer-events:none;width:0;height:0');
    el('div', 'position:absolute;left:-30px;top:-90px;width:60px;height:10px;border-radius:50%;background:#ff2020', a);
    a.style.transform = `rotate(${angle}rad)`;
    a.animate([{ opacity: 1 }, { opacity: 0 }], 800).onfinish = () => a.remove();
  },

  kill(attacker: Actor, victim: Actor, player: Actor, head: boolean, wiped: boolean): void {
    deaths.set(victim, (deaths.get(victim) ?? 0) + 1);
    if (victim === player) { headRow = multi = 0; return; }
    if (attacker !== player) return;
    achieve('first', 'Первая кровь', 50);
    headRow = head ? headRow + 1 : 0;
    if (headRow >= 5) achieve('head5', '5 хедшотов подряд', 200);
    const now = performance.now();
    multi = now - lastKill < 4000 ? multi + 1 : 1;
    lastKill = now;
    roundKills++;
    if (wiped && roundKills >= 5) { banner('ACE!', '#ff3b30'); achieve('ace', 'Эйс', 300); }
    else if (multi > 1) banner(['DOUBLE KILL', 'TRIPLE KILL', 'MEGA KILL'][Math.min(multi, 4) - 2]);
  },

  defused(left: number): void { if (left < 5) achieve('defuse', 'В последний момент', 200); },

  end(won: boolean, rows: { actor: Actor; name: string }[]): void {
    const sorted = [...rows].sort((a, b) => b.actor.kills - a.actor.kills);
    const box = el('div', PANEL);
    box.innerHTML = `<h2>${won ? 'Победа' : 'Поражение'}</h2><p>Попаданий в голову: ${hits ? Math.round((headHits / hits) * 100) : 0}%</p>` +
      '<table style="width:100%"><tr><th>Игрок</th><th>У</th><th>С</th></tr></table>' + `${BTN}>Дальше</button>`;
    sorted.forEach(({ actor, name }, i) => {
      const row = box.querySelector('table')!.insertRow();
      for (const text of [(i ? '' : '⭐ MVP ') + name, String(actor.kills), String(deaths.get(actor) ?? 0)]) row.insertCell().textContent = text;
    });
    box.querySelector('button')!.onclick = () => box.remove();
  },

  frame(dt: number, camera: THREE.PerspectiveCamera, bots: Bot[], me: THREE.Vector3, yaw: number, inMatch: boolean): void {
    cam = camera;
    sky.position.copy(camera.position);
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.mesh.position.addScaledVector(f.vel, dt);
      f.vel.y -= 9 * dt;
      if ((f.life -= dt) <= 0) { scene.remove(f.mesh); fx.splice(i, 1); }
    }
    if (!inMatch) { while (holes.length) scene.remove(holes.pop()!); return; }
    for (const bot of bots) {
      const s = steps.get(bot) ?? { x: bot.pos.x, z: bot.pos.z, run: 0 };
      const moved = Math.hypot(bot.pos.x - s.x, bot.pos.z - s.z);
      if (bot.alive && moved < 1) s.run += moved;
      s.x = bot.pos.x;
      s.z = bot.pos.z;
      if (s.run > 1.8) {
        s.run = 0;
        const dx = bot.pos.x - me.x, dz = bot.pos.z - me.z, d = Math.hypot(dx, dz);
        if (d < 22) step(0.6 * (1 - d / 22), d ? (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d : 0);
      }
      steps.set(bot, s);
    }
  },
};
