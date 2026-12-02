/**
 * Despliegue, con controles distintos según la plataforma (input/platform.ts):
 *
 * MÓVIL (dedo)
 * - Arrastrar una carta al campo y soltar. Mientras se arrastra, el punto de despliegue va un poco POR ENCIMA del dedo
 *   para que el dedo no tape dónde caerá la tropa. Soltar fuera del campo (o sobre la mano) cancela.
 * - Tocar una carta y luego tocar el campo (ahí se usa el punto exacto del toque).
 * - Vibración breve al desplegar; doble vibración si no se puede.
 *
 * PC (ratón y teclado)
 * - Teclas 1–4 o Q, W, E, R para elegir carta; la rueda del ratón sobre el campo cambia de carta.
 * - Vista previa bajo el cursor y cursor que indica si se puede soltar ahí; clic izquierdo despliega.
 * - Clic derecho o Esc cancelan la carta elegida; Esc sin carta, Espacio o P pausan.
 */
import { checkDeploy, type DeployError, type World } from '../../sim';
import type { DeployPreview } from '../render/BattleRenderer';
import { haptic } from './platform';

export interface DeployInputOptions {
  canvas: HTMLCanvasElement;
  /** Tamaño del lienzo lógico (la imagen del mapa). */
  imageSize: { width: number; height: number };
  /** Convierte un píxel del mapa en casillas de la simulación. */
  toSim(px: number, py: number): { x: number; y: number } | null;
  getWorld(): World;
  onDeploy(index: number, x: number, y: number): void;
  onPreview(p: DeployPreview | null): void;
  onSelect(index: number): void;
  onReject(reason: DeployError): void;
  /** Pausa/continúa (PC: Espacio, P o Esc sin carta elegida). */
  onPause?(): void;
}

/** Elevación del punto de despliegue sobre el dedo al arrastrar (fracción del alto del campo). */
const TOUCH_LIFT = 0.075;
const KEYS: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, q: 0, w: 1, e: 2, r: 3 };

interface Drag {
  index: number;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  moved: boolean;
  wasSelected: boolean;
}

export class DeployInput {
  private selected = -1;
  private drag: Drag | null = null;

