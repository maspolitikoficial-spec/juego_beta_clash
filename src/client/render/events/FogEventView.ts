/**
 * Efectos de la NIEBLA TÓXICA de la arena Ceniza (referencia: lámina del usuario, ver docs/decisiones.md).
 * La vida la quita la simulación en pasos fijos; aquí solo se dibuja. La niebla no tapa a los personajes:
 * la capa densa va bajo las figuras y por encima solo pasan velos muy transparentes.
 *  1. Aviso (0–0,5 s): el ambiente se oscurece y suben hilos de humo violeta.
 *  2. Impacto inicial (0,5–0,7 s): estallidos de energía púrpura en varios puntos; empieza el daño.
 *  3. Expansión (0,7–1,2 s): la nube cubre la arena desde esos puntos; partículas tóxicas.
 *  4. Daño progresivo (5 s): la niebla se queda, burbujas y calaveritas alrededor de las tropas afectadas;
 *     las de Ceniza llevan un aura violeta protectora.
 *  5. Disipación (0,8 s): la niebla pierde densidad sin cortes.
 *  6. Recuperación: el escenario vuelve a su luz.
 */
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { FOG, isImmuneTo, type GameEvent, type World } from '../../../sim';
import { MAP_SIZE } from '../../ambient/biomes';
import { ArenaEventView, clamp01, rand, type EventViewDeps } from './ArenaEventView';

const P1 = FOG.warn;
const P2 = P1 + FOG.impact;
const P3 = P2 + FOG.expand;
const DMG_END = P1 + FOG.duration;
const END = DMG_END + FOG.dissipate;

const PURPLES = [0xc77dff, 0xe0aaff, 0xf0abfc, 0xb56cf0];

/** Calaverita de píxeles (símbolo de peligro), dibujada en un lienzo. */
function skullTexture(): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(4, 2, 8, 8);
  ctx.fillRect(3, 3, 10, 6);
  ctx.fillRect(5, 9, 6, 3);
  ctx.fillStyle = '#2a0a3a';
  ctx.fillRect(5, 5, 2, 2);
  ctx.fillRect(9, 5, 2, 2);
  ctx.fillRect(7, 10, 1, 2);
  ctx.fillRect(9, 10, 1, 2);
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  return t;
}

interface Cloud {
  s: Sprite;
  /** Punto de origen (px) y destino final. */
  ox: number;
  oy: number;
  tx: number;
  ty: number;
  size: number;
  drift: number;
  phase: number;
  peak: number;
}

export class FogEventView extends ArenaEventView {
  private readonly under = new Container();
  private readonly over = new Container();
  private readonly auras = new Map<number, Graphics>();
  private clouds: Cloud[] = [];
  private readonly skull: Texture;
  private lastActivation = -1;
  private wispAcc = 0;
  private burst = false;

  constructor(d: EventViewDeps) {
    super(d);
    this.tintColor = 0x8f74b0;
    this.skull = skullTexture();
    this.ground.addChild(this.under);
    this.air.addChild(this.over);
  }

  handle(_events: GameEvent[]): void {
    /* El daño (barras de vida) ya lo refleja el renderizador con la vida real de cada tropa. */
  }

  private start(world: World): void {
    for (const c of this.clouds) c.s.destroy();
    this.clouds = [];
    this.burst = false;
    // Focos de la niebla: varios puntos del campo desde los que se expande.
    const origins = Array.from({ length: 5 }, () => ({ x: rand(0.15, 0.85) * MAP_SIZE.width, y: rand(0.15, 0.85) * MAP_SIZE.height }));
    const n = this.d.reduced ? 18 : 36;
    for (let i = 0; i < n; i++) {
      const o = origins[i % origins.length];
      const over = i % 4 === 0; // uno de cada cuatro pasa por delante, muy transparente
      const s = new Sprite(this.d.glow);
      s.anchor.set(0.5);
      s.tint = PURPLES[i % PURPLES.length];
      s.alpha = 0;
      (over ? this.over : this.under).addChild(s);
      this.clouds.push({
        s, ox: o.x, oy: o.y,
        tx: rand(0.02, 0.98) * MAP_SIZE.width, ty: rand(0.05, 0.95) * MAP_SIZE.height,
        size: rand(380, 680), drift: rand(-14, 14), phase: rand(0, 6.3), peak: over ? rand(0.16, 0.24) : rand(0.6, 0.85),
      });
    }
    void world;
  }

