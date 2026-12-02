/**
 * Configuración central del emparejamiento. Todos los números están aquí y su porqué en
 * docs/matchmaking-report.md (simulaciones con tools/matchmaking-sim.ts).
 */
export type Region = 'eu' | 'na' | 'sa' | 'asia' | 'oce';

/**
 * Efecto del nivel de una carta en su poder (vida y daño). **Provisional, pendiente del usuario**: hoy el nivel
 * todavía no cambia el combate. 6 % por nivel deja la carta de nivel 15 a ×1,84 de la de nivel 1.
 */
export const LEVEL_POWER_PER_LEVEL = 0.06;

/** Partidas públicas: pesos de la distancia entre dos jugadores (suman 1). */
export const PUBLIC_WEIGHTS = {
  /** Habilidad (Glicko-2 público), en desviaciones combinadas. */
  skill: 0.55,
  /** Poder del mazo equipado, en % de diferencia. */
  power: 0.2,
  /** Nivel de cuenta (desbloqueos), en niveles. */
  account: 0.15,
  /** Experiencia (partidas jugadas, escala logarítmica): secundaria. */
  experience: 0.1,
};

/** Límites duros de partidas públicas y cómo se amplían con la espera. */
export const PUBLIC_SEARCH = {
  /** Diferencia de poder de mazo admitida al empezar (%), y máxima tras ampliar. */
  powerGapStart: 6,
  powerGapMax: 15,
  /** Diferencia de rating admitida al empezar y máxima. */
  skillGapStart: 60,
  skillGapMax: 300,
  /** Ping máximo al empezar (ms) y tras ampliar. */
  pingStart: 80,
  pingMax: 160,
  /** Segundos hasta llegar a los máximos (ampliación lineal). */
  widenSeconds: 45,
  /** Espera máxima: a partir de aquí se acepta al mejor candidato dentro de los máximos o se ofrece la IA. */
  maxWait: 90,
};

/** Ranked: pesos y búsqueda (la habilidad manda; el poder no cuenta porque se normaliza). */
export const RANKED_SEARCH = {
  skillGapStart: 75,
  skillGapMax: 300,
  /** Diferencia de divisiones admitida (las divisiones son de 100 puntos). */
  divisionGapMax: 2,
  pingStart: 70,
  pingMax: 140,
  widenSeconds: 60,
  maxWait: 120,
};

/** Rangos de Ranked: cada uno con 3 divisiones de 100 puntos y su nivel competitivo normalizado. */
export const RANKED_TIERS: { name: string; level: number }[] = [
  { name: 'Brasa', level: 7 },
  { name: 'Llama', level: 9 },
  { name: 'Faro', level: 11 },
  { name: 'Aurora', level: 13 },
  { name: 'Eclipse', level: 15 },
];
export const DIVISION_POINTS = 100;
export const DIVISIONS_PER_TIER = 3;
/** Puntos Ranked por victoria/derrota (se ajustan según la sorpresa del resultado). */
export const RANKED_POINTS = { base: 25, min: 10, max: 40 };
/**
 * Los puntos visibles tienden hacia los que corresponden a la habilidad medida (rating oculto): rating 1300 → 0
 * puntos, cada punto de rating por encima vale `perRating` puntos Ranked; `pull` es la fracción de la diferencia que
 * se corrige en cada partida (así sube quien juega bien aunque gane solo algo más de la mitad).
 */
export const RANKED_CONVERGENCE = { zeroAt: 1300, perRating: 2.5, pull: 0.08 };

/** Ping aproximado entre regiones (ms) cuando no hay medición. */
export const REGION_PING: Record<Region, Record<Region, number>> = {
  eu: { eu: 30, na: 110, sa: 190, asia: 220, oce: 290 },
  na: { eu: 110, na: 35, sa: 130, asia: 170, oce: 190 },
  sa: { eu: 190, na: 130, sa: 40, asia: 300, oce: 280 },
  asia: { eu: 220, na: 170, sa: 300, asia: 40, oce: 120 },
  oce: { eu: 290, na: 190, sa: 280, asia: 120, oce: 35 },
};
