import * as THREE from 'three';
import { DEFAULT_AGENT, SKINS } from './economy';
import type { GameMap } from './map';
import { WEAPONS } from './types';
import type { Skin, Team, WeaponId } from './types';

export interface Actor {
  team: Team;
  pos: THREE.Vector3;
  hp: number;
  alive: boolean;
  weapon: WeaponId;
  kills: number;
  respawn: number;
}

export interface BotWorld {
  map: GameMap;
  actors(): Actor[];
  damage(attacker: Actor, victim: Actor, amount: number): void;
  goal(bot: Bot): THREE.Vector3 | null;
  tracer(from: THREE.Vector3, to: THREE.Vector3): void;
}

// ---------- фигура агента ----------
const materials = new Map<string, THREE.MeshLambertMaterial>();
const mat = (color: string) => {
  let m = materials.get(color);
  if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color })));
  return m;
};
const geometries = new Map<string, THREE.BoxGeometry>();
/** dy сдвигает геометрию, чтобы ноги качались от бедра */
const boxGeo = (w: number, h: number, d: number, dy = 0) => {
  const key = `${w},${h},${d},${dy}`;
  let g = geometries.get(key);
  if (!g) geometries.set(key, (g = new THREE.BoxGeometry(w, h, d).translate(0, dy, 0)));
  return g;
};
const domeGeo = new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);

export interface AgentRig {
  group: THREE.Group;
  legs: THREE.Object3D[];
  /** сюда кладётся оружие */
  hand: THREE.Group;
}

export function buildAgent(look: Skin, team?: Team, gloves?: [string, string]): AgentRig {
  const group = new THREE.Group();
  const [suit, gear] = look.colors;
  const skin = '#c98e62';
  const black = '#1c1d22';
  const [glove, gloveTrim] = gloves ?? [black, black];

  const part = (
    w: number, h: number, d: number, x: number, y: number, z: number,
    color: string, rx = 0, dy = 0,
  ) => {
    const mesh = new THREE.Mesh(boxGeo(w, h, d, dy), mat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    group.add(mesh);
    return mesh;
  };

  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const leg = part(0.19, 0.84, 0.22, side * 0.13, 0.92, 0, gear, 0, -0.42);
    const boot = new THREE.Mesh(boxGeo(0.21, 0.14, 0.32, -0.85), mat(black));
    boot.position.z = 0.04;
    leg.add(boot);
    legs.push(leg);
    part(0.15, 0.38, 0.17, side * 0.34, 1.28, 0.03, suit, -0.3);
    part(0.12, 0.12, 0.32, side * 0.28, 1.08, 0.18, suit);
    part(0.12, 0.11, 0.12, side * 0.2, 1.09, 0.36, glove);
    part(0.125, 0.03, 0.125, side * 0.2, 1.14, 0.36, gloveTrim);
  }

  part(0.5, 0.1, 0.29, 0, 0.93, 0, black);
  part(0.52, 0.56, 0.28, 0, 1.25, 0, suit);
  part(0.44, 0.38, 0.34, 0, 1.28, 0, gear); // бронежилет
  for (const x of [-0.13, 0, 0.13]) part(0.1, 0.13, 0.05, x, 1.14, 0.19, black);
  if (team) {
    const band = team === 'ally' ? '#2fd0c0' : '#ff6a20';
    part(0.17, 0.09, 0.19, -0.34, 1.36, 0.01, band, -0.3);
    part(0.45, 0.05, 0.35, 0, 1.45, 0, band);
  }

  const head: THREE.Mesh[] = [part(0.27, 0.28, 0.26, 0, 1.72, 0, look.head === 'balaclava' ? suit : skin)];
  const eyes = () => {
    head.push(part(0.2, 0.065, 0.02, 0, 1.75, 0.132, skin));
    head.push(part(0.18, 0.025, 0.02, 0, 1.755, 0.145, black));
  };
  if (look.head === 'helmet') {
    const dome = new THREE.Mesh(domeGeo, mat(gear));
    dome.position.y = 1.79;
    group.add(dome);
    head.push(dome, part(0.34, 0.05, 0.3, 0, 1.8, -0.01, gear));
    head.push(part(0.25, 0.07, 0.04, 0, 1.76, 0.14, suit)); // визор
  } else if (look.head === 'balaclava') {
    eyes();
  } else if (look.head === 'hood') {
    head.push(part(0.34, 0.1, 0.34, 0, 1.9, -0.01, suit));
    head.push(part(0.34, 0.34, 0.08, 0, 1.72, -0.15, suit));
    for (const x of [-0.16, 0.16]) head.push(part(0.05, 0.32, 0.28, x, 1.72, 0, suit));
    head.push(part(0.27, 0.12, 0.03, 0, 1.65, 0.132, black));
  } else {
    head.push(part(0.29, 0.13, 0.28, 0, 1.65, 0.005, '#c9c6bd'));
    head.push(part(0.3, 0.09, 0.29, 0, 1.85, 0, '#c9c6bd'));
    part(0.2, 0.16, 0.05, 0, 1.51, 0.17, '#c9c6bd');
    head.push(part(0.22, 0.04, 0.02, 0, 1.75, 0.14, black));
  }
  head.forEach((m) => (m.userData.head = true));

  const hand = new THREE.Group();
  hand.position.set(0.12, 1.13, 0.34);
  group.add(hand);
  return { group, legs, hand };
}

