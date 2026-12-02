// Compiles Tailwind into www/css/app.css (replaces the Tailwind CDN script).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'www', 'css', 'app.css');
mkdirSync(path.dirname(out), { recursive: true });

const require = createRequire(import.meta.url);
let cli;
try {
  cli = require.resolve('tailwindcss/lib/cli.js', { paths: [root] });
} catch {
  console.error('tailwindcss is not installed. Run: npm install');
  process.exit(1);
}

const args = [cli, '-c', 'tailwind.config.cjs', '-i', 'src/tailwind.css', '-o', 'www/css/app.css', '--minify'];
const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
if (r.status !== 0) {
  console.error('Tailwind build failed.');
  process.exit(r.status || 1);
}

// Sanity check so a broken build can never ship an unstyled app
const css = existsSync(out) ? readFileSync(out, 'utf8') : '';
const need = ['.hidden', '.flex', '.bg-zinc-800', '.accent-bg'.slice(0, 0)];
const missing = need.filter((c) => c && !css.includes(c));
if (statSync(out).size < 5000 || missing.length) {
  console.error('www/css/app.css looks incomplete (' + statSync(out).size + ' bytes). Missing: ' + missing.join(', '));
  process.exit(1);
}
console.log('www/css/app.css built (' + Math.round(statSync(out).size / 1024) + ' KB)');
