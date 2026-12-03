import { modifyOutgoingDamage } from '../abilities/runtime';
import { emit } from '../core/events';
import { getEntity } from '../entities';
import { dist, gap } from '../geometry';
import { effectiveAttackInterval } from '../stats';
import { ROOTS } from './mapEvents';
import type { Entity, World } from '../types';
import { resolveHit, type HitInfo } from './damage';

function attack(world: World, e: Entity, t: Entity): void {
  const { damage, empowered } = modifyOutgoingDamage(world, e, t, e.damage);
  const hit: HitInfo = {
    sourceId: e.id,
    sourceDefId: e.defId,
    team: e.team,
    damage,
    empowered,
    areaRadius: e.areaRadius,
    targetsAir: e.targetsAir,
    onlyStructures: e.onlyStructures,
  };
  e.lastAttackTick = world.tick;
  // Atacar delata a quien estaba oculto.
  e.stealthed = false;
  emit(world, { type: 'attack', sourceId: e.id, targetId: t.id, ranged: e.projectileSpeed > 0 });
  if (e.projectileSpeed > 0) {
    world.projectiles.push({
      id: world.nextId++,
      team: e.team,
      sourceId: e.id,
      sourceDefId: e.defId,
      targetId: t.id,
      pos: { ...e.pos },
      prevPos: { ...e.pos },
      aim: { ...t.pos },
      speed: e.projectileSpeed,
      damage,
      empowered,
      areaRadius: e.areaRadius,
      targetsAir: e.targetsAir,
      onlyStructures: e.onlyStructures,
      done: false,
    });
  } else {
    resolveHit(world, hit, t, { ...t.pos });
  }
}

/** Ataques: quien tiene objetivo a su alcance y la recarga lista, golpea o dispara. */
export function updateCombat(world: World): void {
  for (const e of world.entities) {
    if (e.dead || e.deployTimer > 0 || e.damage <= 0) continue;
    // Congelada: ni ataca ni avanza su recarga (el golpe que preparaba queda en pausa).
    if (e.frozenTicks > 0) continue;
    // Atrapada por raíces: la recarga avanza a la mitad de ritmo, así que tarda el doble entre golpes
    // (1 s → 2 s) sin tocar su daño ni su intervalo base. Al soltarse vuelve a su ritmo exacto.
    const rate = e.rootedTicks > 0 ? ROOTS.attackSpeed : 1;
    e.attackCooldown = Math.max(0, e.attackCooldown - world.dt * rate);
    // Con media recarga se acumulan restos decimales: se limpian para que 1,7 s pasen a ser 3,4 s exactos.
    if (rate !== 1 && e.attackCooldown < 1e-9) e.attackCooldown = 0;
    if (e.stunTimer > 0 || e.disarmTicks > 0) continue;
    const t = getEntity(world, e.targetId);
    if (!t || t.dead || gap(e, t) > e.range || e.attackCooldown > 0) continue;
    attack(world, e, t);
    e.attackCooldown = effectiveAttackInterval(e);
  }
}

/** Proyectiles teledirigidos. Si el objetivo muere, siguen hasta su último punto (el área aún explota). */
export function updateProjectiles(world: World): void {
  for (const p of world.projectiles) {
    p.prevPos = { ...p.pos };
    const t = getEntity(world, p.targetId);
    if (t && !t.dead) p.aim = { ...t.pos };
    const d = dist(p.pos, p.aim);
    const step = p.speed * world.dt;
    if (d <= step + 0.05) {
      p.pos = { ...p.aim };
      p.done = true;
      const alive = t && !t.dead ? t : null;
      if (alive || p.areaRadius > 0) {
        resolveHit(
          world,
          {
            sourceId: p.sourceId,
            sourceDefId: p.sourceDefId,
            team: p.team,
            damage: p.damage,
            empowered: p.empowered,
            areaRadius: p.areaRadius,
            targetsAir: p.targetsAir,
            onlyStructures: p.onlyStructures,
          },
          alive,
          p.aim,
        );
      }
    } else {
      p.pos.x += ((p.aim.x - p.pos.x) / d) * step;
      p.pos.y += ((p.aim.y - p.pos.y) / d) * step;
    }
  }
  world.projectiles = world.projectiles.filter((p) => !p.done);
}
