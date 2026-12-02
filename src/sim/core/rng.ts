/**
 * Generador pseudoaleatorio determinista (mulberry32).
 * Toda la aleatoriedad de la simulación pasa por aquí: con la misma semilla y las mismas
 * acciones, la partida se reproduce exactamente igual (repeticiones, servidor autoritativo, pruebas).
 */
export class Rng {
  private s: number;

  /** Copia con el mismo estado (para simular jugadas posibles sin tocar la partida). */
  clone(): Rng {
    const r = new Rng(1);
    r.s = this.s;
    return r;
  }

  constructor(seed: number) {
    this.s = seed >>> 0 || 0x9e3779b9;
  }

  /** Número en [0, 1). */
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)];
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
}
