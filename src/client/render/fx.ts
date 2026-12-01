/** Efectos efímeros: números de daño, ondas, destellos y partículas. Solo visuales; no afectan a la partida. */
import { Container, Graphics, Text } from 'pixi.js';

interface Fx {
  node: Container;
  life: number;
  max: number;
  update(p: number, dt: number): void;
}

const MAX_NUMBERS = 40;

export class FxLayer {
  readonly container = new Container();
  private readonly items: Fx[] = [];
  private numbers = 0;

  constructor(private readonly reducedMotion: boolean) {}

  private add(node: Container, life: number, update: Fx['update']): void {
    this.container.addChild(node);
    this.items.push({ node, life: 0, max: life, update });
  }

  damageNumber(x: number, y: number, amount: number, color: number, big: boolean): void {
    if (this.numbers >= MAX_NUMBERS) return;
    this.numbers++;
    const t = new Text({
      text: String(Math.round(amount)),
      style: {
        fontFamily: 'Pixelify Sans, monospace',
        fontWeight: '800',
        fontSize: big ? 17 : 13,
        fill: color,
        stroke: { color: 0x05070f, width: 3.5 },
      },
    });
    t.anchor.set(0.5);
    t.resolution = 1; // el texto se rasteriza aparte para que siga siendo legible
    t.position.set(x + (Math.random() - 0.5) * 10, y);
    const startY = t.y;
    this.add(t, 0.75, (p) => {
      t.y = startY - 22 * Math.sqrt(p);
      t.alpha = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      t.scale.set(big && p < 0.15 ? 1.35 - p * 2.3 : 1);
      if (p >= 1) this.numbers--;
    });
  }

  ring(x: number, y: number, radius: number, color: number, life = 0.35, width = 3): void {
    const g = new Graphics();
    g.position.set(x, y);
    this.add(g, life, (p) => {
      g.clear();
      g.circle(0, 0, radius * (0.35 + 0.65 * p)).stroke({ width: width * (1 - p) + 0.5, color, alpha: 1 - p });
    });
  }

  burst(x: number, y: number, color: number, count = 8, speed = 60): void {
    if (this.reducedMotion) count = Math.min(count, 3);
    for (let i = 0; i < count; i++) {
      const g = new Graphics().circle(0, 0, 2 + Math.random() * 2).fill(color);
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.5 + Math.random());
      g.position.set(x, y);
      this.add(g, 0.45 + Math.random() * 0.2, (p, dt) => {
        g.x += Math.cos(a) * v * dt;
        g.y += Math.sin(a) * v * dt;
        g.alpha = 1 - p;
      });
    }
  }

  spark(x: number, y: number): void {
    const g = new Graphics();
    g.position.set(x, y);
    this.add(g, 0.14, (p) => {
      g.clear();
      g.star(0, 0, 4, 7 * (0.6 + p), 2.5).fill({ color: 0xffffff, alpha: 1 - p });
    });
  }

  update(dt: number): void {
    for (const fx of this.items) {
      fx.life += dt;
      fx.update(Math.min(1, fx.life / fx.max), dt);
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].life >= this.items[i].max) {
        this.items[i].node.destroy();
        this.items.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const fx of this.items) fx.node.destroy();
    this.items.length = 0;
    this.numbers = 0;
  }
}
