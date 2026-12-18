// Copies the static files of the Website into the output directory.
//
// dist/ layout:
//   dist/assets/*            every file of assets/ (logo, placeholder images, icons); .gitkeep is skipped
//   dist/styles.css          src/client/styles.css
//   dist/*.js                every src/client/*.js (app.js, carousel.js, ...), loaded as ES modules
//   dist/applyFilters.js     src/domain/applyFilters.js, imported by app.js as './applyFilters.js'

import { copyFile, cp, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * @param {string} outDir Output directory (for example 'dist').
 * @param {{ rootDir?: string }} [options] Repository root; defaults to this repository.
 * @returns {Promise<string[]>} Copied paths relative to outDir, with '/' separators.
 */
export async function copyStaticAssets(outDir, { rootDir = REPO_ROOT } = {}) {
  const copied = [];
  await mkdir(outDir, { recursive: true });

  const assetsDir = path.join(rootDir, 'assets');
  const assetFiles = (await readdir(assetsDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== '.gitkeep')
    .map((entry) => entry.name);
  await mkdir(path.join(outDir, 'assets'), { recursive: true });
  for (const name of assetFiles) {
    await cp(path.join(assetsDir, name), path.join(outDir, 'assets', name));
    copied.push(`assets/${name}`);
  }

  const clientDir = path.join(rootDir, 'src', 'client');
  const clientFiles = (await readdir(clientDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && (entry.name.endsWith('.js') || entry.name === 'styles.css'))
    .map((entry) => entry.name);
  for (const name of clientFiles) {
    await copyFile(path.join(clientDir, name), path.join(outDir, name));
    copied.push(name);
  }

  await copyFile(path.join(rootDir, 'src', 'domain', 'applyFilters.js'), path.join(outDir, 'applyFilters.js'));
  copied.push('applyFilters.js');

  return copied;
}
