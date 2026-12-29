// Thawline Curling Club hands its entry in (Node 22, standard library only): it copies the static
// game in game/ and the four screenshots in screenshots/ to the output directory, then writes
// dossier.json there with buildDossier from the kit's vendored library. Outside the grader's
// container MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Two runs write the same bytes: nothing here depends on the clock, the machine or the network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit's starter sets them: 160 KiB of dossier text, 3 to 4
// screenshots of at most 256 KiB each, and the 993-file / 48 MiB ceiling on game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true, force: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true, force: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Thawline Curling Club: copied game/ and screenshots/ to ${out} and wrote dossier.json.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Thawline Curling Club: the dossier was refused, nothing entered: ${err.message}`);
  process.exitCode = 1;
}
