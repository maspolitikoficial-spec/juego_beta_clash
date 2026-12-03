/** Misiones aprobadas por el usuario: usa tropas (100–500) y gana partidas (5–25 por dificultad). */
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/economy/config';
import { claimMission, missionStatus, newEconomy, recordMissionMatch, sanitize } from '../src/economy/economy';

describe('Misiones', () => {
  it('lista y oro aprobados', () => {
    expect(MISSIONS).toHaveLength(20);
    const dep = MISSIONS.filter((m) => m.type === 'deploy');
    expect(dep.map((m) => [m.target, m.gold])).toEqual([[100, 400], [200, 500], [300, 625], [400, 781], [500, 977]]);
    for (const d of ['aprendiz', 'guardian', 'maestro']) {
      const w = MISSIONS.filter((m) => m.type === 'win' && m.difficulty === d);
      expect(w.map((m) => [m.target, m.gold])).toEqual([[5, 200], [10, 300], [15, 400], [20, 500], [25, 600]]);
    }
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(20);
  });

  it('cuenta tropas y victorias por dificultad; se reclama una sola vez', () => {
    let e = newEconomy();
    const m100 = MISSIONS.find((m) => m.id === 'deploy-100')!;
    const w5 = MISSIONS.find((m) => m.id === 'win-maestro-5')!;
    for (let i = 0; i < 4; i++) e = recordMissionMatch(e, 25, true, 'maestro');
    e = recordMissionMatch(e, 10, false, 'maestro');
    e = recordMissionMatch(e, 0, true, 'aprendiz');
    expect(e.missions.deploys).toBe(110);
    expect(e.missions.wins).toEqual({ aprendiz: 1, guardian: 0, maestro: 4 });
    expect(missionStatus(e, m100)).toBe('ready');
    expect(missionStatus(e, w5)).toBe('progress');
    expect(claimMission(e, w5.id)).toEqual({ error: 'not_done' });
    const r = claimMission(e, m100.id);
    if ('error' in r) throw new Error(r.error);
    expect(r.gold).toBe(400);
    expect(r.economy.gold).toBe(e.gold + 400);
    expect(missionStatus(r.economy, m100)).toBe('claimed');
    expect(claimMission(r.economy, m100.id)).toEqual({ error: 'claimed' });
    expect(claimMission(r.economy, 'inventada')).toEqual({ error: 'unknown' });
    // Guardar y cargar mantiene el progreso y descarta datos falsos.
    const back = sanitize(JSON.parse(JSON.stringify({ ...r.economy, missions: { ...r.economy.missions, claimed: [...r.economy.missions.claimed, 'falsa'], deploys: -5 } })));
    expect(back.missions.claimed).toEqual(['deploy-100']);
    expect(back.missions.deploys).toBe(0);
    expect(back.missions.wins.maestro).toBe(4);
  });
});
