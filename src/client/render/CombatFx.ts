/**
 * Catálogo de efectos de combate construidos sobre PhysicsFx:
 * lanzamiento, estela e impacto de cada tipo de proyectil; tajos y golpes cuerpo a cuerpo;
 * polvo al andar; y el final de cada Llama al morir (ascuas, hielo, hojas, sombra, piedra).
 */
import { Container, Graphics, type Application, type Texture } from 'pixi.js';
import type { Flame } from '../../sim';
import { PhysicsFx } from './PhysicsFx';
import type { AttackStyle, DeathStyle, ProjectileStyle } from './units/visuals';

/** Color principal y secundario de cada Llama. */
export const FLAME_FX: Record<Flame, [number, number]> = {
  amber: [0xf97316, 0xfde047],
  cobalt: [0x7dd3fc, 0xffffff],
  jade: [0x84cc16, 0xf9a8d4],
  ash: [0xa855f7, 0x2e1065],
};

interface Sigil {
  g: Container;
  age: number;
  life: number;
  size: number;
  spin: number;
}

export class CombatFx {
  readonly physics: PhysicsFx;
  /** Círculos rúnicos de invocación (van en la capa del suelo). */
  readonly sigils = new Container();
  private sigilList: Sigil[] = [];
  private queue: { at: number; fn: () => void }[] = [];
  private clock = 0;
  private readonly crescent: Texture;

  constructor(app: Application, soft: Texture) {
    this.physics = new PhysicsFx(app, soft);
    const g = new Graphics();
    g.moveTo(Math.cos(-1) * 40, Math.sin(-1) * 40).arc(0, 0, 40, -1, 1).stroke({ width: 12, color: 0xffffff });
    g.moveTo(Math.cos(-0.8) * 34, Math.sin(-0.8) * 34).arc(0, 0, 34, -0.8, 0.8).stroke({ width: 4, color: 0xffffff, alpha: 0.6 });
    this.crescent = app.renderer.generateTexture(g);
    g.destroy();
  }

  private get t() {
    return this.physics.tex;
  }

  /** Ejecuta un efecto con un pequeño retraso (p. ej. el impacto tras el tajo). */
  later(delay: number, fn: () => void): void {
    this.queue.push({ at: this.clock + delay, fn });
  }

  update(dt: number): void {
    this.clock += dt;
    const due = this.queue.filter((q) => q.at <= this.clock);
    this.queue = this.queue.filter((q) => q.at > this.clock);
    for (const q of due) q.fn();
    this.physics.update(dt);
    for (const s of this.sigilList) {
      s.age += dt;
      const k = s.age / s.life;
      const grow = Math.min(1, s.age / 0.25);
      const ease = 1 - Math.pow(1 - grow, 3);
      s.g.scale.set(s.size * (0.3 + 0.7 * ease), s.size * (0.3 + 0.7 * ease) * 0.45);
      s.g.rotation = 0;
      (s.g.children[0] as Graphics).rotation += s.spin * dt;
      s.g.alpha = (k < 0.75 ? 1 : Math.max(0, 1 - (k - 0.75) / 0.25)) * (0.85 + 0.15 * Math.sin(s.age * 20));
    }
    this.sigilList = this.sigilList.filter((s) => {
      if (s.age < s.life) return true;
      s.g.destroy({ children: true });
      return false;
    });
  }

  clear(): void {
    this.queue = [];
    this.physics.clear();
    for (const s of this.sigilList) s.g.destroy({ children: true });
    this.sigilList = [];
  }

  // ---------- Invocación por Llama ----------

