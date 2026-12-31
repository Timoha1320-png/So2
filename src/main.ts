import * as THREE from 'three';
import { Bot } from './bots';
import type { Actor, BotWorld } from './bots';
import { Economy } from './economy';
import { buildMap } from './map';
import type { BombSite } from './map';
import { ARMS_ORDER, KILLS_PER_LEVEL, TDM_TARGET, WEAPONS } from './types';
import type { GameMode, Team, WeaponId } from './types';
import { UI } from './ui';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

const renderer = new THREE.WebGLRenderer({
  canvas: $('game') as HTMLCanvasElement,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8c895);
scene.fog = new THREE.Fog(0xe8c895, 40, 100);
const map = buildMap();
scene.add(map.group);

const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 200);
camera.rotation.order = 'YXZ';

// оружие рисуется вторым проходом и не проваливается в стены
const viewScene = new THREE.Scene();
const viewCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
viewScene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 2.4));
const viewModel = new THREE.Group();
viewScene.add(viewModel);

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  for (const c of [camera, viewCamera]) {
    c.aspect = window.innerWidth / window.innerHeight;
    c.updateProjectionMatrix();
  }
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
resize();

const eco = new Economy();
const ui = new UI(eco, startMatch);

// ---------- состояние ----------
const player: Actor = {
  team: 'ally', pos: new THREE.Vector3(), hp: 100, alive: true,
  weapon: 'akr', kills: 0, respawn: 0,
};
let bots: Bot[] = [];
let mode: GameMode = 'tdm';
let playing = false;
let time = 0;
const score: Record<Team, number> = { ally: 0, enemy: 0 };

let yaw = 0;
let pitch = 0;
let vy = 0;
let primary: WeaponId = 'akr';
let cooldown = 0;
let reloading = 0;
let recoil = 0;
let aiming = false;
const ammo = {} as Record<WeaponId, { ammo: number; reserve: number }>;

// Defuse
let attackers: Team = 'ally';
let round = 0;
let freeze = 0;
let roundOver = 0;
let money = 800;
let targetSite: BombSite = map.sites[0];
let planted: THREE.Vector3 | null = null;
let fuse = 0;
let worker: Actor | null = null;
let progress = 0;

const bomb = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.25, 0.35),
  new THREE.MeshBasicMaterial({ color: 0xff3322 }),
);
bomb.visible = false;
scene.add(bomb);

const tracers: { line: THREE.Line; life: number }[] = [];
const tracerMat = new THREE.LineBasicMaterial({ color: 0xfff2a8 });

function tracer(from: THREE.Vector3, to: THREE.Vector3): void {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), tracerMat);
  scene.add(line);
  tracers.push({ line, life: 0.06 });
}

// ---------- оружие в руке ----------
function skinMaterial(weapon: WeaponId): THREE.MeshLambertMaterial {
  const [a, b] = eco.equippedSkin(weapon)?.colors ?? ['#4a4f58', '#2b2f36'];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = a;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = b;
  g.lineWidth = 7;
  for (let x = -64; x < 64; x += 22) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 64, 64);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map });
}

function buildViewModel(): void {
  viewModel.children.forEach((o) => {
    const mesh = o as THREE.Mesh;
    const mat = mesh.material as THREE.MeshLambertMaterial;
    mesh.geometry.dispose();
    mat.map?.dispose();
    mat.dispose();
  });
  viewModel.clear();

  const id = player.weapon;
  const paint = skinMaterial(id);
  const dark = new THREE.MeshLambertMaterial({ color: 0x23252b });
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.clone());
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    viewModel.add(mesh);
  };

  part(0.09, 0.1, 0.16, 0, -0.09, 0.08, new THREE.MeshLambertMaterial({ color: 0xc98e62 })); // кисть
  part(0.1, 0.1, 0.35, 0.04, -0.15, 0.3, new THREE.MeshLambertMaterial({ color: 0x2a3453 }), -0.25);
  if (WEAPONS[id].melee) {
    part(0.04, 0.05, 0.16, 0, -0.02, 0.03, dark);
    part(0.015, 0.07, 0.22, 0, 0.01, -0.15, paint);
    part(0.015, 0.05, 0.12, 0, id === 'karambit' ? 0.07 : 0.01, -0.3, paint, id === 'karambit' ? 0.7 : 0);
  } else {
    const length = id === 'awm' ? 0.75 : id === 'deagle' ? 0.26 : 0.5;
    part(0.075, 0.1, length, 0, 0, -length / 2 + 0.1, paint);
    part(0.035, 0.035, length * 0.6, 0, 0.02, -length - 0.02, dark);
    part(0.05, 0.14, 0.07, 0, -0.1, id === 'deagle' ? 0.07 : -0.1, id === 'akr' ? paint : dark, id === 'akr' ? 0.35 : 0);
    if (id !== 'deagle') part(0.07, 0.09, 0.18, 0, -0.03, 0.18, paint);
    if (id === 'awm') part(0.05, 0.06, 0.24, 0, 0.09, -0.12, dark);
    if (id === 'm4') part(0.03, 0.05, 0.14, 0, 0.075, -0.08, dark);
  }
}

