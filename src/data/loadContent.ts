/**
 * Carga y valida todo el contenido del juego (reglas, arena, personajes).
 * Además de la forma de los datos, comprueba que cada habilidad exista y que sus parámetros sean válidos.
 */
import { getEffect } from '../sim/abilities/registry';
import type { CharacterDef, GameContent } from '../sim/types';
import arenaJson from './arena.json';
import { rawCharacters } from './characters';
import rulesJson from './rules.json';
import { ArenaSchema, CharacterSchema, RulesSchema } from './schema';

export function loadGameContent(): GameContent {
  const rules = RulesSchema.parse(rulesJson);
  const arena = ArenaSchema.parse(arenaJson);
  const characters: Record<string, CharacterDef> = {};

  for (const raw of rawCharacters) {
    const parsed = CharacterSchema.safeParse(raw);
    const id = (raw as { id?: string }).id ?? '?';
    if (!parsed.success) throw new Error(`Datos no válidos en el personaje "${id}": ${parsed.error.message}`);
    const def = parsed.data as CharacterDef;
    if (characters[def.id]) throw new Error(`Id de personaje duplicado: ${def.id}`);
    for (const ability of def.abilities) {
      const effect = getEffect(ability.effect);
      if (!effect) throw new Error(`"${def.id}" usa un efecto que no existe: ${ability.effect}`);
      const check = effect.params.safeParse(ability.params);
      if (!check.success) throw new Error(`Parámetros no válidos de "${ability.effect}" en "${def.id}": ${check.error.message}`);
    }
    characters[def.id] = def;
  }
  return { rules: rules as GameContent['rules'], arena: arena as GameContent['arena'], characters };
}
