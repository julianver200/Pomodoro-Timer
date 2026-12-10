import { useEffect } from 'react'
import type { ThemeId } from '../settings/settings'
import { tomatoSvg, type Face } from '../brand/tomato'

function upsert(selector: string, create: () => HTMLElement): HTMLElement {
  return document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(create())
}

/** Sets <html data-theme> and points the favicon and the browser's UI colour at the resulting tokens. */
export function applyTheme(id: ThemeId, face: Face = 'idle'): void {
  const root = document.documentElement
  root.dataset.theme = id
  const css = getComputedStyle(root)
  const token = (name: string) => css.getPropertyValue(`--${name}`).trim()
  const ground = token('ground')
  if (!ground) return // no stylesheet (tests)

  const meta = upsert('meta[name="theme-color"]', () => Object.assign(document.createElement('meta'), { name: 'theme-color' }))
  meta.setAttribute('content', ground)

  // The logo, coloured from the live tokens (so no colour is written twice), on a transparent tab icon.
  const svg = tomatoSvg(face, {
    body: token('accent'),
    shade: token('accent-strong'),
    shine: token('logo-shine'),
    leaf: token('neutral'),
    face: token('logo-face'),
  })
  const icon = upsert('link[rel="icon"]', () => Object.assign(document.createElement('link'), { rel: 'icon' }))
  icon.setAttribute('type', 'image/svg+xml')
  icon.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(svg)}`)
}

/** Applies the theme now and, while it is System, again whenever the OS switches light/dark. */
export function useTheme(id: ThemeId, face: Face = 'idle'): void {
  useEffect(() => {
    applyTheme(id, face)
    if (id !== 'system' || typeof matchMedia === 'undefined') return
    const query = matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyTheme(id, face)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [id, face])
}
