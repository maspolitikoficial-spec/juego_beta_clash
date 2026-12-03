/**
 * Efecto del hechizo ECLIPSE (referencia del usuario: lámina "Eclipse — efecto y animación", 12 fotogramas).
 * La simulación aplica el daño y los estados; aquí solo se dibuja, leyendo el evento 'spell' y heldTicks/disarmTicks.
 *  1. Aparición (0–0,45 s): asoma un disco negro con un filo de luz morada sobre el centro de la zona.
 *  2. Eclipse total (0,45–1,1 s): corona brillante, destello y anillo que barre la zona; humo morado en el borde.
 *  3. Disolución (1,1–1,8 s): el disco se deshace en jirones de humo.
 *  4. Zona (5 s): el suelo queda en penumbra morada con un anillo que late y se apaga al final.
 * Cada tropa atrapada lleva encima una luna con su barra: morada mientras no puede atacar, lila cuando ya puede.
 */
import { Container, Graphics } from 'pixi.js';
import type { Projection } from '../maps/projection';
import type { GameEvent, World } from '../../sim';
import { getVisual } from './units/visuals';

const VIOLET = 0xa855f7;
const LILAC = 0xd8b4fe;
const CORE = 0x0b0614;
const HOT = 0xf0abfc;

interface Cast {
  x: number;
  y: number;
  rx: number;
  ry: number;
  t: number;
  life: number;
  smoke: { a: number; r: number; s: number; v: number }[];
  motes: { a: number; r: number; v: number; s: number }[];
}

const easeOut = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

export class EclipseView {
  /** Suelo (debajo de las tropas) y cielo (encima). */
  readonly ground = new Container();
  readonly air = new Container();
  private readonly gGround = new Graphics();
  private readonly gAir = new Graphics();
  private readonly gMarks = new Graphics();
  private casts: Cast[] = [];

  constructor(private readonly proj: Projection, private readonly reduced: boolean) {
    this.ground.addChild(this.gGround);
    this.air.addChild(this.gAir, this.gMarks);
  }

