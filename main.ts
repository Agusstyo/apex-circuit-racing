// Apex Circuit hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ folders into the
// output directory and writes dossier.json there with the vendored
// make.fun library, using the scorer's caps for this bounty.
// Run locally with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyEntryFolders(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsSource = join(repoRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
  }
}

const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

copyEntryFolders();

try {
  const dossierBytes = buildDossier(outputDir, scorerCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  const shotNames = readdirSync(join(outputDir, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  console.log('apex-circuit: dossier.json written (' + dossierBytes.length + ' bytes)');
  console.log('apex-circuit: screenshots handed in: ' + shotNames.join(', '));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('apex-circuit: buildDossier refused this entry: ' + err.message);
    if (err.limit) console.error('apex-circuit: cap that refused: ' + err.limit);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
