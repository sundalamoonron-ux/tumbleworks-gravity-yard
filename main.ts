// Tumbleworks — Gravity Yard: the entry program (Node 22, standard library
// only). It hands the game in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library. Outside the grader's
// container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for a game entry: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, at most 993 files and
// 48 MiB under game/, and no path under game/ over 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageGame() {
  if (!existsSync(join(here, 'game'))) {
    throw new Error(`main.ts: game/ is missing next to ${here}main.ts — nothing to hand in.`);
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  } else {
    mkdirSync(join(out, 'screenshots'), { recursive: true });
  }
}

function main() {
  stageGame();
  try {
    const dossier = buildDossier(out, CAPS);
    writeFileSync(join(out, 'dossier.json'), dossier);
    const shotNames = readdirSync(join(out, 'screenshots'));
    console.log(`main.ts: dossier.json written (${dossier.length} bytes, ${shotNames.length} screenshots).`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