function setWeapon(id: WeaponId): void {
  player.weapon = id;
  reloading = 0;
  cooldown = 0.3;
  aiming = false;
  buildViewModel();
}

function refill(): void {
  for (const w of Object.values(WEAPONS)) ammo[w.id] = { ammo: w.mag, reserve: w.reserve };
}

// ---------- матч и раунды ----------
const actors = (): Actor[] => [player, ...bots];
const enemyOf = (t: Team): Team => (t === 'ally' ? 'enemy' : 'ally');

function spawnPoint(a: Actor): THREE.Vector3 {
  const side = mode === 'defuse' ? (a.team === attackers ? 'ally' : 'enemy') : a.team;
  const list = map.spawns[side];
  const i = a === player ? 2 : (a as Bot).index % list.length;
  return list[i];
}

function spawn(a: Actor): void {
  const at = spawnPoint(a);
  if (mode === 'arms') a.weapon = armsWeapon(a);
  if (a !== player) { (a as Bot).spawn(at); return; }
  player.pos.copy(at);
  player.hp = 100;
  player.alive = true;
  yaw = at.z > 0 ? 0 : Math.PI;
  pitch = 0;
  vy = 0;
  refill();
  setWeapon(player.weapon);
}

const armsWeapon = (a: Actor): WeaponId =>
  ARMS_ORDER[Math.min(ARMS_ORDER.length - 1, Math.floor(a.kills / KILLS_PER_LEVEL))];

function startMatch(m: GameMode): void {
  mode = m;
  bots.forEach((b) => scene.remove(b.mesh));
  bots = [];
  for (let i = 0; i < 9; i++) {
    const team: Team = i < 4 ? 'ally' : 'enemy';
    const bot = new Bot(team, i < 4 ? (i < 2 ? i : i + 1) : i - 4);
    bot.weapon = i % 3 === 0 ? 'm4' : 'akr';
    bots.push(bot);
    scene.add(bot.mesh);
  }
  score.ally = score.enemy = 0;
  player.kills = 0;
  primary = mode === 'defuse' ? 'deagle' : 'akr';
  player.weapon = primary;
  attackers = 'ally';
  round = 0;
  money = 800;
  time = 600;
  bomb.visible = false;
  planted = null;
  releaseAll();
  ui.showMatch();
  $('btn-buy').hidden = mode === 'arms';
  $('buy-menu').hidden = true;
  $('btn-use').hidden = true;
  playing = true;
  if (mode === 'defuse') startRound();
  else actors().forEach(spawn);
}

function startRound(): void {
  round++;
  if (round === 5) {
    attackers = 'enemy';
    money = 800;
    primary = 'deagle';
    player.alive = false;
  }
  if (!player.alive) primary = 'deagle';
  player.weapon = primary;
  freeze = 8;
  roundOver = 0;
  time = 100;
  planted = null;
  bomb.visible = false;
  worker = null;
  progress = 0;
  targetSite = map.sites[Math.floor(Math.random() * 2)];
  actors().forEach(spawn);
  $('btn-buy').hidden = false;
  ui.notice(attackers === 'ally' ? `Раунд ${round}: заложите бомбу` : `Раунд ${round}: защитите точки A и B`, 4000);
}

function endRound(winner: Team, reason: string): void {
  if (roundOver > 0) return;
  score[winner]++;
  money = Math.min(16000, money + (winner === 'ally' ? 3000 : 1900));
  roundOver = 4;
  ui.notice(`${reason}. ${winner === 'ally' ? 'Раунд за вами' : 'Раунд за противником'}`, 3800);
}

function finish(won: boolean): void {
  playing = false;
  releaseAll();
  eco.recordMatch(player.kills, won);
  ui.showResult(won ? 'Победа' : 'Поражение', `Счёт ${score.ally}:${score.enemy}, ваших убийств: ${player.kills}. Заберите награду в лобби.`);
}

