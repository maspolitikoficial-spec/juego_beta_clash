/**
 * Configuración central de la economía de VELARIA: Ofrendas, recompensas, mejoras de Guardianes y conversiones.
 * Diseño aprobado por el usuario (docs/decisiones.md, "Sistema de Ofrendas"). Escala de cantidades y costes ×3;
 * las probabilidades no se multiplican. Ningún otro archivo debe repetir estos números.
 */
import type { Flame } from '../sim/types';

export type OfferingKind = 'ambar' | 'cobalto' | 'jade' | 'ceniza' | 'primordial' | 'celestial';
export type CosmeticTier = 'uncommon' | 'special' | 'exclusive';

export interface OfferingDef {
  kind: OfferingKind;
  name: string;
  /** Elemental (de una Llama) o extraordinaria (sin elemento). */
  tier: 'elemental' | 'extraordinary';
  /** Solo las elementales. */
  flame: Flame | null;
  rarity: 'Especial' | 'Extraordinaria' | 'Mítica';
  /** Fragmentos (siempre). Rango incluido: total, repartido entre `cardTypes` Guardianes distintos. */
  fragments: [number, number];
  /** Guardianes distintos de los que salen fragmentos (1 si no se indica). */
  cardTypes?: number;
  /** Oro (siempre). Rango incluido. */
  gold: [number, number];
  /** Esencias: probabilidad independiente y cantidad. */
  essence: { chance: number; amount: [number, number] };
  /** Reliquia elemental: probabilidad independiente (0 = nunca). */
  relicChance: number;
  /** Cosmético: probabilidad independiente y grupo del que sale. */
  cosmetic: { chance: number; tier: CosmeticTier };
  description: string;
}

/** Elementales: 80 % entre los Guardianes de su Llama, 20 % entre los demás (a partes iguales dentro de cada grupo). */
export const ELEMENTAL_AFFINITY_CHANCE = 0.8;

const elemental = (kind: OfferingKind, name: string, flame: Flame, description: string): OfferingDef => ({
  kind, name, tier: 'elemental', flame, rarity: 'Especial',
  fragments: [24, 42],
  // Oro rebajado por el usuario (antes 900–1.800): ≈ 2-5 partidas de oro, no 30-60 (docs/decisiones.md).
  gold: [80, 160],
  essence: { chance: 0.15, amount: [3, 6] },
  relicChance: 0,
  cosmetic: { chance: 0.005, tier: 'uncommon' },
  description,
});

export const OFFERINGS: Record<OfferingKind, OfferingDef> = {
  ambar: elemental('ambar', 'Ofrenda de Ámbar', 'amber', 'Forjada con la esencia de la Brasa Eterna.'),
  cobalto: elemental('cobalto', 'Ofrenda de Cobalto', 'cobalt', 'Forjada con la pureza del Hielo Eterno.'),
  jade: elemental('jade', 'Ofrenda de Jade', 'jade', 'Una ofrenda viva, tejida con la fuerza del Bosque Eterno.'),
  ceniza: elemental('ceniza', 'Ofrenda de Ceniza', 'ash', 'Forjada con los restos del Crepúsculo.'),
  primordial: {
    kind: 'primordial', name: 'Ofrenda Primordial', tier: 'extraordinary', flame: null, rarity: 'Extraordinaria',
    // Decisión del usuario: 3 tipos de carta, entre 150 y 300 fragmentos en total.
    fragments: [150, 300],
    cardTypes: 3,
    gold: [500, 1000],
    essence: { chance: 0.6, amount: [6, 12] },
    relicChance: 0.01,
    cosmetic: { chance: 0.03, tier: 'special' },
    description: 'De origen anterior a los cuatro elementos.',
  },
  celestial: {
    kind: 'celestial', name: 'Ofrenda Celestial', tier: 'extraordinary', flame: null, rarity: 'Mítica',
    fragments: [120, 180],
    gold: [1500, 3000],
    essence: { chance: 1, amount: [12, 21] },
    relicChance: 0.05,
    cosmetic: { chance: 0.1, tier: 'exclusive' },
    description: 'Vinculada al firmamento de Velaria.',
  },
};

export const OFFERING_ORDER: OfferingKind[] = ['ambar', 'cobalto', 'jade', 'ceniza', 'primordial', 'celestial'];

export const FLAMES: Flame[] = ['amber', 'cobalt', 'jade', 'ash'];

