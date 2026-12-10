import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CHIMES, notificationPermission, previewChime, requestNotifications } from '../lib/alerts'
import { LIMITS, PRESETS, THEMES, presetFor, sanitizeSettings, type Settings, type ThemeId } from '../settings/settings'

const THEME_LABEL: Record<ThemeId, string> = {
  system: 'System',
  'cyber-tomato': 'Cyber Tomato',
  'retro-handheld': 'Retro Handheld',
  'cozy-night': 'Cozy Night Desk',
  light: 'Light',
}

interface Props {
  open: boolean
  settings: Settings
  onSave: (s: Settings) => void
  onClose: () => void
  /** Shows a theme while the dialog is open; the app reverts it unless the dialog is saved. */
  onPreviewTheme: (theme: ThemeId) => void
}

export function SettingsDialog({ open, settings, onSave, onClose, onPreviewTheme }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const permission = notificationPermission() // read each render, so the hint never goes stale

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // Start on the chosen theme, not the first radio, so the focus ring and the selection agree.
      d.querySelector<HTMLInputElement>('input[name="theme"]:checked')?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const next = sanitizeSettings({
      ...settings,
      theme: f.get('theme'),
      chime: Number(f.get('chime')),
      volume: Number(f.get('volume')),
      tick: f.get('tick') === 'on',
      clicks: f.get('clicks') === 'on',
      focusMin: Number(f.get('focusMin')),
      shortMin: Number(f.get('shortMin')),
      longMin: Number(f.get('longMin')),
      longBreakInterval: Number(f.get('longBreakInterval')),
      autoStart: f.get('autoStart') === 'on',
      sound: f.get('sound') === 'on',
      notifications: f.get('notifications') === 'on',
      dailyGoal: Number(f.get('dailyGoal')),
      recall: f.get('recall') === 'on',
    })
    if (next.notifications && !settings.notifications) {
      const p = await requestNotifications()
      if (!ref.current?.open) return // closed with Cancel or Escape while the browser was asking
      if (p !== 'granted') next.notifications = false
    }
    onSave(next)
  }

  const [minI, maxI] = LIMITS.interval
  const blocked = permission === 'denied' || permission === 'unsupported'

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="settings-h" onClose={onClose}>
      {open && (
        <form className="settings" onSubmit={submit}>
          <h2 id="settings-h" className="heading">Settings</h2>
          <fieldset className="settings__group">
            <legend>Theme</legend>
            <div className="themes">
              {THEMES.map((id) => (
                <label key={id} className="theme-option">
                  <input
                    type="radio"
                    name="theme"
                    value={id}
                    defaultChecked={settings.theme === id}
                    onChange={() => onPreviewTheme(id)}
                  />
                  <Swatch id={id} />
                  <span className="theme-option__name">{THEME_LABEL[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="settings__group">
            <legend>Lengths (minutes)</legend>
            <LengthFields settings={settings} />
            <Num
              name="longBreakInterval"
              label="Long break after"
              suffix="focus sessions"
              value={settings.longBreakInterval}
              min={minI}
              max={maxI}
            />
          </fieldset>
          <fieldset className="settings__group">
            <legend>Behaviour</legend>
            <Check name="autoStart" label="Start the next session automatically" checked={settings.autoStart} />
            <Num
              name="dailyGoal"
              label="Daily focus goal"
              value={settings.dailyGoal}
              min={LIMITS.goal[0]}
              max={LIMITS.goal[1]}
              suffix="sessions (0 = off)"
            />
            <Check name="recall" label="Ask what I learned after each focus session" checked={settings.recall} />
            <Check
              name="notifications"
              label="Show a notification when a session ends"
              checked={settings.notifications}
              disabled={blocked}
              hint={
                permission === 'denied'
                  ? 'Blocked by the browser. Allow notifications for this site to turn this on.'
                  : permission === 'unsupported'
                    ? 'This browser does not support notifications.'
                    : undefined
              }
            />
          </fieldset>
          <SoundFields settings={settings} />
          <div className="settings__actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Save
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}

type NumProps = { name: string; label: string; min: number; max: number; suffix?: string } & (
  | { value: number }
  | { value: string; onChange: (value: string) => void }
)

/** A number field; uncontrolled unless it gets onChange. */
function Num(p: NumProps) {
  const value = 'onChange' in p ? { value: p.value, onChange: (e: { target: { value: string } }) => p.onChange(e.target.value) } : { defaultValue: p.value }
  return (
    <label className="field">
      <span>{p.label}</span>
      <input className="input input--num" type="number" name={p.name} min={p.min} max={p.max} step={1} required {...value} />
      {p.suffix && <span className="field__suffix">{p.suffix}</span>}
    </label>
  )
}

const LENGTHS = [
  ['focusMin', 'Focus'],
  ['shortMin', 'Short break'],
  ['longMin', 'Long break'],
] as const
type LengthKey = (typeof LENGTHS)[number][0]

/**
 * The three lengths with one-click presets above them. Mounted with the form each time the dialog opens, so
 * its values start from the saved settings; the inputs keep their names, so Save reads them like any field.
 */
function LengthFields({ settings }: { settings: Settings }) {
  const [values, setValues] = useState<Record<LengthKey, string>>(() => ({
    focusMin: String(settings.focusMin),
    shortMin: String(settings.shortMin),
    longMin: String(settings.longMin),
  }))
  const current = presetFor(Number(values.focusMin), Number(values.shortMin), Number(values.longMin))
  const [min, max] = LIMITS.minutes
  return (
    <>
      <div className="presets">
        {/* The mode tabs' segmented look: the matching preset is the pressed one. */}
        <div className="modes" role="group" aria-label="Presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="mode"
              aria-pressed={current === p.id}
              onClick={() => setValues({ focusMin: String(p.focusMin), shortMin: String(p.shortMin), longMin: String(p.longMin) })}
            >
              {p.label}
            </button>
          ))}
        </div>
        {current === null && <span className="presets__custom label">Custom</span>}
      </div>
      {LENGTHS.map(([key, label]) => (
        <Num
          key={key}
          name={key}
          label={label}
          value={values[key]}
          onChange={(v) => setValues((s) => ({ ...s, [key]: v }))}
          min={min}
          max={max}
        />
      ))}
    </>
  )
}

function Check(p: { name: string; label: string; checked: boolean; disabled?: boolean; hint?: string }) {
  return (
    <label className="check">
      <input type="checkbox" className="checkbox" name={p.name} defaultChecked={p.checked && !p.disabled} disabled={p.disabled} />
      <span>{p.label}</span>
      {p.hint && <small className="check__hint">{p.hint}</small>}
    </label>
  )
}

/** A small tile in the theme's own colours (System shows its dark and light halves). */
function Swatch({ id }: { id: ThemeId }) {
  const tile = (theme: ThemeId) => (
    <span className="swatch__half" data-theme={theme}>
      <i className="swatch__ink" />
    </span>
  )
  return (
    <span className="swatch" aria-hidden="true">
      {id === 'system' ? (
        <>
          {tile('cyber-tomato')}
          {tile('light')}
        </>
      ) : (
        tile(id)
      )}
    </span>
  )
}

/** Mounted with the form each time the dialog opens, so its live values start from the saved settings. */
function SoundFields({ settings }: { settings: Settings }) {
  const [chime, setChime] = useState(settings.chime)
  const [volume, setVolume] = useState(settings.volume)
  return (
    <fieldset className="settings__group">
      <legend>Sound</legend>
      <Check name="sound" label="Play a chime when a session ends" checked={settings.sound} />
      <div className="sound-row">
        <label className="sound-row__label" htmlFor="chime">
          Chime
        </label>
        <span className="select">
          <select
            id="chime"
            name="chime"
            className="input input--select"
            value={chime}
            onChange={(e) => setChime(Number(e.target.value) as Settings['chime'])}
          >
            {Object.entries(CHIMES).map(([id, c]) => (
              <option key={id} value={id}>
                {c.label}
              </option>
            ))}
          </select>
        </span>
        <button type="button" className="btn btn--sm" onClick={() => previewChime(chime, volume)}>
          Preview
        </button>
      </div>
      <div className="sound-row">
        <label className="sound-row__label" htmlFor="volume">
          Volume
        </label>
        <input
          id="volume"
          name="volume"
          type="range"
          className="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          aria-valuetext={volume === 0 ? 'Muted' : `${volume}%`}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
        <output className="sound-row__value" htmlFor="volume">
          {volume === 0 ? 'Muted' : `${volume}%`}
        </output>
      </div>
      <Check name="tick" label="Tick each second during focus" checked={settings.tick} />
      <Check name="clicks" label="Pop when a button or shortcut is pressed" checked={settings.clicks} />
    </fieldset>
  )
}
