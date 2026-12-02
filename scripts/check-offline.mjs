// Fails the build if the app files reference anything on the network (CDN scripts, fonts, icon packs...).
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['www/index.html', 'www/sw.js', 'www/manifest.json', 'www/css/app.css'];
const allowed = [/^http:\/\/www\.w3\.org\//]; // SVG/XML namespace strings are not network requests
const problems = [];

for (const f of files) {
  const p = path.join(root, f);
  if (!existsSync(p)) continue;
  let text = readFileSync(p, 'utf8');
  if (f.endsWith('.css')) text = text.replace(/\/\*[\s\S]*?\*\//g, ''); // comments (e.g. the Tailwind licence banner) are not loads
  for (const m of text.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)<>]*/gi)) {
    const url = m[0];
    if (allowed.some((re) => re.test(url))) continue;
    if (!/^https?:/i.test(url) && !/(src|href)=["']?$/i.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
    problems.push(f + ': ' + url);
  }
  if (/fa-solid|fa-regular|fontawesome|font-awesome/i.test(text)) problems.push(f + ': Font Awesome reference');
}

if (problems.length) {
  console.error('Offline check failed. Network references found:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('offline check passed (no network references in app files)');
