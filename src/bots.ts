import * as THREE from 'three';
import type { GameMap } from './map';
import { WEAPONS } from './types';
import type { Team, WeaponId } from './types';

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

const bodyGeo = new THREE.BoxGeometry(0.7, 1.35, 0.45);
const headGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
const gunGeo = new THREE.BoxGeometry(0.1, 0.12, 0.75);
const skinMat = new THREE.MeshLambertMaterial({ color: 0xd9a577 });
const gunMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
const teamMat: Record<Team, THREE.Material> = {
  ally: new THREE.MeshLambertMaterial({ color: 0x1f9c90 }),
  enemy: new THREE.MeshLambertMaterial({ color: 0xd9571e }),
};

const eye = (a: Actor) => a.pos.clone().setY(a.pos.y + 1.5);

export class Bot implements Actor {
  mesh = new THREE.Group();
  pos = this.mesh.position;
  hp = 100;
  alive = true;
  weapon: WeaponId = 'akr';
  kills = 0;
  respawn = 0;
  target: Actor | null = null;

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

  constructor(public team: Team, public index: number) {
    const body = new THREE.Mesh(bodyGeo, teamMat[team]);
    body.position.y = 0.68;
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.55;
    head.userData.head = true;
    const gun = new THREE.Mesh(gunGeo, gunMat);
    gun.position.set(0.3, 1.1, 0.4);
    this.mesh.add(body, head, gun);
    this.mesh.userData.bot = this;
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

    // застрял у угла: шаг в сторону и новый путь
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
      else if (w.melee) this.moveTo(world, t.pos, dt);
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
        if (hit) world.damage(this, t, Math.min(60, w.damage * 0.5));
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