function damage(attacker: Actor, victim: Actor, amount: number): void {
  if (!playing || !victim.alive || freeze > 0 || roundOver > 0) return;
  victim.hp -= amount;
  if (victim === player) ui.damageFlash();
  if (victim.hp > 0) return;

  victim.alive = false;
  victim.respawn = victim === player ? 0.8 : 1;
  if (victim !== player) (victim as Bot).mesh.visible = false;
  else { releaseAll(); ui.notice('Вы убиты'); }
  attacker.kills++;
  if (attacker === player) {
    money = Math.min(16000, money + 300);
    ui.notice('Противник уничтожен', 900);
  }

  if (mode === 'tdm') {
    score[attacker.team]++;
    if (score[attacker.team] >= TDM_TARGET) finish(attacker.team === 'ally');
  } else if (mode === 'arms') {
    if (attacker.kills >= ARMS_ORDER.length * KILLS_PER_LEVEL) { finish(attacker.team === 'ally'); return; }
    const next = armsWeapon(attacker);
    if (next !== attacker.weapon) {
      if (attacker === player) setWeapon(next);
      else attacker.weapon = next;
    }
  }
}

const world: BotWorld = {
  map,
  actors,
  damage,
  tracer,
  goal(bot) {
    if (mode !== 'defuse') return null;
    if (planted) return planted;
    const offset = new THREE.Vector3((bot.index - 2) * 0.9, 0, (bot.index % 2) * 1.4);
    const site = bot.team === attackers ? targetSite : map.sites[bot.index % 2];
    return offset.add(site.center);
  },
};

const near = (a: Actor, p: THREE.Vector3, r: number) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r;

function canUse(a: Actor): boolean {
  if (!a.alive || freeze > 0 || roundOver > 0) return false;
  if (planted) return a.team !== attackers && near(a, planted, 2);
  return a.team === attackers && map.sites.some((s) => near(a, s.center, s.radius));
}

function updateDefuse(dt: number): void {
  if (roundOver > 0) {
    roundOver -= dt;
    if (roundOver <= 0) {
      if (score.ally >= 5 || score.enemy >= 5) finish(score.ally > score.enemy);
      else startRound();
    }
    return;
  }
  if (freeze > 0) {
    freeze -= dt;
    if (freeze <= 0) {
      $('btn-buy').hidden = true;
      $('buy-menu').hidden = true;
      ui.notice('Вперёд!');
    }
    return;
  }

  const playerUses = [...roles.values()].includes('use');
  const active = (a: Actor) => canUse(a) && (a === player ? playerUses : !(a as Bot).target);
  if (!worker || !active(worker)) {
    worker = actors().find(active) ?? null;
    progress = 0;
  }
  if (worker) {
    progress += dt;
    const need = planted ? 5 : 3;
    if (worker === player) ui.notice(`${planted ? 'Разминирование' : 'Установка'} ${Math.min(100, Math.round((progress / need) * 100))}%`, 300);
    if (progress >= need) {
      if (planted) endRound(enemyOf(attackers), 'Бомба обезврежена');
      else {
        planted = worker.pos.clone();
        bomb.position.copy(planted).setY(planted.y + 0.13);
        bomb.visible = true;
        fuse = 35;
        ui.notice('Бомба установлена', 3000);
      }
      worker = null;
      progress = 0;
    }
  }

  const alive = (t: Team) => actors().some((a) => a.team === t && a.alive);
  if (planted) {
    fuse -= dt;
    time = fuse;
    if (fuse <= 0) endRound(attackers, 'Взрыв');
    else if (!alive(enemyOf(attackers))) endRound(attackers, 'Защита уничтожена');
  } else {
    time -= dt;
    if (!alive(attackers)) endRound(enemyOf(attackers), 'Атака уничтожена');
    else if (!alive(enemyOf(attackers))) endRound(attackers, 'Защита уничтожена');
    else if (time <= 0) endRound(enemyOf(attackers), 'Время вышло');
  }
}

// ---------- стрельба ----------
const raycaster = new THREE.Raycaster();

function reload(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (w.melee || reloading > 0 || a.ammo >= w.mag || a.reserve <= 0) return;
  reloading = w.reload;
  aiming = false;
}