  /** Círculo rúnico en el suelo con el dibujo de cada Llama. */
  private sigil(flame: Flame, x: number, y: number, size: number, life: number): void {
    const [c1, c2] = FLAME_FX[flame];
    const outer = new Container();
    const g = new Graphics();
    const R = 50;
    g.circle(0, 0, R).stroke({ width: 4, color: c1 });
    g.circle(0, 0, R * 0.78).stroke({ width: 2, color: c2, alpha: 0.8 });
    g.circle(0, 0, R * 0.78).fill({ color: c1, alpha: 0.12 });
    switch (flame) {
      case 'amber': // estrella de llama de seis puntas
        g.poly([0, -R * 0.75, R * 0.65, R * 0.37, -R * 0.65, R * 0.37]).stroke({ width: 3, color: c1 });
        g.poly([0, R * 0.75, R * 0.65, -R * 0.37, -R * 0.65, -R * 0.37]).stroke({ width: 3, color: c2 });
        break;
      case 'cobalt': // copo de nieve
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const cx = Math.cos(a);
          const cy = Math.sin(a);
          g.moveTo(0, 0).lineTo(cx * R * 0.75, cy * R * 0.75).stroke({ width: 3, color: c1 });
          const bx = cx * R * 0.45;
          const by = cy * R * 0.45;
          for (const d of [-0.6, 0.6]) g.moveTo(bx, by).lineTo(bx + Math.cos(a + d) * R * 0.2, by + Math.sin(a + d) * R * 0.2).stroke({ width: 2, color: c2 });
        }
        break;
      case 'jade': // flor de seis hojas
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const leaf = new Graphics().ellipse(0, -R * 0.42, R * 0.14, R * 0.32).stroke({ width: 3, color: i % 2 ? c2 : c1 });
          leaf.rotation = a;
          outer.addChild(leaf); // en PixiJS v8 un Graphics no puede tener hijos: las hojas van en el contenedor
        }
        break;
      case 'ash': // pentagrama y ojo
        {
          const pts: number[] = [];
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i * 2 * (Math.PI * 2)) / 5;
            pts.push(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75);
          }
          g.poly(pts).stroke({ width: 3, color: c1 });
          g.ellipse(0, 0, R * 0.25, R * 0.12).stroke({ width: 2, color: 0xe9d5ff });
          g.circle(0, 0, R * 0.06).fill(0xe9d5ff);
        }
        break;
    }
    outer.addChildAt(g, 0);
    outer.blendMode = 'add';
    outer.position.set(x, y);
    this.sigils.addChild(outer);
    this.sigilList.push({ g: outer, age: 0, life, size, spin: flame === 'ash' ? -2.2 : 1.6 });
  }

  /** Mientras se invoca: círculo rúnico y partículas del elemento durante el segundo de despliegue. */
  summon(flame: Flame, x: number, y: number, size: number): void {
    const t = this.t;
    const [c1, c2] = FLAME_FX[flame];
    const k = size / 100;
    this.sigil(flame, x, y, size / 85, 1.3);
    switch (flame) {
      case 'amber':
        // Columna de fuego que se eleva y ascuas que suben.
        for (let i = 0; i < 7; i++) {
          this.physics.add({ tex: t.soft, x: x + (Math.random() - 0.5) * 10, y, z: i * 10 * k, tint: i % 2 ? c1 : c2, additive: true, scale: 0.5 * k, scaleTo: 0.05, vz: 160 + i * 20, gravity: -60, ground: false, life: 0.7 + i * 0.06 });
        }
        this.physics.burst(x, y, 4, 14, { tex: t.soft, tint: c1, additive: true, speed: 60 * k, up: 140, life: [0.6, 1.1], scale: 0.16, scaleTo: 0.02, gravity: -160, drag: 1, ground: false });
        break;
      case 'cobalt':
        // Picos de hielo que brotan del suelo en círculo y vaho frío.
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.physics.add({ tex: t.shard, x: x + Math.cos(a) * 34 * k, y: y + Math.sin(a) * 14 * k, z: 0, tint: i % 2 ? c1 : c2, rot: -Math.PI / 2 + Math.cos(a) * 0.4, scale: 0.2 * k, scaleTo: 1.4 * k, gravity: 0, ground: false, life: 1.0, fade: 0.35 });
        }
        this.physics.burst(x, y, 6, 6, { tex: t.soft, tint: 0xffffff, alpha: 0.45, speed: 40 * k, life: [0.8, 1.1], scale: 0.3 * k, scaleTo: 0.9 * k, gravity: -30, drag: 2, ground: false });
        this.physics.burst(x, y, 20, 10, { tex: t.soft, tint: 0xe0f2fe, additive: true, speed: 50, up: 40, life: [0.5, 0.9], scale: 0.1, scaleTo: 0.02, gravity: 40, ground: false });
        break;
      case 'jade':
        // Hojas y pétalos que giran en espiral hacia arriba.
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const r = 34 * k;
          this.physics.add({ tex: i % 3 ? t.leaf : t.soft, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.45, z: 4, tint: i % 3 ? (i % 2 ? c1 : 0x4d7c0f) : c2, additive: i % 3 === 0, vx: -Math.sin(a) * 90 * k, vy: Math.cos(a) * 40 * k, vz: 120 + i * 6, vrot: 6, scale: (i % 3 ? 0.9 : 0.15) * k, gravity: 60, drag: 1.2, ground: false, life: 1.0 + Math.random() * 0.3 });
        }
        break;
      case 'ash':
        // Humo de sombra que converge hacia el centro, como un portal que se cierra.
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const r = 60 * k;
          this.physics.add({ tex: t.soft, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.45, z: 10, tint: i % 2 ? c2 : c1, alpha: i % 2 ? 0.7 : 0.5, vx: -Math.cos(a) * r * 1.1, vy: -Math.sin(a) * r * 0.5, vz: 30, scale: 0.5 * k, scaleTo: 0.15 * k, gravity: 0, ground: false, life: 0.95 });
        }
        this.physics.burst(x, y, 30, 8, { tex: t.soft, tint: 0xe9d5ff, additive: true, speed: 30, life: [0.5, 0.9], scale: 0.12, scaleTo: 0.02, gravity: -40, ground: false });
        break;
    }
  }

  /** Al llegar: explosión final del elemento. Devuelve la sacudida de cámara. */
  arrive(flame: Flame, x: number, y: number, height: number): number {
    const t = this.t;
    const [c1, c2] = FLAME_FX[flame];
    const k = height / 100;
    const z = height * 0.3;
    this.ring(x, y, 2, c1, 1.6 * k, 0.4);
    switch (flame) {
      case 'amber':
        this.flash(x, y, z, c1, 2 * k, 0.28);
        this.physics.burst(x, y, z, 20, { tex: t.soft, tint: c1, additive: true, speed: 240 * k, up: 220, life: [0.4, 0.8], scale: 0.2, scaleTo: 0.02, gravity: 500 });
        this.physics.burst(x, y, 2, 8, { tex: t.soft, tint: 0x3f3a36, alpha: 0.35, speed: 70, life: [0.6, 0.9], scale: 0.35, scaleTo: 1, gravity: -40, drag: 2, ground: false });
        return 2;
      case 'cobalt':
        this.flash(x, y, z, c2, 1.6 * k, 0.22);
        this.physics.burst(x, y, z, 14, { tex: t.shard, tint: c1, speed: 220 * k, up: 260, life: [0.6, 1.0], scale: 0.7 * k, gravity: 1300, bounce: 0.35 });
        return 1;
      case 'jade':
        this.flash(x, y, z, c1, 1.4 * k, 0.25);
        this.physics.burst(x, y, z, 14, { tex: t.leaf, tint: c1, speed: 180 * k, up: 200, life: [1.0, 1.6], scale: 0.8 * k, gravity: 380, drag: 1.5, flutter: 40, bounce: 0.1 });
        this.physics.burst(x, y, z, 6, { tex: t.soft, tint: c2, additive: true, speed: 120, up: 100, life: [0.5, 0.8], scale: 0.16, scaleTo: 0.02, gravity: 100 });
        return 0;
      case 'ash':
        this.physics.burst(x, y, z, 10, { tex: t.soft, tint: c2, alpha: 0.6, speed: 110 * k, up: 50, life: [0.6, 1.0], scale: 0.45, scaleTo: 1.3, gravity: -60, drag: 2, ground: false });
        this.physics.burst(x, y, z, 12, { tex: t.soft, tint: c1, additive: true, speed: 200, life: [0.25, 0.5], scale: 0.14, scaleTo: 0.02, gravity: 0, ground: false });
        return 0;
    }
  }

  flash(x: number, y: number, z: number, color: number, size: number, life = 0.22): void {
    this.physics.add({ tex: this.t.soft, x, y, z, tint: color, additive: true, alpha: 0.75, scale: size * 0.4, scaleTo: size, gravity: 0, ground: false, life, fade: life * 0.8 });
  }

  ring(x: number, y: number, z: number, color: number, size: number, life = 0.35): void {
    this.physics.add({ tex: this.t.ring, x, y, z, tint: color, additive: true, scale: size * 0.15, scaleTo: size, gravity: 0, ground: false, life, fade: life });
  }

  // ---------- Proyectiles ----------

  launch(style: ProjectileStyle, x: number, y: number, z: number, color: number): void {
    switch (style) {
      case 'arrow':
        this.flash(x, y, z, 0x7dd3fc, 0.7, 0.18);
        this.physics.burst(x, y, z, 5, { tex: this.t.soft, tint: 0xe0f2fe, additive: true, speed: 90, life: [0.2, 0.35], scale: 0.12, scaleTo: 0.02, gravity: 0, ground: false });
        break;
      case 'fireball':
        // El farol de Pira se aviva antes de lanzar.
        this.flash(x, y, z, 0xfde047, 0.7, 0.3);
        this.star(x, y, z, 0xfbbf24, 0.5);
        this.flash(x, y, z, 0xf97316, 1.0, 0.25);
        this.physics.burst(x, y, z, 7, { tex: this.t.soft, tint: 0xfdba74, additive: true, speed: 110, up: 60, life: [0.3, 0.5], scale: 0.16, scaleTo: 0.02, gravity: -80, ground: false });
        break;
      case 'crystal':
        this.ring(x, y, z, 0x67e8f9, 0.5, 0.25);
        break;
      case 'bolt':
        this.flash(x, y, z, color, 0.9, 0.2);
        break;
    }
  }

  trail(style: ProjectileStyle, x: number, y: number, z: number, color: number): void {
    switch (style) {
      case 'arrow':
        // Estela azul y destellos de escarcha.
        this.physics.add({ tex: this.t.soft, x, y, z, tint: 0x3b82f6, additive: true, scale: 0.22, scaleTo: 0.02, gravity: 0, ground: false, life: 0.28 });
        this.physics.add({ tex: this.t.soft, x, y, z, tint: 0xe0f2fe, additive: true, scale: 0.1, scaleTo: 0.01, gravity: 0, ground: false, life: 0.2 });
        if (Math.random() < 0.35) this.physics.add({ tex: this.t.star, x: x + (Math.random() - 0.5) * 10, y, z: z + (Math.random() - 0.5) * 10, tint: 0xbae6fd, additive: true, scale: 0.12, scaleTo: 0.02, vrot: 6, gravity: 0, ground: false, life: 0.35 });
        break;
      case 'fireball':
        // Cola de cometa: núcleo brillante, llamas, chispas y humo.
        this.physics.add({ tex: this.t.soft, x, y, z, tint: 0xfde047, additive: true, scale: 0.32, scaleTo: 0.05, gravity: 0, ground: false, life: 0.22 });
        this.physics.add({ tex: this.t.soft, x: x + (Math.random() - 0.5) * 8, y, z: z + (Math.random() - 0.5) * 6, tint: Math.random() < 0.5 ? 0xf97316 : 0xef4444, additive: true, scale: 0.42, scaleTo: 0.04, gravity: -70, vx: (Math.random() - 0.5) * 30, ground: false, life: 0.5 });
        if (Math.random() < 0.4) this.physics.add({ tex: this.t.soft, x, y, z, tint: 0xfde68a, additive: true, scale: 0.06, vx: (Math.random() - 0.5) * 120, vz: 60 + Math.random() * 80, gravity: 300, ground: false, life: 0.5 });
        this.physics.add({ tex: this.t.soft, x, y, z: z + 6, tint: 0x3f3a36, alpha: 0.32, scale: 0.18, scaleTo: 0.6, gravity: -50, drag: 1, ground: false, life: 0.75 });
        break;
      case 'crystal':
        this.physics.add({ tex: this.t.shard, x, y, z, tint: 0x67e8f9, scale: 0.5, scaleTo: 0.1, gravity: 200, vrot: 8, ground: false, life: 0.35 });
        break;
      case 'bolt':
        this.physics.add({ tex: this.t.soft, x, y, z, tint: color, additive: true, scale: 0.18, scaleTo: 0.02, gravity: 0, ground: false, life: 0.25 });
        break;
    }
  }

  impact(style: ProjectileStyle, x: number, y: number, z: number, color: number): number {
    switch (style) {
      case 'arrow':
        // Flecha Glacial: brotan pinchos de hielo bajo el objetivo.
        this.flash(x, y, z, 0x7dd3fc, 0.6, 0.18);
        this.star(x, y, z, 0xe0f2fe, 0.7);
        this.ring(x, y, 2, 0xbae6fd, 1.1, 0.35);
        this.spikes(x, y, 5, 0.75, [0x7dd3fc, 0xbae6fd, 0x3b82f6], 22);
        this.physics.burst(x, y, z, 9, { tex: this.t.shard, tint: 0xbae6fd, speed: 170, up: 170, life: [0.6, 1.0], scale: 0.7, gravity: 1200, bounce: 0.3 });
        return 0;
      case 'fireball':
        // Bomba de Brasa: estallido, nube de fuego que sube y se vuelve humo, ascuas y fuego residual.
        this.star(x, y, z, 0xfde047, 0.95);
        for (let i = 0; i < 7; i++) {
          this.physics.add({ tex: this.t.soft, x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 14, z: z * 0.5, tint: i % 2 ? 0xf97316 : 0xfbbf24, additive: true, scale: 0.4, scaleTo: 1.1, vz: 80 + Math.random() * 90, gravity: 0, drag: 2, ground: false, life: 0.55 });
        }
        // Humo claro y pequeño: el humo negro y grande dejaba manchas oscuras en el campo con cada disparo.
        this.later(0.25, () => this.physics.burst(x, y, z + 30, 4, { tex: this.t.soft, tint: 0x8f847a, alpha: 0.28, speed: 45, up: 60, life: [0.7, 1.0], scale: 0.3, scaleTo: 0.75, gravity: -50, drag: 1.5, ground: false }));
        this.flash(x, y, z, 0xf97316, 1.25, 0.26);
        this.flash(x, y, z, 0xfde047, 0.6, 0.15);
        this.ring(x, y, z * 0.3, 0xfb923c, 2.0, 0.4);
        this.physics.burst(x, y, z, 16, { tex: this.t.soft, tint: 0xfb923c, additive: true, speed: 230, up: 260, life: [0.5, 0.9], scale: 0.22, scaleTo: 0.03, gravity: 700, bounce: 0.2 });
        return 3;
      case 'crystal':
        this.ring(x, y, z, 0x67e8f9, 0.7, 0.25);
        this.physics.burst(x, y, z, 6, { tex: this.t.shard, tint: 0x67e8f9, speed: 140, up: 120, life: [0.4, 0.7], scale: 0.5, gravity: 1100, bounce: 0.3 });
        return 0;
      case 'bolt':
        this.flash(x, y, z, color, 1.0, 0.2);
        this.physics.burst(x, y, z, 8, { tex: this.t.soft, tint: color, additive: true, speed: 160, up: 120, life: [0.3, 0.5], scale: 0.14, scaleTo: 0.02, gravity: 600 });
        return 0;
    }
  }

  // ---------- Primitivas ----------

  /** Estallido de luz en estrella. */
  star(x: number, y: number, z: number, color: number, size: number): void {
    this.physics.add({ tex: this.t.star, x, y, z, tint: color, additive: true, alpha: 0.85, rot: Math.random(), vrot: 3, scale: size * 0.3, scaleTo: size, gravity: 0, ground: false, life: 0.22, fade: 0.16 });
  }

  /** Tajo en arco de dos capas con chispas a lo largo del filo. */
  slashArc(x: number, y: number, z: number, angle: number, outer: number, inner: number, size: number, sparks = 8, life = 0.22): void {
    this.physics.add({ tex: this.crescent, x, y, z, rot: angle, tint: outer, additive: true, scale: size * 0.7, scaleTo: size * 1.25, gravity: 0, ground: false, life, fade: life * 0.8 });
    this.physics.add({ tex: this.crescent, x, y, z, rot: angle, tint: inner, additive: true, scale: size * 0.5, scaleTo: size * 0.95, gravity: 0, ground: false, life: life * 0.8, fade: life * 0.6 });
    for (let i = 0; i < sparks; i++) {
      const a = angle - 1 + (2 * i) / Math.max(1, sparks - 1);
      const r = 40 * size;
      this.physics.add({
        tex: this.t.soft, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, z, tint: i % 2 ? outer : inner, additive: true,
        vx: -Math.sin(a) * 160 * size, vy: Math.cos(a) * 80 * size, vz: 40, scale: 0.14, scaleTo: 0.02, gravity: 200, ground: false, life: 0.35,
      });
    }
  }

  /** Pinchos que brotan del suelo alrededor de un punto. */
  spikes(x: number, y: number, n: number, size: number, colors: number[], spread: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const d = i === 0 ? 0 : spread * (0.5 + Math.random() * 0.5);
      const s = size * (i === 0 ? 1.25 : 0.7 + Math.random() * 0.4);
      this.physics.add({
        tex: this.t.spike, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.5, z: 0, anchor: [0.5, 1],
        tint: colors[i % colors.length], rot: Math.cos(a) * 0.35 * (d / Math.max(1, spread)), scale: s * 0.25, scaleTo: s,
        gravity: 0, ground: false, life: 0.75, fade: 0.3,
      });
    }
    // Al deshacerse, los pinchos saltan en esquirlas.
    this.later(0.5, () => this.physics.burst(x, y, 14 * size, n * 2, { tex: this.t.shard, tint: colors[0], speed: 150, up: 180, life: [0.5, 0.8], scale: 0.55 * size, gravity: 1200, bounce: 0.3 }));
  }

  // ---------- Ataques con nombre (hoja de efectos de los personajes iniciales) ----------

  /**
   * Gesto y golpe cuerpo a cuerpo propios de cada personaje. El impacto llega un instante después del gesto.
   * Devuelve la sacudida de cámara. Si el personaje no tiene ataque propio, devuelve null.
   */
  signatureMelee(defId: string, sx: number, sy: number, tx: number, ty: number, z: number): number | null {
    const dx = tx - sx;
    const dy = ty - sy;
    const d = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2((dy / d) * 0.6, dx / d);
    const mx = sx + dx * 0.55;
    const my = sy + dy * 0.55;
    switch (defId) {
      case 'kaelo': // Corte Solar: tajo en arco con estela ígnea y estallido de luz con piedras.
        this.slashArc(mx, my, z, angle, 0xf97316, 0xfde047, 1.15, 10);
        this.later(0.07, () => {
          this.star(tx, ty, z, 0xfde047, 0.85);
          this.flash(tx, ty, z, 0xf97316, 0.7, 0.18);
          this.physics.burst(tx, ty, 4, 7, { tex: this.t.square, tint: 0x8b6a45, speed: 150, up: 220, life: [0.6, 0.9], scale: 0.3, gravity: 1300, bounce: 0.35 });
          this.physics.burst(tx, ty, z, 8, { tex: this.t.soft, tint: 0xfbbf24, additive: true, speed: 180, up: 80, life: [0.3, 0.5], scale: 0.12, scaleTo: 0.02, gravity: 300 });
        });
        return 1;
      case 'brontar': // Impacto Rúnico: martillazo que rompe el suelo y levanta picos de hielo.
        this.slashArc(mx, my, z * 1.2, angle + 0.4, 0x3b82f6, 0xe0f2fe, 1.35, 6, 0.26);
        this.later(0.1, () => {
          this.ring(tx, ty, 2, 0x93c5fd, 2.2, 0.45);
          this.flash(tx, ty, 6, 0xbae6fd, 0.9, 0.18);
          this.spikes(tx, ty, 7, 1.1, [0x7dd3fc, 0x3b82f6, 0xe0f2fe], 34);
          this.physics.burst(tx, ty, 4, 10, { tex: this.t.square, tint: 0x6b7280, speed: 200, up: 300, life: [0.7, 1.1], scale: 0.35, gravity: 1300, bounce: 0.35 });
        });
        return 4;
      case 'ombu': // Liana Viviente: latigazo envolvente; las lianas giran alrededor del objetivo y brotan raíces.
        this.slashArc(mx, my, z, angle, 0x65a30d, 0xd9f99d, 1.3, 6, 0.26);
        this.later(0.08, () => {
          for (const rot of [0, 2.1, 4.2]) {
            this.physics.add({ tex: this.crescent, x: tx, y: ty, z: z * 0.6, rot, vrot: 9, tint: 0x84cc16, additive: true, scale: 0.55, scaleTo: 0.8, gravity: 0, ground: false, life: 0.45 });
          }
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            this.physics.add({ tex: this.t.leaf, x: tx + Math.cos(a) * 26, y: ty + Math.sin(a) * 12, z: z * 0.5, tint: i % 2 ? 0x84cc16 : 0x4d7c0f, vx: -Math.sin(a) * 140, vy: Math.cos(a) * 60, vz: 60, vrot: 8, scale: 0.7, gravity: 200, drag: 2, ground: false, life: 0.7 });
          }
          this.spikes(tx, ty, 5, 0.6, [0x65a30d, 0x84cc16, 0x3f6212], 24);
        });
        return 2;
      case 'vey': // Daga Umbría: combo rápido de tres cortes y estallido de sombra.
        this.slashArc(mx, my, z, angle - 0.5, 0xa855f7, 0xf0abfc, 0.8, 4, 0.16);
        this.later(0.06, () => this.slashArc(mx, my, z, angle + 0.5, 0x7e22ce, 0xe9d5ff, 0.85, 4, 0.16));
        this.later(0.12, () => this.slashArc(mx, my, z, angle, 0xc084fc, 0xffffff, 1.0, 5, 0.18));
        this.later(0.16, () => {
          this.star(tx, ty, z, 0xc084fc, 0.75);
          this.physics.burst(tx, ty, z, 6, { tex: this.t.soft, tint: 0x7e3fc0, alpha: 0.35, speed: 80, up: 40, life: [0.45, 0.7], scale: 0.25, scaleTo: 0.65, gravity: -50, drag: 2, ground: false });
          this.physics.burst(tx, ty, z, 10, { tex: this.t.soft, tint: 0xd8b4fe, additive: true, speed: 200, life: [0.25, 0.45], scale: 0.12, scaleTo: 0.02, gravity: 0, ground: false });
        });
        return 0;
      default:
        return null;
    }
  }

  // ---------- Cuerpo a cuerpo ----------

  /** Devuelve la intensidad de sacudida de cámara que pide el golpe. */
  melee(style: AttackStyle, x: number, y: number, z: number, dirX: number, dirY: number, color: number): number {
    const angle = Math.atan2(dirY * 0.6, dirX);
    switch (style) {
      case 'slash':
        this.physics.add({ tex: this.crescent, x, y, z, rot: angle, tint: color, additive: true, scale: 0.6, scaleTo: 1.15, gravity: 0, ground: false, life: 0.2, fade: 0.16 });
        this.physics.burst(x, y, z, 6, { tex: this.t.soft, tint: 0xfde68a, additive: true, speed: 160, life: [0.15, 0.3], scale: 0.12, scaleTo: 0.02, gravity: 0, ground: false });
        return 0;
      case 'stab':
        for (const d of [-0.6, 0.6]) {
          this.physics.add({ tex: this.crescent, x, y, z, rot: angle + d, tint: color, additive: true, scale: 0.35, scaleTo: 0.75, gravity: 0, ground: false, life: 0.16 });
        }
        return 0;
      case 'slam':
        this.ring(x, y, 2, color, 2.2, 0.4);
        this.flash(x, y, 4, color, 1.4, 0.18);
        this.physics.burst(x, y, 2, 12, { tex: this.t.square, tint: 0x8b8478, speed: 200, up: 320, life: [0.7, 1.1], scale: 0.35, gravity: 1300, bounce: 0.35 });
        this.physics.burst(x, y, 2, 6, { tex: this.t.soft, tint: 0xd6c7a8, alpha: 0.45, speed: 90, life: [0.5, 0.8], scale: 0.3, scaleTo: 0.9, gravity: -30, drag: 2, ground: false });
        return 5;
      case 'bite':
        this.physics.burst(x, y, z, 5, { tex: this.t.soft, tint: 0xd9f99d, additive: true, speed: 110, life: [0.15, 0.3], scale: 0.1, scaleTo: 0.02, gravity: 0, ground: false });
        return 0;
      default:
        return 0;
    }
  }

  // ---------- Pasos y muertes ----------

  step(x: number, y: number, size: number, color: number): void {
    for (const s of [-1, 1]) {
      this.physics.add({ tex: this.t.soft, x: x + s * size * 0.12, y: y + 2, z: 2, tint: color, alpha: 0.4, vx: s * 30, vz: 20, scale: size * 0.004, scaleTo: size * 0.009, gravity: 0, drag: 3, ground: false, life: 0.45 });
    }
  }

  death(style: DeathStyle, x: number, y: number, height: number, color: number): void {
    const z = height * 0.45;
    const k = height / 90;
    switch (style) {
      case 'embers':
        this.flash(x, y, z, 0xf97316, 1.6 * k, 0.3);
        this.physics.burst(x, y, z, 26, { tex: this.t.soft, tint: 0xfb923c, additive: true, speed: 140, up: 160, life: [0.8, 1.6], scale: 0.2, scaleTo: 0.02, gravity: -140, drag: 1.2, ground: false });
        break;
      case 'ice':
        this.flash(x, y, z, 0xbae6fd, 1.4 * k, 0.25);
        this.physics.burst(x, y, z, 18, { tex: this.t.shard, tint: 0xbae6fd, speed: 260, up: 320, life: [1.2, 1.8], scale: 0.9 * k, gravity: 1300, bounce: 0.4 });
        this.physics.burst(x, y, 4, 6, { tex: this.t.soft, tint: 0xffffff, alpha: 0.5, speed: 70, life: [0.6, 0.9], scale: 0.4, scaleTo: 1.2, gravity: -30, drag: 2, ground: false });
        break;
      case 'leaves':
        this.physics.burst(x, y, z, 22, { tex: this.t.leaf, tint: Math.random() < 0.5 ? 0x84cc16 : 0x4d7c0f, speed: 200, up: 300, life: [1.6, 2.6], scale: 0.8 * k, gravity: 420, drag: 1.6, flutter: 60, bounce: 0.1 });
        this.physics.burst(x, y, z, 6, { tex: this.t.soft, tint: 0xf9a8d4, additive: true, speed: 120, up: 120, life: [0.6, 1.0], scale: 0.18, scaleTo: 0.02, gravity: 100 });
        break;
      case 'shadow':
        this.physics.burst(x, y, z, 14, { tex: this.t.soft, tint: 0x7e3fc0, alpha: 0.35, speed: 80, up: 60, life: [0.6, 1.0], scale: 0.3, scaleTo: 0.9, gravity: -70, drag: 2, ground: false });
        this.physics.burst(x, y, z, 10, { tex: this.t.soft, tint: color, additive: true, speed: 180, life: [0.3, 0.6], scale: 0.14, scaleTo: 0.02, gravity: 0, ground: false });
        break;
      case 'stone':
        this.physics.burst(x, y, z, 12, { tex: this.t.square, tint: 0x8b8478, speed: 180, up: 260, life: [0.9, 1.4], scale: 0.4 * k, gravity: 1300, bounce: 0.35 });
        break;
    }
  }
}
