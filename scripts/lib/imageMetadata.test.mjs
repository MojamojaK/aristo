// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  findLocationData,
  scanForLocationData,
  stripImageMetadata,
} from './imageMetadata.mjs';

const GPS = {
  GPSLatitudeRef: 'N',
  GPSLatitude: '35/1 0/1 0/1',
  GPSLongitudeRef: 'E',
  GPSLongitude: '139/1 0/1 0/1',
};

async function photo({ orientation, gps = true } = {}) {
  let img = sharp({
    create: { width: 20, height: 10, channels: 3, background: '#468' },
  }).jpeg();
  if (orientation) img = img.withMetadata({ orientation });
  if (gps) img = img.withExif({ IFD0: { Make: 'TestCam' }, IFD3: GPS });
  return img.toBuffer();
}

describe('findLocationData', () => {
  it('detects EXIF GPS data', async () => {
    expect(await findLocationData(await photo())).toBe('EXIF GPS data');
  });

  it('passes a photo without location data', async () => {
    expect(await findLocationData(await photo({ gps: false }))).toBeNull();
  });

  it('detects XMP location fields', async () => {
    const buf = Buffer.from('xx<exif:GPSLatitude>35,0N</exif:GPSLatitude>xx');
    expect(await findLocationData(buf, '.webp')).toBe('XMP location fields');
  });

  it('detects the QuickTime location atom in videos', async () => {
    const buf = Buffer.concat([Buffer.from('....moov'), Buffer.from([0xa9, 0x78, 0x79, 0x7a])]);
    expect(await findLocationData(buf, '.mov')).toBe('video location atom');
    expect(await findLocationData(Buffer.from('....moov'), '.mov')).toBeNull();
  });

  it('does not throw on unreadable data', async () => {
    expect(await findLocationData(Buffer.from('not an image'), '.png')).toBeNull();
  });
});

describe('stripImageMetadata', () => {
  it('removes GPS and other metadata', async () => {
    const out = await stripImageMetadata(await photo());
    expect(await findLocationData(out)).toBeNull();
    const meta = await sharp(out).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
  });

  it('keeps the picture upright by applying the orientation', async () => {
    const input = await photo({ orientation: 6 });
    expect((await sharp(input).metadata()).orientation).toBe(6);
    const meta = await sharp(await stripImageMetadata(input)).metadata();
    // 20x10 rotated by orientation 6 is displayed as 10x20.
    expect([meta.width, meta.height]).toEqual([10, 20]);
    expect(meta.orientation).toBeUndefined();
  });
});

describe('scanForLocationData', () => {
  let root;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'imgmeta-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('lists only files that carry location data and skips symlinks', async () => {
    mkdirSync(join(root, 'images', 'sub'), { recursive: true });
    writeFileSync(join(root, 'images', 'sub', 'bad.jpg'), await photo());
    writeFileSync(join(root, 'images', 'good.jpg'), await photo({ gps: false }));
    writeFileSync(join(root, 'images', 'notes.txt'), 'GPSLatitude');
    mkdirSync(join(root, 'public'));
    symlinkSync(join(root, 'images'), join(root, 'public', 'images'));

    const { scanned, violations } = await scanForLocationData(
      [join(root, 'images'), join(root, 'public')],
      root,
    );
    expect(scanned).toBe(2);
    expect(violations).toEqual([
      { file: join('images', 'sub', 'bad.jpg'), reason: 'EXIF GPS data' },
    ]);
  });
});
