// Real, synthetic test images (no customer data): a PNG built by hand, a JPEG and a JPEG with an EXIF orientation
// made with Bun.Image. Shared by the core, server and web tests of dish images.
import { deflateSync } from "node:zlib";

function crc32(buf: Uint8Array): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** A valid `width` x `height` RGB PNG with a gradient-like pattern (so it does not compress to nothing). */
export function makePng(width: number, height: number, noisy = false): Uint8Array<ArrayBuffer> {
  const row = 1 + width * 3;
  const raw = new Uint8Array(row * height);
  let seed = 12345;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = y * row + 1 + x * 3;
      if (noisy) {
        // Pseudo-random pixels do not compress, so the file is large (about 3 bytes per pixel).
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        raw[o] = seed >>> 8;
        raw[o + 1] = seed >>> 16;
        raw[o + 2] = seed >>> 24;
      } else {
        raw[o] = x % 256;
        raw[o + 1] = y % 256;
        raw[o + 2] = (x * y) % 256;
      }
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  const parts = [
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

/** A PNG whose header claims `width` x `height` but with no pixel data: it reads as an image, it cannot decode. */
export function makePngHeader(width: number, height: number): Uint8Array<ArrayBuffer> {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", ihdr),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export async function makeJpeg(width: number, height: number): Promise<Uint8Array<ArrayBuffer>> {
  return (await new Bun.Image(makePng(width, height)).jpeg().bytes()) as Uint8Array<ArrayBuffer>;
}

/** Put an EXIF APP1 segment with `orientation` (1-8) right after the JPEG start marker. */
export function withExifOrientation(jpeg: Uint8Array, orientation: number): Uint8Array<ArrayBuffer> {
  // Big-endian TIFF header, one IFD0 entry: tag 0x0112 (Orientation), type SHORT, count 1, the value.
  const tiff = [
    0x4d,
    0x4d,
    0,
    0x2a,
    0,
    0,
    0,
    8,
    0,
    1,
    0x01,
    0x12,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    orientation,
    0,
    0,
    0,
    0,
    0,
    0,
  ];
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = exif.length + 2;
  const segment = [0xff, 0xe1, len >> 8, len & 0xff, ...exif];
  const out = new Uint8Array(jpeg.length + segment.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(jpeg.subarray(2), 2 + segment.length);
  return out;
}

export async function dimensionsOf(
  bytes: Uint8Array,
): Promise<{ width: number; height: number; format: string }> {
  const m = await new Bun.Image(bytes).metadata();
  return { width: m.width, height: m.height, format: m.format };
}
