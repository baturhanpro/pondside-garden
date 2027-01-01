/**
 * Publish the staged site to GitHub Pages.
 *
 *   node stage.mjs && node publish-pages.mjs [remote-url]
 *
 * Copies `dist/` into a scratch directory (outside the repo, so nothing
 * pollutes the working tree), commits it on the `gh-pages` branch and pushes
 * it. The source itself stays on `main`; Pages serves the `gh-pages` branch.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const SCRATCH = path.join(ROOT, '..', 'pondside-pages');
const BRANCH = 'gh-pages';
const REMOTE = process.argv[2] || 'https://github.com/baturhanpro/pondside-garden.git';

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html is missing — run `node stage.mjs` first.');
  process.exit(1);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

const git = (args, cwd = SCRATCH) => {
  const out = execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return out.trim();
};

fs.rmSync(SCRATCH, { recursive: true, force: true });
fs.mkdirSync(SCRATCH, { recursive: true });
copyDir(DIST, SCRATCH);

git(['init', '-q', '-b', BRANCH]);
git(['add', '-A']);
git(['commit', '-q', '-m', 'Publish the garden to GitHub Pages']);
git(['remote', 'add', 'origin', REMOTE]);
git(['push', '--force', '-q', '-u', 'origin', BRANCH]);

fs.rmSync(SCRATCH, { recursive: true, force: true });
console.log(`Pushed ${BRANCH} -> ${REMOTE}`);
