/**
 * Base común de los efectos visuales de los eventos de arena (Congelación, Terremoto, Niebla y Raíces).
 * Solo LEE la partida: nunca cambia nada de la simulación. BattleRenderer crea la vista de la arena actual,
 * le pasa los eventos de cada paso y le pide cada fotograma la sacudida de cámara y el tinte del escenario.
 */
import { Container, type Texture } from 'pixi.js';
import type { GameEvent, World } from '../../../sim';
import type { Projection } from '../../maps/projection';
import type { CombatFx } from '../CombatFx';

export interface UnitInfo {
  x: number;
  y: number;
  height: number;
}

export interface EventViewDeps {
  proj: Projection;
  combat: CombatFx;
  /** Capa de las figuras (ordenada por profundidad): ahí van hielo, raíces y auras. */
  units: Container;
  glow: Texture;
  soft: Texture;
  reduced: boolean;
  getUnit: (id: number) => UnitInfo | null;
}

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export abstract class ArenaEventView {
  /** Bajo las figuras. */
  readonly ground = new Container();
  /** Sobre las figuras. */
  readonly air = new Container();
  /** Tinte del escenario (mapa y faros): color y fuerza 0–1. Las figuras no se tiñen. */
  tintColor = 0xffffff;
  tintAmount = 0;
  /** Pide que los faros tiemblen este fotograma (terremoto). */
  tremble = false;

  constructor(protected readonly d: EventViewDeps) {}

  /** Segundos desde el inicio de la activación en curso (interpolado), o null si no hay ninguna. */
  protected eventTime(world: World, alpha: number): number | null {
    const ev = world.mapEvent;
    if (!ev || ev.activeSince === null) return null;
    return world.time + alpha * world.dt - ev.activeSince;
  }

  /** Puntos (px) de un círculo de la simulación proyectado sobre la imagen del mapa. */
  protected ring(cx: number, cy: number, r: number, n = 64): number[] {
    const pts: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(this.d.proj.x(cx + Math.cos(a) * r), this.d.proj.y(cy + Math.sin(a) * r));
    }
    return pts;
  }

  /** Acerca suavemente el tinte a su objetivo. */
  protected easeTint(target: number, dt: number, speed = 8): void {
    this.tintAmount += (target - this.tintAmount) * Math.min(1, dt * speed);
  }

  abstract handle(events: GameEvent[]): void;
  /** Devuelve la sacudida de cámara que pide este fotograma. */
  abstract update(world: World, alpha: number, dt: number, time: number): number;

  destroy(): void {
    this.ground.destroy({ children: true });
    this.air.destroy({ children: true });
  }
}
