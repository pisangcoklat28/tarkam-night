// main.ts — hand-in program for TARKAM NIGHT (Node 22, stdlib only).
// Copies game/ and screenshots/ into the output dir (MAKEFUN_OUTPUT_DIR,
// default /output) and writes output/dossier.json with the kit's vendored
// buildDossier. On a DossierError it prints a message and exits non-zero
// without writing dossier.json.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  // Fresh copies every run, so a stale tree can never leak into a build.
  for (const sub of ['game', 'screenshots']) {
    rmSync(join(OUT_DIR, sub), { recursive: true, force: true });
  }
  rmSync(join(OUT_DIR, 'dossier.json'), { force: true });

  for (const sub of ['game', 'screenshots']) {
    const src = join(REPO_ROOT, sub);
    if (!existsSync(src)) {
      console.error(`main.ts: missing ${sub}/ in ${REPO_ROOT}`);
      process.exit(1);
    }
    cpSync(src, join(OUT_DIR, sub), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT_DIR, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused (${err.limit ?? 'input'}): ${err.message}`);
    } else {
      console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
    }
    process.exit(1);
  }
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(OUT_DIR, 'dossier.json')} (${dossier.length} bytes)`);
}

main();
