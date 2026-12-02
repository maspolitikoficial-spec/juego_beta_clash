/**
 * Faro vivo sobre el mapa pintado.
 *
 * Los faros vienen pintados en la imagen de cada mapa. Para poder moverlos sin redibujar nada, se recorta
 * el trozo de la propia imagen donde está el faro y se coloca encima, exactamente en su sitio y con bordes
 * suavizados: mientras no pasa nada es invisible (idéntico al mapa). Así puede:
 *  - temblar y destellar al recibir cada golpe (y soltar esquirlas de piedra),
 *  - mostrar daño progresivo: grietas y humo (dañado), más grietas, fuego y una columna de humo (muy dañado),
 *  - derrumbarse: retumba, la parte alta se parte en pedazos que caen con física, queda el muñón roto con
 *    escombros, y el hueco se rellena con el suelo de al lado (reflejado) para que no se vea el faro pintado.
 * Solo visual: no afecta a la partida.
 */
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { MAP_SIZE } from '../ambient/biomes';
import type { PhysicsFx } from './PhysicsFx';

export type FaroType = 'core' | 'post';

/** Tamaño del recorte respecto al radio visual: media anchura, alto por encima y por debajo del punto base. */
const BOX: Record<FaroType, { w: number; up: number; down: number }> = {
  post: { w: 1.65, up: 2.25, down: 1.85 },
  core: { w: 1.75, up: 2.9, down: 2.6 },
};

/** Máscara de bordes suaves (elipse o polígono) dibujada con capas concéntricas: funciona en cualquier navegador. */
type Shape = (ctx: CanvasRenderingContext2D, k: number) => void;

function softMask(w: number, h: number, shape: Shape, layers = 10): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(w / 2));
  c.height = Math.max(8, Math.round(h / 2));
  const ctx = c.getContext('2d')!;
  ctx.scale(c.width / w, c.height / h);
  ctx.fillStyle = `rgba(255,255,255,${1 / layers})`;
  for (let i = 0; i < layers; i++) {
    ctx.beginPath();
    shape(ctx, i / layers);
    ctx.fill();
  }
  return c;
}

/** Imagen del mapa (ya con el tratamiento HD-2D) de la que se recortan los faros. */
export type MapImage = CanvasImageSource & { width: number; height: number };

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** Rectángulo de esquinas redondeadas, metido hacia dentro `inset` píxeles. */
function roundedRect(ctx: CanvasRenderingContext2D, w: number, h: number, inset: number, radius: number): void {
  const x0 = inset;
  const y0 = inset;
  const x1 = w - inset;
  const y1 = h - inset;
  const r = Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2);
  ctx.moveTo(x0 + r, y0);
  ctx.lineTo(x1 - r, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
  ctx.lineTo(x1, y1 - r);
  ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
  ctx.lineTo(x0 + r, y1);
  ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
  ctx.lineTo(x0, y0 + r);
  ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
  ctx.closePath();
}

export class FaroView {
  /** Texturas creadas por este faro (se liberan al destruirlo). */
  private ownTextures: Texture[] = [];
  /** Capa del suelo (bajo las figuras): relleno, faro, muñón y escombros. */
  readonly root = new Container();
  private readonly body = new Container();
  private readonly patch: Sprite;
  private readonly flash: Sprite;
  private readonly cracks = new Graphics();
  private readonly fires: Sprite[] = [];
  private readonly box: { x0: number; y0: number; x1: number; y1: number };
  /** Escala textura → mapa. */
  private readonly sx: number;
  private readonly sy: number;
  private readonly ox: number;
  private readonly oy: number;
  private stage = 0;
  private kick = 0;
  private flashA = 0;
  private emitT = 0;
  private chipT = 0;
  private lean = 0;
  private state: 'alive' | 'rumble' | 'ruin' = 'alive';
  private stateT = 0;
  private ruinSmokeLeft = 0;

