/**
 * Despliegue con ratón, dedo o teclado:
 * - Arrastrar una carta al campo y soltar.
 * - Tocar una carta y después tocar el campo.
 * - Teclas 1-4 para elegir carta (Esc para cancelar) y clic en el campo.
 */
import { checkDeploy, type DeployError, type World } from '../../sim';
import type { DeployPreview } from '../render/BattleRenderer';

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
}

interface Drag {
  index: number;
  pointerId: number;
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
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    this.o.canvas.removeEventListener('pointerdown', this.onCanvasDown);
    this.o.canvas.removeEventListener('pointermove', this.onCanvasHover);
    this.o.canvas.removeEventListener('pointerleave', this.onCanvasLeave);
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
    this.drag = { index, pointerId: ev.pointerId, startX: ev.clientX, startY: ev.clientY, moved: false, wasSelected };
    window.addEventListener('pointermove', this.onDragMove);
    window.addEventListener('pointerup', this.onDragEnd);
    window.addEventListener('pointercancel', this.onDragEnd);
  }

  private select(index: number): void {
    this.selected = index;
    this.o.onSelect(index);
    if (index < 0) this.o.onPreview(null);
  }

  private toTile(ev: PointerEvent | MouseEvent): { x: number; y: number } | null {
    const r = this.o.canvas.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return null;
    const { width, height } = this.o.imageSize;
    return this.o.toSim(((ev.clientX - r.left) / r.width) * width, ((ev.clientY - r.top) / r.height) * height);
  }

  private preview(index: number, t: { x: number; y: number } | null): void {
    const world = this.o.getWorld();
    const defId = world.players[0].hand[index];
    if (!t || !defId) return this.o.onPreview(null);
    this.o.onPreview({ defId, x: t.x, y: t.y, error: checkDeploy(world, 0, index, t.x, t.y) });
  }

  private tryDeploy(index: number, t: { x: number; y: number }): void {
    const world = this.o.getWorld();
    const err = checkDeploy(world, 0, index, t.x, t.y);
    if (err) {
      this.o.onReject(err);
      return;
    }
    this.o.onDeploy(index, t.x, t.y);
    this.select(-1);
  }

  private onDragMove = (ev: PointerEvent): void => {
    const d = this.drag;
    if (!d || ev.pointerId !== d.pointerId) return;
    if (!d.moved && Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) > 8) d.moved = true;
    if (d.moved) this.preview(d.index, this.toTile(ev));
  };

  private onDragEnd = (ev: PointerEvent): void => {
    const d = this.drag;
    if (!d || ev.pointerId !== d.pointerId) return;
    this.drag = null;
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragEnd);
    const t = this.toTile(ev);
    if (d.moved && t && ev.type === 'pointerup') this.tryDeploy(d.index, t);
    else if (!d.moved && d.wasSelected) this.select(-1); // segundo toque en la misma carta: cancelar
    // Al soltar ya no hay dedo ni cursor arrastrando: la vista previa reaparece al volver a pasar por el campo.
    this.o.onPreview(null);
  };

  private onCanvasDown = (ev: PointerEvent): void => {
    if (this.drag || this.selected < 0) return;
    const t = this.toTile(ev);
    if (t) this.tryDeploy(this.selected, t);
  };

  private onCanvasHover = (ev: PointerEvent): void => {
    if (this.drag || this.selected < 0 || ev.pointerType === 'touch') return;
    this.preview(this.selected, this.toTile(ev));
  };

  private onCanvasLeave = (): void => {
    if (!this.drag) this.o.onPreview(null);
  };

  private onKey = (ev: KeyboardEvent): void => {
    const n = Number(ev.key);
    if (n >= 1 && n <= 4) this.select(this.selected === n - 1 ? -1 : n - 1);
    else if (ev.key === 'Escape') this.select(-1);
  };
}
