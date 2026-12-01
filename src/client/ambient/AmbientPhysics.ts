/**
 * Física ambiental del escenario: viento con rachas, partículas con altura (caen, flotan, vagan, se posan),
 * hierba con muelles, huellas en la nieve, ondas en el río y escombros que rebotan.
 *
 * Es solo visual: lee la partida para que el entorno reaccione a las tropas, pero nunca la modifica.
 * Usa su propio azar, no el de la simulación, para no alterar el determinismo.
 */
import { Container, Graphics } from 'pixi.js';
import type { ArenaDef, GameEvent, World } from '../../sim';
import type { Projection } from '../maps/projection';
import type { Biome, EmitterDef } from './biomes';

/** Tamaño del píxel de juego en píxeles lógicos: todo se ajusta a esta rejilla. */
export const PX = 4;
const snap = (v: number): number => Math.round(v / PX) * PX;
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const MAX_PARTICLES = 650;
const GROUND_FRICTION = 6;

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  def: EmitterDef | null;
  /** 'air' en vuelo, 'ground' posada, 'debris' trozo con rebote. */
  state: 'air' | 'ground' | 'debris';
  phase: number;
  glow: boolean;
  bounce: number;
}

interface Blade {
  x: number;
  y: number;
  len: number;
  angle: number;
  vel: number;
  stiffness: number;
}

interface Mark {
  x: number;
  y: number;
  life: number;
  max: number;
  r: number;
  kind: 'foot' | 'ripple';
}

export class AmbientPhysics {
  /** Bajo las tropas: hierba, partículas posadas, huellas y ondas. */
  readonly groundLayer = new Container();
  /** Sobre las tropas: lo que está en el aire, niebla y luz. */
  readonly airLayer = new Container();
  private readonly groundG = new Graphics();
  private readonly airG = new Graphics();
  private readonly fogG = new Graphics();
  private readonly lightG = new Graphics();
  private particles: Particle[] = [];
  private blades: Blade[] = [];
  private marks: Mark[] = [];
  private spawnAcc: number[];
  private time = 0;
  private wind = { x: 0, y: 0 };
  private lastFoot = new Map<number, { x: number; y: number }>();
  private readonly W: number;
  private readonly H: number;
  private readonly density: number;
  /** Escala respecto a la calibración original (24 px por casilla). */
  private readonly k: number;
  private readonly fogBlobs: { x: number; y: number; r: number; speed: number }[] = [];

  constructor(
    private readonly biome: Biome,
    private readonly arena: ArenaDef,
    private readonly proj: Projection,
    reducedMotion: boolean,
  ) {
    this.W = proj.width;
    this.H = proj.height;
    this.k = proj.unit / 24;
    this.density = reducedMotion ? 0.35 : 1;
    this.spawnAcc = biome.emitters.map(() => 0);
    this.groundLayer.addChild(this.groundG);
    this.airLayer.addChild(this.airG, this.fogG, this.lightG);
    if (biome.grass) this.plantGrass(Math.round(biome.grass.count * this.density));
    if (biome.fog) {
      for (let i = 0; i < 9; i++) this.fogBlobs.push({ x: rand(0, this.W), y: rand(0, this.H), r: rand(80, 150), speed: rand(6, 14) });
    }
    if (biome.light) this.lightG.rect(0, 0, this.W, this.H).fill({ color: biome.light.color, alpha: biome.light.alpha });
    // Precalentar: que el mapa ya tenga partículas en el aire y en el suelo al empezar.
    for (let i = 0; i < 60; i++) this.step(1 / 6, null);
  }

  // ---------- Geometría del escenario ----------

  /** Comprobaciones en coordenadas de la simulación, a partir de un píxel de la imagen. */
  private inRiver(px: number, py: number): boolean {
    const x = this.proj.invX(px);
    const y = this.proj.invY(py);
    const { top, bottom } = this.arena.river;
    if (y < top || y > bottom) return false;
    return !this.arena.bridges.some((b) => Math.abs(x - b.x) <= b.halfWidth);
  }

  private onPathOrStructure(px: number, py: number): boolean {
    const x = this.proj.invX(px);
    const y = this.proj.invY(py);
    const a = this.arena;
    if (y > a.river.top - 0.4 && y < a.river.bottom + 0.4) return true;
    if (a.bridges.some((b) => Math.abs(x - b.x) < 1.1 && y > 3 && y < a.height - 3)) return true;
    for (const s of a.structures) {
      for (const sy of [s.y, a.height - s.y]) {
        if (Math.hypot(x - s.x, y - sy) < s.radius + 0.7) return true;
      }
    }
    return false;
  }

