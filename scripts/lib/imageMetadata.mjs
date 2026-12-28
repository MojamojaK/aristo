/**
 * Shared helpers for keeping image metadata out of the published site.
 *
 * - stripImageMetadata(): re-encodes a photo as a JPEG without EXIF/XMP/IPTC
 *   data. The orientation is applied to the pixels first, so the picture still
 *   displays upright. The colour profile is kept, because dropping it changes
 *   how the colours look.
 * - findLocationData(): reports whether a file carries GPS/location data.
 * - scanForLocationData(): walks directories and lists every offending file.
 */

import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import sharp from 'sharp';
import exifr from 'exifr';

// File types that can carry location data and that a browser could be served.
export const SCANNED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.heic',
  '.heif',
  '.tif',
  '.tiff',
  '.gif',
  '.mp4',
  '.mov',
  '.m4v',
]);

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.m4v']);
// QuickTime/MP4 "©xyz" atom: where phones store a video's location.
const QUICKTIME_LOCATION_ATOM = Buffer.from([0xa9, 0x78, 0x79, 0x7a]);

export async function stripImageMetadata(input, { quality = 92 } = {}) {
  return sharp(input)
    .rotate()
    .keepIccProfile()
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}

/**
 * Returns a short reason (never the coordinates) when the file holds location
 * data, or null when it does not.
 */
export async function findLocationData(buffer, ext = '.jpg') {
  if (buffer.includes('GPSLatitude') || buffer.includes('GPSLongitude')) {
    return 'XMP location fields';
  }
  if (VIDEO_EXTENSIONS.has(ext)) {
    return buffer.includes(QUICKTIME_LOCATION_ATOM)
      ? 'video location atom'
      : null;
  }
  try {
    const tags = await exifr.parse(buffer, {
      gps: true,
      mergeOutput: true,
      ifd0: false,
      exif: false,
      xmp: false,
      icc: false,
      iptc: false,
    });
    if (tags && Object.keys(tags).some((key) => /^(GPS|latitude|longitude)/i.test(key))) {
      return 'EXIF GPS data';
    }
  } catch {
    // Not parseable as an image with metadata, so there is nothing to find.
  }
  return null;
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    // Never follow symlinks: public/assets/images links back to assets/images.
    if (lstatSync(full).isSymbolicLink()) continue;
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

export async function scanForLocationData(dirs, rootDir) {
  const violations = [];
  let scanned = 0;
  for (const dir of dirs) {
    for (const file of walk(dir)) {
      const ext = extname(file).toLowerCase();
      if (!SCANNED_EXTENSIONS.has(ext)) continue;
      scanned++;
      const reason = await findLocationData(readFileSync(file), ext);
      if (reason) violations.push({ file: relative(rootDir, file), reason });
    }
  }
  return { scanned, violations };
}