// ---------- Mejoras de Guardianes ----------

export const MAX_LEVEL = 15;

/** Coste de cada mejora (índice 0 = del nivel 1 al 2). La esencia es la de la Llama del Guardián. */
export const UPGRADE_COSTS: { fragments: number; gold: number; essence: number }[] = [
  { fragments: 60, gold: 400, essence: 0 }, // oro fijado por el usuario (antes 1.500)
  { fragments: 75, gold: 1000, essence: 0 }, // oro fijado por el usuario (antes 2.100)
  { fragments: 90, gold: 2700, essence: 0 },
  { fragments: 120, gold: 3600, essence: 3 },
  { fragments: 165, gold: 4800, essence: 0 },
  { fragments: 195, gold: 6000, essence: 0 },
  { fragments: 225, gold: 7500, essence: 3 },
  { fragments: 270, gold: 9300, essence: 0 },
  { fragments: 330, gold: 11400, essence: 6 },
  { fragments: 420, gold: 13800, essence: 0 },
  { fragments: 495, gold: 16500, essence: 6 },
  { fragments: 585, gold: 19500, essence: 0 },
  { fragments: 720, gold: 23100, essence: 9 },
  { fragments: 870, gold: 27000, essence: 9 },
];

/** Coste de pasar del nivel `level` al siguiente, o null si ya está al máximo. */
export const upgradeCost = (level: number): (typeof UPGRADE_COSTS)[number] | null =>
  level >= 1 && level < MAX_LEVEL ? UPGRADE_COSTS[level - 1] : null;

// ---------- Desafíos individuales (diseño del usuario) ----------

/**
 * Desafío necesario para SUBIR al nivel indicado. Por ahora solo existen los dos primeros (usos del Guardián en
 * partida: cada vez que se despliega su carta cuenta 1, acumulado desde el principio). Los niveles sin desafío
 * definido siguen bloqueados hasta que el usuario los diseñe.
 */
export const CHALLENGES: Record<number, { type: 'uses'; count: number }> = {
  2: { type: 'uses', count: 30 },
  3: { type: 'uses', count: 60 },
};

// ---------- Oro por partida (diseño del usuario) ----------

/**
 * Oro de cada Vigilia según lo bien que se jugó: victoria 20–40, derrota 5–10. La nota (0–1) es la media de tres
 * cosas: vida que conservan tus faros (daño recibido), rapidez (tiempo de la partida) y vida que quitaste a los faros
 * rivales (daño hecho). El empate se paga como derrota (no lo especificó el usuario: pendiente de confirmar).
 */
export const MATCH_GOLD = { win: [20, 40] as [number, number], loss: [5, 10] as [number, number] };

/**
 * Ofrenda por cada VICTORIA (decisión del usuario): elementales 90 % en total (22,5 % cada una, a partes iguales),
 * Primordial 8 %, Celestial 2 %. Con el almacén lleno no cabe y se pierde (regla del almacén).
 */
/** Oro (mín.–máx., al azar) si la Ofrenda de una victoria no cabe (almacén lleno), según el tipo que tocó. Decisión del usuario. */
export const FULL_STORAGE_WIN_GOLD: Record<OfferingKind, [number, number]> = {
  ambar: [20, 25], cobalto: [20, 25], jade: [20, 25], ceniza: [20, 25], primordial: [600, 800], celestial: [1654, 1736],
};

export const WIN_OFFERING_CHANCES: [OfferingKind, number][] = [
  ['ambar', 0.225], ['cobalto', 0.225], ['jade', 0.225], ['ceniza', 0.225], ['primordial', 0.08], ['celestial', 0.02],
];

/** Fragmentos sobrantes de un Guardián al nivel máximo: se convierten en oro. */
export const FRAGMENT_TO_GOLD = 15;

// ---------- Cosméticos ----------

/**
 * Compensación por un cosmético repetido. **Cantidad pendiente de decidir por el usuario**: mientras sea null,
 * cada repetido queda anotado como "compensación pendiente" y se podrá pagar cuando se fije la cantidad.
 */
export const DUPLICATE_COSMETIC_COMPENSATION: { gold: number } | null = null;

export interface CosmeticDef {
  id: string;
  name: string;
  tier: CosmeticTier;
  /** Solo para los poco comunes de las Ofrendas elementales: sale de la Ofrenda de su Llama. */
  flame?: Flame;
}