/** Упрощённое оружие в руках, ствол вдоль +Z */
export function buildProp(weapon: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const w = WEAPONS[weapon];
  const add = (x: number, y: number, z: number, color: string, py: number, pz: number) => {
    const mesh = new THREE.Mesh(boxGeo(x, y, z), mat(color));
    mesh.position.set(0, py, pz);
    g.add(mesh);
  };
  if (w.melee) {
    add(0.03, 0.06, 0.24, '#c9ced8', 0, 0.2);
    add(0.04, 0.05, 0.12, '#222222', 0, 0.02);
    return g;
  }
  const len = w.slot === 'sniper' ? 0.95 : w.slot === 'pistol' ? 0.26 : w.slot === 'smg' ? 0.42 : 0.68;
  add(0.08, 0.11, len, '#30333b', 0.02, len / 2 - 0.1);
  add(0.04, 0.04, len * 0.4, '#15161a', 0.04, len);
  add(0.06, 0.15, 0.08, '#15161a', -0.08, w.slot === 'pistol' ? -0.04 : 0.14);
  if (w.slot === 'sniper') add(0.06, 0.07, 0.28, '#15161a', 0.12, 0.18);
  return g;
}

// ---------- бот ----------
const eye = (a: Actor) => a.pos.clone().setY(a.pos.y + 1.5);
const AGENTS = [DEFAULT_AGENT, ...SKINS.filter((s) => s.kind === 'agent')];

export class Bot implements Actor {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  hp = 100;
  alive = true;
  weapon: WeaponId = 'akr';
  kills = 0;
  respawn = 0;
  target: Actor | null = null;

  private rig: AgentRig;
  private shownWeapon: WeaponId | null = null;
  private walk = 0;
  private path: THREE.Vector3[] = [];
  private lastGoal = new THREE.Vector3(999, 0, 999);
  private wander = new THREE.Vector3();
  private think = Math.random() * 0.2;
  private reaction = 0;
  private cooldown = 0;
  private shots = 0;
  private reloading = 0;
  private stuck = 0;
  private strafe = 1;

  constructor(public team: Team, public index: number, look?: Skin) {
    this.rig = buildAgent(look ?? AGENTS[(index + (team === 'enemy' ? 3 : 0)) % AGENTS.length], team);
    this.mesh = this.rig.group;
    this.pos = this.mesh.position;
    this.mesh.userData.bot = this;
    this.mesh.traverse((o) => (o.userData.bot = this));
  }

  private showWeapon(): void {
    if (this.shownWeapon === this.weapon) return;
    this.shownWeapon = this.weapon;
    this.rig.hand.clear();
    this.rig.hand.add(buildProp(this.weapon));
  }

  spawn(at: THREE.Vector3): void {
    this.pos.copy(at);
    this.hp = 100;
    this.alive = true;
    this.mesh.visible = true;
    this.target = null;
    this.path = [];
    this.lastGoal.set(999, 0, 999);
    this.wander.copy(at);
    this.shots = 0;
    this.reloading = 0;
    this.mesh.rotation.y = at.z > 0 ? Math.PI : 0;
    this.showWeapon();
  }

  private pickTarget(world: BotWorld): void {
    const from = eye(this);
    let best: Actor | null = null;
    let dist = 45;
    for (const a of world.actors()) {
      if (!a.alive || a.team === this.team) continue;
      const d = a.pos.distanceTo(this.pos);
      if (d < dist && world.map.lineOfSight(from, eye(a))) { best = a; dist = d; }
    }
    if (best && best !== this.target) this.reaction = 0.4 + Math.random() * 0.5;
    this.target = best;
  }

