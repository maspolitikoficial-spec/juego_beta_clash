/**
 * Dibuja una partida sobre la imagen del mapa, en estilo HD-2D.
 * Solo lee el mundo y los eventos: nunca modifica la partida. Interpola entre pasos para que el
 * movimiento sea suave aunque la simulación vaya a 20 pasos por segundo.
 *
 * Capas (de abajo arriba): mapa horneado · ruinas · física ambiental del suelo · zonas · auras · figuras
 * (ordenadas por profundidad) · proyectiles · efectos con física · física ambiental del aire · luces ·
 * viñeta · números y anillos · vista previa del despliegue.
 */
import { Container, Graphics, Sprite, type Application, type Texture } from 'pixi.js';
import { EclipseView } from './EclipseView';
import { postAlive, type DeployError, type Entity, type GameContent, type GameEvent, type Team, type World } from '../../sim';
import { AmbientFeatures } from '../ambient/AmbientFeatures';
import { AmbientPhysics } from '../ambient/AmbientPhysics';
import { MAP_SIZE, type Biome, type BiomeId } from '../ambient/biomes';
import { Projection } from '../maps/projection';
import { getArt } from './characterArt';
import { CombatFx } from './CombatFx';
import { TEAM_COLORS, teamColor } from './constants';
import { FaroView, type MapImage } from './FaroView';
import type { ArenaEventView, EventViewDeps } from './events/ArenaEventView';
import { FogEventView } from './events/FogEventView';
import { FrostEventView } from './events/FrostEventView';
import { QuakeEventView } from './events/QuakeEventView';
import { DragonEventView } from './events/DragonEventView';
import { RootsEventView } from './events/RootsEventView';
import { FxLayer } from './fx';
import { bakeMap, radialTexture, vignetteTexture } from './hd2d';
import { ProjectileView } from './units/ProjectileView';
import { UnitView } from './units/UnitView';
import { getVisual } from './units/visuals';

export interface DeployPreview {
  defId: string;
  x: number;
  y: number;
  error: DeployError | null;
}

interface StructureView {
  root: Container;
  hp: Graphics;
  light: Sprite;
  visualR: number;
  lastHp: number;
  faro: FaroView;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Mezcla dos colores 0xRRGGBB. */
function mixColor(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)) << s;
  return ch(16) | ch(8) | ch(0);
}

export class BattleRenderer {
  readonly stage = new Container();
  private readonly scene = new Container();
  private readonly mapLayer = new Container();
  private readonly decals = new Container();
  private readonly ambientGround = new Container();
  private readonly zonesLayer = new Container();
  private readonly auras = new Container();
  private readonly units = new Container();
  private readonly projectilesLayer = new Container();
  private readonly ambientAir = new Container();
  /** Capas de los eventos ambientales de la arena (suelo bajo las figuras y aire sobre ellas). */
  private readonly eventGround = new Container();
  private readonly eventAir = new Container();
  private eventView: ArenaEventView | null = null;
  private trembleT = 0;
  private readonly lights = new Container();
  private readonly vignette = new Sprite();
  private readonly overlay = new Graphics();
  private readonly ghostLayer = new Container();
  private readonly fx: FxLayer;
  private readonly combat: CombatFx;
  private readonly lightTex = radialTexture();
  private readonly shadowTex = radialTexture(64, 0, [[0, 0.55], [0.6, 0.3], [1, 0]]);
  private readonly baked = new Map<BiomeId, Texture>();
  private readonly figureTex = new Map<string, Texture>();
  private ambient: AmbientPhysics | null = null;
  /** Vida del escenario: cascadas, braseros, cristales, humo, hojas, animales... */
  private features: AmbientFeatures | null = null;
  private biome: Biome | null = null;
  private proj: Projection | null = null;
  private unitViews = new Map<number, UnitView>();
  private structViews = new Map<number, StructureView>();
  private auraViews = new Map<number, Graphics>();
  private projViews = new Map<number, ProjectileView>();
  private zoneViews = new Map<number, Graphics>();
  private ghosts = new Map<string, Container>();
  /** Faros (vivos y en ruinas) que se animan cada fotograma. */
  private faros: FaroView[] = [];
  private mapTex: Texture | null = null;
  private mapImg: MapImage | null = null;
  private readonly mapImgs = new Map<BiomeId, MapImage>();
  private ambientLights: { sprite: Sprite; base: number; phase: number }[] = [];
  private preview: DeployPreview | null = null;
  private time = 0;
  private shake = 0;
  /** Hechizo Eclipse: zona en el suelo, disco en el cielo y marcas sobre las tropas inmóviles. */
  private eclipse: EclipseView | null = null;
  private readonly spellGround = new Container();
  private readonly spellAir = new Container();
  private readonly viewer: Team = 0;

