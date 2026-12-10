import { faceFor, tomatoArt, tomatoPaths, tomatoSvg } from './tomato'

test('the art is 16×16 and each face differs only in its face pixels', () => {
  const faces = (['idle', 'focus', 'break'] as const).map(tomatoArt)
  for (const art of faces) {
    expect(art).toHaveLength(16)
    for (const row of art) expect(row).toHaveLength(16)
    expect(art.join('')).toContain('f')
  }
  const noFace = (a: string[]) => a.join('').replace(/f/g, 'b')
  expect(new Set(faces.map(noFace)).size).toBe(1)
  expect(new Set(faces.map((a) => a.join(''))).size).toBe(3)
})

test('paths cover every pixel of their layer', () => {
  const p = tomatoPaths('idle')
  const area = (d: string) => [...d.matchAll(/h(\d+)/g)].reduce((n, m) => n + Number(m[1]), 0)
  const count = (ch: string) => tomatoArt('idle').join('').split(ch).length - 1
  expect(area(p.body)).toBe(count('b'))
  expect(area(p.face)).toBe(count('f'))
  expect(area(p.leaf)).toBe(count('l'))
})

test('the face follows the timer: determined while focusing, resting on breaks, smiling otherwise', () => {
  expect(faceFor('focus', 'running')).toBe('focus')
  expect(faceFor('focus', 'paused')).toBe('idle')
  expect(faceFor('focus', 'idle')).toBe('idle')
  expect(faceFor('shortBreak', 'running')).toBe('break')
  expect(faceFor('longBreak', 'idle')).toBe('break')
})

test('a standalone SVG has a background only when asked', () => {
  const c = { body: '#e63946', shade: '#a11d2b', shine: '#fff1e6', leaf: '#9e968f', face: '#0d0d0d' }
  expect(tomatoSvg('idle', c)).not.toContain('<rect')
  expect(tomatoSvg('idle', { ...c, ground: '#0d0d0d' })).toContain('<rect width="16" height="16" fill="#0d0d0d"/>')
})
