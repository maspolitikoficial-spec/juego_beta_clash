/**
 * Glicko-2 (M. Glickman, "Example of the Glicko-2 system", 2012). Elegido frente a Elo y TrueSkill:
 *  - Elo no mide la incertidumbre: un jugador nuevo y uno veterano con el mismo número se tratan igual.
 *  - TrueSkill brilla en equipos y partidas de muchos jugadores; Velaria es 1 contra 1 y TrueSkill tiene patente.
 *  - Glicko-2 da rating (μ), desviación (RD, cuánto lo sabemos) y volatilidad (σ, cuánto cambia): los nuevos se
 *    colocan rápido y los estables no oscilan; el RD también sirve para ampliar la búsqueda con prudencia.
 * Se actualiza partida a partida (periodo de 1 partida), habitual en juegos en tiempo real.
 */
export interface Rating {
  /** Escala Glicko clásica: 1500 de media. */
  rating: number;
  rd: number;
  vol: number;
}

export const NEW_PLAYER: Rating = { rating: 1500, rd: 350, vol: 0.06 };
/** Restricción de la volatilidad (0,3–1,2 según Glickman; valor bajo = cambios suaves). */
const TAU = 0.5;
const SCALE = 173.7178;

const g = (phi: number): number => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const E = (mu: number, muJ: number, phiJ: number): number => 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));

/** Probabilidad esperada de que `a` gane a `b`. */
export function expectedScore(a: Rating, b: Rating): number {
  const phi = Math.hypot(a.rd, b.rd) / SCALE;
  return 1 / (1 + Math.exp(-g(phi) * ((a.rating - b.rating) / SCALE)));
}

/** Nuevo rating tras una partida. score: 1 victoria, 0,5 empate, 0 derrota. */
export function update(p: Rating, opp: Rating, score: number): Rating {
  const mu = (p.rating - 1500) / SCALE;
  const phi = p.rd / SCALE;
  const muJ = (opp.rating - 1500) / SCALE;
  const phiJ = opp.rd / SCALE;
  const e = E(mu, muJ, phiJ);
  const v = 1 / (g(phiJ) ** 2 * e * (1 - e));
  const delta = v * g(phiJ) * (score - e);
  // Volatilidad: método iterativo de Illinois (paso 5 del algoritmo).
  const a = Math.log(p.vol ** 2);
  const f = (x: number) => (Math.exp(x) * (delta ** 2 - phi ** 2 - v - Math.exp(x))) / (2 * (phi ** 2 + v + Math.exp(x)) ** 2) - (x - a) / TAU ** 2;
  let A = a;
  let B: number;
  if (delta ** 2 > phi ** 2 + v) B = Math.log(delta ** 2 - phi ** 2 - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else fA /= 2;
    B = C;
    fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi ** 2 + vol ** 2);
  const phiNew = 1 / Math.sqrt(1 / phiStar ** 2 + 1 / v);
  const muNew = mu + phiNew ** 2 * g(phiJ) * (score - e);
  return { rating: muNew * SCALE + 1500, rd: Math.min(350, phiNew * SCALE), vol };
}

/** Inactividad: la incertidumbre crece (paso 6 sin partidas). */
export const decay = (p: Rating, periods = 1): Rating => ({ ...p, rd: Math.min(350, Math.sqrt((p.rd / SCALE) ** 2 + periods * p.vol ** 2) * SCALE) });
