// Arunika Parcel Run entrypoint (Node 22, standard library only).
// The game itself is the static site in game/; this program hands it in:
// it copies game/ and screenshots/ beside this file into the output
// directory and writes dossier.json there for the judge.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function ensureDir(path: string): void {
  try {
    mkdirSync(path, { recursive: true });
  } catch (err) {
    // The grader hands over an empty writable /output; if it already
    // exists with tight permissions, retry once before giving up.
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
  }
}

ensureDir(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true, force: true });

const shots = join(here, 'screenshots');
ensureDir(join(out, 'screenshots'));
if (existsSync(shots)) {
  cpSync(shots, join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's limits: at most 4 screenshots of 256 KiB,
// a bounded game tree, and a text budget for the dossier itself.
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
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
