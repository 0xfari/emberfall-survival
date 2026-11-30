// Emberfall, handed in: the program copies the playable game and its
// screenshots into /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library. Node 22,
// standard library only, no network, no build step. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more
// than 4 screenshots or one over 256 KiB; more than 993 files in game/
// or 48 MiB of game files, in all, or a path under game/ over 1000
// bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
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
  // buildDossier stops at its first refusal; print every one, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output
  // from you, so a local run (above) is where you read this.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: the same block the kit ships in every entry ----
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { relative } from 'node:path';

function refusalReport(outDir: string, gameDir: string, caps: DossierCaps, err: DossierError): string {
  const lines = ['dossier refused:', `  ${err.message}`];
  const gameRoot = join(outDir, gameDir);
  const shotsDir = join(outDir, 'screenshots');
  const countFiles = (dir: string): number => {
    let n = 0;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      n += statSync(p).isDirectory() ? countFiles(p) : 1;
    }
    return n;
  };
  try {
    const files = countFiles(gameRoot);
    lines.push(`  game files: ${files} (max ${caps.game_max_files})`);
  } catch { /* the missing directory is the refusal itself */ }
  try {
    for (const name of readdirSync(shotsDir)) {
      const p = join(shotsDir, name);
      const bytes = statSync(p).size;
      const flag = bytes > caps.screenshots.max_bytes ? ' OVER' : '';
      lines.push(`  screenshot ${name}: ${bytes} bytes (max ${caps.screenshots.max_bytes})${flag}`);
    }
  } catch { /* no screenshots yet */ }
  try {
    const dossier = readFileSync(join(outDir, 'dossier.json'), 'utf8');
    lines.push(`  dossier bytes: ${Buffer.byteLength(dossier)} (max ${DOSSIER_MAX_BYTES})`);
  } catch { /* dossier was never written */ }
  void DOSSIER_MAX_IMAGES;
  void INDEX_HTML_MAX_BYTES;
  void GAME_PATH_MAX_BYTES;
  void relative;
  return lines.join('\n');
}
