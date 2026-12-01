/**
 * Física de efectos visuales: trozos y partículas con altura (z), gravedad, rebote, rozamiento, giro y
 * desvanecimiento. Se usa para las muertes (las figuras se rompen en pedazos que caen y rebotan),
 * las estelas de los proyectiles y los impactos. Solo visual: no afecta a la partida.
 */
import { Container, Graphics, Sprite, type Application, type Texture } from 'pixi.js';

export interface PieceOptions {
  tex: Texture;
  x: number;
  y: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  rot?: number;
  vrot?: number;
  scale?: number;
  /** Escala al final de la vida (para chispas que menguan o humo que crece). */
  scaleTo?: number;
  tint?: number;
  alpha?: number;
  /** px/s² hacia el suelo; negativo = flota (humo, ascuas). */
  gravity?: number;
  bounce?: number;
  /** Rozamiento en el suelo (1/s). */
  friction?: number;
  /** Resistencia del aire (1/s): hojas y humo frenan pronto. */
  drag?: number;
  /** Oscilación lateral (hojas que planean). */
  flutter?: number;
  life: number;
  /** Segundos finales en los que se desvanece. */
  fade?: number;
  additive?: boolean;
  /** Si es falso atraviesa el suelo (humo, ascuas). */
  ground?: boolean;
  /** Punto de anclaje (0,5 = centro; [0,5, 1] = base, para picos que brotan del suelo). */
  anchor?: number | [number, number];
}

interface Piece extends Required<Omit<PieceOptions, 'tex' | 'tint' | 'additive' | 'anchor'>> {
  sprite: Sprite;
  age: number;
  phase: number;
}

const MAX = 700;

export class PhysicsFx {
  readonly container = new Container();
  private pieces: Piece[] = [];
  readonly tex: { soft: Texture; square: Texture; shard: Texture; leaf: Texture; ring: Texture; spike: Texture; star: Texture };

  constructor(app: Application, softTex: Texture) {
    const shard = new Graphics().poly([0, 0, 10, 4, 3, 16]).fill(0xffffff);
    const leaf = new Graphics().ellipse(0, 0, 8, 4).fill(0xffffff);
    const ring = new Graphics().circle(0, 0, 32).stroke({ width: 5, color: 0xffffff });
    const square = new Graphics().rect(0, 0, 12, 12).fill(0xffffff);
    // Pico de hielo / brote: alto y afilado, con un filo más claro.
    const spike = new Graphics().poly([9, 0, 18, 44, 0, 44]).fill({ color: 0xffffff, alpha: 0.85 }).poly([9, 0, 12, 44, 9, 44]).fill(0xffffff);
    // Estallido de luz en estrella.
    const star = new Graphics().star(0, 0, 8, 48, 9).fill(0xffffff);
    this.tex = {
      soft: softTex,
      square: app.renderer.generateTexture(square),
      spike: app.renderer.generateTexture(spike),
      star: app.renderer.generateTexture(star),
      shard: app.renderer.generateTexture(shard),
      leaf: app.renderer.generateTexture(leaf),
      ring: app.renderer.generateTexture(ring),
    };
    for (const g of [shard, leaf, ring, square, spike, star]) g.destroy();
  }

  add(o: PieceOptions): void {
    if (this.pieces.length >= MAX) return;
    const sprite = new Sprite(o.tex);
    if (Array.isArray(o.anchor)) sprite.anchor.set(o.anchor[0], o.anchor[1]);
    else sprite.anchor.set(o.anchor ?? 0.5);
    if (o.tint != null) sprite.tint = o.tint;
    if (o.additive) sprite.blendMode = 'add';
    this.container.addChild(sprite);
    this.pieces.push({
      sprite,
      x: o.x, y: o.y, z: o.z ?? 0, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0,
      rot: o.rot ?? 0, vrot: o.vrot ?? 0, scale: o.scale ?? 1, scaleTo: o.scaleTo ?? o.scale ?? 1,
      alpha: o.alpha ?? 1, gravity: o.gravity ?? 900, bounce: o.bounce ?? 0.35, friction: o.friction ?? 5,
      drag: o.drag ?? 0, flutter: o.flutter ?? 0, life: o.life, fade: o.fade ?? Math.min(0.6, o.life * 0.5),
      ground: o.ground ?? true, age: 0, phase: Math.random() * Math.PI * 2,
    });
    this.place(this.pieces[this.pieces.length - 1]);
  }

  /** Ráfaga radial de partículas. */
  burst(x: number, y: number, z: number, n: number, base: Omit<PieceOptions, 'x' | 'y' | 'life'> & { speed: number; up?: number; life: [number, number] }): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = base.speed * (0.4 + Math.random() * 0.8);
      this.add({
        ...base,
        x, y, z,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.55,
        vz: (base.up ?? 0) * (0.5 + Math.random()),
        vrot: (Math.random() - 0.5) * 14,
        rot: Math.random() * Math.PI * 2,
        life: base.life[0] + Math.random() * (base.life[1] - base.life[0]),
      });
    }
  }

  private place(p: Piece): void {
    const s = p.sprite;
    s.position.set(p.x, p.y - p.z);
    s.rotation = p.rot;
    const k = Math.min(1, p.age / p.life);
    s.scale.set(p.scale + (p.scaleTo - p.scale) * k);
    const left = p.life - p.age;
    s.alpha = p.alpha * (left < p.fade ? Math.max(0, left / p.fade) : 1);
  }

  update(dt: number): void {
    for (const p of this.pieces) {
      p.age += dt;
      if (p.drag) {
        const f = Math.max(0, 1 - p.drag * dt);
        p.vx *= f;
        p.vy *= f;
        p.vz *= p.gravity > 0 ? 1 : f;
      }
      const flutter = p.flutter ? Math.sin(p.age * 6 + p.phase) * p.flutter : 0;
      p.x += (p.vx + flutter) * dt;
      p.y += p.vy * dt;
      p.vz -= p.gravity * dt;
      if (p.flutter && p.vz < -40) p.vz = -40; // las hojas planean
      p.z += p.vz * dt;
      p.rot += p.vrot * dt;
      if (p.ground && p.z <= 0) {
        p.z = 0;
        if (Math.abs(p.vz) > 60 && p.bounce > 0) {
          p.vz = -p.vz * p.bounce;
          p.vrot *= 0.6;
        } else {
          p.vz = 0;
          const f = Math.max(0, 1 - p.friction * dt);
          p.vx *= f;
          p.vy *= f;
          p.vrot *= f;
        }
      }
      this.place(p);
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      if (this.pieces[i].age >= this.pieces[i].life) {
        this.pieces[i].sprite.destroy();
        this.pieces.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const p of this.pieces) p.sprite.destroy();
    this.pieces = [];
  }
}