function shoot(): void {
  const w = WEAPONS[player.weapon];
  const a = ammo[player.weapon];
  if (cooldown > 0 || reloading > 0 || freeze > 0) return;
  if (!w.melee) {
    if (a.ammo <= 0) { reload(); return; }
    a.ammo--;
  }
  cooldown = w.interval;

  const spread = w.spread * (aiming ? 0.3 : player.weapon === 'awm' ? 12 : 1);
  camera.updateMatrixWorld();
  raycaster.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * spread * 2), camera);
  raycaster.far = w.range;
  const targets = bots.filter((b) => b.alive && b.team !== player.team).map((b) => b.mesh);
  targets.forEach((m) => m.updateMatrixWorld(true));
  const hit = raycaster.intersectObjects([map.group, ...targets], true)[0];

  recoil = 1;
  pitch = Math.min(1.45, pitch + w.recoil);
  if (!w.melee) {
    const from = camera.localToWorld(new THREE.Vector3(0.2, -0.15, -0.8));
    tracer(from, hit ? hit.point : raycaster.ray.at(w.range, new THREE.Vector3()));
  }
  const bot = hit?.object.parent?.userData.bot as Bot | undefined;
  if (bot) damage(player, bot, w.damage * (hit.object.userData.head ? 2.5 : 1));
}

// ---------- мультитач ----------
const roles = new Map<number, string>();
const last = new Map<number, { x: number; y: number }>();
const move = { x: 0, y: 0 };
let firePressed = false;

function releaseAll(): void {
  roles.clear();
  last.clear();
  move.x = move.y = 0;
  firePressed = false;
  $('knob').style.transform = '';
}

function onButton(id: string): void {
  if (id === 'btn-fire' || id === 'btn-fire-left') firePressed = true;
  if (!player.alive) return;
  if (id === 'btn-jump' && freeze <= 0 && player.pos.y <= map.groundHeight(player.pos, 0.35) + 0.01) vy = 6.2;
  if (id === 'btn-reload') reload();
  if (id === 'btn-aim' && WEAPONS[player.weapon].zoomFov && reloading <= 0) aiming = !aiming;
}

const hud = $('hud');
hud.addEventListener('touchstart', (e) => {
  const el = e.target as HTMLElement;
  if (el.closest('#btn-exit, #btn-buy, #buy-menu')) return;
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) {
    const button = el.closest<HTMLElement>('.act');
    let role = '';
    if (el.id === 'weapon-name') {
      if (mode !== 'arms' && player.alive) setWeapon(WEAPONS[player.weapon].melee ? primary : eco.data.knife);
      continue;
    }
    if (button) {
      const id = button.id;
      role = id === 'btn-use' ? 'use' : id.startsWith('btn-fire') ? 'fire' : 'button';
      onButton(id);
    } else if (el.closest('#joy-zone')) role = 'joy';
    else if (el.id === 'look-zone') role = 'look';
    if (!role) continue;
    roles.set(t.identifier, role);
    last.set(t.identifier, { x: t.clientX, y: t.clientY });
  }
}, { passive: false });

hud.addEventListener('touchmove', (e) => {
  for (const t of Array.from(e.changedTouches)) {
    const role = roles.get(t.identifier);
    const p = last.get(t.identifier);
    if (!role || !p) continue;
    if (role === 'joy') {
      let x = (t.clientX - p.x) / 50;
      let y = (t.clientY - p.y) / 50;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      move.x = x;
      move.y = y;
      $('knob').style.transform = `translate(${x * 40}px, ${y * 40}px)`;
    } else if (role === 'look' || role === 'fire') {
      const k = 0.005 * (camera.fov / 75);
      yaw -= (t.clientX - p.x) * k;
      pitch = THREE.MathUtils.clamp(pitch - (t.clientY - p.y) * k, -1.45, 1.45);
      p.x = t.clientX;
      p.y = t.clientY;
    }
  }
}, { passive: false });

const touchEnd = (e: TouchEvent) => {
  for (const t of Array.from(e.changedTouches)) {
    if (roles.get(t.identifier) === 'joy') {
      move.x = move.y = 0;
      $('knob').style.transform = '';
    }
    roles.delete(t.identifier);
    last.delete(t.identifier);
  }
};
hud.addEventListener('touchend', touchEnd);
hud.addEventListener('touchcancel', touchEnd);

