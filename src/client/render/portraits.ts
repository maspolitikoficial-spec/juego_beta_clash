/** Genera los retratos de las cartas a partir del mismo arte del combate. */
import { Container, Graphics, type Application } from 'pixi.js';
import type { GameContent } from '../../sim';
import { FLAME_COLORS, getArt } from './characterArt';

export type Portraits = Record<string, string>;

/** Retratos con arte real (recortados de la ilustración del plantel). El resto se genera desde la figura provisional. */
const ART_PORTRAITS = import.meta.glob<string>('../assets/portraits/*.webp', { eager: true, import: 'default' });
const artPortrait = (id: string): string | undefined => ART_PORTRAITS[`../assets/portraits/${id}.webp`];

export async function renderPortraits(app: Application, content: GameContent): Promise<Portraits> {
  const out: Portraits = {};
  for (const def of Object.values(content.characters)) {
    const real = artPortrait(def.id);
    if (real) {
      out[def.id] = real;
      continue;
    }
    const c = new Container();
    const bg = new Graphics();
    const flame = FLAME_COLORS[def.flame];
    bg.circle(0, 0, 48).fill(0x111a30);
    bg.circle(0, 0, 48).fill({ color: flame, alpha: 0.12 });
    bg.circle(0, 0, 46).stroke({ width: 3, color: flame, alpha: 0.7 });
    const art = new Graphics();
    getArt(def.id, def.flame).draw(art, def.kind === 'building' ? 22 : 25);
    art.position.set(def.id === 'kaelo' ? -6 : 0, def.kind === 'building' ? 16 : 22);
    c.addChild(bg, art);
    // Recorte circular para que todos los retratos tengan el mismo tamaño.
    const mask = new Graphics().circle(0, 0, 48).fill(0xffffff);
    c.addChild(mask);
    art.mask = mask;
    out[def.id] = await app.renderer.extract.base64({ target: c, resolution: 2 });
    c.destroy({ children: true });
  }
  return out;
}
