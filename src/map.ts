import * as THREE from 'three';

export interface BombSite { id: 'A' | 'B'; center: THREE.Vector3; radius: number; }

export interface GameMap {
  group: THREE.Group;
  colliders: THREE.Box3[];
  spawns: { ally: THREE.Vector3[]; enemy: THREE.Vector3[] };
  sites: BombSite[];
  covers: THREE.Vector3[];
  collide(pos: THREE.Vector3, radius: number): void;
  groundHeight(pos: THREE.Vector3, radius: number): number;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[];
}

const HALF = 30;

/** Рисуем в координатах 128×128, реальный размер зависит от детализации */
function texture(size: number, base: string, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.scale(size / 128, size / 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < size * 8; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(80,50,20,.12)' : 'rgba(255,240,200,.14)';
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function boxGeometry(w: number, h: number, d: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = faces[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
  }
  return geo;
}

export function buildMap(textureSize = 128): GameMap {
  const group = new THREE.Group();
  const colliders: THREE.Box3[] = [];
  const covers: THREE.Vector3[] = [];
  const flat = (color: number) => new THREE.MeshLambertMaterial({ color });

  const brick = new THREE.MeshLambertMaterial({
    map: texture(textureSize, '#cfa76d', (g) => {
      g.strokeStyle = 'rgba(90,60,30,.55)';
      g.lineWidth = 3;
      for (let y = 0; y < 4; y++) {
        g.strokeRect(-2, y * 32, 132, 32);
        for (let x = y % 2 ? 32 : 0; x < 128; x += 64) g.strokeRect(x, y * 32, 1, 32);
      }
    }),
  });
  const crate = new THREE.MeshLambertMaterial({
    map: texture(textureSize, '#9a6b3d', (g) => {
      g.strokeStyle = '#5d3d20';
      g.lineWidth = 10;
      g.strokeRect(5, 5, 118, 118);
      g.beginPath();
      g.moveTo(10, 10);
      g.lineTo(118, 118);
      g.stroke();
    }),
  });
  const sand = texture(textureSize, '#d8bd8a', () => {});
  sand.repeat.set(16, 16);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2, HALF * 2),
    new THREE.MeshLambertMaterial({ map: sand }),
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const block = (x: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
    const mesh = add(boxGeometry(w, h, d, mat === crate ? Math.max(w, h) : 3), mat, x, h / 2, z);
    colliders.push(new THREE.Box3().setFromObject(mesh));
  };

  // стены
  block(0, -HALF - 0.5, HALF * 2 + 2, 6, 1, brick);
  block(0, HALF + 0.5, HALF * 2 + 2, 6, 1, brick);
  block(-HALF - 0.5, 0, 1, 6, HALF * 2, brick);
  block(HALF + 0.5, 0, 1, 6, HALF * 2, brick);
  for (const x of [-9, 9]) {
    block(x, -9, 1.5, 4, 10, brick);
    block(x, 12, 1.5, 4, 12, brick);
    add(boxGeometry(1.7, 0.8, 10, 3), brick, x, 3.8, 1); // арка над проходом
  }

  // ящики: x, z, размер
  const crates: [number, number, number][] = [
    [-23, -18, 2.4], [-15, -20, 1.2], [23, -18, 2.4], [15, -20, 1.2],
    [-15, 12, 2.4], [23, 8, 1.6], [-24, 2, 1.2], [15, -5, 1.6],
    [-4, 6, 1.2], [4, -5, 2.4], [4, -21, 1.6], [-4, 18, 2.4],
  ];
  for (const [x, z, s] of crates) {
    block(x, z, s, s === 2.4 ? 2.2 : 1.2, s, crate);
    covers.push(new THREE.Vector3(x, 0, z - s / 2 - 0.7), new THREE.Vector3(x, 0, z + s / 2 + 0.7));
  }

  // бочки
  const barrelGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.2, 12);
  const red = flat(0x9c3d2a);
  const teal = flat(0x1f7a70);
  [[-27, -4], [27, 14], [-12, 22], [12, -23], [-5, -14]].forEach(([x, z], i) => {
    const mesh = add(barrelGeo, i % 2 ? red : teal, x, 0.6, z);
    colliders.push(new THREE.Box3().setFromObject(mesh));
  });

  // пальмы по углам
  const trunk = new THREE.CylinderGeometry(0.22, 0.34, 6, 8);
  const leaf = new THREE.ConeGeometry(0.45, 3, 4);
  const wood = flat(0x7a5a34);
  const green = flat(0x4f8a3a);
  for (const x of [-27, 27]) {
    for (const z of [-27, 27]) {
      add(trunk, wood, x, 3, z);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const blade = add(leaf, green, x + Math.cos(a) * 1.3, 5.9, z + Math.sin(a) * 1.3);
        blade.rotation.set(Math.sin(a) * 1.8, 0, -Math.cos(a) * 1.8);
      }
    }
  }

  // тканевые навесы
  const cloth = [flat(0xb9482f), flat(0x2a6f97)];
  [[-29, 10], [29, -6]].forEach(([x, z], i) => {
    add(new THREE.BoxGeometry(2.6, 0.12, 5), cloth[i], x, 3.2, z).rotation.z = i ? 0.25 : -0.25;
  });

  const sites: BombSite[] = [
    { id: 'A', center: new THREE.Vector3(-19, 0, -16), radius: 4 },
    { id: 'B', center: new THREE.Vector3(19, 0, -16), radius: 4 },
  ];
  for (const site of sites) {
    const mark = texture(textureSize, '#b9482f', (g) => {
      g.fillStyle = '#f3ead8';
      g.font = 'bold 90px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(site.id, 64, 68);
    });
    const plane = add(
      new THREE.PlaneGeometry(site.radius * 1.6, site.radius * 1.6),
      new THREE.MeshBasicMaterial({ map: mark, transparent: true, opacity: 0.7 }),
      site.center.x, 0.02, site.center.z,
    );
    plane.rotation.x = -Math.PI / 2;
  }

  group.add(new THREE.HemisphereLight(0xfff1d6, 0x8a6a45, 1.8));
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.4);
  sun.position.set(20, 30, 10);
  group.add(sun);

  const spawnRow = (z: number) => [-8, -4, 0, 4, 8].map((x) => new THREE.Vector3(x, 0, z));

  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const blocked = (a: THREE.Vector3, b: THREE.Vector3, boxes: THREE.Box3[]): boolean => {
    const len = a.distanceTo(b);
    ray.origin.copy(a);
    ray.direction.subVectors(b, a).normalize();
    return boxes.some((box) => ray.intersectBox(box, hit) !== null && hit.distanceTo(a) < len);
  };

  const nodes: THREE.Vector3[] = [];
  for (const x of [-19, 0, 19]) {
    for (const z of [26, 12, 1, -9, -16, -26]) nodes.push(new THREE.Vector3(x, 0.5, z));
  }
  const wide = colliders.map((b) => b.clone().expandByVector(new THREE.Vector3(0.5, 0, 0.5)));
  const walkable = (a: THREE.Vector3, b: THREE.Vector3) =>
    !blocked(new THREE.Vector3(a.x, 0.5, a.z), new THREE.Vector3(b.x, 0.5, b.z), wide);
  const links = nodes.map((a, i) =>
    nodes.map((_, j) => j).filter((j) => j !== i && a.distanceTo(nodes[j]) < 28 && walkable(a, nodes[j])),
  );

  const nearest = (p: THREE.Vector3): number => {
    let best = 0;
    let score = Infinity;
    nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.z - p.z) + (walkable(p, n) ? 0 : 1000);
      if (d < score) { score = d; best = i; }
    });
    return best;
  };

  return {
    group,
    colliders,
    covers,
    sites,
    spawns: { ally: spawnRow(26), enemy: spawnRow(-26) },

    collide(pos, radius) {
      for (const b of colliders) {
        if (b.max.y <= pos.y + 0.35 || b.min.y >= pos.y + 1.7) continue;
        const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x);
        const cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const dist = Math.hypot(dx, dz);
        if (dist >= radius) continue;
        if (dist > 0.0001) {
          pos.x = cx + (dx / dist) * radius;
          pos.z = cz + (dz / dist) * radius;
        } else {
          const exits = [pos.x - b.min.x, b.max.x - pos.x, pos.z - b.min.z, b.max.z - pos.z];
          const side = exits.indexOf(Math.min(...exits));
          if (side === 0) pos.x = b.min.x - radius;
          else if (side === 1) pos.x = b.max.x + radius;
          else if (side === 2) pos.z = b.min.z - radius;
          else pos.z = b.max.z + radius;
        }
      }
    },

    groundHeight(pos, radius) {
      let h = 0;
      for (const b of colliders) {
        const inside = pos.x > b.min.x - radius && pos.x < b.max.x + radius &&
          pos.z > b.min.z - radius && pos.z < b.max.z + radius;
        if (inside && b.max.y <= pos.y + 0.35) h = Math.max(h, b.max.y);
      }
      return h;
    },

    lineOfSight: (a, b) => !blocked(a, b, colliders),

    findPath(from, to) {
      if (walkable(from, to)) return [to.clone()];
      const start = nearest(from);
      const goal = nearest(to);
      const prev = new Map<number, number>([[start, start]]);
      const queue = [start];
      while (queue.length) {
        const n = queue.shift()!;
        if (n === goal) break;
        for (const next of links[n]) {
          if (!prev.has(next)) { prev.set(next, n); queue.push(next); }
        }
      }
      const path = [to.clone()];
      if (!prev.has(goal)) return path;
      for (let n = goal; ; n = prev.get(n)!) {
        path.unshift(nodes[n].clone().setY(0));
        if (n === start) break;
      }
      return path;
    },
  };
}