  update(world: World, alpha: number, dt: number, time: number): number {
    const t = this.eventTime(world, alpha);
    const ev = world.mapEvent;
    const { combat } = this.d;
    if (ev && t !== null && ev.activations !== this.lastActivation) {
      this.lastActivation = ev.activations;
      this.start(world);
    }
    const tt = t ?? Infinity;
    const density = this.d.reduced ? 0.5 : 1;
    let shake = 0;

    // Oscurecimiento violeta del escenario.
    let tint = 0;
    if (tt < P1) tint = 0.25 * (tt / P1);
    else if (tt < DMG_END) tint = 0.25 + 0.15 * clamp01((tt - P1) / (P3 - P1));
    else if (tt < END) tint = 0.4 * (1 - (tt - DMG_END) / FOG.dissipate);
    this.easeTint(tint, dt, 6);

    // 1. Hilos de humo violeta que suben del suelo.
    if (tt < P3) {
      this.wispAcc += 24 * density * dt;
      while (this.wispAcc >= 1) {
        this.wispAcc -= 1;
        combat.physics.add({
          tex: combat.physics.tex.soft, x: rand(0, MAP_SIZE.width), y: rand(0, MAP_SIZE.height), z: 0,
          vx: rand(-15, 15), vy: 0, vz: rand(25, 50), tint: PURPLES[Math.floor(rand(0, 4))], alpha: 0.35,
          scale: 0.2, scaleTo: 0.8, gravity: -15, drag: 1, life: rand(1, 1.6), fade: 0.7, ground: false,
        });
      }
    }

    // 2. Estallidos de energía púrpura en los focos.
    if (t !== null && tt >= P1 && !this.burst) {
      this.burst = true;
      shake = 5;
      const seen = new Set<string>();
      for (const c of this.clouds) {
        const key = `${c.ox}|${c.oy}`;
        if (seen.has(key)) continue;
        seen.add(key);
        combat.flash(c.ox, c.oy, 6, 0xc084fc, 2.2, 0.3);
        combat.physics.burst(c.ox, c.oy, 8, this.d.reduced ? 6 : 12, {
          tex: combat.physics.tex.star, tint: 0xe879f9, additive: true, speed: 160, up: 140, life: [0.5, 0.9], scale: 0.55, scaleTo: 0.05, gravity: 200, ground: false,
        });
      }
    }

    // 3–5. Nubes: se expanden desde los focos, se quedan ondulando y se disipan.
    for (const c of this.clouds) {
      let k = 0;
      let a = 0;
      if (tt >= P1 && tt < P3) {
        k = clamp01((tt - P1) / (P3 - P1));
        a = c.peak * k;
      } else if (tt >= P3 && tt < DMG_END) {
        k = 1;
        a = c.peak * (0.9 + 0.1 * Math.sin(time * 0.8 + c.phase));
      } else if (tt >= DMG_END && tt < END) {
        k = 1;
        a = c.peak * (1 - (tt - DMG_END) / FOG.dissipate);
      }
      const e = 1 - (1 - k) * (1 - k);
      c.s.position.set(c.ox + (c.tx - c.ox) * e + Math.sin(time * 0.35 + c.phase) * c.drift, c.oy + (c.ty - c.oy) * e);
      c.s.width = c.size * (0.3 + 0.7 * e);
      c.s.height = c.s.width * 0.55;
      c.s.alpha = a;
    }

    // 4. Partículas tóxicas y calaveritas junto a las tropas afectadas; aura violeta en las de Ceniza.
    const inFog = t !== null && tt >= P1 && tt < DMG_END;
    const auraOn = t !== null && tt < END;
    const seen = new Set<number>();
    if (auraOn) {
      for (const e of world.entities) {
        if (e.kind !== 'unit' || e.deployTimer > 0) continue;
        const u = this.d.getUnit(e.id);
        if (!u) continue;
        if (isImmuneTo(world, 'fog', e)) {
          seen.add(e.id);
          let g = this.auras.get(e.id);
          if (!g) {
            g = new Graphics();
            this.d.units.addChild(g);
            this.auras.set(e.id, g);
          }
          const r = u.height * 0.42;
          const pulse = 0.5 + 0.5 * Math.sin(time * 4 + e.id);
          const fadeA = tt < DMG_END ? clamp01((tt - P1 + 0.3) / 0.5) : 1 - (tt - DMG_END) / FOG.dissipate;
          g.clear()
            .ellipse(0, 0, r, r * 0.4).fill({ color: 0xc084fc, alpha: 0.12 * fadeA })
            .ellipse(0, 0, r, r * 0.4).stroke({ width: 2.5, color: 0xe9d5ff, alpha: (0.45 + 0.3 * pulse) * fadeA })
            .ellipse(0, -u.height * 0.02, r * 0.75, r * 0.3).stroke({ width: 1.5, color: 0xc084fc, alpha: 0.5 * fadeA });
          g.position.set(u.x, u.y);
          g.zIndex = u.y - 0.1;
          if (inFog && Math.random() < dt * 3) {
            combat.star(u.x + rand(-0.3, 0.3) * u.height, u.y, rand(0.2, 0.9) * u.height, 0xe9d5ff, 0.5);
          }
        } else if (inFog && e.toxic) {
          if (Math.random() < 3.5 * density * dt) {
            const skull = Math.random() < 0.18;
            combat.physics.add({
              tex: skull ? this.skull : combat.physics.tex.soft, x: u.x + rand(-0.35, 0.35) * u.height, y: u.y, z: rand(0.1, 0.6) * u.height,
              vx: rand(-10, 10), vy: 0, vz: rand(25, 45), tint: skull ? 0xf0abfc : PURPLES[Math.floor(rand(0, 4))], alpha: skull ? 0.9 : 0.6,
              scale: skull ? 1.3 : 0.12, scaleTo: skull ? 1.5 : 0.22, gravity: -12, life: rand(0.8, 1.3), fade: 0.5, ground: false, additive: !skull,
            });
          }
        }
      }
    }
    for (const [id, g] of this.auras) {
      if (!seen.has(id)) {
        g.destroy();
        this.auras.delete(id);
      }
    }
    if (t === null && this.clouds.length) {
      for (const c of this.clouds) c.s.destroy();
      this.clouds = [];
    }
    return shake;
  }

  destroy(): void {
    for (const g of this.auras.values()) g.destroy();
    this.auras.clear();
    for (const c of this.clouds) c.s.destroy();
    this.clouds = [];
    super.destroy();
  }
}
