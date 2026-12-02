// Apex Circuit submission entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ to the output directory and writes dossier.json
// deterministically using the unmodified vendored makefun-game library.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const ROOT_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectoryClean(sourceDir: string, targetDir: string): void {
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  mkdirSync(targetDir, { recursive: true });
  if (!existsSync(sourceDir)) return;

  const entries = readdirSync(sourceDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = join(sourceDir, entry.name);
    const dstPath = join(targetDir, entry.name);
    const stat = lstatSync(srcPath);
    if (stat.isDirectory()) {
      copyDirectoryClean(srcPath, dstPath);
    } else if (stat.isFile()) {
      cpSync(srcPath, dstPath);
    }
  }
}

function run(): void {
  const gameSource = join(ROOT_DIR, 'game');
  const shotsSource = join(ROOT_DIR, 'screenshots');

  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyDirectoryClean(gameSource, join(OUTPUT_DIR, 'game'));
  copyDirectoryClean(shotsSource, join(OUTPUT_DIR, 'screenshots'));

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, SCORER_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (error) {
    if (error instanceof DossierError) {
      const limitLabel = error.limit ? ` [${error.limit}]` : '';
      console.error(`Apex Circuit hand-in refused${limitLabel}: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}

run();