  constructor(
    private readonly app: Application,
    private readonly content: GameContent,
    private reducedMotion: boolean,
    private readonly mapTextures: Map<BiomeId, Texture>,
    private readonly spriteTextures: Map<string, Texture>,
  ) {
    this.fx = new FxLayer(reducedMotion);
    this.combat = new CombatFx(app, this.lightTex);
    this.units.sortableChildren = true;
    this.lights.blendMode = 'add';
    this.scene.addChild(
      this.mapLayer, this.decals, this.ambientGround, this.eventGround, this.spellGround, this.combat.sigils, this.zonesLayer, this.auras, this.units,
      this.projectilesLayer, this.combat.physics.container, this.ambientAir, this.eventAir, this.spellAir, this.lights, this.vignette, this.fx.container,
    );
    this.stage.addChild(this.scene, this.overlay, this.ghostLayer);
    app.stage.addChild(this.stage);
  }

  /** Activa o desactiva los efectos pesados (resplandor y densidad de clima). */
  setReducedEffects(reduced: boolean): void {
    if (reduced === this.reducedMotion) return;
    this.reducedMotion = reduced;
    // Los mapas "horneados" son texturas propias del tamaño del mapa: se liberan antes de olvidarlas.
    const sources = new Set([...this.mapTextures.values()]);
    for (const t of this.baked.values()) if (!sources.has(t)) t.destroy(true);
    this.baked.clear();
    this.mapImgs.clear();
  }

