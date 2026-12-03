/**
 * Lista de personajes disponibles. Para añadir uno nuevo:
 * 1) crea su archivo JSON en esta carpeta, 2) impórtalo aquí, 3) dale arte en client/render/characterArt.ts.
 * Si su habilidad usa un efecto nuevo, regístralo en sim/abilities/registry.ts.
 */
import atalaya from './atalaya.json';
import eclipse from './eclipse.json';
import torreta from './torreta.json';
import brontar from './brontar.json';
import hollin from './hollin.json';
import kaelo from './kaelo.json';
import nerea from './nerea.json';
import ombu from './ombu.json';
import pira from './pira.json';
import retono from './retono.json';
import vey from './vey.json';

export const rawCharacters: unknown[] = [kaelo, pira, nerea, brontar, ombu, vey, hollin, atalaya, retono, eclipse, torreta];
