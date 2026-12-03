/**
 * Orquesta las pantallas (inicio, combate, resultado) y el bucle de fotogramas.
 * Es la única pieza que conoce a la vez la simulación, el renderizado y la interfaz.
 */
import type { Application, Texture } from 'pixi.js';
import { STARTER_DECK } from '../data/decks';
import type { Difficulty, GameContent } from '../sim';
import { BIOMES, BIOME_ORDER, MAP_SIZE, type BiomeId } from './ambient/biomes';
import { GameSession } from './game/GameSession';
import { DeployInput } from './input/DeployInput';
import { BattleRenderer } from './render/BattleRenderer';
import type { Portraits } from './render/portraits';
import { BattleHud } from './ui/BattleHud';
import { h } from './ui/dom';
import { loadProfile, penalizeTrophies, recordMatch, resetProfile, saveProfile, type Profile } from './meta/profile';
import { freshSeed, loadEconomy, saveEconomy } from './meta/economy';
import { addRouteXp, applyMatch, grantWinOffering, matchGold, matchPerformance, abandonPenalty, recordMissionMatch, rollWinOffering, trophyDelta, trophyPerformance, settleWinGold, swapWinOffering } from '../economy/economy';
import { OFFERING_ORDER, type OfferingKind } from '../economy/config';
import { mountMenu } from './ui/MainMenu';
import { resultPanel } from './ui/ResultScreen';
import { battleBackdrop, loadingScreen } from './ui/battleScreens';
import { icon, plaque } from './ui/kit';

const PREFS_KEY = 'velaria.prefs';

export type MapChoice = BiomeId | 'aleatorio';

interface Prefs {
  difficulty: Difficulty;
  map: MapChoice;
  /** Efectos de cámara HD-2D y clima reducidos. */
  reducedEffects: boolean;
}

/** Móviles con poca memoria o pocos núcleos: se empieza con los efectos pesados desactivados. */
function isModestDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.deviceMemory != null && nav.deviceMemory <= 3) || (navigator.hardwareConcurrency != null && navigator.hardwareConcurrency <= 4);
}

function loadPrefs(): Prefs {
  const prefs: Prefs = {
    difficulty: 'guardian',
    map: 'santuario',
    reducedEffects: (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) || isModestDevice(),
  };
  try {
    const v = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    if (v.difficulty === 'aprendiz' || v.difficulty === 'maestro' || v.difficulty === 'guardian') prefs.difficulty = v.difficulty;
    if (v.map === 'aleatorio' || BIOME_ORDER.includes(v.map)) prefs.map = v.map;
    if (typeof v.reducedEffects === 'boolean') prefs.reducedEffects = v.reducedEffects;
  } catch {
    /* almacenamiento no disponible: valores por defecto */
  }
  return prefs;
}

function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* almacenamiento no disponible: no pasa nada */
  }
}