  constructor(
    private readonly mapTex: Texture,
    private readonly mapImg: MapImage,
    /** Punto base del faro en el mapa (px). */
    private readonly x: number,
    private readonly y: number,
    /** Radio visual (px). */
    private readonly r: number,
    private readonly type: FaroType,
    private readonly physics: PhysicsFx,
    glowTex: Texture,
    private readonly reduced: boolean,
  ) {
    const b = BOX[type];
    this.box = {
      x0: Math.max(0, x - r * b.w),
      x1: Math.min(MAP_SIZE.width, x + r * b.w),
      y0: Math.max(0, y - r * b.up),
      y1: Math.min(MAP_SIZE.height, y + r * b.down),
    };
    this.sx = mapTex.frame.width / MAP_SIZE.width;
    this.sy = mapTex.frame.height / MAP_SIZE.height;
    this.ox = mapTex.frame.x;
    this.oy = mapTex.frame.y;

    const { x0, y0, x1, y1 } = this.box;
    const w = x1 - x0;
    const h = y1 - y0;
    // El cuerpo gira y tiembla desde la base del faro.
    this.body.pivot.set(x, y);
    this.body.position.set(x, y);
    // Recortes con los bordes ya suavizados en un lienzo: sin máscaras de GPU, que fallan en algunos móviles.
    this.patch = this.softCut(x0, y0, w, h, (ctx, k) => {
      ctx.ellipse(w / 2, h / 2, (w / 2) * (1 - k * 0.22), (h / 2) * (1 - k * 0.16), 0, 0, Math.PI * 2);
    });
    this.flash = new Sprite(this.patch.texture);
    this.flash.position.set(x0, y0);
    this.flash.blendMode = 'add';
    this.flash.alpha = 0;
    this.body.addChild(this.patch, this.flash, this.cracks);
    for (let i = 0; i < 2; i++) {
      const f = new Sprite(glowTex);
      f.anchor.set(0.5);
      f.blendMode = 'add';
      f.tint = i ? 0xffd27a : 0xff6a1f;
      f.visible = false;
      f.position.set(x + (i ? 0.45 : -0.4) * r, y - r * (i ? 1.25 : 0.7));
      this.fires.push(f);
      this.body.addChild(f);
    }
    this.root.addChild(this.body);
  }

