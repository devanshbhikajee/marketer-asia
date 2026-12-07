// Responsive image helpers shared by Astro components and the Markdown pipeline.
// WordPress kept resized copies next to each upload (photo-300x158.png, photo-1024x538.png, ...);
// these helpers find them on disk and build width/height and srcset attributes from them.
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve('public');
const MAX_SRCSET_WIDTH = 2048;
const dimsCache = new Map();

/**
 * Reads pixel dimensions from a PNG, JPEG, GIF or WebP header.
 * @param {string} file
 * @returns {{ width: number, height: number } | null}
 */
export function imageSize(file) {
  if (dimsCache.has(file)) return dimsCache.get(file);
  /** @type {{ width: number, height: number } | null} */
  let dims = null;
  try {
    const b = fs.readFileSync(file);
    if (b.readUInt32BE(0) === 0x89504e47) dims = { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    else if (b.toString('ascii', 0, 3) === 'GIF') dims = { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
    else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = b.toString('ascii', 12, 16);
      if (chunk === 'VP8X') dims = { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
      else if (chunk === 'VP8L') {
        const n = b.readUInt32LE(21);
        dims = { width: 1 + (n & 0x3fff), height: 1 + ((n >> 14) & 0x3fff) };
      } else dims = { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    } else if (b[0] === 0xff && b[1] === 0xd8) {
      let p = 2;
      while (p < b.length) {
        if (b[p] !== 0xff) { p++; continue; }
        const m = b[p + 1];
        const len = b.readUInt16BE(p + 2);
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
          dims = { width: b.readUInt16BE(p + 7), height: b.readUInt16BE(p + 5) };
          break;
        }
        p += 2 + len;
      }
    }
  } catch {
    dims = null;
  }
  dimsCache.set(file, dims);
  return dims;
}

/**
 * @typedef {{ width?: number, height?: number, srcset?: string }} ResponsiveAttrs
 */

/**
 * Attributes for a local image: intrinsic width/height (prevents layout shift) and, for
 * WordPress uploads, a srcset of the resized copies so phones download smaller files.
 * @param {string} src
 * @returns {ResponsiveAttrs}
 */
export function responsiveAttrs(src) {
  if (!src || !src.startsWith('/') || src.startsWith('//')) return {};
  const file = path.join(PUBLIC, decodeURIComponent(src));
  const dims = imageSize(file);
  if (!dims) return {};
  /** @type {ResponsiveAttrs} */
  const attrs = { width: dims.width, height: dims.height };
  if (!src.startsWith('/wp-content/uploads/')) return attrs;

  const dir = path.dirname(file);
  const ext = path.extname(file);
  const base = path.basename(file, ext).replace(/-\d+x\d+$/, '').replace(/-scaled$/, '');
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${esc}(?:-(\\d+)x(\\d+)|-scaled)?${ext.replace('.', '\\.')}$`);
  const ratio = dims.width / dims.height;
  const candidates = new Map();
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(re);
    if (!m) continue;
    const d = m[1] ? { width: +m[1], height: +m[2] } : imageSize(path.join(dir, name));
    if (!d || d.width > MAX_SRCSET_WIDTH) continue;
    // Only same-shape copies: WordPress also makes square-cropped thumbnails.
    if (Math.abs(d.width / d.height - ratio) > 0.02) continue;
    if (!candidates.has(d.width)) candidates.set(d.width, path.posix.join(path.posix.dirname(src), encodeURI(name)));
  }
  if (candidates.size > 1) {
    attrs.srcset = [...candidates].sort((a, b) => a[0] - b[0]).map(([w, u]) => `${u} ${w}w`).join(', ');
  }
  return attrs;
}
