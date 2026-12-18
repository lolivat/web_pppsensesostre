// Site build orchestration (task 11.1). Pure wiring of the existing modules; the adapters
// (Sheets and Drive clients) are injected so the same code runs with Google or with demo fixtures.

import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { assertContentKeys, pageTextKeysFor } from './content/pageTextKeys.js';
import { countDrafts, loadContentConfig } from './config/content.js';
import { loadPlaceholderConfig } from './config/placeholders.js';
import { parseDogRows } from './data/parseDogs.js';
import { buildDogMedia } from './images/photoPipeline.js';
import { processSitePhotos } from './images/sitePhotos.js';
import { checkSiteSize } from './images/videoPipeline.js';
import { renderDogPages } from './render/renderDogPage.js';
import { renderFaqPage } from './render/renderFaq.js';
import { renderHomePage } from './render/renderHome.js';
import { renderManadaPage } from './render/renderManada.js';
import { renderSectionPages } from './render/renderSections.js';
import { copyStaticAssets } from './render/staticAssets.js';
import { redact } from './report/redact.js';
import { buildSummary } from './report/summary.js';
import { formatWarning } from './report/warnings.js';
import { assertValidPeriod } from './validation/period.js';

/**
 * Runs one build and writes the site to `outDir`.
 *
 * @param {object} params
 * @param {string} params.period Period YYYYMM.
 * @param {{ sheet: string, pictures: string, hero: string, volunteers: string }} params.ids Sheet and folder IDs.
 * @param {{ readDogSheet: (id: string) => Promise<unknown[][]> }} params.sheetsClient
 * @param {{ listFiles: Function, listPicturesEntries: Function, downloadFile: Function }} params.driveClient
 * @param {string} [params.outDir] Output directory (default `dist`).
 * @param {Date} [params.buildDate] Build date; Build_Year is its UTC year (computed once).
 * @param {(line: string) => void} [params.log]
 * @param {string[]} [params.secrets] Values to redact from every log line.
 * @param {string} [params.stepSummaryPath] `$GITHUB_STEP_SUMMARY` file, when set.
 * @param {{ contentPath?: string, placeholdersPath?: string }} [params.configPaths]
 * @returns {Promise<{ summary: string, warnings: object[], files: string[] }>}
 */
export async function runBuild({
  period,
  ids,
  sheetsClient,
  driveClient,
  outDir = 'dist',
  buildDate = new Date(),
  log = (line) => console.log(line),
  secrets = [],
  stepSummaryPath,
  configPaths = {},
}) {
  const say = (line) => log(redact(line, secrets));
  assertValidPeriod(period);

  const content = await loadContentConfig(configPaths.contentPath ? { path: configPaths.contentPath } : {});
  const config = await loadPlaceholderConfig({
    content,
    ...(configPaths.placeholdersPath ? { path: configPaths.placeholdersPath } : {}),
  });
  const { pageTextKeys, listKeys } = pageTextKeysFor(config);
  assertContentKeys(content, pageTextKeys, { listKeys });

  const warnings = [];
  const draftCount = countDrafts(content);
  if (draftCount > 0) warnings.push({ type: 'draft-content', count: draftCount });

  // Sheet first: invalid rows fail the build before any Drive call.
  const rows = await sheetsClient.readDogSheet(ids.sheet);
  const parsed = parseDogRows(rows, buildDate);
  warnings.push(...parsed.warnings);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const media = await buildDogMedia({ dogs: parsed.dogs, picturesFolderId: ids.pictures, period, driveClient, outDir });
  warnings.push(...media.warnings);
  const dogs = media.dogs;

  const hero = await processSitePhotos({ folderId: ids.hero, prefix: 'hero', driveClient, outDir });
  warnings.push(...hero.warnings);

  let volunteerPhotos = [];
  if (config.volunteerGrid?.enabled === true) {
    const volunteers = await processSitePhotos({ folderId: ids.volunteers, prefix: 'voluntario', driveClient, outDir });
    warnings.push(...volunteers.warnings);
    volunteerPhotos = volunteers.photos;
  }

  const pages = {
    'index.html': renderHomePage({ config, content, heroPhotos: hero.photos }),
    'manada.html': renderManadaPage({ config, content, volunteerPhotos }),
    ...renderSectionPages({ dogs, config, content }),
    'faq.html': renderFaqPage({ config, content }),
    ...renderDogPages({ dogs, config, content }),
  };
  for (const [relPath, html] of Object.entries(pages)) {
    const target = path.join(outDir, relPath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html, 'utf8');
  }
  await copyStaticAssets(outDir);

  const size = await checkSiteSize(outDir);
  warnings.push(...size.warnings);

  const photoCount = dogs.reduce((n, dog) => n + dog.photos.length, 0) + hero.photos.length + volunteerPhotos.length;
  const videoCount = dogs.reduce((n, dog) => n + dog.videos.length, 0);
  const lines = warnings.map(formatWarning);
  for (const line of lines) say(`WARNING: ${line}`);
  const summary = buildSummary(dogs.length, photoCount, videoCount, warnings.length, draftCount);
  say(summary);
  if (lines.length > 0) {
    say('Warnings:');
    for (const line of lines) say(`- ${line}`);
  }

  if (stepSummaryPath) {
    const md = [`## Build ${period}`, '', summary, '', ...lines.map((line) => `- ${line}`), ''].join('\n');
    await appendFile(stepSummaryPath, redact(md, secrets), 'utf8');
  }

  return { summary, warnings, files: Object.keys(pages) };
}