  private plantGrass(count: number): void {
    let guard = 0;
    while (this.blades.length < count && guard++ < count * 20) {
      // Más densa en los márgenes, algo de hierba también en el campo.
      const edge = Math.random() < 0.55;
      const x = edge ? (Math.random() < 0.5 ? rand(4, 2.2 * this.proj.unit) : this.W - rand(4, 2.2 * this.proj.unit)) : rand(0, this.W);
      const y = rand(6, this.H - 6);
      if (this.onPathOrStructure(x, y)) continue;
      const clump = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < clump; i++) {
        this.blades.push({ x: snap(x + i * PX * 1.5), y: snap(y + (i % 2) * PX), len: rand(4, 8), angle: 0, vel: 0, stiffness: rand(28, 44) });
      }
    }
  }

  // ---------- Partículas ----------

  private spawn(def: EmitterDef): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    const fall = def.kind === 'fall';
    // Lo que cae entra un poco a barlovento para que el viento lo traiga al campo.
    const x = rand(-40, this.W + 20) - (fall ? this.wind.x * 1.5 : 0);
    this.particles.push({
      x,
      y: rand(-20, this.H),
      z: rand(...def.startZ) * this.k,
      vx: this.wind.x * def.wind,
      vy: this.wind.y * def.wind,
      vz: 0,
      life: 0,
      maxLife: rand(...def.life),
      size: rand(...def.size) * this.k,
      color: pick(def.colors),
      def,
      state: 'air',
      phase: rand(0, Math.PI * 2),
      glow: !!def.glow,
      bounce: 0,
    });
  }

  /** Trozos que saltan y rebotan (faros derrumbados, golpes fuertes). */
  debris(x: number, y: number, count: number, colors: number[], power: number): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES + 60; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(0.3, 1) * power * this.k;
      this.particles.push({
        x, y, z: rand(4, 14), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rand(0.6, 1.2) * power * 1.4 * this.k,
        life: 0, maxLife: rand(9, 14), size: rand(2, 5), color: pick(colors), def: null, state: 'debris', phase: 0, glow: false, bounce: 0.45,
      });
    }
  }

  private puff(x: number, y: number, color: number, n: number): void {
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      this.particles.push({
        x: x + rand(-3, 3), y: y + rand(-2, 2), z: 1, vx: rand(-18, 18), vy: rand(-10, 10), vz: rand(25, 45),
        life: 0, maxLife: rand(0.5, 0.9), size: 2, color, def: null, state: 'debris', phase: 0, glow: false, bounce: 0,
      });
    }
  }

  private ripple(x: number, y: number, r = 6): void {
    if (this.marks.length < 120) this.marks.push({ x, y, life: 0, max: 0.9, r, kind: 'ripple' });
  }

  // ---------- Bucle ----------

  update(dt: number, world: World, events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'structureDestroyed') {
        const x = this.proj.x(ev.pos.x);
        const y = this.proj.y(ev.pos.y);
        this.debris(x, y, Math.round(30 * this.density) + 6, [this.biome.bank.stone, this.biome.bank.light, this.biome.path.dark], 90);
      } else if (ev.type === 'death' && ev.kind !== 'structure') {
        this.debris(this.proj.x(ev.pos.x), this.proj.y(ev.pos.y), 4, [this.biome.ground.dark, this.biome.path.dark], 40);
      } else if (ev.type === 'area' || ev.type === 'pulse') {
        // Las explosiones barren las partículas posadas.
        this.blast(this.proj.x(ev.pos.x), this.proj.y(ev.pos.y), ev.radius * this.proj.unit * 1.4, 160);
      }
    }
    this.step(dt, world);
    this.draw();
  }

  private blast(x: number, y: number, radius: number, force: number): void {
    for (const p of this.particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 0.01) continue;
      const k = (1 - d / radius) * force;
      p.vx += (dx / d) * k;
      p.vy += (dy / d) * k;
      if (p.state === 'ground') {
        p.state = 'air';
        p.vz = k * 0.5;
      }
    }
    for (const b of this.blades) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < radius) b.vel += Math.sign(b.x - x || 1) * (1 - d / radius) * 12;
    }
  }

  private step(dt: number, world: World | null): void {
    this.time += dt;
    const t = this.time;
    const { base, gust, angle } = this.biome.wind;
    // Rachas: suma de ondas lentas de distinta frecuencia (orgánico pero barato).
    const g = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1.7) + 0.35 * Math.sin(t * 1.1));
    const strength = (base + gust * g) * this.k;
    this.wind.x = Math.cos(angle) * strength;
    this.wind.y = Math.sin(angle) * strength;

    // Emisores.
    this.biome.emitters.forEach((def, i) => {
      this.spawnAcc[i] += def.rate * this.density * dt;
      while (this.spawnAcc[i] >= 1) {
        this.spawnAcc[i] -= 1;
        this.spawn(def);
      }
    });

    const units = world ? world.entities.filter((e) => e.kind === 'unit' && !e.flying && !e.dead) : [];

    // Partículas.
    for (const p of this.particles) {
      p.life += dt;
      if (p.state === 'air' && p.def) {
        const d = p.def;
        const tx = this.wind.x * d.wind + (d.kind === 'wander' ? Math.cos(t * 0.9 + p.phase) * 14 * this.k : 0);
        const ty = this.wind.y * d.wind + (d.kind === 'wander' ? Math.sin(t * 1.3 + p.phase * 2) * 10 * this.k : 0);
        p.vx += (tx - p.vx) * Math.min(1, d.drag * dt);
        p.vy += (ty - p.vy) * Math.min(1, d.drag * dt);
        const flutter = d.flutter ? Math.sin(t * 2.6 + p.phase) * d.flutter * this.k : 0;
        p.x += (p.vx + flutter) * dt;
        p.y += p.vy * dt;
        if (d.kind === 'wander') {
          p.z += Math.sin(t * 2 + p.phase) * 6 * this.k * dt;
        } else {
          p.vz -= d.gravity * this.k * dt;
          p.vz *= 1 - Math.min(1, 1.5 * dt);
          p.z += p.vz * dt;
        }
        if (p.z <= 0 && d.kind === 'fall') {
          p.z = 0;
          if (this.inRiver(p.x, p.y)) {
            this.ripple(p.x, p.y, 9);
            p.life = p.maxLife;
          } else if (d.settle > 0) {
            p.state = 'ground';
            p.life = 0;
            p.maxLife = d.settle * rand(0.7, 1.3);
            p.vx = p.vy = p.vz = 0;
          } else p.life = p.maxLife;
        }
      } else if (p.state === 'debris') {
        p.vz -= 260 * this.k * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.z <= 0) {
          p.z = 0;
          if (this.inRiver(p.x, p.y)) {
            this.ripple(p.x, p.y, 14);
            p.life = p.maxLife;
          } else if (Math.abs(p.vz) > 30 && p.bounce > 0) {
            p.vz = -p.vz * p.bounce;
            p.vx *= 0.6;
            p.vy *= 0.6;
          } else if (p.bounce > 0) {
            p.state = 'ground';
            p.vz = 0;
          } else p.life = p.maxLife;
        }
      } else if (p.state === 'ground') {
        // Las tropas apartan lo que hay en el suelo.
        for (const u of units) {
          const ux = this.proj.x(u.pos.x);
          const uy = this.proj.y(u.pos.y);
          const r = u.radius * this.proj.unit + 8;
          const dx = p.x - ux;
          const dy = p.y - uy;
          const d2 = dx * dx + dy * dy;
          if (d2 < r * r && d2 > 0.01) {
            const d = Math.sqrt(d2);
            p.vx += (dx / d) * 90 * dt * 10;
            p.vy += (dy / d) * 90 * dt * 10;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const f = Math.max(0, 1 - GROUND_FRICTION * dt);
        p.vx *= f;
        p.vy *= f;
        if (this.inRiver(p.x, p.y)) {
          this.ripple(p.x, p.y, 8);
          p.life = p.maxLife;
        }
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife && p.x > -80 && p.x < this.W + 80 && p.y > -60 && p.y < this.H + 60);

    // Hierba: muelles amortiguados empujados por el viento y por las tropas cercanas.
    for (const b of this.blades) {
      let target = (this.wind.x / 40) * (0.8 + 0.4 * Math.sin(t * 3 + b.x * 0.05));
      for (const u of units) {
        const dx = b.x - this.proj.x(u.pos.x);
        const dy = b.y - this.proj.y(u.pos.y);
        const r = u.radius * this.proj.unit + 12;
        if (Math.abs(dx) < r && Math.abs(dy) < r) target += Math.sign(dx || 1) * 1.1 * (1 - Math.min(1, Math.hypot(dx, dy) / r));
      }
      const acc = -b.stiffness * (b.angle - target) - 6 * b.vel;
      b.vel += acc * dt;
      b.angle += b.vel * dt;
    }

    // Huellas y polvo al caminar.
    if (world && (this.biome.footprints || this.biome.kick != null)) {
      const seen = new Set<number>();
      for (const u of units) {
        seen.add(u.id);
        const x = this.proj.x(u.pos.x);
        const y = this.proj.y(u.pos.y) + u.radius * this.proj.unit * 0.4;
        const last = this.lastFoot.get(u.id);
        if (!last) {
          this.lastFoot.set(u.id, { x, y });
          continue;
        }
        if (Math.hypot(x - last.x, y - last.y) > 12) {
          if (this.biome.footprints && !this.onPathOrStructure(x, y)) this.marks.push({ x, y, life: 0, max: 9, r: Math.max(4, u.radius * 10), kind: 'foot' });
          if (this.biome.kick != null && Math.random() < 0.5) this.puff(x, y, this.biome.kick, 2);
          this.lastFoot.set(u.id, { x, y });
        }
      }
      for (const id of this.lastFoot.keys()) if (!seen.has(id)) this.lastFoot.delete(id);
    }

    // La niebla se arrastra con el viento.
    for (const b of this.fogBlobs) {
      b.x += (this.wind.x * 0.3 + b.speed) * dt;
      if (b.x - b.r * 1.6 > this.W) b.x = -b.r * 1.6;
    }

    // Ondas ambientales en el río.
    if (Math.random() < dt * 1.2) {
      const x = rand(0, this.W);
      const y = rand(this.proj.y(this.arena.river.top) + 10, this.proj.y(this.arena.river.bottom) - 10);
      if (this.inRiver(x, y)) this.ripple(x, y, 10);
    }
    for (const m of this.marks) m.life += dt;
    this.marks = this.marks.filter((m) => m.life < m.max);
    if (this.marks.length > 400) this.marks.splice(0, this.marks.length - 400);
  }

  // ---------- Dibujo (en la rejilla de píxel) ----------

  private draw(): void {
    const g = this.groundG;
    const a = this.airG;
    g.clear();
    a.clear();

    for (const m of this.marks) {
      const k = 1 - m.life / m.max;
      if (m.kind === 'foot') {
        g.rect(snap(m.x - m.r / 2), snap(m.y), PX * 2, PX).fill({ color: this.biome.footprints!.color, alpha: 0.55 * k });
      } else {
        const r = m.r * (0.4 + (m.life / m.max) * 1.4);
        g.ellipse(snap(m.x), snap(m.y), r, r * 0.45).stroke({ width: PX, color: this.biome.river.foam, alpha: 0.7 * k });
      }
    }

    if (this.biome.grass) {
      const { color, tip } = this.biome.grass;
      for (const b of this.blades) {
        const tx = b.x + Math.sin(b.angle) * b.len;
        const ty = b.y - Math.cos(b.angle) * b.len;
        g.rect(b.x, snap(b.y - b.len * 0.5), PX, snap(b.len * 0.5)).fill(color);
        g.rect(snap((b.x + tx) / 2), snap((b.y + ty) / 2), PX, PX).fill(color);
        g.rect(snap(tx), snap(ty), PX, PX).fill(tip);
      }
    }

    for (const p of this.particles) {
      const fade = p.state === 'ground' ? Math.min(1, (p.maxLife - p.life) / 1.5) : Math.min(1, p.life / 0.4, (p.maxLife - p.life) / 0.8);
      const s = Math.max(PX, snap(p.size));
      if (p.state === 'ground' || (p.state === 'debris' && p.z <= 0.5)) {
        g.rect(snap(p.x), snap(p.y), s, s).fill({ color: p.color, alpha: 0.9 * fade });
        continue;
      }
      const sx = snap(p.x);
      const sy = snap(p.y - p.z);
      // Sombra en el suelo: da sensación de altura.
      if (p.z > 3 && p.state === 'debris') a.rect(snap(p.x), snap(p.y), s, PX).fill({ color: 0x000000, alpha: 0.25 });
      if (p.glow) {
        const pulse = 0.6 + 0.4 * Math.sin(this.time * 5 + p.phase);
        a.rect(sx - PX, sy - PX, s + PX * 2, s + PX * 2).fill({ color: p.color, alpha: 0.25 * fade * pulse });
        a.rect(sx, sy, s, s).fill({ color: p.color, alpha: fade * pulse });
      } else {
        // Sombra en el suelo y un píxel de contorno: se lee sobre cualquier fondo (nieve sobre nieve incluida).
        if (p.z > 5) g.rect(snap(p.x), snap(p.y), s, PX).fill({ color: 0x0b1222, alpha: 0.14 * fade });
        a.rect(sx + PX, sy + PX, s, s).fill({ color: 0x1e293b, alpha: 0.35 * fade });
        a.rect(sx, sy, s, s).fill({ color: p.color, alpha: fade });
      }
    }

    if (this.biome.fog) {
      const f = this.fogG;
      f.clear();
      for (const b of this.fogBlobs) {
        f.ellipse(snap(b.x), snap(b.y), b.r * 1.6, b.r * 0.6).fill({ color: this.biome.fog.color, alpha: this.biome.fog.alpha });
      }
    }
  }
}
