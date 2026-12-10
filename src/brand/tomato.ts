// The Tomato logo: a 16×16 pixel tomato with a face that follows the timer.
// One source for the top bar logo, the empty state, the focus view, the favicon and the app icons
// (scripts/make-icons.mjs imports this file directly, so keep it plain, strippable TypeScript).

export type Face = 'idle' | 'focus' | 'break'

/** Pixel layers, in paint order. Each maps to a colour role in the current theme. */
export const LAYERS = ['body', 'shade', 'shine', 'leaf', 'face'] as const
export type Layer = (typeof LAYERS)[number]

// b body · d shade · s shine · l leaves and stem · . empty
const BASE = [
  '................',
  '.......ll.......',
  '....ll.ll.ll....',
  '....bllllllb....',
  '..bbbbbllbbbbb..',
  '.bbssbbbbbbbbbb.',
  '.bsbbbbbbbbbbbb.',
  '.bbbbbbbbbbbbbb.',
  '.bbbbbbbbbbbbbb.',
  '.bbbbbbbbbbbbbd.',
  '.bbbbbbbbbbbbbd.',
  '.bbbbbbbbbbbbdd.',
  '..bbbbbbbbbbdd..',
  '...bbbbbbbddd...',
  '.....bbbddd.....',
  '................',
]

// Face pixels as [row, column]: idle smiles, focus is determined, break rests with its eyes closed.
const FACES: Record<Face, [number, number][]> = {
  idle: [
    [7, 4], [7, 5], [8, 4], [8, 5], [7, 10], [7, 11], [8, 10], [8, 11],
    [10, 5], [10, 10], [11, 6], [11, 7], [11, 8], [11, 9],
  ],
  focus: [
    [6, 4], [7, 5], [6, 11], [7, 10],
    [8, 4], [8, 5], [9, 4], [9, 5], [8, 10], [8, 11], [9, 10], [9, 11],
    [11, 6], [11, 7], [11, 8], [11, 9],
  ],
  break: [
    [8, 3], [8, 4], [8, 5], [8, 10], [8, 11], [8, 12],
    [10, 6], [11, 7], [11, 8], [10, 9],
  ],
}

const LETTER: Record<string, Layer> = { b: 'body', d: 'shade', s: 'shine', l: 'leaf', f: 'face' }

/** The art as 16 rows of layer letters (b, d, s, l, f or '.'). */
export function tomatoArt(face: Face): string[] {
  const rows = BASE.map((r) => r.split(''))
  for (const [r, c] of FACES[face]) rows[r][c] = 'f'
  return rows.map((r) => r.join(''))
}

/** One SVG path per layer, drawn as horizontal runs of pixels. */
export function tomatoPaths(face: Face): Record<Layer, string> {
  const d: Record<Layer, string> = { body: '', shade: '', shine: '', leaf: '', face: '' }
  tomatoArt(face).forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      const layer = LETTER[ch]
      if (layer) d[layer] += `M${x} ${y}h${end - x}v1h-${end - x}z`
      x = end
    }
  })
  return d
}

/** The face that matches the timer: determined while focusing, resting on a break, smiling when idle. */
export function faceFor(mode: string, status: string): Face {
  if (mode !== 'focus') return 'break'
  return status === 'running' ? 'focus' : 'idle'
}

/** A standalone SVG in the given colours (favicon, app icons). Without `ground` the background is transparent. */
export function tomatoSvg(face: Face, colors: Record<Layer, string> & { ground?: string }): string {
  const p = tomatoPaths(face)
  const bg = colors.ground ? `<rect width="16" height="16" fill="${colors.ground}"/>` : ''
  const layers = LAYERS.map((l) => `<path fill="${colors[l]}" d="${p[l]}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${bg}${layers}</svg>`
}