  /** Prepara la escena para una partida nueva en el mapa indicado. */
  reset(biome: Biome): void {
    for (const v of this.unitViews.values()) v.destroy();
    for (const v of this.structViews.values()) v.root.destroy({ children: true });
    for (const a of this.auraViews.values()) a.destroy();
    for (const p of this.projViews.values()) p.node.destroy({ children: true });
    for (const z of this.zoneViews.values()) z.destroy();
    for (const g of this.ghosts.values()) g.destroy({ children: true });
    this.unitViews.clear();
    this.structViews.clear();
    this.auraViews.clear();
    this.projViews.clear();
    this.zoneViews.clear();
    this.ghosts.clear();
    this.decals.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.lights.removeChildren().forEach((c) => c.destroy());
    this.ambientLights = [];
    this.faros = [];
    this.fx.clear();
    this.combat.clear();

    this.biome = biome;
    this.proj = new Projection(biome.knots.x, biome.knots.y, MAP_SIZE.width, MAP_SIZE.height, biome.unit);
    this.spellGround.removeChildren();
    this.spellAir.removeChildren();
    this.eclipse = new EclipseView(this.proj, this.reducedMotion);
    this.spellGround.addChild(this.eclipse.ground);
    this.spellAir.addChild(this.eclipse.air);

    // Mapa: la imagen tal cual, con el tratamiento HD-2D horneado una vez.
    let tex = this.baked.get(biome.id);
    if (!tex) {
      const source = this.mapTextures.get(biome.id)!;
      try {
        tex = bakeMap(this.app, source, this.reducedMotion);
      } catch (err) {
        // Si el dispositivo no puede aplicar los filtros, se juega con el mapa sin tratamiento.
        console.warn('Mapa sin efectos HD-2D:', err);
        tex = source;
      }
      this.baked.set(biome.id, tex);
    }
    this.mapTex = tex;
    // Copia en lienzo del mapa tratado, para recortar los faros; si el dispositivo no deja leerla, la imagen original.
    let img = this.mapImgs.get(biome.id);
    if (!img) {
      try {
        img = this.app.renderer.extract.canvas({ target: tex }) as HTMLCanvasElement;
      } catch (err) {
        console.warn('Faros recortados de la imagen original:', err);
        img = this.mapTextures.get(biome.id)!.source.resource as MapImage;
      }
      this.mapImgs.set(biome.id, img);
    }
    this.mapImg = img;
    this.mapLayer.removeChildren();
    const map = new Sprite(tex);
    map.width = MAP_SIZE.width;
    map.height = MAP_SIZE.height;
    this.mapLayer.addChild(map);
    this.vignette.texture = vignetteTexture(MAP_SIZE.width, MAP_SIZE.height, biome.id === 'ruinas' || biome.id === 'nido' ? 0.55 : 0.4);
    this.vignette.width = MAP_SIZE.width;
    this.vignette.height = MAP_SIZE.height;

    // Farolillos de los puentes: luces que laten.
    const arena = this.content.arena;
    for (const b of arena.bridges) {
      for (const dx of [-1.25, 1.25]) {
        for (const y of [arena.river.top - 0.9, arena.river.bottom + 0.15]) {
          this.addAmbientLight(this.proj.x(b.x + dx), this.proj.y(y), 70, biome.lantern, 0.55);
        }
      }
    }

    this.features?.destroy();
    this.features = null;
    this.ambientGround.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.ambientAir.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.ambient = new AmbientPhysics(biome, arena, this.proj, this.reducedMotion);
    this.ambientGround.addChild(this.ambient.groundLayer);
    this.ambientAir.addChild(this.ambient.airLayer);
    this.features = new AmbientFeatures(biome, arena, this.proj, this.lightTex, this.combat.physics.tex.soft, this.reducedMotion);
    this.ambientGround.addChild(this.features.ground);
    this.ambientAir.addChild(this.features.air);
    // Evento ambiental de la arena (solo efectos visuales: la lógica está en la simulación).
    this.eventView?.destroy();
    this.eventView = null;
    this.mapLayer.tint = 0xffffff;
    this.decals.tint = 0xffffff;
    if (biome.mapEvent) {
      const deps: EventViewDeps = {
        proj: this.proj, combat: this.combat, units: this.units, glow: this.lightTex, soft: this.combat.physics.tex.soft,
        reduced: this.reducedMotion,
        getUnit: (id) => {
          const v = this.unitViews.get(id);
          return v ? { x: v.root.x, y: v.root.y, height: v.heightPx } : null;
        },
      };
      const View = { frost: FrostEventView, quake: QuakeEventView, fog: FogEventView, roots: RootsEventView, dragon: DragonEventView }[biome.mapEvent];
      this.eventView = new View(deps);
      this.eventGround.addChild(this.eventView.ground);
      this.eventAir.addChild(this.eventView.air);
    }
    this.setPreview(null);
  }

