/**
 * Proyectil en vuelo. La simulación lo mueve en línea recta por el suelo; aquí se le añade altura:
 * sale de la boca de disparo, describe un arco (más alto en las bolas de fuego, tenso en las flechas),
 * llega a la altura del pecho del objetivo, gira según su trayectoria y va dejando estela.
 */
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { CombatFx } from '../CombatFx';
import type { ProjectileStyle } from './visuals';

const ARC: Record<ProjectileStyle, number> = { arrow: 22, fireball: 95, crystal: 28, bolt: 36 };
const TRAIL_EVERY: Record<ProjectileStyle, number> = { arrow: 0.02, fireball: 0.025, crystal: 0.04, bolt: 0.03 };

export class ProjectileView {
  readonly node = new Container();
  private readonly dist0: number;
  private lastX: number;
  private lastY: number;
  private trailAcc = 0;
  private age = 0;
  private z = 0;
  private readonly body: Container;

  constructor(
    readonly style: ProjectileStyle,
    readonly color: number,
    soft: Texture,
    startX: number,
    startY: number,
    aimX: number,
    aimY: number,
    /** Altura de salida (boca de disparo) y de llegada (pecho del objetivo). */
    private readonly h0: number,
    private readonly h1: number,
  ) {
    this.dist0 = Math.max(1, Math.hypot(aimX - startX, aimY - startY));
    this.lastX = startX;
    this.lastY = startY - h0;
    this.body = new Container();
    const glow = new Sprite(soft);
    glow.anchor.set(0.5);
    glow.blendMode = 'add';
    const g = new Graphics();
    switch (style) {
      case 'arrow':
        glow.tint = 0x7dd3fc;
        glow.scale.set(0.35);
        g.moveTo(-20, 0).lineTo(10, 0).stroke({ width: 3, color: 0x8b6a45 });
        g.poly([10, -5, 22, 0, 10, 5]).fill(0x7dd3fc).stroke({ width: 1.5, color: 0x0c4a6e });
        g.poly([-20, 0, -26, -5, -16, 0, -26, 5]).fill(0xe0f2fe);
        break;
      case 'fireball':
        glow.tint = 0xf97316;
        glow.scale.set(0.6);
        g.circle(0, 0, 11).fill(0xf97316);
        g.circle(-2, -2, 7).fill(0xfde047);
        g.circle(-3, -3, 3).fill(0xffffff);
        break;
      case 'crystal':
        glow.tint = 0x67e8f9;
        glow.scale.set(0.35);
        g.poly([0, -9, 6, 0, 0, 9, -6, 0]).fill(0x67e8f9).stroke({ width: 1.5, color: 0x0e7490 });
        break;
      case 'bolt':
        glow.tint = color;
        glow.scale.set(0.45);
        g.circle(0, 0, 7).fill(color);
        g.circle(0, 0, 3).fill(0xffffff);
        g.moveTo(-18, 0).lineTo(-6, 0).stroke({ width: 4, color, alpha: 0.6 });
        break;
    }
    this.body.addChild(glow, g);
    this.node.addChild(this.body);
  }

  /** gx, gy: posición en el suelo (proyectada); aimX, aimY: punto al que va. */
  update(dt: number, gx: number, gy: number, aimX: number, aimY: number, fx: CombatFx): void {
    this.age += dt;
    const p = Math.min(1, Math.max(0, 1 - Math.hypot(aimX - gx, aimY - gy) / this.dist0));
    this.z = this.h0 + (this.h1 - this.h0) * p + ARC[this.style] * 4 * p * (1 - p);
    const x = gx;
    const y = gy - this.z;
    // Orientación según la trayectoria dibujada (incluido el arco).
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    if (Math.hypot(dx, dy) > 0.5) {
      if (this.style === 'arrow' || this.style === 'bolt') this.body.rotation = Math.atan2(dy, dx);
    }
    if (this.style === 'crystal') this.body.rotation += dt * 12;
    if (this.style === 'fireball') this.body.scale.set(1 + Math.sin(this.age * 30) * 0.08);
    this.node.position.set(x, y);
    this.lastX = x;
    this.lastY = y;

    this.trailAcc += dt;
    while (this.trailAcc >= TRAIL_EVERY[this.style]) {
      this.trailAcc -= TRAIL_EVERY[this.style];
      fx.trail(this.style, gx, gy, this.z, this.color);
    }
  }

  /** Posición en el suelo y altura del último fotograma (para el impacto). */
  get impactPoint(): { x: number; y: number; z: number } {
    return { x: this.lastX, y: this.lastY + this.z, z: this.z };
  }
}