/**
 * Catálogo **provisional** de cosméticos (no hay tienda ni personalización todavía). Solo existen para que el
 * sistema funcione de principio a fin; sus nombres y cantidad están pendientes de diseño.
 */
export const COSMETICS: CosmeticDef[] = [
  { id: 'estandarte-ambar', name: 'Estandarte de Ámbar', tier: 'uncommon', flame: 'amber' },
  { id: 'estandarte-cobalto', name: 'Estandarte de Cobalto', tier: 'uncommon', flame: 'cobalt' },
  { id: 'estandarte-jade', name: 'Estandarte de Jade', tier: 'uncommon', flame: 'jade' },
  { id: 'estandarte-ceniza', name: 'Estandarte de Ceniza', tier: 'uncommon', flame: 'ash' },
  { id: 'marco-primordial', name: 'Marco Primordial', tier: 'special' },
  { id: 'rastro-primordial', name: 'Rastro de invocación Primordial', tier: 'special' },
  { id: 'marco-celestial', name: 'Marco Celestial', tier: 'exclusive' },
  { id: 'aura-celestial', name: 'Aura Celestial', tier: 'exclusive' },
];

// ---------- Ruta de Velaria (Beta) ----------

export type RouteReward =
  | { type: 'gold'; amount: number }
  | { type: 'fragments'; amount: number }
  | { type: 'offering'; kind: OfferingKind };

/** Los diez hitos de la Ruta beta (diseño aprobado por el usuario). */
export const ROUTE_REWARDS: RouteReward[] = [
  { type: 'gold', amount: 40 },
  { type: 'fragments', amount: 50 },
  { type: 'offering', kind: 'ceniza' },
  { type: 'offering', kind: 'ambar' },
  { type: 'gold', amount: 100 },
  { type: 'offering', kind: 'cobalto' },
  { type: 'fragments', amount: 50 },
  { type: 'offering', kind: 'jade' },
  { type: 'offering', kind: 'ambar' },
  { type: 'offering', kind: 'primordial' },
];

/**
 * Experiencia de Ruta ACUMULADA que desbloquea cada hito (se gana con la misma experiencia de cada Vigilia, aparte
 * del nivel de cuenta: 100 victoria · 60 empate · 40 derrota · +20 por faro apagado).
 *
 * Cálculo (objetivo del usuario: la Primordial en ≈ 2–3 horas):
 *  - Una Vigilia dura de media 181 s (simulador) + ≈ 40 s de menú y despliegue ≈ 3,7 min → ≈ 16 partidas por hora.
 *  - Experiencia media por partida ≈ 100 (con ~50 % de victorias y ~1,5 faros apagados).
 *  - 4.400 PX ≈ 44 partidas ≈ 2 h 45 min (2 h 15 min si se gana mucho; 3 h 15 min si se pierde mucho).
 *  - Curva creciente: el primer hito llega con la primera partida y cada uno cuesta algo más que el anterior.
 */
export const ROUTE_XP_THRESHOLDS = [100, 300, 600, 1000, 1450, 1950, 2500, 3100, 3750, 4400];

/** PX de Ruta acumulados necesarios para el hito `level` (1–10). */
export const routeXpFor = (level: number): number => ROUTE_XP_THRESHOLDS[Math.max(1, Math.min(ROUTE_XP_THRESHOLDS.length, level)) - 1];

// ---------- Almacén, ranuras y tiempos de apertura ----------

/** Ofrendas guardadas como máximo (de cualquier tipo). */
export const OFFERING_STORAGE_CAP = 10;
/** Aperturas simultáneas. */
export const OFFERING_SLOTS = 3;
/**
 * Tiempo base de apertura (X), en milisegundos. **Valor provisional pendiente del usuario** (3 horas): se cambia
 * solo aquí y todos los tiempos se recalculan.
 */
export const BASE_OFFERING_TIME = 3 * 60 * 60 * 1000;
/** Multiplicador de X por tipo: elementales X, Primordial 3X, Celestial 5X. */
export const OPENING_TIME_FACTOR: Record<OfferingKind, number> = { ambar: 1, cobalto: 1, jade: 1, ceniza: 1, primordial: 3, celestial: 5 };
export const openingTime = (kind: OfferingKind): number => BASE_OFFERING_TIME * OPENING_TIME_FACTOR[kind];

