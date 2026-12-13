// Lanternfall Tactics — hand-in program (Node 22, standard library only).
// The game is the static site under game/ (open game/index.html in a desktop browser;
// it plays offline with no network request). This program copies game/ and screenshots/
// beside this file into /output and writes /output/dossier.json with buildDossier from
// the kit's vendor/makefun-game.ts, unchanged. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally with `node serve.ts`, then open http://localhost:8080.
// The dossier text cap (163,840 bytes) is the scorer's; the source is sized to fit it whole.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the rest refuse
// an entry the scorer would refuse anyway (over 4 screenshots, one over 256 KiB, over
// 993 entries or 48 MiB under game/, a game path over 1000 bytes).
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
  process.exitCode = 1;
}