  /**
   * Recorta un trozo del mapa con bordes suaves (forma `shape`). Con `mirror`, en vez del trozo se pinta el
   * mapa reflejado respecto a esa vertical (para rellenar el hueco con el suelo de al lado).
   */
  private softCut(x: number, y: number, w: number, h: number, shape: Shape, mirror?: number, layers = 10): Sprite {
    const c = document.createElement('canvas');
    c.width = Math.max(4, Math.round(w));
    c.height = Math.max(4, Math.round(h));
    const ctx = c.getContext('2d')!;
    const kx = c.width / w;
    const ky = c.height / h;
    if (mirror == null) ctx.setTransform(kx, 0, 0, ky, -x * kx, -y * ky);
    else ctx.setTransform(-kx, 0, 0, ky, (2 * mirror - x) * kx, -y * ky);
    ctx.drawImage(this.mapImg, 0, 0, this.mapImg.width, this.mapImg.height, 0, 0, MAP_SIZE.width, MAP_SIZE.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(softMask(w, h, shape, layers), 0, 0, c.width, c.height);
    const tex = Texture.from(c);
    this.ownTextures.push(tex);
    const s = new Sprite(tex);
    s.position.set(x, y);
    s.scale.set(w / c.width, h / c.height);
    return s;
  }

  /** Recorta un rectángulo del mapa (en coordenadas de mapa) como sprite. */
  private cut(x: number, y: number, w: number, h: number): Sprite {
    const t = new Texture({
      source: this.mapTex.source,
      frame: new Rectangle(this.ox + x * this.sx, this.oy + y * this.sy, w * this.sx, h * this.sy),
    });
    const s = new Sprite(t);
    s.scale.set(1 / this.sx, 1 / this.sy);
    return s;
  }

  get top(): number {
    return this.y - this.r * (this.type === 'core' ? 2.3 : 1.8);
  }

  /** Vida restante (0..1): decide el estado de daño. */
  setHp(frac: number): void {
    const stage = frac <= 0.33 ? 2 : frac <= 0.66 ? 1 : 0;
    while (this.stage < stage) {
      this.stage++;
      this.addCracks(this.stage === 1 ? 3 : 5);
      this.burstStones(this.stage === 1 ? 10 : 18, 0.9);
      this.patch.tint = this.stage === 1 ? 0xeae2da : 0xc9bdb3;
      if (this.stage === 2) {
        this.lean = (Math.random() < 0.5 ? -1 : 1) * 0.035;
        for (const f of this.fires) f.visible = true;
      }
    }
  }

  /** Grietas oscuras con filo claro, que bajan desde arriba del faro. */
  private addCracks(n: number): void {
    const g = this.cracks;
    const r = this.r;
    const k = this.type === 'core' ? 1.25 : 1;
    for (let i = 0; i < n; i++) {
      let px = this.x + rand(-0.7, 0.7) * r * k;
      let py = this.y - rand(0.6, 1.7) * r * k;
      const pts: number[] = [px, py];
      const segs = 4 + Math.floor(Math.random() * 3);
      for (let s = 0; s < segs; s++) {
        px += rand(-0.22, 0.22) * r;
        py += rand(0.14, 0.28) * r;
        pts.push(px, py);
      }
      // Grosor pensado para verse en el móvil (el mapa se dibuja a ~1/3 de su tamaño).
      g.poly(pts.map((v, j) => (j % 2 ? v + r * 0.05 : v + r * 0.03)), false).stroke({ width: r * 0.09, color: 0xffe9c4, alpha: 0.35, cap: 'round', join: 'round' });
      g.poly(pts, false).stroke({ width: r * 0.11, color: 0x120d0a, alpha: 0.9, cap: 'round', join: 'round' });
      // Ramita lateral.
      const m = 2 + Math.floor(Math.random() * (pts.length / 2 - 2));
      g.moveTo(pts[m * 2], pts[m * 2 + 1])
        .lineTo(pts[m * 2] + rand(-0.3, 0.3) * r, pts[m * 2 + 1] + rand(0.05, 0.2) * r)
        .stroke({ width: r * 0.07, color: 0x120d0a, alpha: 0.85, cap: 'round' });
    }
  }

  /** Golpe recibido: sacudida, destello y alguna esquirla. */
  hit(): void {
    if (this.state !== 'alive') return;
    this.kick = Math.min(1.4, this.kick + 0.7);
    this.flashA = Math.max(this.flashA, 0.32);
    if (this.chipT <= 0) {
      this.chipT = 0.25;
      this.burstStones(this.reduced ? 2 : 4, 0.5);
    }
  }

  private burstStones(n: number, power: number): void {
    this.physics.burst(this.x + rand(-0.4, 0.4) * this.r, this.y, this.y - this.top, n, {
      tex: this.physics.tex.square, tint: Math.random() < 0.5 ? 0x8b8478 : 0x6d685f, speed: 160 * power, up: 260 * power,
      life: [0.9, 1.6], scale: 0.45, gravity: 1300, bounce: 0.35,
    });
  }

  /** Empieza el derrumbe. */
  collapse(): void {
    if (this.state !== 'alive') return;
    this.state = 'rumble';
    this.stateT = 0;
    this.flashA = 0.5;
    for (const f of this.fires) f.visible = true;
  }

  get collapsing(): boolean {
    return this.state === 'rumble';
  }

  update(dt: number, time: number): void {
    this.stateT += dt;
    this.chipT -= dt;
    this.kick = Math.max(0, this.kick - dt * 4);
    this.flashA = Math.max(0, this.flashA - dt * 2.2);
    this.flash.alpha = this.flashA;

    if (this.state === 'alive' || this.state === 'rumble') {
      const rumble = this.state === 'rumble' ? 1.5 + this.stateT * 4 : 0;
      const shake = (this.kick + rumble) * 2.2;
      this.body.position.set(this.x + Math.sin(time * 71) * shake, this.y + Math.sin(time * 53) * shake * 0.4);
      this.body.rotation = this.lean + Math.sin(time * 37) * shake * 0.004 + (this.state === 'rumble' ? this.stateT * 0.06 * Math.sign(this.lean || 1) : 0);
      for (const [i, f] of this.fires.entries()) {
        if (!f.visible) continue;
        const s = this.r * (i ? 1.3 : 1.7) * (0.85 + 0.25 * Math.sin(time * (9 + i * 4)) + Math.random() * 0.1);
        f.width = f.height = s;
        f.alpha = 0.7 + Math.random() * 0.25;
      }
      this.emit(dt);
      if (this.state === 'rumble') {
        if (Math.random() < dt * 30) this.dust(2, 0.6);
        if (this.stateT > 0.45) this.fall();
      }
      return;
    }
    // Ruinas: humo que va menguando y alguna brasa.
    this.ruinSmokeLeft -= dt;
    this.emitT -= dt;
    if (this.emitT <= 0) {
      this.emitT = this.ruinSmokeLeft > 0 ? 0.5 : 2.2;
      this.smoke(this.y - this.r * 0.5, this.ruinSmokeLeft > 0 ? 0x3a3540 : 0x5a5560, this.ruinSmokeLeft > 0 ? 0.28 : 0.14);
      if (this.ruinSmokeLeft > 0) this.ember(this.y - this.r * 0.4);
    }
  }

  /** Humo y fuego según el daño. */
  private emit(dt: number): void {
    if (this.stage === 0 && this.state === 'alive') return;
    this.emitT -= dt;
    if (this.emitT > 0) return;
    const heavy = this.stage === 2 || this.state === 'rumble';
    // Humo discreto: que se note el daño sin tapar el campo de batalla.
    this.emitT = (heavy ? 0.35 : 0.8) * (this.reduced ? 2 : 1);
    this.smoke(this.top, heavy ? 0x2a2530 : 0x625d68, heavy ? 0.34 : 0.24);
    if (heavy) {
      this.ember(this.top + this.r * 0.4);
      this.ember(this.top + this.r * 0.9);
    } else if (Math.random() < 0.6) this.spark();
  }

  private smoke(z0: number, tint: number, alpha: number): void {
    this.physics.add({
      tex: this.physics.tex.soft, x: this.x + rand(-0.35, 0.35) * this.r, y: this.y, z: this.y - z0,
      vx: rand(10, 30), vy: 0, vz: rand(30, 60), tint, alpha, scale: this.r / 110, scaleTo: this.r / 48,
      gravity: -25, drag: 0.6, life: rand(1.4, 2.0), fade: 1.0, ground: false,
    });
  }

  private ember(z0: number): void {
    this.physics.add({
      tex: this.physics.tex.soft, x: this.x + rand(-0.5, 0.5) * this.r, y: this.y, z: this.y - z0,
      vx: rand(-20, 20), vy: 0, vz: rand(50, 110), tint: Math.random() < 0.5 ? 0xff8a3d : 0xffd27a, additive: true,
      scale: 0.26, scaleTo: 0.06, gravity: -40, flutter: 25, life: rand(0.9, 1.6), ground: false,
    });
  }

  private spark(): void {
    this.physics.add({
      tex: this.physics.tex.star, x: this.x + rand(-0.6, 0.6) * this.r, y: this.y, z: this.y - this.top + rand(-0.6, 0.2) * this.r,
      vx: rand(-60, 60), vy: rand(-20, 20), vz: rand(60, 160), tint: 0xffe2a8, additive: true, scale: 0.6, scaleTo: 0.08,
      gravity: 500, life: 0.5, ground: false,
    });
  }

  private dust(n: number, power: number): void {
    this.physics.burst(this.x + rand(-0.6, 0.6) * this.r, this.y + rand(-0.2, 0.3) * this.r, 4, n, {
      tex: this.physics.tex.soft, tint: 0xb9ae9c, alpha: 0.25, speed: 140 * power, up: 50 * power, life: [1.0, 1.8],
      scale: this.r / 90, scaleTo: this.r / 34, gravity: -30, drag: 1.4, ground: false,
    });
  }

  /** La parte alta cae a trozos; queda el muñón y los escombros sobre el suelo de al lado. */
  private fall(): void {
    this.state = 'ruin';
    this.stateT = 0;
    this.ruinSmokeLeft = 4;
    const { x0, y0, x1, y1 } = this.box;
    const w = x1 - x0;
    const r = this.r;
    const stumpTop = this.y - r * (this.type === 'core' ? 0.9 : 0.55);

    // 1) Relleno: el suelo del lado interior del mapa, reflejado sobre el hueco.
    // Un poco más grande que el faro para tapar también las copas y faroles de los bordes.
    const cy0 = Math.max(0, y0 - r * 0.3);
    const ch = y1 - cy0;
    const inner = this.x < MAP_SIZE.width / 2 ? 1 : -1;
    const band = Math.min(w, ch) * 0.16;
    const cover = this.softCut(x0, cy0, w, ch, (ctx, k) => roundedRect(ctx, w, ch, band * (1 - k), band * 2), inner > 0 ? x1 : x0);
    this.root.addChildAt(cover, 0);

    // 2) Trozos de la parte alta con física.
    const cols = 5;
    const rows = 6;
    const fx0 = this.x - r * 1.15;
    const fw = (r * 2.3) / cols;
    const fh = (stumpTop - y0) / rows;
    if (fh > 2) {
      for (let row = 0; row < rows; row++) {
        for (let c = 0; c < cols; c++) {
          const px = fx0 + c * fw;
          const py = y0 + row * fh;
          const piece = this.cut(px, py, fw, fh);
          const out = (px + fw / 2 - this.x) / r;
          this.physics.add({
            tex: piece.texture, x: px + fw / 2, y: this.y + rand(-0.3, 0.4) * r, z: this.y - (py + fh / 2),
            vx: out * 90 + rand(-50, 50) + this.lean * 900, vy: rand(-40, 50), vz: rand(-40, 160) - row * 15,
            vrot: rand(-5, 5), scale: 1 / this.sx, gravity: 1250, bounce: 0.3, friction: 4.5,
            life: rand(2.2, 3.2), fade: 0.9,
          });
          piece.destroy();
        }
      }
    }
    this.patch.visible = false;
    this.flash.visible = false;
    this.cracks.visible = false;
    for (const f of this.fires) f.visible = false;
    this.body.rotation = 0;
    this.body.position.set(this.x, this.y);

    // 3) Muñón: la base del faro con el borde superior roto, oscurecida.
    const sh = y1 - stumpTop;
    const teeth = 7;
    const jag = Array.from({ length: teeth + 1 }, (_, i) => [i / teeth, i % 2 ? rand(0.12, 0.28) : rand(0, 0.08)]);
    const stump = this.softCut(x0, stumpTop, w, sh, (ctx, k) => {
      const ix = w * (0.18 + k * 0.08);
      const ax = w - ix * 2;
      ctx.moveTo(ix, sh * (jag[0][1] + k * 0.05));
      for (const [t, d] of jag) ctx.lineTo(ix + t * ax, sh * (d + k * 0.05));
      ctx.lineTo(w - ix, sh * (0.92 - k * 0.12));
      ctx.lineTo(ix, sh * (0.92 - k * 0.12));
      ctx.closePath();
    }, 6);
    stump.tint = 0xa49a90;
    this.root.addChild(stump);

    // 4) Escombros y polvo.
    const rubble = new Graphics();
    const n = this.type === 'core' ? 18 : 13;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const d = r * rand(0.2, 1.05);
      const s = r * rand(0.1, 0.22);
      const cx = this.x + Math.cos(a) * d;
      const cy = stumpTop + r * 0.35 + Math.abs(Math.sin(a)) * d * 0.45;
      rubble.roundRect(cx - s, cy - s * 0.6, s * 2, s * 1.3, s * 0.4)
        .fill(i % 3 === 0 ? 0x5d584f : i % 2 ? 0x8a8478 : 0x6d685f)
        .stroke({ width: 1.5, color: 0x1a1612, alpha: 0.8 });
      rubble.rect(cx - s * 0.7, cy - s * 0.55, s * 1.2, s * 0.25).fill({ color: 0xffffff, alpha: 0.18 });
    }
    // Hollín en el suelo.
    rubble.ellipse(this.x, this.y + r * 0.2, r * 1.3, r * 0.5).fill({ color: 0x0d0b12, alpha: 0.28 });
    this.root.addChild(rubble);
    this.dust(this.reduced ? 5 : 9, 1.4);
    this.physics.burst(this.x, this.y, r * 1.2, this.reduced ? 12 : 26, {
      tex: this.physics.tex.square, tint: 0x8b8478, speed: 300, up: 420, life: [1.4, 2.4], scale: 0.8, gravity: 1300, bounce: 0.35,
    });
  }

  destroy(): void {
    this.root.destroy({ children: true });
    // Los recortes con borde suave son lienzos propios: hay que liberarlos (los demás comparten la textura del mapa).
    for (const t of this.ownTextures) t.destroy(true);
    this.ownTextures = [];
  }
}
