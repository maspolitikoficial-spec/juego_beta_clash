/** Píxeles por casilla en el lienzo lógico (18 × 30 casillas = 432 × 720 px). */
export const TILE = 24;

export const TEAM_COLORS = { ally: 0x38bdf8, foe: 0xf87171 } as const;
export const teamColor = (team: number, viewer: number): number => (team === viewer ? TEAM_COLORS.ally : TEAM_COLORS.foe);
