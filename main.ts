// DERBY NIGHT — a best-soccer-game-01 entry (Node 22, standard library only).
// The game is this directory's game/ folder, plain static files a desktop
// browser loads offline, and this program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes /output/dossier.json
// with the vendored make.fun library. It never deletes the output directory
// itself (the grader's /output is a bind mount; removing it fails).
//
// Serve the game locally with any static server, e.g. `python3 -m http.server`
// inside game/, then open http://localhost:8000.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of quickRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A short pre-flight list of the refusals buildDossier would make, so a local
// run shows every problem at once instead of only the first one.
function quickRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries++;
      const p = join(path, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) bytes += lstatSync(p).size;
      else found.push(`dossier: game/${e.name} is a link or special file`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ files come to ${bytes} bytes (max 50331648)`);
  const index = join(gameDir, 'index.html');
  try {
    const size = lstatSync(index).size;
    if (size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  } catch {
    found.push('dossier: game/index.html is missing');
  }
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > Math.min(262144, DOSSIER_MAX_BYTES)) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}