/* ───────────── Misiones (decisión del usuario) ─────────────
 * Permanentes (no diarias): el progreso se acumula desde que existen y cada una se reclama una vez.
 *  - Usa tropas: 100–500 despliegues (sin contar invocaciones como los Retoños); oro 400 y +25 % cada una.
 *  - Gana partidas: 5–25 victorias en cada dificultad; oro 200 y +100 cada una. */
export type MissionDifficulty = 'aprendiz' | 'guardian' | 'maestro';
export const MISSION_DIFFICULTIES: MissionDifficulty[] = ['aprendiz', 'guardian', 'maestro'];
export type Mission =
  | { id: string; type: 'deploy'; target: number; gold: number }
  | { id: string; type: 'win'; difficulty: MissionDifficulty; target: number; gold: number };

export const MISSIONS: Mission[] = [
  ...[100, 200, 300, 400, 500].map((target, i): Mission => ({ id: `deploy-${target}`, type: 'deploy', target, gold: Math.round(400 * 1.25 ** i) })),
  ...MISSION_DIFFICULTIES.flatMap((difficulty) =>
    [5, 10, 15, 20, 25].map((target, i): Mission => ({ id: `win-${difficulty}-${target}`, type: 'win', difficulty, target, gold: 200 + 100 * i }))),
];

/* ───────────── Diamantes, trofeos y nombre (decisión del usuario) ─────────────
 * Diamantes: se compran en la tienda y sirven para comprar Ofrendas y cambiar el nombre. Cuanto más grande el
 * pack, más barato sale cada diamante (24, 28 y 30 por euro). El pack grande pasa de 800 a 1.050 para cumplir esa
 * regla (con 800 saldría más caro por diamante que el de 15 €); pendiente de confirmar con el usuario. */
export const DIAMOND_PACKS = [
  { id: 'pack-s', diamonds: 120, priceEur: 5 },
  { id: 'pack-m', diamonds: 420, priceEur: 15 },
  { id: 'pack-l', diamonds: 1050, priceEur: 35 },
] as const;
/** Precio en diamantes: 5 € = 4 elementales; 15 € ≈ 1 Primordial; Celestial ≈ 30 €. */
export const OFFERING_DIAMOND_PRICE: Record<OfferingKind, number> = {
  ambar: 30, cobalto: 30, jade: 30, ceniza: 30, primordial: 400, celestial: 800,
};
/** Diamantes dentro de las Ofrendas: elementales 30 % uno y 20 % dos; Primordial 3 o 4; Celestial 11 o 12 (50/50). */
export const OFFERING_DIAMOND_DROP: Record<OfferingKind, { chances: [number, number][] }> = {
  ambar: { chances: [[1, 0.3], [2, 0.2]] }, cobalto: { chances: [[1, 0.3], [2, 0.2]] },
  jade: { chances: [[1, 0.3], [2, 0.2]] }, ceniza: { chances: [[1, 0.3], [2, 0.2]] },
  primordial: { chances: [[3, 0.5], [4, 0.5]] }, celestial: { chances: [[11, 0.5], [12, 0.5]] },
};
/** Trofeos por partida según la actuación (0–1): victoria 20–30; derrota −15–25 (peor actuación, más pérdida); empate 0. */
export const TROPHIES = { win: [20, 30] as [number, number], loss: [15, 25] as [number, number] };
/** Abandonar: gratis antes de 30 s; desde 30 s se pierden de 5 a 20 trofeos según lo avanzada que iba la partida. */
export const ABANDON = { freeSeconds: 30, trophies: [5, 20] as [number, number] };
/** Cambio de nombre: uno gratis cada 6 meses; fuera de plazo, 60 diamantes. */
export const NAME_CHANGE = { freeEveryDays: 182, diamonds: 60 };

/** Oro a cambio de diamantes (decisión del usuario: 5.000 de oro "por 10 €"; 10 € al precio del pack pequeño son
 * 240 diamantes). Cuanto más grande, más oro por diamante: 20,8 · 23,1 · 25. */
export const GOLD_PACKS = [
  { id: 'gold-s', gold: 5000, diamonds: 240 },
  { id: 'gold-m', gold: 15000, diamonds: 650 },
  { id: 'gold-l', gold: 25000, diamonds: 1000 },
] as const;
/** Abrir ya una Ofrenda del altar: 10 diamantes por hora que le quede (se paga todo lo que falta de una vez). */
export const SPEEDUP_DIAMONDS_PER_HOUR = 10;
