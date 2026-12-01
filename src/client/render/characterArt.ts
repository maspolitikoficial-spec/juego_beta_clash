/**
 * Figuras provisionales de los personajes, dibujadas con vectores siguiendo los diseños de referencia
 * (ilustración del plantel: Kaelo, Pira, Nerea, Brontar, Ombú y Vey). Estilo chibi: cabeza grande,
 * silueta reconocible y un color de Llama dominante.
 *
 * Cuando existan sprites definitivos (PNG con fondo transparente), se cargan en su lugar sin tocar la simulación.
 * Coordenadas: (0,0) es el centro del cuerpo; los pies quedan en +0,55·r y la cabeza hacia −1,5·r.
 */
import type { Graphics } from 'pixi.js';
import type { Flame } from '../../sim';

export const FLAME_COLORS: Record<Flame, number> = {
  amber: 0xf59e0b,
  cobalt: 0x60a5fa,
  jade: 0x34d399,
  ash: 0xa78bfa,
};

export const FLAME_NAMES: Record<Flame, string> = { amber: 'Ámbar', cobalt: 'Cobalto', jade: 'Jade', ash: 'Ceniza' };

export interface CharacterArt {
  /** Dibuja la figura centrada en (0,0). r = radio visual en píxeles. */
  draw(g: Graphics, r: number): void;
  projectileColor: number;
}

const INK = 0x14101a;
const O = (r: number) => ({ width: Math.max(1.5, r * 0.07), color: INK, alpha: 0.95 });
const SKIN = 0xf6cfa8;

/** Cara chibi: ojos grandes con brillo. */
function face(g: Graphics, r: number, cx: number, cy: number, eye: number, look = 0): void {
  for (const sx of [-1, 1]) {
    g.roundRect(cx + sx * r * 0.17 - r * 0.07 + look, cy - r * 0.07, r * 0.14, r * 0.19, r * 0.05).fill(INK);
    g.rect(cx + sx * r * 0.17 - r * 0.02 + look, cy - r * 0.04, r * 0.05, r * 0.05).fill(eye);
  }
}