  private findCover(world: BotWorld, threat: Actor): THREE.Vector3 | null {
    const from = eye(threat);
    const safe = world.map.covers
      .filter((c) => c.distanceTo(this.pos) < 14 && !world.map.lineOfSight(from, c.clone().setY(0.9)))
      .sort((a, b) => a.distanceTo(this.pos) - b.distanceTo(this.pos));
    return safe[0] ?? null;
  }

  private moveTo(world: BotWorld, goal: THREE.Vector3, dt: number): void {
    if (this.lastGoal.distanceTo(goal) > 2 || !this.path.length) {
      this.lastGoal.copy(goal);
      this.path = world.map.findPath(this.pos, goal);
    }
    const next = this.path[0];
    if (!next) return;
    const dx = next.x - this.pos.x;
    const dz = next.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) { this.path.shift(); return; }
    const step = Math.min(d, 3.6 * dt);
    const bx = this.pos.x;
    const bz = this.pos.z;
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    world.map.collide(this.pos, 0.4);
    if (!this.target) this.mesh.rotation.y = Math.atan2(dx, dz);

    this.stuck = Math.hypot(this.pos.x - bx, this.pos.z - bz) < step * 0.3 ? this.stuck + dt : 0;
    if (this.stuck > 0.6) {
      this.pos.x += (-dz / d) * 0.5 * this.strafe;
      this.pos.z += (dx / d) * 0.5 * this.strafe;
      world.map.collide(this.pos, 0.4);
      this.strafe *= -1;
      this.path = [];
      this.stuck = 0;
    }
  }

  update(dt: number, world: BotWorld): void {
    if (!this.alive) return;
    this.showWeapon();
    const startX = this.pos.x;
    const startZ = this.pos.z;
    this.act(dt, world);
    const moving = Math.hypot(this.pos.x - startX, this.pos.z - startZ) > dt * 0.5;
    this.walk = moving ? this.walk + dt * 9 : 0;
    const swing = Math.sin(this.walk) * 0.55;
    this.rig.legs[0].rotation.x = swing;
    this.rig.legs[1].rotation.x = -swing;
  }

  private act(dt: number, world: BotWorld): void {
    this.cooldown -= dt;
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.2;
      this.pickTarget(world);
      if (Math.random() < 0.15) this.strafe *= -1;
    }
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) this.shots = 0;
    }

    const w = WEAPONS[this.weapon];
    const t = this.target && this.target.alive ? this.target : null;

    if (t) {
      const dx = t.pos.x - this.pos.x;
      const dz = t.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      this.mesh.rotation.y = Math.atan2(dx, dz);

      const cover = this.hp < 45 || this.reloading > 0 ? this.findCover(world, t) : null;
      if (cover) this.moveTo(world, cover, dt);
      else if (w.melee || d > w.range * 0.7) this.moveTo(world, t.pos, dt);
      else {
        this.pos.x += (-dz / d) * this.strafe * 1.2 * dt;
        this.pos.z += (dx / d) * this.strafe * 1.2 * dt;
        world.map.collide(this.pos, 0.4);
      }

      this.reaction -= dt;
      if (this.reaction <= 0 && this.cooldown <= 0 && this.reloading <= 0 && d <= w.range) {
        this.cooldown = Math.max(w.interval * 2.5, 0.25);
        const chance = w.melee ? 0.9 : THREE.MathUtils.clamp(0.75 - d * 0.013, 0.15, 0.7);
        const hit = Math.random() < chance;
        if (!w.melee) {
          const end = eye(t);
          if (!hit) end.x += (Math.random() - 0.5) * 2;
          world.tracer(eye(this).setY(this.pos.y + 1.2), end);
          if (++this.shots >= w.mag) this.reloading = w.reload;
        }
        if (hit) world.damage(this, t, Math.min(60, w.damage * w.pellets * 0.5));
      }
    } else {
      let goal = world.goal(this);
      if (!goal) {
        if (this.pos.distanceTo(this.wander) < 1.5) {
          const points = [...world.map.covers, ...world.map.spawns.ally, ...world.map.spawns.enemy];
          this.wander.copy(points[Math.floor(Math.random() * points.length)]);
        }
        goal = this.wander;
      }
      if (this.pos.distanceTo(goal) > 0.8) this.moveTo(world, goal, dt);
    }
  }
}