  private addAmbientLight(x: number, y: number, size: number, color: number, alpha: number): Sprite {
    const s = new Sprite(this.lightTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.width = s.height = size;
    s.tint = color;
    s.alpha = alpha;
    this.lights.addChild(s);
    this.ambientLights.push({ sprite: s, base: alpha, phase: x * 0.13 + y * 0.07 });
    return s;
  }

  setPreview(p: DeployPreview | null): void {
    this.preview = p;
  }

  render(world: World, alpha: number, events: GameEvent[], dt: number): void {
    if (!this.proj) return;
    this.time += dt;
    this.handleEvents(world, events);
    this.syncEntities(world, alpha, dt);
    const view = this.eventView;
    if (view) {
      view.handle(events);
      if (dt > 0) {
        this.shake = Math.max(this.shake, view.update(world, alpha, dt, this.time));
        // Terremoto: los faros tiemblan.
        this.trembleT -= dt;
        if (view.tremble && this.trembleT <= 0) {
          this.trembleT = 0.18;
          for (const s of this.structViews.values()) s.faro.hit();
        }
      }
      // Tinte del evento sobre el escenario (mapa y faros), sin tocar a las figuras.
      const c = mixColor(0xffffff, view.tintColor, Math.min(1, view.tintAmount));
      this.mapLayer.tint = c;
      this.decals.tint = c;
    }
    if (this.eclipse) {
      this.eclipse.handle(events, world);
      this.shake = Math.max(this.shake, this.eclipse.update(world, alpha, dt, this.time));
    }
    this.syncProjectiles(world, alpha, dt);
    this.syncZones(world);
    if (dt > 0) {
      this.ambient?.update(dt, world, events);
      this.features?.update(dt);
      this.combat.update(dt);
      for (const f of this.faros) f.update(dt, this.time);
    }
    for (const l of this.ambientLights) {
      if (l.base <= 0) continue;
      l.sprite.alpha = l.base * (0.82 + 0.18 * Math.sin(this.time * 2.4 + l.phase)) * (Math.random() < 0.02 ? 0.8 : 1);
    }
    this.drawPreview(world);
    this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.scene.position.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
  }

  // ---------- Figuras ----------

  /** Textura de la figura: el sprite definitivo si existe; si no, la figura provisional rasterizada. */
  private textureFor(defId: string): Texture {
    const real = this.spriteTextures.get(defId);
    if (real) return real;
    let t = this.figureTex.get(defId);
    if (!t) {
      const def = this.content.characters[defId];
      const g = new Graphics();
      getArt(defId, def.flame).draw(g, 60);
      t = this.app.renderer.generateTexture({ target: g, resolution: 1 });
      g.destroy();
      this.figureTex.set(defId, t);
    }
    return t;
  }

  private createUnit(e: Entity): UnitView {
    const proj = this.proj!;
    const vis = getVisual(e.defId);
    const color = teamColor(e.team, this.viewer);
    const stepColor = this.biome?.kick ?? this.biome?.path.light ?? 0xd6c7a8;
    const view = new UnitView(
      this.textureFor(e.defId), vis, vis.height * proj.unit, color, e.team !== this.viewer, this.shadowTex,
      (x, y, size) => this.combat.step(x, y, size, stepColor),
      this.content.characters[e.defId]?.flame ?? 'amber',
      (x, y, height) => {
        this.shake = Math.max(this.shake, this.combat.arrive(this.content.characters[e.defId]?.flame ?? 'amber', x, y, height));
      },
    );
    this.units.addChild(view.root);
    this.unitViews.set(e.id, view);
    const aura = this.content.characters[e.defId]?.abilities.find((a) => a.effect === 'slowAura');
    if (aura) {
      const g = new Graphics();
      const r = (Number(aura.params.radius) + e.radius) * proj.unit;
      g.ellipse(0, 0, r, r * 0.75).fill({ color: 0x67e8f9, alpha: 0.06 }).stroke({ width: 2, color: 0x67e8f9, alpha: 0.35 });
      this.auras.addChild(g);
      this.auraViews.set(e.id, g);
    }
    return view;
  }

  private createStructure(e: Entity): StructureView {
    const proj = this.proj!;
    const foe = e.team !== this.viewer;
    const visualR = e.radius * proj.unit;
    const lift = e.structureType === 'core' ? 2.6 : 1.9;
    // El faro está pintado en el mapa: se recorta de la imagen para que tiemble, se agriete y se derrumbe.
    const light = this.addAmbientLight(proj.x(e.pos.x), proj.y(e.pos.y) - visualR * lift, visualR * (e.structureType === 'core' ? 5 : 3.6), foe ? 0xffb36b : 0x9fd8ff, 0.5);
    const root = new Container();
    const hp = new Graphics();
    root.addChild(hp);
    root.position.set(proj.x(e.pos.x), proj.y(e.pos.y));
    root.zIndex = proj.y(e.pos.y);
    this.units.addChild(root);
    const faro = new FaroView(
      this.mapTex!, this.mapImg!, proj.x(e.pos.x), proj.y(e.pos.y), visualR, e.structureType === 'core' ? 'core' : 'post',
      this.combat.physics, this.lightTex, this.reducedMotion,
    );
    this.decals.addChild(faro.root);
    this.faros.push(faro);
    const v: StructureView = { root, hp, light, visualR, lastHp: -1, faro };
    this.structViews.set(e.id, v);
    return v;
  }

  private drawStructureHp(e: Entity, v: StructureView): void {
    const g = v.hp;
    g.clear();
    const p = Math.max(0, e.hp / e.maxHp);
    const w = e.structureType === 'core' ? 110 : 80;
    const y = -v.visualR * (e.structureType === 'core' ? 2.9 : 2.6);
    g.roundRect(-w / 2 - 2, y - 2, w + 4, 16, 4).fill({ color: 0x05070f, alpha: 0.85 });
    g.roundRect(-w / 2, y, w * p, 12, 3).fill(teamColor(e.team, this.viewer));
    g.rect(-w / 2, y, w * p, 3).fill({ color: 0xffffff, alpha: 0.35 });
  }

  private syncEntities(world: World, alpha: number, dt: number): void {
    const proj = this.proj!;
    const seen = new Set<number>();
    for (const e of world.entities) {
      seen.add(e.id);
      if (e.kind === 'structure') {
        const v = this.structViews.get(e.id) ?? this.createStructure(e);
        if (Math.round(e.hp) !== v.lastHp) {
          v.lastHp = Math.round(e.hp);
          this.drawStructureHp(e, v);
          v.faro.setHp(e.hp / e.maxHp);
        }
        continue;
      }
      const v = this.unitViews.get(e.id) ?? this.createUnit(e);
      const x = proj.x(lerp(e.prevPos.x, e.pos.x, alpha));
      const y = proj.y(lerp(e.prevPos.y, e.pos.y, alpha));
      const moved = Math.hypot(x - v.root.x, y - v.root.y);
      v.update(dt, this.time, e, world, x, y, v.root.x === 0 && v.root.y === 0 ? 0 : moved);
      v.root.zIndex = y;
      this.auraViews.get(e.id)?.position.set(x, y);
    }
    for (const [id, v] of this.unitViews) {
      if (!seen.has(id)) {
        v.destroy();
        this.unitViews.delete(id);
        this.auraViews.get(id)?.destroy();
        this.auraViews.delete(id);
      }
    }
  }

  // ---------- Proyectiles y zonas ----------

  /** Altura del pecho de una entidad (a dónde llegan los proyectiles). */
  private chestHeight(id: number): number {
    const u = this.unitViews.get(id);
    if (u) return u.heightPx * 0.5;
    const s = this.structViews.get(id);
    return s ? s.visualR * 1.4 : 30;
  }

  private syncProjectiles(world: World, alpha: number, dt: number): void {
    const proj = this.proj!;
    const seen = new Set<number>();
    for (const p of world.projectiles) {
      seen.add(p.id);
      let v = this.projViews.get(p.id);
      if (!v) {
        const srcUnit = this.unitViews.get(p.sourceId);
        const srcStruct = this.structViews.get(p.sourceId);
        const vis = this.content.characters[p.sourceDefId] ? getVisual(p.sourceDefId) : null;
        const style = vis?.projectile ?? 'bolt';
        const color = vis ? vis.color : teamColor(p.team, this.viewer);
        let sx = proj.x(p.pos.x);
        let sy = proj.y(p.pos.y);
        let h0 = 40;
        if (srcUnit) {
          const m = srcUnit.muzzle();
          sx = m.x;
          sy = m.y;
          h0 = m.height;
        } else if (srcStruct) {
          h0 = srcStruct.visualR * 2.4;
        }
        v = new ProjectileView(style, color, this.lightTex, sx, sy, proj.x(p.aim.x), proj.y(p.aim.y), h0, this.chestHeight(p.targetId));
        this.combat.launch(style, sx, sy, h0, color);
        this.projectilesLayer.addChild(v.node);
        this.projViews.set(p.id, v);
      }
      v.update(dt, proj.x(lerp(p.prevPos.x, p.pos.x, alpha)), proj.y(lerp(p.prevPos.y, p.pos.y, alpha)), proj.x(p.aim.x), proj.y(p.aim.y), this.combat);
    }
    for (const [id, v] of this.projViews) {
      if (!seen.has(id)) {
        // Llegada: impacto propio de cada tipo de proyectil.
        const at = v.impactPoint;
        this.shake = Math.max(this.shake, this.combat.impact(v.style, at.x, at.y, at.z, v.color));
        v.node.destroy({ children: true });
        this.projViews.delete(id);
      }
    }
  }

  private syncZones(world: World): void {
    const proj = this.proj!;
    const seen = new Set<number>();
    for (const z of world.zones) {
      seen.add(z.id);
      let g = this.zoneViews.get(z.id);
      if (!g) {
        g = new Graphics();
        g.position.set(proj.x(z.pos.x), proj.y(z.pos.y));
        this.zonesLayer.addChild(g);
        this.zoneViews.set(z.id, g);
      }
      const fade = Math.min(1, z.remaining / 0.4);
      const flicker = 0.75 + Math.sin(this.time * 18 + z.id) * 0.25;
      const r = z.radius * proj.unit;
      g.clear();
      g.ellipse(0, 0, r, r * 0.75).fill({ color: 0xf97316, alpha: 0.28 * fade * flicker });
      g.ellipse(0, 0, r * 0.6, r * 0.45).fill({ color: 0xfde047, alpha: 0.22 * fade * flicker });
      if (Math.random() < 0.3) {
        this.combat.physics.add({ tex: this.combat.physics.tex.soft, x: g.x + (Math.random() - 0.5) * r * 1.4, y: g.y + (Math.random() - 0.5) * r, z: 2, tint: 0xfb923c, additive: true, scale: 0.2, scaleTo: 0.02, gravity: -120, ground: false, life: 0.6 });
      }
    }
    for (const [id, g] of this.zoneViews) {
      if (!seen.has(id)) {
        g.destroy();
        this.zoneViews.delete(id);
      }
    }
  }

  // ---------- Eventos → efectos ----------

  private handleEvents(world: World, events: GameEvent[]): void {
    const proj = this.proj!;
    for (const ev of events) {
      switch (ev.type) {
        case 'damage': {
          const u = this.unitViews.get(ev.targetId);
          if (u && !ev.dot) u.hit();
          if (!u && !ev.dot) this.structViews.get(ev.targetId)?.faro.hit();
          if (ev.dot) break;
          const lift = u ? u.heightPx + 4 : (this.structViews.get(ev.targetId)?.visualR ?? 30) * 2.2;
          this.fx.damageNumber(proj.x(ev.pos.x), proj.y(ev.pos.y) - lift, ev.amount, ev.empowered ? 0xffb347 : 0xffffff, ev.empowered);
          break;
        }
        case 'attack': {
          const src = world.index.get(ev.sourceId);
          const tgt = world.index.get(ev.targetId);
          const v = this.unitViews.get(ev.sourceId);
          if (!src || !tgt) break;
          const tx = proj.x(tgt.pos.x);
          const ty = proj.y(tgt.pos.y);
          v?.attack(tx, ty);
          if (!ev.ranged && v) {
            const sx = proj.x(src.pos.x);
            const sy = proj.y(src.pos.y);
            const z = this.chestHeight(ev.targetId);
            // Ataque con nombre propio si el personaje lo tiene; si no, el genérico de su estilo.
            const own = this.combat.signatureMelee(src.defId, sx, sy, tx, ty, z);
            const d = Math.hypot(tx - sx, ty - sy) || 1;
            const shake = own ?? this.combat.melee(v.visual.attack, tx, ty, z, (tx - sx) / d, (ty - sy) / d, v.visual.color);
            this.shake = Math.max(this.shake, shake);
          }
          break;
        }
        case 'area':
          if (ev.sourceDefId !== 'pira') this.fx.ring(proj.x(ev.pos.x), proj.y(ev.pos.y), ev.radius * proj.unit, 0xfb923c, 0.35, 5);
          break;
        case 'pulse': {
          const x = proj.x(ev.pos.x);
          const y = proj.y(ev.pos.y);
          this.fx.ring(x, y, ev.radius * proj.unit, 0x9fd8ff, 0.45, 9);
          // Corazón de escarcha: anillo de picos de hielo alrededor de Brontar.
          this.combat.melee('slam', x, y, 4, 1, 0, 0xbae6fd);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const r = ev.radius * proj.unit * 0.7;
            this.combat.spikes(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, 2, 0.9, [0x7dd3fc, 0xe0f2fe], 8);
          }
          this.shake = Math.max(this.shake, 7);
          break;
        }
        case 'frostNova': {
          // Último aliento de Brontar: estallido de escarcha, anillo doble y corona de picos de hielo.
          const x = proj.x(ev.pos.x);
          const y = proj.y(ev.pos.y);
          const r = ev.radius * proj.unit;
          this.fx.ring(x, y, r, 0xbfe6ff, 0.6, 12);
          this.fx.ring(x, y, r * 0.6, 0x7dd3fc, 0.5, 8);
          this.combat.melee('slam', x, y, 5, 1.2, 0, 0xe0f2fe);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            this.combat.spikes(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8 * 0.55, 2, 1.1, [0x7dd3fc, 0xe0f2fe], 10);
          }
          this.shake = Math.max(this.shake, 9);
          break;
        }
        case 'deploy': {
          // Invocación según la Llama: círculo rúnico y partículas propias del elemento.
          const def = this.content.characters[ev.defId];
          const size = getVisual(ev.defId).height * proj.unit * (def?.token ? 0.6 : 1);
          this.combat.summon(def?.flame ?? 'amber', proj.x(ev.pos.x), proj.y(ev.pos.y), size);
          break;
        }
        case 'leap': {
          const fx = proj.x(ev.from.x);
          const fy = proj.y(ev.from.y);
          this.combat.death('shadow', fx, fy, 60, 0xc084fc);
          if (ev.team === this.viewer) this.combat.flash(proj.x(ev.to.x), proj.y(ev.to.y), 30, 0xc084fc, 1, 0.3);
          break;
        }
        case 'death': {
          const x = proj.x(ev.pos.x);
          const y = proj.y(ev.pos.y);
          if (ev.kind === 'structure') {
            const v = this.structViews.get(ev.entityId);
            const r = v?.visualR ?? proj.unit * 1.2;
            if (v) {
              v.light.alpha = 0;
              const l = this.ambientLights.find((al) => al.sprite === v.light);
              if (l) l.base = 0;
              v.faro.collapse();
              v.root.destroy({ children: true });
              this.structViews.delete(ev.entityId);
            }
            const color = teamColor(ev.team, this.viewer);
            this.fx.ring(x, y, r * 3, color, 0.7, 10);
            this.combat.flash(x, y, r * 1.5, color, 3, 0.4);
            this.combat.physics.burst(x, y, r * 1.5, 28, { tex: this.combat.physics.tex.square, tint: 0x8b8478, speed: 320, up: 520, life: [1.6, 2.6], scale: 0.9, gravity: 1300, bounce: 0.35 });
            this.combat.physics.burst(x, y, r, 10, { tex: this.combat.physics.tex.soft, tint: 0x6a6470, alpha: 0.3, speed: 90, up: 40, life: [1.0, 1.6], scale: 0.4, scaleTo: 1.1, gravity: -60, drag: 1.5, ground: false });
            this.shake = Math.max(this.shake, 14);
          } else {
            // Muerte con física: la figura se parte y los trozos caen y rebotan; cada Llama deja su rastro.
            const v = this.unitViews.get(ev.entityId);
            if (v) {
              v.shatter(this.combat.physics);
              this.combat.death(v.visual.death, x, y, v.heightPx, v.visual.color);
              v.destroy();
              this.unitViews.delete(ev.entityId);
            }
          }
          break;
        }
        default:
          break;
      }
    }
  }

  // ---------- Vista previa del despliegue ----------

  private ghost(defId: string): Container {
    let c = this.ghosts.get(defId);
    if (!c) {
      const proj = this.proj!;
      const def = this.content.characters[defId];
      const vis = getVisual(defId);
      c = new Container();
      const tex = this.textureFor(defId);
      const fig = new Sprite(tex);
      fig.anchor.set(0.5, 1);
      fig.scale.set((vis.height * proj.unit) / tex.height);
      const range = new Graphics();
      if (def.stats.range >= 2) {
        const rr = (def.stats.range + def.stats.radius) * proj.unit;
        range.ellipse(0, 0, rr, rr * 0.72).fill({ color: TEAM_COLORS.ally, alpha: 0.06 }).stroke({ width: 2, color: TEAM_COLORS.ally, alpha: 0.5 });
      }
      c.addChild(range, fig);
      this.ghostLayer.addChild(c);
      this.ghosts.set(defId, c);
    }
    return c;
  }

  private drawPreview(world: World): void {
    this.overlay.clear();
    for (const g of this.ghosts.values()) g.visible = false;
    const p = this.preview;
    const proj = this.proj!;
    if (!p) return;
    const { arena } = world;
    const pdef = this.content.characters[p.defId];
    if (pdef?.kind === 'spell' && pdef.spell) {
      // Hechizo: se lanza en cualquier punto; se ve el círculo de su zona.
      const r = pdef.spell.radius;
      const cx = proj.x(p.x), cy = proj.y(p.y);
      const rx = Math.abs(proj.x(p.x + r) - proj.x(p.x - r)) / 2;
      const ry = Math.abs(proj.y(p.y + r) - proj.y(p.y - r)) / 2;
      const col = p.error === null ? 0xc084fc : p.error === 'energy' ? 0x9ca3af : 0xff6b6b;
      this.overlay.ellipse(cx, cy, rx, ry).fill({ color: 0x2e1065, alpha: 0.28 }).stroke({ width: 3, color: col, alpha: 0.95 });
      this.overlay.ellipse(cx, cy, rx * 0.12, ry * 0.12).fill({ color: col, alpha: 0.8 });
      return;
    }
    for (const lane of [0, 1] as const) {
      const minY = postAlive(world, 1, lane) ? arena.deployLine : arena.advancedDeployLine;
      const x0 = (lane * arena.width) / 2;
      const x1 = x0 + arena.width / 2;
      const bad = proj.rect(x0, 0, x1, minY);
      const ok = proj.rect(x0, minY, x1, arena.height);
      this.overlay.rect(bad.x, bad.y, bad.w, bad.h).fill({ color: 0xf87171, alpha: 0.16 });
      this.overlay.rect(ok.x, ok.y, ok.w, ok.h).fill({ color: 0x38bdf8, alpha: 0.07 });
      this.overlay.rect(ok.x, ok.y - 2, ok.w, 4).fill({ color: 0x38bdf8, alpha: 0.8 });
    }
    const g = this.ghost(p.defId);
    g.visible = true;
    g.alpha = 0.75;
    g.position.set(proj.x(p.x), proj.y(p.y));
    g.tint = p.error === null ? 0xffffff : p.error === 'energy' ? 0x9ca3af : 0xff6b6b;
  }

  /** Píxel de la imagen → casillas de la simulación (para los controles). */
  toSim(px: number, py: number): { x: number; y: number } | null {
    if (!this.proj) return null;
    return { x: this.proj.invX(px), y: this.proj.invY(py) };
  }
}
