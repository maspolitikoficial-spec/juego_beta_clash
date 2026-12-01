/**
 * Proyección de la simulación sobre la imagen de cada mapa.
 *
 * La simulación es simétrica (justa para los dos jugadores). Las imágenes de los mapas están pintadas en
 * perspectiva 3/4 y no lo son del todo. La proyección es lineal a tramos entre puntos de referencia medidos en
 * cada imagen (carriles, río, faros): así cada elemento del juego cae exactamente sobre su sitio pintado, y la
 * compresión vertical de la perspectiva da la sensación de cámara inclinada propia del HD-2D.
 */
export type Knots = [sim: number, px: number][];

function interp(knots: Knots, v: number, from: 0 | 1, to: 0 | 1): number {
  const n = knots.length;
  let i = 0;
  while (i < n - 2 && v > knots[i + 1][from]) i++;
  const a = knots[i];
  const b = knots[i + 1];
  const t = (v - a[from]) / (b[from] - a[from]);
  return a[to] + (b[to] - a[to]) * t;
}

export class Projection {
  constructor(
    private readonly xs: Knots,
    private readonly ys: Knots,
    /** Tamaño de la imagen en píxeles (= lienzo lógico). */
    readonly width: number,
    readonly height: number,
    /** Píxeles por casilla para dimensionar figuras (escala horizontal media). */
    readonly unit: number,
  ) {}

  x(v: number): number {
    return interp(this.xs, v, 0, 1);
  }

  y(v: number): number {
    return interp(this.ys, v, 0, 1);
  }

  invX(px: number): number {
    return interp(this.xs, px, 1, 0);
  }

  invY(py: number): number {
    return interp(this.ys, py, 1, 0);
  }

  /** Rectángulo de la simulación convertido a píxeles (la proyección es monótona). */
  rect(x0: number, y0: number, x1: number, y1: number): { x: number; y: number; w: number; h: number } {
    const ax = this.x(x0);
    const ay = this.y(y0);
    return { x: ax, y: ay, w: this.x(x1) - ax, h: this.y(y1) - ay };
  }
}
