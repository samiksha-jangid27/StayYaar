// Rasterise application-owned Lucide icons at build time; mobile does not parse SVG/XML.
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
const require = createRequire(import.meta.url);
const lucide = resolve(dirname(require.resolve('lucide-react')), '../..');
const output = new URL('../mobile/assets/icons/', import.meta.url);
await mkdir(output, { recursive: true });
for (const name of [
  'search',
  'heart',
  'messages-square',
  'user-round',
  'house',
  'door-open',
  'columns-3',
  'map-pin',
  'plus',
  'check',
]) {
  const { __iconNode } = await import(pathToFileURL(resolve(lucide, `dist/esm/icons/${name}.js`)));
  const escape = (value) => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const elements = __iconNode
    .map(
      ([tag, attributes]) =>
        `<${tag} ${Object.entries(attributes)
          .filter(([key]) => key !== 'key')
          .map(([key, value]) => `${key}="${escape(value)}"`)
          .join(' ')} />`,
    )
    .join('');
  for (const filled of name === 'heart' ? [false, true] : [false]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="${filled ? 'black' : 'none'}" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${elements}</svg>`;
    await sharp(Buffer.from(svg))
      .png()
      .toFile(new URL(`${name}${filled ? '-filled' : ''}.png`, output).pathname);
  }
}
await writeFile(new URL('LICENSE.txt', output), await readFile(resolve(lucide, 'LICENSE')));
console.log('Generated bundled mobile icons and preserved the Lucide licence.');