  constructor(private readonly o: DeployInputOptions) {
    o.canvas.addEventListener('pointerdown', this.onCanvasDown);
    o.canvas.addEventListener('pointermove', this.onCanvasHover);
    o.canvas.addEventListener('pointerleave', this.onCanvasLeave);
    o.canvas.addEventListener('contextmenu', this.onContext);
    o.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    this.o.canvas.removeEventListener('pointerdown', this.onCanvasDown);
    this.o.canvas.removeEventListener('pointermove', this.onCanvasHover);
    this.o.canvas.removeEventListener('pointerleave', this.onCanvasLeave);
    this.o.canvas.removeEventListener('contextmenu', this.onContext);
    this.o.canvas.removeEventListener('wheel', this.onWheel);
    this.o.canvas.classList.remove('can-deploy', 'cant-deploy');
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragEnd);
  }

  /** Llamado por la interfaz al pulsar una carta. */
  cardDown(index: number, ev: PointerEvent): void {
    ev.preventDefault();
    const wasSelected = this.selected === index;
    this.select(index);
    this.drag = { index, pointerId: ev.pointerId, touch: ev.pointerType !== 'mouse', startX: ev.clientX, startY: ev.clientY, moved: false, wasSelected };
    window.addEventListener('pointermove', this.onDragMove);
    window.addEventListener('pointerup', this.onDragEnd);
    window.addEventListener('pointercancel', this.onDragEnd);
  }

  private select(index: number): void {
    this.selected = index;
    this.o.onSelect(index);
    if (index < 0) {
      this.o.onPreview(null);
      this.cursor(null);
    }
  }

  /** Casilla bajo el puntero; `lift` sube el punto (arrastre con el dedo). */
  private toTile(ev: PointerEvent | MouseEvent, lift = false): { x: number; y: number } | null {
    const r = this.o.canvas.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return null;
    const { width, height } = this.o.imageSize;
    const y = Math.max(r.top, ev.clientY - (lift ? r.height * TOUCH_LIFT : 0));
    return this.o.toSim(((ev.clientX - r.left) / r.width) * width, ((y - r.top) / r.height) * height);
  }

  private preview(index: number, t: { x: number; y: number } | null): void {
    const world = this.o.getWorld();
    const defId = world.players[0].hand[index];
    if (!t || !defId) {
      this.cursor(null);
      return this.o.onPreview(null);
    }
    const error = checkDeploy(world, 0, index, t.x, t.y);
    this.cursor(!error);
    this.o.onPreview({ defId, x: t.x, y: t.y, error });
  }

  /** PC: el cursor indica si se puede desplegar donde está. */
  private cursor(ok: boolean | null): void {
    const c = this.o.canvas.classList;
    c.toggle('can-deploy', ok === true);
    c.toggle('cant-deploy', ok === false);
  }

  private tryDeploy(index: number, t: { x: number; y: number }): void {
    const world = this.o.getWorld();
    const err = checkDeploy(world, 0, index, t.x, t.y);
    if (err) {
      haptic([12, 40, 12]);
      this.o.onReject(err);
      return;
    }
    haptic(15);
    this.o.onDeploy(index, t.x, t.y);
    this.select(-1);
  }

  private onDragMove = (ev: PointerEvent): void => {
    const d = this.drag;
    if (!d || ev.pointerId !== d.pointerId) return;
    if (!d.moved && Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) > 8) d.moved = true;
    if (d.moved) this.preview(d.index, this.toTile(ev, d.touch));
  };

  private onDragEnd = (ev: PointerEvent): void => {
    const d = this.drag;
    if (!d || ev.pointerId !== d.pointerId) return;
    this.drag = null;
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragEnd);
    const t = this.toTile(ev, d.touch);
    if (d.moved && t && ev.type === 'pointerup') this.tryDeploy(d.index, t);
    else if (!d.moved && d.wasSelected) this.select(-1); // segundo toque en la misma carta: cancelar
    // Al soltar ya no hay dedo ni cursor arrastrando: la vista previa reaparece al volver a pasar por el campo.
    this.o.onPreview(null);
  };

  private onCanvasDown = (ev: PointerEvent): void => {
    if (ev.button === 2) return; // clic derecho: lo gestiona onContext
    if (this.drag || this.selected < 0) return;
    const t = this.toTile(ev);
    if (t) this.tryDeploy(this.selected, t);
  };

  private onCanvasHover = (ev: PointerEvent): void => {
    if (this.drag || this.selected < 0 || ev.pointerType === 'touch') return;
    this.preview(this.selected, this.toTile(ev));
  };

  private onCanvasLeave = (): void => {
    if (!this.drag) {
      this.o.onPreview(null);
      this.cursor(null);
    }
  };

  /** PC: clic derecho cancela la carta elegida (en vez de abrir el menú del navegador). */
  private onContext = (ev: MouseEvent): void => {
    ev.preventDefault();
    this.select(-1);
  };

  /** PC: la rueda sobre el campo recorre las cartas de la mano. */
  private onWheel = (ev: WheelEvent): void => {
    if (ev.ctrlKey) return;
    ev.preventDefault();
    const n = this.o.getWorld().players[0].hand.length;
    if (!n) return;
    const dir = ev.deltaY > 0 ? 1 : -1;
    const next = this.selected < 0 ? (dir > 0 ? 0 : n - 1) : (this.selected + dir + n) % n;
    this.select(next);
    this.preview(next, this.toTile(ev));
  };

  private onKey = (ev: KeyboardEvent): void => {
    if (ev.target instanceof HTMLInputElement || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const k = ev.key.toLowerCase();
    if (k in KEYS) {
      const i = KEYS[k];
      this.select(this.selected === i ? -1 : i);
    } else if (ev.key === 'Escape') {
      if (this.selected >= 0) this.select(-1);
      else this.o.onPause?.();
    } else if (ev.key === ' ' || k === 'p') {
      ev.preventDefault();
      this.o.onPause?.();
    }
  };
}