  handle(events: GameEvent[], world: World): void {
    for (const ev of events) {
      if (ev.type !== 'spell') continue;
      const p = this.proj;
      const rx = Math.abs(p.x(ev.pos.x + ev.radius) - p.x(ev.pos.x - ev.radius)) / 2;
      const ry = Math.abs(p.y(ev.pos.y + ev.radius) - p.y(ev.pos.y - ev.radius)) / 2;
      const def = world.content.characters[ev.defId];
      const life = (def?.spell?.immobile ?? 5) + 0.3;
      const n = this.reduced ? 10 : 34;
      this.casts.push({
        x: p.x(ev.pos.x), y: p.y(ev.pos.y), rx, ry, t: 0, life,
        smoke: Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + Math.random() * 0.3, r: 0.85 + Math.random() * 0.25, s: 0.5 + Math.random() * 0.8, v: 0.2 + Math.random() * 0.5 })),
        motes: Array.from({ length: this.reduced ? 6 : 22 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), v: 10 + Math.random() * 26, s: 1 + Math.random() * 2 })),
      });
    }
  }

  /** Devuelve la sacudida de cámara deseada. */
  update(world: World, alpha: number, dt: number, time: number): number {
    const g = this.gGround;
    const a = this.gAir;
    g.clear();
    a.clear();
    let shake = 0;
    for (const c of this.casts) {
      c.t += dt;
      const t = c.t;
      const fadeOut = clamp01((c.life - t) / 0.8);
      // --- Suelo en penumbra con anillo que late ---
      const grow = easeOut(t / 0.55);
      const rx = c.rx * (0.25 + 0.75 * grow);
      const ry = c.ry * (0.25 + 0.75 * grow);
      g.ellipse(c.x, c.y, rx, ry).fill({ color: 0x1a0830, alpha: 0.42 * fadeOut });
      g.ellipse(c.x, c.y, rx * 0.72, ry * 0.72).fill({ color: 0x2e1065, alpha: 0.22 * fadeOut });
      const pulse = 0.65 + 0.35 * Math.sin(time * 5 + c.x * 0.01);
      g.ellipse(c.x, c.y, rx, ry).stroke({ width: 7, color: VIOLET, alpha: 0.28 * fadeOut * pulse });
      g.ellipse(c.x, c.y, rx, ry).stroke({ width: 2.5, color: HOT, alpha: 0.9 * fadeOut });
      // Humo morado que se arremolina en el borde.
      for (const s of c.smoke) {
        const ang = s.a + t * s.v * 0.5;
        const px = c.x + Math.cos(ang) * rx * s.r;
        const py = c.y + Math.sin(ang) * ry * s.r;
        const size = (6 + 10 * s.s) * (this.proj.unit / 40) * (0.6 + 0.4 * grow);
        g.circle(px, py, size).fill({ color: 0x4c1d95, alpha: 0.22 * fadeOut });
        g.circle(px, py - size * 0.3, size * 0.55).fill({ color: 0x7e22ce, alpha: 0.18 * fadeOut });
      }
      // Motas que suben desde el suelo.
      for (const m of c.motes) {
        const rr = Math.sqrt(m.r);
        const px = c.x + Math.cos(m.a) * rx * rr;
        const rise = ((t * m.v) % 60);
        const py = c.y + Math.sin(m.a) * ry * rr - rise;
        g.circle(px, py, m.s).fill({ color: LILAC, alpha: 0.7 * fadeOut * (1 - rise / 60) });
      }
      // --- El disco del eclipse sobre la zona ---
      // El disco flota sobre la zona, sin salirse por arriba del mapa.
      const sky = Math.max(c.rx * 0.42 * 1.8, c.y - c.ry * 1.25);
      const appear = easeOut(t / 0.45);
      const dissolve = clamp01((t - 1.1) / 0.7);
      if (dissolve < 1) {
        const R = c.rx * 0.42 * (0.55 + 0.45 * appear);
        const k = 1 - dissolve;
        // Corona: varias capas de luz.
        const flare = t > 0.45 && t < 1.1 ? 1 + 0.25 * Math.sin((t - 0.45) * 14) : 1;
        a.circle(c.x, sky, R * 1.55 * flare).fill({ color: VIOLET, alpha: 0.12 * k * appear });
        a.circle(c.x, sky, R * 1.25 * flare).fill({ color: 0xc026d3, alpha: 0.2 * k * appear });
        a.circle(c.x, sky, R * 1.08).fill({ color: HOT, alpha: 0.75 * k * appear });
        a.circle(c.x, sky, R).fill({ color: CORE, alpha: 0.96 * k });
        // La luna tapa el sol de lado a centro (fotogramas 1–6).
        const slide = (1 - appear) * R * 0.9;
        if (slide > 0.5) a.circle(c.x + slide, sky - slide * 0.2, R * 1.1).fill({ color: 0x140a26, alpha: 0.9 });
        // Rayos de luz al llegar al eclipse total.
        if (t > 0.45 && t < 1.2) {
          const ray = clamp01((t - 0.45) / 0.2) * (1 - clamp01((t - 0.9) / 0.3));
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + t * 0.6;
            a.moveTo(c.x + Math.cos(ang) * R * 1.1, sky + Math.sin(ang) * R * 1.1)
              .lineTo(c.x + Math.cos(ang) * R * 1.9, sky + Math.sin(ang) * R * 1.9)
              .stroke({ width: 2, color: HOT, alpha: 0.6 * ray });
          }
        }
        // Jirones al deshacerse.
        if (dissolve > 0) {
          for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2;
            const d = R * (1 + dissolve * 1.6);
            a.circle(c.x + Math.cos(ang) * d, sky + Math.sin(ang) * d * 0.6, R * 0.35 * (1 - dissolve)).fill({ color: 0x6b21a8, alpha: 0.35 * (1 - dissolve) });
          }
        }
        // Columna de luz que baja hasta el suelo al caer el eclipse.
        if (t > 0.4 && t < 0.9) {
          const beam = 1 - Math.abs((t - 0.65) / 0.25);
          a.rect(c.x - R * 0.35, sky, R * 0.7, c.y - sky).fill({ color: HOT, alpha: 0.18 * beam });
          if (t - dt <= 0.5 && t > 0.5) shake = 6;
        }
      }
    }
    this.casts = this.casts.filter((c) => c.t < c.life);

    // --- Marcas sobre las tropas inmóviles ---
    const m = this.gMarks;
    m.clear();
    const u = this.proj.unit;
    for (const e of world.entities) {
      if (e.dead || e.heldTicks <= 0) continue;
      const x = this.proj.x(e.prevPos.x + (e.pos.x - e.prevPos.x) * alpha);
      const y = this.proj.y(e.prevPos.y + (e.pos.y - e.prevPos.y) * alpha);
      const top = y - getVisual(e.defId).height * u - u * 0.25;
      const disarmed = e.disarmTicks > 0;
      const r = Math.max(6, u * 0.22);
      // Luna creciente.
      m.circle(x - r * 1.3, top, r + 2).fill({ color: 0x1e1033, alpha: 0.9 }).stroke({ width: 1.5, color: disarmed ? HOT : LILAC });
      m.circle(x - r * 1.3, top, r * 0.72).fill({ color: disarmed ? HOT : LILAC });
      m.circle(x - r * 1.0, top - r * 0.18, r * 0.62).fill({ color: 0x1e1033 });
      // "Pausa" mientras no puede atacar.
      if (disarmed) {
        m.rect(x - r * 0.05, top - r * 0.6, r * 0.32, r * 1.2).fill({ color: 0xffffff });
        m.rect(x + r * 0.5, top - r * 0.6, r * 0.32, r * 1.2).fill({ color: 0xffffff });
      }
      // Barra del tiempo que le queda inmóvil.
      const frac = e.heldTicks / (5 / world.dt);
      const bw = r * 4.2;
      m.roundRect(x - bw / 2, top + r + 4, bw, 4, 2).fill({ color: 0x000000, alpha: 0.6 });
      m.roundRect(x - bw / 2, top + r + 4, bw * Math.min(1, frac), 4, 2).fill({ color: disarmed ? VIOLET : LILAC });
    }
    return shake;
  }

  clear(): void {
    this.casts = [];
    this.gGround.clear();
    this.gAir.clear();
    this.gMarks.clear();
  }
}
