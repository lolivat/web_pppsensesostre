#!/usr/bin/env node
// CLI entry point (task 11.1).
//   Real build:  PERIOD=202612 GOOGLE_...=... node src/index.js
//   Demo build:  node src/index.js --demo   (fixtures in demo/, no secrets; PERIOD optional)
//   Local build: node src/index.js --local <dir>  or  LOCAL_DATA_DIR=<dir>  (real data from a local folder,
//                no Google access; see src/data/localAdapters.js; PERIOD defaults to the current month)
// Exits non-zero with a descriptive (redacted) message on any error.

import { pathToFileURL } from 'node:url';
import { loadSecrets } from './config/loadConfig.js';
import { createDemoDriveClient, createDemoSheetsClient, DEMO_IDS, DEMO_PERIOD } from './data/demoAdapters.js';
import { buildDriveApi, createDriveClient } from './data/driveClient.js';
import { createLocalAdapters, currentPeriod } from './data/localAdapters.js';
import { createSheetsClient, parseServiceAccountKey } from './data/sheetsClient.js';
import { InvalidDogDataError } from './errors.js';
import { redact } from './report/redact.js';
import { runBuild } from './build.js';

/**
 * Builds the adapters and IDs for a real or demo build.
 * @param {{ argv: string[], env: Record<string, string | undefined> }} params
 */
export function prepareBuild({ argv, env }) {
  const demo = argv.includes('--demo') || env.DEMO === 'true';
  const outDir = env.OUT_DIR || 'dist';
  const localFlag = argv.indexOf('--local');
  const localDir = localFlag >= 0 ? argv[localFlag + 1] : env.LOCAL_DATA_DIR;
  if (localFlag >= 0 && (!localDir || localDir.startsWith('--'))) throw new Error('--local needs a folder: --local <dir>');
  if (!demo && localDir) {
    const local = createLocalAdapters(localDir);
    return { demo, local: true, period: env.PERIOD || currentPeriod(), ...local, secrets: [], outDir };
  }
  if (demo) {
    return {
      demo,
      period: env.PERIOD || DEMO_PERIOD,
      ids: DEMO_IDS,
      sheetsClient: createDemoSheetsClient(),
      driveClient: createDemoDriveClient(),
      secrets: [],
      outDir,
    };
  }
  const s = loadSecrets(env);
  const key = s.GOOGLE_SERVICE_ACCOUNT_KEY;
  const credentials = parseServiceAccountKey(key);
  const secrets = [key, credentials.private_key, credentials.private_key_id].filter(Boolean);
  return {
    demo,
    period: env.PERIOD,
    ids: {
      sheet: s.GOOGLE_SHEET_ID,
      pictures: s.GOOGLE_PICTURES_FOLDER_ID,
      hero: s.GOOGLE_HERO_FOLDER_ID,
      volunteers: s.GOOGLE_VOLUNTEERS_FOLDER_ID,
    },
    sheetsClient: createSheetsClient({ serviceAccountKey: key }),
    driveClient: createDriveClient({ drive: buildDriveApi(credentials) }),
    secrets,
    outDir,
  };
}

/** Formats an error for the log, listing every offending row for InvalidDogDataError. */
export function describeError(error) {
  const lines = [`ERROR: ${error?.message ?? String(error)}`];
  if (error instanceof InvalidDogDataError && Array.isArray(error.rows)) {
    for (const row of error.rows) {
      lines.push(`- row ${row.rowNumber} (${row.name}): ${row.field} = "${row.rawValue}"`);
    }
  }
  return lines.join('\n');
}

export async function main({ argv = process.argv.slice(2), env = process.env, log = console.log, logError = console.error } = {}) {
  let secrets = [];
  try {
    const prepared = prepareBuild({ argv, env });
    secrets = prepared.secrets;
    if (prepared.demo) log('Demo build: using the fixtures in demo/ (no Google access).');
    if (prepared.local) log('Local build: reading the Sheet rows and photos from a local folder (no Google access).');
    const { local, ...buildParams } = prepared;
    await runBuild({ ...buildParams, log, stepSummaryPath: env.GITHUB_STEP_SUMMARY || undefined });
    return 0;
  } catch (error) {
    // Also hide raw secret env values if a failure happened before they were parsed.
    const envSecrets = ['GOOGLE_SERVICE_ACCOUNT_KEY'].map((k) => env[k]).filter(Boolean);
    logError(redact(describeError(error), [...secrets, ...envSecrets]));
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main();
}
