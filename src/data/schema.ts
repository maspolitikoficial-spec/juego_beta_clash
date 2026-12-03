/** Esquemas de validación de los datos de diseño. Un dato mal escrito falla al arrancar, no en mitad de una partida. */
import { z } from 'zod';

const MoveSpeed = z.enum(['none', 'slow', 'medium', 'fast', 'veryfast']);

export const StatsSchema = z.object({
  hp: z.number().positive(),
  damage: z.number().nonnegative(),
  attackInterval: z.number().positive(),
  range: z.number().nonnegative(),
  moveSpeed: MoveSpeed,
  /** Ajuste fino de la velocidad sobre su clase (1,1 = un 10 % más rápido). */
  moveSpeedMultiplier: z.number().positive().default(1),
  radius: z.number().positive(),
  flying: z.boolean().default(false),
  targetsAir: z.boolean(),
  onlyStructures: z.boolean().default(false),
  areaRadius: z.number().nonnegative().default(0),
  /** Fracción del daño que reciben los demás enemigos del círculo de área (el objetivo principal recibe el 100 %). */
  splashFraction: z.number().min(0).max(1).default(1),
  projectileSpeed: z.number().nonnegative().default(0),
  lifetime: z.number().positive().optional(),
  damageTakenMultiplier: z.number().positive().default(1),
});

export const CharacterSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/, 'id en minúsculas, sin espacios'),
    name: z.string().min(1),
    title: z.string(),
    flame: z.enum(['amber', 'cobalt', 'jade', 'ash']),
    role: z.enum(['tank', 'warrior', 'ranged', 'assassin', 'support', 'control', 'summoner', 'specialist', 'defensive', 'swarm']),
    kind: z.enum(['unit', 'building', 'spell']),
    spell: z.object({ radius: z.number().positive(), currentHpFraction: z.number().min(0).max(1), immobile: z.number().nonnegative(), disarm: z.number().nonnegative() }).optional(),
    token: z.boolean().default(false),
    cost: z.number().int().min(1).max(10),
    count: z.number().int().min(1).max(8).default(1),
    stats: StatsSchema,
    abilities: z
      .array(z.object({ effect: z.string(), params: z.record(z.union([z.number(), z.boolean(), z.string()])).default({}) }))
      .default([]),
    ui: z.object({ abilityName: z.string(), abilityText: z.string(), blurb: z.string() }),
  })
  .superRefine((c, ctx) => {
    if (c.kind === 'building' && c.stats.moveSpeed !== 'none') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Un edificio necesita moveSpeed "none" (lifetime opcional: sin él no caduca)' });
    }
    if (c.kind === 'spell' && !c.spell) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Un hechizo necesita el bloque "spell"' });
    }
    if (c.kind === 'unit' && c.stats.moveSpeed === 'none') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Una unidad necesita velocidad de movimiento' });
    }
  });

export const RulesSchema = z.object({
  tickRate: z.number().int().positive(),
  matchDuration: z.number().positive(),
  overtimeDuration: z.number().positive(),
  doubleEnergyFrom: z.number().nonnegative(),
  energy: z.object({
    start: z.number().nonnegative(),
    max: z.number().positive(),
    regenInterval: z.number().positive(),
    doubleMultiplier: z.number().positive(),
  }),
  deployDelay: z.number().nonnegative(),
  unitCap: z.number().int().positive(),
  handSize: z.number().int().positive(),
  visibleNext: z.number().int().nonnegative(),
  rescoldoEnergy: z.number().nonnegative(),
  sightRange: z.number().positive(),
  retargetInterval: z.number().positive(),
  windUpFraction: z.number().min(0).max(1),
  moveSpeeds: z.object({ none: z.number(), slow: z.number(), medium: z.number(), fast: z.number(), veryfast: z.number() }),
});

const StructureSchema = z.object({
  type: z.enum(['core', 'post']),
  lane: z.union([z.literal(0), z.literal(1)]).optional(),
  x: z.number(),
  y: z.number(),
  radius: z.number().positive(),
  hp: z.number().positive(),
  damage: z.number().nonnegative(),
  attackInterval: z.number().positive(),
  range: z.number().positive(),
  projectileSpeed: z.number().positive(),
});

export const ArenaSchema = z.object({
  id: z.string(),
  name: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  river: z.object({ top: z.number(), bottom: z.number() }),
  bridges: z.array(z.object({ x: z.number(), halfWidth: z.number().positive() })).min(1),
  deployLine: z.number(),
  advancedDeployLine: z.number(),
  structures: z.array(StructureSchema).min(1),
});
