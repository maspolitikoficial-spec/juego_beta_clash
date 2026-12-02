/**
 * Inventario del jugador en el navegador (oro, fragmentos, esencias, reliquias, cosméticos, niveles de Guardianes
 * y Ofrendas). La lógica está en src/economy/; aquí solo se guarda y se carga. Cuando exista servidor, este
 * módulo será el punto de sincronización (y el servidor quien abra las Ofrendas).
 */
import type { GameContent } from '../../sim';
import { STARTER_DECK } from '../../data/decks';
import { newEconomy, sanitize, type Economy, type Roster } from '../../economy/economy';

const KEY = 'velaria.economy';

export function loadEconomy(): Economy {
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return newEconomy();
  }
}

/** Guarda todo el inventario de una vez: una apertura y su registro se guardan juntos o no se guardan. */
export function saveEconomy(e: Economy): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(e));
  } catch {
    /* sin almacenamiento: el inventario dura lo que la sesión */
  }
}

export function resetEconomy(): Economy {
  const e = newEconomy();
  saveEconomy(e);
  return e;
}

export const rosterOf = (content: GameContent): Roster => STARTER_DECK.map((id) => ({ id, flame: content.characters[id].flame }));

/** Semilla nueva para una Ofrenda recibida (decide su contenido de antemano). */
export function freshSeed(): number {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  }
}