const ART: Record<string, CharacterArt> = {
  kaelo: {
    projectileColor: 0xfb923c,
    draw(g, r) {
      // Capa roja.
      g.poly([-r * 0.55, -r * 0.55, -r * 1.05, r * 0.55, -r * 0.2, r * 0.35]).fill(0xb91c1c).stroke(O(r));
      // Piernas y botas.
      g.roundRect(-r * 0.34, r * 0.1, r * 0.24, r * 0.45, r * 0.06).fill(0x57534e).stroke(O(r));
      g.roundRect(r * 0.08, r * 0.1, r * 0.24, r * 0.45, r * 0.06).fill(0x57534e).stroke(O(r));
      // Cuerpo con armadura y cinturón.
      g.roundRect(-r * 0.45, -r * 0.55, r * 0.9, r * 0.75, r * 0.2).fill(0xcbd5e1).stroke(O(r));
      g.rect(-r * 0.45, r * 0.0, r * 0.9, r * 0.12).fill(0x92400e);
      g.rect(-r * 0.06, r * 0.0, r * 0.12, r * 0.12).fill(0xfbbf24);
      // Bufanda.
      g.roundRect(-r * 0.42, -r * 0.62, r * 0.84, r * 0.2, r * 0.08).fill(0xdc2626).stroke(O(r));
      // Espada brillante.
      g.moveTo(r * 0.45, r * 0.05).lineTo(r * 1.35, -r * 0.95).stroke({ width: r * 0.2, color: 0xfb923c, alpha: 0.35 });
      g.moveTo(r * 0.45, r * 0.05).lineTo(r * 1.35, -r * 0.95).stroke({ width: r * 0.11, color: 0xfde68a });
      g.moveTo(r * 0.3, -r * 0.1).lineTo(r * 0.62, r * 0.2).stroke({ width: r * 0.1, color: 0x78350f });
      // Cabeza y pelo de punta castaño.
      g.circle(0, -r * 1.05, r * 0.48).fill(SKIN).stroke(O(r));
      g.poly([-r * 0.55, -r * 1.05, -r * 0.6, -r * 1.55, -r * 0.3, -r * 1.4, -r * 0.15, -r * 1.75, r * 0.1, -r * 1.45, r * 0.4, -r * 1.7, r * 0.45, -r * 1.35, r * 0.62, -r * 1.25, r * 0.5, -r * 1.0, r * 0.3, -r * 1.25, -r * 0.35, -r * 1.25]).fill(0xa0522d).stroke(O(r));
      face(g, r, 0, -r * 0.95, 0xfde68a, r * 0.04);
    },
  },
  pira: {
    projectileColor: 0xfdba74,
    draw(g, r) {
      // Mochila con farol.
      g.roundRect(-r * 0.75, -r * 0.85, r * 0.55, r * 0.95, r * 0.12).fill(0x7c4a2a).stroke(O(r));
      g.circle(-r * 0.48, -r * 0.6, r * 0.18).fill(0xfbbf24).stroke(O(r));
      // Melena roja larga.
      g.roundRect(-r * 0.55, -r * 1.25, r * 1.1, r * 1.0, r * 0.4).fill(0xc2410c).stroke(O(r));
      // Vestido.
      g.poly([-r * 0.45, -r * 0.45, r * 0.45, -r * 0.45, r * 0.6, r * 0.35, -r * 0.6, r * 0.35]).fill(0x6b3a1f).stroke(O(r));
      g.rect(-r * 0.55, r * 0.22, r * 1.1, r * 0.1).fill(0xfde68a);
      g.roundRect(-r * 0.3, r * 0.3, r * 0.2, r * 0.25, r * 0.05).fill(0x3f2a1a).stroke(O(r));
      g.roundRect(r * 0.1, r * 0.3, r * 0.2, r * 0.25, r * 0.05).fill(0x3f2a1a).stroke(O(r));
      // Farol en la mano, con halo.
      g.circle(r * 0.78, -r * 0.15, r * 0.5).fill({ color: 0xfde047, alpha: 0.22 });
      g.roundRect(r * 0.6, -r * 0.4, r * 0.36, r * 0.48, r * 0.08).fill(0x92400e).stroke(O(r));
      g.roundRect(r * 0.66, -r * 0.33, r * 0.24, r * 0.32, r * 0.05).fill(0xfbbf24);
      // Cabeza, gafas en la frente y flequillo.
      g.circle(0, -r * 1.0, r * 0.45).fill(SKIN).stroke(O(r));
      g.poly([-r * 0.48, -r * 1.05, -r * 0.3, -r * 1.42, r * 0.35, -r * 1.42, r * 0.5, -r * 1.05, r * 0.2, -r * 1.2, -r * 0.1, -r * 1.12]).fill(0xea580c).stroke(O(r));
      g.circle(-r * 0.18, -r * 1.35, r * 0.15).fill(0xfcd34d).stroke(O(r));
      g.circle(r * 0.18, -r * 1.35, r * 0.15).fill(0xfcd34d).stroke(O(r));
      face(g, r, 0, -r * 0.92, 0xfef3c7);
    },
  },
  nerea: {
    projectileColor: 0xbae6fd,
    draw(g, r) {
      // Capa azul con ribete de piel.
      g.poly([-r * 0.55, -r * 0.6, r * 0.5, -r * 0.6, r * 0.7, r * 0.45, -r * 0.75, r * 0.45]).fill(0x1e3a8a).stroke(O(r));
      g.rect(-r * 0.75, r * 0.35, r * 1.45, r * 0.12).fill(0xf1f5f9);
      g.roundRect(-r * 0.35, -r * 0.5, r * 0.7, r * 0.6, r * 0.12).fill(0x3b82f6).stroke(O(r));
      g.roundRect(-r * 0.28, r * 0.35, r * 0.2, r * 0.22, r * 0.05).fill(0x334155).stroke(O(r));
      g.roundRect(r * 0.08, r * 0.35, r * 0.2, r * 0.22, r * 0.05).fill(0x334155).stroke(O(r));
      // Arco de hielo brillante.
      const a0 = -Math.PI * 0.42;
      g.moveTo(r * 0.45 + Math.cos(a0) * r * 0.95, -r * 0.3 + Math.sin(a0) * r * 0.95);
      g.arc(r * 0.45, -r * 0.3, r * 0.95, a0, Math.PI * 0.42).stroke({ width: r * 0.22, color: 0x38bdf8, alpha: 0.35 });
      g.moveTo(r * 0.45 + Math.cos(a0) * r * 0.95, -r * 0.3 + Math.sin(a0) * r * 0.95);
      g.arc(r * 0.45, -r * 0.3, r * 0.95, a0, Math.PI * 0.42).stroke({ width: r * 0.1, color: 0xe0f2fe });
      // Melena blanca y gorro azul con gafas.
      g.roundRect(-r * 0.55, -r * 1.3, r * 1.1, r * 0.95, r * 0.4).fill(0xf8fafc).stroke(O(r));
      g.circle(0, -r * 0.98, r * 0.42).fill(SKIN).stroke(O(r));
      g.poly([-r * 0.55, -r * 1.12, 0, -r * 1.75, r * 0.6, -r * 1.12]).fill(0x1d4ed8).stroke(O(r));
      g.rect(-r * 0.55, -r * 1.2, r * 1.15, r * 0.12).fill(0xf1f5f9);
      g.circle(r * 0.2, -r * 1.3, r * 0.13).fill(0x7dd3fc).stroke(O(r));
      face(g, r, 0, -r * 0.92, 0xbae6fd);
    },
  },
  brontar: {
    projectileColor: 0x9fd8ff,
    draw(g, r) {
      // Gólem de bloques de piedra con musgo, nieve y cristales de hielo.
      g.roundRect(-r * 0.72, r * 0.05, r * 0.5, r * 0.55, r * 0.12).fill(0x6b7280).stroke(O(r));
      g.roundRect(r * 0.22, r * 0.05, r * 0.5, r * 0.55, r * 0.12).fill(0x6b7280).stroke(O(r));
      g.roundRect(-r * 1.25, -r * 0.65, r * 0.55, r * 0.85, r * 0.18).fill(0x78716c).stroke(O(r));
      g.roundRect(r * 0.7, -r * 0.65, r * 0.55, r * 0.85, r * 0.18).fill(0x78716c).stroke(O(r));
      g.roundRect(-r * 0.85, -r * 0.95, r * 1.7, r * 1.15, r * 0.3).fill(0x8b8d93).stroke(O(r));
      g.roundRect(-r * 0.8, -r * 0.3, r * 0.5, r * 0.25, r * 0.08).fill(0x65a30d);
      g.roundRect(r * 0.25, -r * 0.7, r * 0.45, r * 0.2, r * 0.08).fill(0x65a30d);
      g.roundRect(-r * 0.85, -r * 1.0, r * 1.7, r * 0.22, r * 0.1).fill(0xf8fafc);
      g.roundRect(-r * 1.25, -r * 0.7, r * 0.55, r * 0.16, r * 0.06).fill(0xf8fafc);
      // Cabeza y ojo azul brillante.
      g.roundRect(-r * 0.4, -r * 1.45, r * 0.8, r * 0.55, r * 0.15).fill(0x9ca3af).stroke(O(r));
      g.circle(r * 0.12, -r * 1.2, r * 0.2).fill({ color: 0x38bdf8, alpha: 0.35 });
      g.circle(r * 0.12, -r * 1.2, r * 0.1).fill(0xe0f2fe);
      // Cristales de hielo en la espalda.
      for (const [x, h] of [[-0.45, 0.6], [-0.1, 0.85], [0.3, 0.65]] as const) {
        g.poly([r * (x - 0.13), -r * 1.35, r * x, -r * (1.35 + h), r * (x + 0.13), -r * 1.35]).fill(0x7dd3fc).stroke(O(r));
      }
    },
  },
  ombu: {
    projectileColor: 0x86efac,
    draw(g, r) {
      // Ent de madera con musgo, flores rosas y runa naranja.
      g.roundRect(-r * 0.55, r * 0.0, r * 0.42, r * 0.6, r * 0.12).fill(0x7c4a24).stroke(O(r));
      g.roundRect(r * 0.13, r * 0.0, r * 0.42, r * 0.6, r * 0.12).fill(0x7c4a24).stroke(O(r));
      g.roundRect(-r * 1.2, -r * 0.6, r * 0.5, r * 0.9, r * 0.2).fill(0x8b5a2b).stroke(O(r));
      g.roundRect(r * 0.7, -r * 0.6, r * 0.5, r * 0.9, r * 0.2).fill(0x8b5a2b).stroke(O(r));
      g.roundRect(-r * 0.78, -r * 1.0, r * 1.56, r * 1.15, r * 0.35).fill(0x9a6332).stroke(O(r));
      g.roundRect(-r * 0.78, -r * 1.05, r * 1.56, r * 0.35, r * 0.15).fill(0x4d7c0f);
      g.circle(0, -r * 0.45, r * 0.22).fill({ color: 0xf97316, alpha: 0.35 });
      g.circle(0, -r * 0.45, r * 0.13).stroke({ width: r * 0.06, color: 0xfdba74 });
      // Cabeza con cuernos de rama.
      g.roundRect(-r * 0.35, -r * 1.5, r * 0.7, r * 0.55, r * 0.15).fill(0x8b5a2b).stroke(O(r));
      g.rect(-r * 0.2, -r * 1.3, r * 0.1, r * 0.08).fill(0xfbbf24);
      g.rect(r * 0.1, -r * 1.3, r * 0.1, r * 0.08).fill(0xfbbf24);
      for (const s of [-1, 1]) {
        g.moveTo(s * r * 0.25, -r * 1.45).lineTo(s * r * 0.55, -r * 1.9).lineTo(s * r * 0.8, -r * 1.85).stroke({ width: r * 0.1, color: 0x6b3f1d });
        g.moveTo(s * r * 0.5, -r * 1.8).lineTo(s * r * 0.45, -r * 2.05).stroke({ width: r * 0.08, color: 0x6b3f1d });
      }
      for (const [x, y] of [[-0.55, -1.05], [0.5, -1.1], [-0.15, -1.55], [0.75, -0.5]] as const) {
        g.circle(r * x, r * y, r * 0.11).fill(0xf9a8d4);
        g.circle(r * x, r * y, r * 0.04).fill(0xfde047);
      }
    },
  },
  vey: {
    projectileColor: 0xc084fc,
    draw(g, r) {
      // Capa violeta rasgada.
      g.poly([-r * 0.5, -r * 0.7, r * 0.5, -r * 0.7, r * 0.95, r * 0.45, r * 0.5, r * 0.25, r * 0.2, r * 0.5, -r * 0.2, r * 0.25, -r * 0.6, r * 0.5, -r * 0.95, r * 0.3]).fill(0x581c87).stroke(O(r));
      g.roundRect(-r * 0.32, -r * 0.55, r * 0.64, r * 0.75, r * 0.12).fill(0x3b0764).stroke(O(r));
      g.roundRect(-r * 0.28, r * 0.2, r * 0.2, r * 0.36, r * 0.05).fill(0x2e1065).stroke(O(r));
      g.roundRect(r * 0.08, r * 0.2, r * 0.2, r * 0.36, r * 0.05).fill(0x2e1065).stroke(O(r));
      // Dagas violetas.
      for (const s of [-1, 1]) {
        g.moveTo(s * r * 0.45, -r * 0.05).lineTo(s * r * 0.85, r * 0.3).stroke({ width: r * 0.16, color: 0xc084fc, alpha: 0.35 });
        g.moveTo(s * r * 0.45, -r * 0.05).lineTo(s * r * 0.85, r * 0.3).stroke({ width: r * 0.07, color: 0xf5d0fe });
      }
      // Capucha, pelo blanco y máscara.
      g.circle(0, -r * 1.0, r * 0.5).fill(0x6b21a8).stroke(O(r));
      g.poly([-r * 0.5, -r * 1.05, -r * 0.05, -r * 1.85, r * 0.5, -r * 1.05]).fill(0x7e22ce).stroke(O(r));
      g.circle(0, -r * 0.92, r * 0.34).fill(SKIN);
      g.poly([-r * 0.34, -r * 1.05, r * 0.2, -r * 1.22, r * 0.35, -r * 0.95, -r * 0.05, -r * 1.02]).fill(0xf1f5f9);
      g.roundRect(-r * 0.34, -r * 0.88, r * 0.68, r * 0.26, r * 0.08).fill(0x1e1b2e);
      g.rect(r * 0.05, -r * 1.0, r * 0.1, r * 0.08).fill(0xe879f9);
    },
  },
  retono: {
    projectileColor: 0x86efac,
    draw(g, r) {
      g.ellipse(0, 0, r * 0.7, r * 0.6).fill(0x4d7c0f).stroke(O(r));
      g.moveTo(0, -r * 0.5).lineTo(0, -r * 1.0).stroke({ width: r * 0.12, color: 0x3f6212 });
      g.ellipse(r * 0.25, -r * 1.05, r * 0.3, r * 0.15).fill(0x84cc16).stroke(O(r));
      g.ellipse(-r * 0.25, -r * 0.95, r * 0.28, r * 0.14).fill(0x84cc16).stroke(O(r));
      face(g, r * 1.4, 0, -r * 0.05, 0xd9f99d);
    },
  },
  hollin: {
    projectileColor: 0xe5e7eb,
    draw(g, r) {
      g.moveTo(-r * 0.2, r * 0.6).lineTo(r * 1.0, -r * 0.9).stroke({ width: Math.max(1.5, r * 0.16), color: 0x92400e });
      g.poly([r * 0.85, -r * 1.25, r * 1.4, -r * 0.75, r * 0.95, -r * 0.55]).fill(0xd97706);
      g.circle(0, 0, r * 0.85).fill(0x374151).stroke(O(r));
      g.roundRect(-r * 0.7, -r * 1.05, r * 1.4, r * 0.4, r * 0.12).fill(0x111827);
      face(g, r * 1.6, 0, -r * 0.1, 0xffffff);
    },
  },
  atalaya: {
    projectileColor: 0x67e8f9,
    draw(g, r) {
      g.regularPoly(0, r * 0.25, r * 0.95, 6, Math.PI / 6).fill(0x334155).stroke(O(r));
      g.roundRect(-r * 0.4, -r * 0.75, r * 0.8, r * 1.05, r * 0.1).fill(0x475569).stroke(O(r));
      g.circle(0, -r * 1.05, r * 0.7).fill({ color: 0x22d3ee, alpha: 0.22 });
      g.poly([0, -r * 1.65, r * 0.42, -r * 1.05, 0, -r * 0.55, -r * 0.42, -r * 1.05]).fill(0x67e8f9).stroke(O(r));
      g.circle(0, -r * 1.05, r * 0.16).fill(0xe0f2fe);
    },
  },
};

export function getArt(id: string, flame: Flame): CharacterArt {
  return (
    ART[id] ?? {
      projectileColor: FLAME_COLORS[flame],
      draw(g, r) {
        g.circle(0, 0, r).fill(FLAME_COLORS[flame]).stroke(O(r));
      },
    }
  );
}
