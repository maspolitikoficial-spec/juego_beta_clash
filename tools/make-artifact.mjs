// Convierte dist-artifact/index.html (un único archivo) en el formato de página compartible:
// quita las etiquetas <html>/<head>/<body>, que el visor añade por su cuenta.
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist-artifact/index.html', 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? '';
const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1] ?? '';
const title = head.match(/<title>[\s\S]*?<\/title>/i)?.[0] ?? '<title>Velaria</title>';
const rest = head
  .replace(/<title>[\s\S]*?<\/title>/i, '')
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '');
const out = `${title}\n<meta name="claude:viewport-fit-sides" content="cover">\n${rest.trim()}\n${body.trim()}\n`;
writeFileSync('dist-artifact/velaria.html', out);
console.log(`dist-artifact/velaria.html (${Math.round(out.length / 1024)} KB)`);