document.addEventListener('touchmove', (e) => {
  if (!(e.target as HTMLElement).closest('.scroll')) e.preventDefault();
}, { passive: false });
for (const type of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('visibilitychange', releaseAll);

const weaponLabel = $('weapon-name');
weaponLabel.style.pointerEvents = 'auto';
weaponLabel.style.padding = '0 10px';
weaponLabel.style.textDecoration = 'underline';

$('btn-buy').addEventListener('click', () => {
  if (!player.alive) return;
  const defuse = mode === 'defuse';
  ui.toggleBuyMenu(defuse ? money : 99999, (w) => {
    if (defuse) {
      if (freeze <= 0 || money < WEAPONS[w].buyPrice) return;
      money -= WEAPONS[w].buyPrice;
      ui.notice(`Куплено. Остаток $${money}`);
    }
    primary = w;
    ammo[w] = { ammo: WEAPONS[w].mag, reserve: WEAPONS[w].reserve };
    setWeapon(w);
  });
});

$('btn-exit').addEventListener('click', () => {
  playing = false;
  releaseAll();
  ui.showLobby();
});

// ---------- игровой цикл ----------
function updatePlayer(dt: number): void {
  if (!player.alive) return;
  const speed = freeze > 0 ? 0 : aiming ? 2.5 : WEAPONS[player.weapon].melee ? 5.6 : 4.6;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  player.pos.x += (move.x * cos + move.y * sin) * speed * dt;
  player.pos.z += (move.y * cos - move.x * sin) * speed * dt;
  map.collide(player.pos, 0.4);

  vy -= 18 * dt;
  player.pos.y += vy * dt;
  const ground = map.groundHeight(player.pos, 0.35);
  if (player.pos.y <= ground && vy <= 0) { player.pos.y = ground; vy = 0; }

  if (reloading > 0) {
    reloading -= dt;
    if (reloading <= 0) {
      const a = ammo[player.weapon];
      const n = Math.min(WEAPONS[player.weapon].mag - a.ammo, a.reserve);
      a.ammo += n;
      a.reserve -= n;
    }
  }
  const held = [...roles.values()].includes('fire');
  if (firePressed || (held && WEAPONS[player.weapon].auto)) shoot();
}

function update(dt: number): void {
  cooldown -= dt;
  if (mode === 'defuse') updateDefuse(dt);
  else {
    time -= dt;
    if (time <= 0) {
      if (mode === 'arms') {
        score.ally = Math.floor(Math.max(...actors().filter((a) => a.team === 'ally').map((a) => a.kills)) / KILLS_PER_LEVEL);
        score.enemy = Math.floor(Math.max(...actors().filter((a) => a.team === 'enemy').map((a) => a.kills)) / KILLS_PER_LEVEL);
      }
      finish(score.ally > score.enemy);
    }
    for (const a of actors()) {
      if (!a.alive && (a.respawn -= dt) <= 0) spawn(a);
    }
  }
  if (!playing) return;

  updatePlayer(dt);
  firePressed = false;
  if (freeze <= 0) for (const b of bots) b.update(dt, world);
  if (!playing) return;

  const usable = mode === 'defuse' && canUse(player);
  $('btn-use').hidden = !usable;
  $('btn-use').textContent = planted ? 'Разминировать' : 'Установить';
  $('btn-aim').classList.toggle('on', aiming);

  const level = (t: Team) =>
    1 + Math.floor(Math.max(...actors().filter((a) => a.team === t).map((a) => a.kills)) / KILLS_PER_LEVEL);
  ui.updateHud({
    hp: player.hp,
    ammo: ammo[player.weapon].ammo,
    reserve: ammo[player.weapon].reserve,
    weapon: player.weapon,
    scoreA: mode === 'arms' ? level('ally') : score.ally,
    scoreB: mode === 'arms' ? level('enemy') : score.enemy,
    time: freeze > 0 ? freeze : time,
  });
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (playing) update(dt);

  for (let i = tracers.length - 1; i >= 0; i--) {
    if ((tracers[i].life -= dt) > 0) continue;
    scene.remove(tracers[i].line);
    tracers[i].line.geometry.dispose();
    tracers.splice(i, 1);
  }

  const inMatch = !$('hud').hidden;
  const scoped = inMatch && aiming && player.weapon === 'awm';
  if (inMatch) {
    camera.position.copy(player.pos).setY(player.pos.y + (player.alive ? 1.6 : 0.4));
    camera.rotation.set(pitch, yaw, 0);
    const fov = aiming ? WEAPONS[player.weapon].zoomFov : 75;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else {
    const t = performance.now() * 0.00008;
    camera.position.set(Math.sin(t) * 26, 16, Math.cos(t) * 26);
    camera.lookAt(0, 0, 0);
  }
  $('scope').hidden = !scoped;

  recoil = Math.max(0, recoil - dt * 8);
  const dip = reloading > 0 ? Math.sin((1 - reloading / WEAPONS[player.weapon].reload) * Math.PI) : 0;
  const knife = WEAPONS[player.weapon].melee;
  viewModel.position.set(aiming ? 0.05 : 0.22, -0.18 - dip * 0.18, -0.45 + (knife ? -recoil * 0.2 : recoil * 0.07));
  viewModel.rotation.set((knife ? -recoil * 0.6 : recoil * 0.12) - dip * 0.7, knife ? recoil * 0.6 : 0, dip * 0.5);

  renderer.clear();
  renderer.render(scene, camera);
  if (inMatch && player.alive && !scoped) {
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
  }
});
