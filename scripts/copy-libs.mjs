// Copies third-party libraries from node_modules into www/assets/libs (replaces the cdnjs script tag).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const libs = [
  { from: 'node_modules/jsmediatags/dist/jsmediatags.min.js', to: 'www/assets/libs/jsmediatags.min.js' },
];

for (const lib of libs) {
  const src = path.join(root, lib.from);
  const dest = path.join(root, lib.to);
  if (!existsSync(src)) {
    console.error('Missing ' + lib.from + '. Run: npm install');
    process.exit(1);
  }
  mkdirSync(path.dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log('copied ' + lib.to);
}