export class App {
  private session: GameSession | null = null;
  private hud: BattleHud | null = null;
  private input: DeployInput | null = null;
  private stageEl: HTMLElement | null = null;
  private readonly renderer: BattleRenderer;
  private prefs: Prefs = loadPrefs();
  private profile: Profile = loadProfile();
  private resultShown = false;
  /** Usos de cada Guardián en la partida en curso (se guardan al terminar). */
  private uses: Record<string, number> = {};
  /** Tropas enemigas eliminadas y propias perdidas en la partida en curso (estadísticas del perfil). */
  private kills = 0;
  private unitsLost = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly app: Application,
    private readonly content: GameContent,
    private readonly portraits: Portraits,
    mapTextures: Map<BiomeId, Texture>,
    spriteTextures: Map<string, Texture>,
  ) {
    this.renderer = new BattleRenderer(app, content, this.prefs.reducedEffects, mapTextures, spriteTextures);
    app.ticker.add((t) => this.frame(t.deltaMS / 1000));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.session && !this.session.ended) this.pause(true);
    });
  }

  /** Si quedó una Ofrenda de victoria sin elegir (almacén lleno), al salir del resultado se cobra su oro. */
  private settlePending(): void {
    const e = loadEconomy();
    if (e.pendingWin) saveEconomy(settleWinGold(e));
  }

  showHome(): void {
    this.settlePending();
    this.teardownBattle();
    this.app.ticker.stop();
    mountMenu(this.root, {
      content: this.content,
      portraits: this.portraits,
      profile: this.profile,
      difficulty: this.prefs.difficulty,
      map: this.prefs.map,
      effectsReduced: this.prefs.reducedEffects,
      onPlay: (difficulty, map) => {
        this.prefs = { ...this.prefs, difficulty, map };
        savePrefs(this.prefs);
        this.startBattle();
      },
      onPrefs: (difficulty, map) => {
        this.prefs = { ...this.prefs, difficulty, map };
        savePrefs(this.prefs);
      },
      onProfile: (p) => {
        this.profile = p;
        saveProfile(p);
      },
      onEffects: (reduced) => {
        this.prefs = { ...this.prefs, reducedEffects: reduced };
        savePrefs(this.prefs);
        this.renderer.setReducedEffects(reduced);
      },
      onReset: () => (this.profile = resetProfile()),
    });
  }

  private startBattle(): void {
    this.settlePending();
    this.teardownBattle();
    const mapId = this.prefs.map === 'aleatorio' ? BIOME_ORDER[Math.floor(Math.random() * BIOME_ORDER.length)] : this.prefs.map;
    // 1) Pantalla de carga inmediata: el jugador ve que su toque ha funcionado (con la arena que se prepara).
    this.root.replaceChildren(h('main', { class: 'battle vx-shell' }, battleBackdrop(BIOMES[mapId].image), loadingScreen(BIOMES[mapId])));
    // 2) El trabajo pesado (mapa HD-2D, figuras) se hace en el siguiente fotograma, cuando la carga ya se ve.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        this.buildBattle(mapId);
      } catch (err) {
        console.error(err);
        this.showFatal('No se pudo preparar la partida.', err);
      }
    }));
  }

  private buildBattle(mapId: BiomeId): void {
    const deck = STARTER_DECK;
    // Cada arena puede traer su evento ambiental (de momento solo Cobalto: Congelación).
    this.session = new GameSession({ content: this.content, difficulty: this.prefs.difficulty, playerDeck: deck, aiDeck: deck, mapEvent: BIOMES[mapId].mapEvent ?? null });
    this.resultShown = false;
    this.uses = {};
    this.kills = 0;
    this.unitsLost = 0;
    this.renderer.reset(BIOMES[mapId]);

    this.hud = new BattleHud(this.content, this.portraits, {
      onCardDown: (i, ev) => this.input?.cardDown(i, ev),
      onPause: () => this.pause(true),
    });
    const canvas = this.app.canvas;
    this.stageEl = h('div', { class: 'stage' }, canvas, this.hud.top);
    this.root.replaceChildren(h('main', { class: 'battle vx-shell' }, battleBackdrop(BIOMES[mapId].image), h('div', { class: 'battle-col' }, this.stageEl, this.hud.panel)));

    this.input = new DeployInput({
      canvas,
      imageSize: MAP_SIZE,
      toSim: (px, py) => this.renderer.toSim(px, py),
      getWorld: () => this.session!.world,
      onDeploy: (i, x, y) => this.session?.deploy(i, x, y),
      onPreview: (p) => this.renderer.setPreview(p),
      onSelect: (i) => this.hud?.setSelected(i),
      onReject: (r) => this.hud?.showDeployError(r),
      onPause: () => this.pause(!this.session?.paused),
    });
    this.app.ticker.start();
  }

  /** Error que impide jugar: se explica en pantalla, con el detalle técnico para poder informar de él. */
  showFatal(message: string, err?: unknown): void {
    this.teardownBattle();
    this.app.ticker.stop();
    const detail = err instanceof Error ? err.message : err ? String(err) : '';
    this.root.replaceChildren(
      h('main', { class: 'battle vx-shell' },
        h('div', { class: 'panel fatal', role: 'alert' },
          h('h2', {}, icon('warning'), ' Algo ha fallado'),
          h('p', { class: 'muted' }, message),
          detail ? h('code', { class: 'fatal-detail' }, detail) : null,
          h('div', { class: 'actions' },
            h('button', { class: 'btn-primary', type: 'button', onclick: () => location.reload() }, 'Recargar'),
            h('button', { class: 'btn-ghost', type: 'button', onclick: () => this.showHome() }, 'Volver al menú'),
          ),
        ),
      ),
    );
  }

  private teardownBattle(): void {
    this.input?.destroy();
    this.input = null;
    this.session = null;
    this.hud = null;
    this.stageEl = null;
  }

  private pause(on: boolean): void {
    if (!this.session || !this.stageEl) return;
    this.session.paused = on;
    this.stageEl.querySelector('.overlay.pause')?.remove();
    if (!on) return;
    const penalty = this.abandonCost();
    const panel = h('div', { class: 'overlay pause', role: 'dialog', 'aria-labelledby': 'pause-title' },
      h('div', { class: 'panel vx-pause' },
        plaque('Pausa', { id: 'pause-title', sub: 'La Vigilia espera. El tiempo está detenido.' }),
        h('div', { class: 'actions' },
          h('button', { class: 'btn-primary', id: 'resume', type: 'button', onclick: () => this.pause(false) }, icon('play'), 'Continuar'),
          h('button', { class: 'btn-ghost danger', id: 'quit', type: 'button', onclick: () => this.abandon() }, icon('back'), 'Abandonar'),
        ),
        h('p', { class: 'vx-body small pause-note' }, penalty
          ? `Si abandonas ahora pierdes ${penalty} trofeos (llevas ${Math.floor(this.session.world.time)} s de partida).`
          : `Puedes abandonar sin perder trofeos durante los primeros 30 s.`),
      ),
    );
    this.stageEl.append(panel);
    panel.querySelector<HTMLButtonElement>('#resume')?.focus();
  }

  /** Trofeos que costaría abandonar ahora (decisión del usuario: gratis antes de 30 s; luego 5–20). */
  private abandonCost(): number {
    const s = this.session;
    if (!s || s.ended) return 0;
    const r = s.world.rules;
    return abandonPenalty(s.world.time, r.matchDuration + r.overtimeDuration);
  }

  private abandon(): void {
    const cost = this.abandonCost();
    if (cost > 0) this.profile = penalizeTrophies(this.profile, cost);
    this.showHome();
  }

  private frame(dt: number): void {
    const s = this.session;
    if (!s) return;
    const events = s.update(dt);
    // Usos de cada Guardián (desafíos individuales): cada carta propia jugada cuenta 1 (las invocaciones, como los
    // Retoños de Ombú, no cuentan).
    for (const ev of events) {
      if (ev.type === 'deploy' && ev.team === 0 && !this.content.characters[ev.defId]?.token) this.uses[ev.defId] = (this.uses[ev.defId] ?? 0) + 1;
      else if (ev.type === 'death' && ev.kind === 'unit') {
        if (ev.team === 1) this.kills++;
        else if (!this.content.characters[ev.defId]?.token) this.unitsLost++;
      }
    }
    this.renderer.render(s.world, s.paused ? 0 : s.alpha, events, s.paused ? 0 : dt);
    this.hud?.update(s.world, events);
    if (s.ended && !this.resultShown && s.world.result) {
      this.resultShown = true;
      this.input?.destroy();
      this.renderer.setPreview(null);
      const result = s.world.result;
      const rules = s.world.rules;
      const maxSeconds = rules.matchDuration + rules.overtimeDuration;
      // Trofeos según la actuación: rapidez, faros apagados y daño recibido (media de las tres).
      const trophies = trophyDelta(result, trophyPerformance(result, s.world.time, maxSeconds));
      const before = this.profile.trophies;
      const rec = recordMatch(this.profile, result, { seconds: s.world.time, kills: this.kills, unitsLost: this.unitsLost, trophies });
      const trophyChange = rec.profile.trophies - before;
      this.kills = 0;
      this.unitsLost = 0;
      this.profile = rec.profile;
      // La misma experiencia de la Vigilia avanza la Ruta de Velaria (contador propio, aparte del nivel de cuenta).
      // Oro según lo bien que se jugó y usos de cada Guardián (desafíos), guardados a la vez.
      const gold = matchGold(result, matchPerformance(result, s.world.time, maxSeconds));
      let eco = applyMatch(addRouteXp(loadEconomy(), rec.routeXp), gold, this.uses);
      // Victoria: una Ofrenda (90 % elemental, 8 % Primordial, 2 % Celestial). Con el almacén lleno, el jugador elige
      // su oro o cambiarla por una del almacén (si no elige, al salir se queda el oro).
      let offering: { kind: OfferingKind; stored: boolean; bonusGold: number } | null = null;
      if (result.winner === 0) {
        const kind = rollWinOffering(freshSeed());
        const g = grantWinOffering(eco, kind, freshSeed());
        eco = g.eco;
        offering = { kind, stored: g.stored, bonusGold: g.bonusGold };
      }
      // Misiones: tropas desplegadas (sin invocaciones) y victoria en la dificultad elegida.
      const deploys = Object.values(this.uses).reduce((a, n) => a + n, 0);
      eco = recordMissionMatch(eco, deploys, result.winner === 0, s.difficulty);
      saveEconomy(eco);
      this.uses = {};
      const reward = { xp: rec.xp, levelUp: rec.levelUp, gold, offering, trophies: trophyChange };
      setTimeout(() => {
        if (this.session !== s || !this.stageEl) return;
        const fullStorage = offering && !offering.stored ? {
          stored: OFFERING_ORDER.map((kind) => ({ kind, count: loadEconomy().offerings.filter((o) => o.kind === kind).length })).filter((x) => x.count > 0),
          onGold: () => saveEconomy(settleWinGold(loadEconomy())),
          onSwap: (kind: OfferingKind) => {
            const e = loadEconomy();
            const victim = e.offerings.find((o) => o.kind === kind);
            const next = victim ? swapWinOffering(e, victim.uid) : null;
            if (next) saveEconomy(next);
            return !!next;
          },
        } : undefined;
        this.stageEl.append(resultPanel(result, s.world.players[0].stats, reward, { onRematch: () => this.startBattle(), onMenu: () => this.showHome(), fullStorage }));
        this.stageEl.querySelector<HTMLButtonElement>('#rematch')?.focus({ preventScroll: true });
      }, 1400);
    }
  }
}
