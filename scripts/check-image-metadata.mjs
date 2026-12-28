#!/usr/bin/env node
/**
 * check-image-metadata.mjs
 *
 * Fails (exit 1) when any image or video that the site publishes carries
 * location (GPS) data. Prints file names only, never the values.
 *
 * Usage:
 *   node scripts/check-image-metadata.mjs            # assets/images and public
 *   node scripts/check-image-metadata.mjs dist       # the built site
 *
 * Fix a finding with: node scripts/optimize-images.mjs
 */

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scanForLocationData } from './lib/imageMetadata.mjs';

const ROOT_DIR = join(import.meta.dirname, '..');
const explicit = process.argv.slice(2);
const dirs = (explicit.length ? explicit : ['assets/images', 'public']).map(
  (d) => resolve(ROOT_DIR, d),
);

for (const dir of dirs) {
  if (!existsSync(dir)) {
    if (explicit.length) {
      console.error(`[FAIL] ${dir} does not exist`);
      process.exit(1);
    }
  }
}

const { scanned, violations } = await scanForLocationData(
  dirs.filter(existsSync),
  ROOT_DIR,
);

if (violations.length > 0) {
  for (const { file, reason } of violations) {
    console.error(`[FAIL] ${file}: ${reason}`);
  }
  console.error(
    `\n${violations.length} file(s) carry location data. Strip it with: node scripts/optimize-images.mjs`,
  );
  process.exit(1);
}

console.log(`Image metadata check passed (${scanned} file(s) scanned).`);
