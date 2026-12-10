/// <reference types="node" />
import { readFileSync } from 'node:fs'

// Read from disk: Vitest doesn't process CSS imports, so `?raw` comes back empty.
const css = readFileSync(`${process.cwd()}/src/styles/tokens.css`, 'utf8')

/** The custom properties declared by the block whose selector list contains `selector`. */
function block(selector: string, source = css): Record<string, string> {
  const re = /([^{}]+)\{([^{}]*)\}/g
  for (let m = re.exec(source); m; m = re.exec(source)) {
    const selectors = m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim())
    if (!selectors.includes(selector)) continue
    const props: Record<string, string> = {}
    for (const [, name, value] of m[2].replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--([\w-]+):\s*([^;]+);/g)) props[name] = value.trim()
    return props
  }
  throw new Error(`no block for ${selector}`)
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const THEMES = ['cyber-tomato', 'retro-handheld', 'cozy-night', 'light'] as const
const ROLES = ['ground', 'panel', 'line', 'ink', 'muted', 'neutral', 'accent', 'accent-strong', 'on-accent', 'on-accent-strong']

describe.each(THEMES)('theme %s', (id) => {
  const t = block(`[data-theme='${id}']`)

  test('declares every colour role as a hex value', () => {
    for (const role of ROLES) expect(t[role], role).toMatch(/^#[0-9a-f]{6}$/i)
  })

  test.each([
    ['ink', 'ground', 4.5],
    ['ink', 'panel', 4.5],
    ['muted', 'ground', 4.5],
    ['muted', 'panel', 4.5],
    ['neutral', 'ground', 4.5],
    ['neutral', 'panel', 4.5],
    ['on-accent', 'accent', 4.5],
    ['on-accent-strong', 'accent-strong', 4.5],
    ['accent', 'ground', 3], // focus ring and state marks
    ['accent', 'panel', 3],
  ])('%s on %s ≥ %s:1', (fg, bg, min) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min)
  })
})

test("the user's palettes keep every supplied hex", () => {
  const values = (id: string) => Object.values(block(`[data-theme='${id}']`)).map((v) => v.toLowerCase())
  expect(values('cyber-tomato')).toEqual(expect.arrayContaining(['#0d0d0d', '#1d1b22', '#383540', '#a11d2b', '#e63946', '#fff1e6']))
  expect(values('retro-handheld')).toEqual(expect.arrayContaining(['#0a080d', '#6e0d1c', '#d91e36', '#ff8a8a']))
  expect(values('cozy-night')).toEqual(expect.arrayContaining(['#141218', '#2a2430', '#c94a4a', '#e88d72', '#f4efea']))
})

test('System in light mode uses exactly the Light theme', () => {
  const media = css.slice(css.indexOf('@media (prefers-color-scheme: light)'))
  expect(block(`[data-theme='system']`, media)).toEqual(block(`[data-theme='light']`))
})

test('neutral states are grey, never the accent hue (AC-4)', () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    return { sat: max === 0 ? 0 : (max - min) / max }
  }
  for (const id of THEMES) expect(hue(block(`[data-theme='${id}']`).neutral).sat, id).toBeLessThan(0.15)
})
