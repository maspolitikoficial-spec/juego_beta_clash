/** Pantallas del combate con el Design System: fondo del mundo y carga de la arena. */
import type { Biome } from '../ambient/biomes';
import { FLAME_NAMES } from '../render/characterArt';
import { h } from './dom';
import { icon } from './kit';

/** Fondo a pantalla completa con la arena de la partida, desenfocada y en penumbra (llena el espacio libre en PC). */
export function battleBackdrop(image: string): HTMLElement {
  const b = h('div', { class: 'vx-backdrop', 'aria-hidden': 'true' }, h('span', { class: 'vx-backdrop-art' }), h('span', { class: 'vx-backdrop-motes' }));
  b.style.setProperty('--scene', `url(${image})`);
  return b;
}

/** Consejos reales del juego (reglas y mecánicas existentes). */
const TIPS = [
  'Cada Guardián tiene un coste en Lumbre: la barra se recarga sola y al doble durante el Crepúsculo.',
  'Si nadie gana al acabar el tiempo, llega la Noche Cerrada: el primer faro apagado decide la partida.',
  'Brontar solo ataca estructuras. Al caer, congela a las tropas enemigas cercanas durante 3,5 s.',
  'Vey es invisible hasta su primer golpe y salta sobre el tirador o apoyo más cercano.',
  'Ombú libera Retoños al morir: distraen a las defensas mientras tus tropas avanzan.',
  'Pira quema con un 20 % del daño a todos los enemigos de su círculo.',
  'Cada arena tiene su evento: Terremoto, Raíces, Congelación, Niebla tóxica o el Aliento del Dragón.',
  'Cada victoria te da una Ofrenda. Ábrela en uno de los tres altares del Santuario.',
];

export function loadingScreen(b: Biome): HTMLElement {
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  return h('div', { class: 'loading vx-loading', role: 'status' },
    h('span', { class: 'ld-art', style: `background-image:url(${b.image})`, 'aria-hidden': 'true' }),
    h('div', { class: 'ld-center' },
      h('span', { class: 'ld-logo' }, 'Velaria'),
      h('span', { class: 'ld-rune', 'aria-hidden': 'true' }, h('span', { class: 'ld-ring' }), h('span', { class: 'ld-ring r2' }), h('span', { class: 'loading-orb' })),
      h('span', { class: 'vx-label' }, b.flame ? `Arena · Llama ${FLAME_NAMES[b.flame]}` : `Arena · ${b.kicker ?? ''}`),
      h('h2', { class: 'ld-name' }, b.name),
      h('p', {}, 'Preparando la arena…'),
      h('div', { class: 'vx-bar ld-bar' }, h('span', {}))),
    h('p', { class: 'ld-tip' }, icon('info'), h('span', {}, tip)));
}
