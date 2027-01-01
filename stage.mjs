/**
 * Stage the deployable copy of the garden.
 *
 * The project folder also holds things that should not be published (QA
 * screenshots, the README, the dev server), so this copies only what the
 * site actually needs into `dist/`:
 *
 *   node stage.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const INCLUDE_FILES = ['index.html'];
const INCLUDE_DIRS = ['src', 'vendor'];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of INCLUDE_FILES) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST, file));
}
for (const dir of INCLUDE_DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) copyDir(src, path.join(DIST, dir));
}

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html is missing — nothing staged.');
  process.exit(1);
}

const bytes = fs.statSync(path.join(DIST, 'index.html')).size;
console.log(`Staged -> ${DIST}  (index.html ${bytes} bytes)`);
