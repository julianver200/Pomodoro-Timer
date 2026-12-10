// Draws the Tomato logo (src/brand/tomato.ts, the one source of the art) into public/favicon.svg and the PWA icons,
// nearest-neighbour, with no image dependency (PNG is written by hand with node:zlib).
// Run: node scripts/make-icons.mjs (Node 23.6+ runs the .ts import directly).
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { tomatoArt, tomatoSvg } from '../src/brand/tomato.ts'

// Cyber Tomato, the default theme (src/styles/tokens.css). In the tab, the live favicon follows the chosen theme.
const COLORS = {
  ground: '#0d0d0d',
  body: '#e63946',
  shade: '#a11d2b',
  shine: '#fff1e6',
  leaf: '#9e968f',
  face: '#0d0d0d',
}
const LETTER = { b: 'body', d: 'shade', s: 'shine', l: 'leaf', f: 'face' }
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const ground = hex(COLORS.ground)

// The 16×16 idle face as RGB pixels on the ground colour.
const art = tomatoArt('idle').map((row) => [...row].map((ch) => (LETTER[ch] ? hex(COLORS[LETTER[ch]]) : ground)))

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

/** A square PNG: the art scaled by `scale` and centred on the background colour. */
function png(size, scale) {
  const offset = (size - 16 * scale) / 2
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0 // filter: none
    for (let x = 0; x < size; x++) {
      const ax = Math.floor((x - offset) / scale)
      const ay = Math.floor((y - offset) / scale)
      const c = ax >= 0 && ax < 16 && ay >= 0 && ay < 16 ? art[ay][ax] : ground
      raw.set(c, y * (size * 3 + 1) + 1 + x * 3)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const out = (name, buf) => writeFileSync(new URL(`../public/icons/${name}`, import.meta.url), buf)
out('icon-192.png', png(192, 12))
out('icon-512.png', png(512, 32))
out('icon-maskable-512.png', png(512, 24)) // art inside the 80% safe zone
out('apple-touch-icon.png', png(180, 11))
const { ground: _ground, ...layers } = COLORS
writeFileSync(new URL('../public/favicon.svg', import.meta.url), tomatoSvg('idle', layers) + '\n')
console.log('favicon.svg and icons written to public/')
