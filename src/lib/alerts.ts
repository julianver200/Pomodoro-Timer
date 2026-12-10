let ctx: AudioContext | null = null

/** Creates the AudioContext inside a user gesture so later chimes may play. */
export function primeAudio(): void {
  if (typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

type Note = readonly [freq: number, at: number]

/** Three synthesised chimes; no audio files ship. */
export const CHIMES = {
  1: {
    label: 'Bell',
    wave: 'sine',
    decay: 1.2,
    notes: [
      [880, 0],
      [1320, 0.18],
    ],
  },
  2: {
    label: '8-bit',
    wave: 'square',
    decay: 0.22,
    notes: [
      [523.25, 0],
      [659.25, 0.09],
      [783.99, 0.18],
      [1046.5, 0.27],
    ],
  },
  3: {
    label: 'Blip',
    wave: 'triangle',
    decay: 0.16,
    notes: [
      [1046.5, 0],
      [1046.5, 0.2],
    ],
  },
} as const satisfies Record<number, { label: string; wave: OscillatorType; decay: number; notes: readonly Note[] }>

/** Volume 0–100 on a perceptual curve. */
const level = (volume: number) => (Math.min(100, Math.max(0, volume)) / 100) ** 2

function tone(c: AudioContext, wave: OscillatorType, freq: number, at: number, peak: number, decay: number) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = wave
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  osc.connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + decay + 0.05)
}

function ready(volume: number): AudioContext | null {
  if (!ctx || volume <= 0) return null
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function playChime(id: keyof typeof CHIMES, volume: number): void {
  const c = ready(volume)
  if (!c) return
  const chime = CHIMES[id]
  // Square waves sound much louder than sines at the same gain.
  const peak = (chime.wave === 'square' ? 0.08 : 0.25) * level(volume)
  for (const [freq, at] of chime.notes) tone(c, chime.wave, freq, c.currentTime + at, peak, chime.decay)
}

/** A quiet clock tick for running focus sessions. */
export function playTick(volume: number): void {
  const c = ready(volume)
  if (c) tone(c, 'square', 1800, c.currentTime, 0.012 * level(volume), 0.03)
}

/**
 * The press sound: a soft triangle pop that sweeps down from 900 to 220 Hz in 50 ms.
 * Called inside a pointer or key gesture, so it also unlocks audio for the first press.
 */
export function playClick(volume: number): void {
  primeAudio()
  const c = ready(volume)
  if (!c) return
  const at = c.currentTime
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(900, at)
  osc.frequency.exponentialRampToValueAtTime(220, at + 0.05)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.28 * level(volume), at + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
  osc.connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + 0.07)
}

/** Settings' Preview button: it is a user gesture, so it also unlocks audio. */
export function previewChime(id: keyof typeof CHIMES, volume: number): void {
  primeAudio()
  playChime(id, volume)
}

export type NotifyPermission = NotificationPermission | 'unsupported'

export const notificationPermission = (): NotifyPermission =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission

export async function requestNotifications(): Promise<NotifyPermission> {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission === 'default' ? Notification.requestPermission() : Notification.permission
}

/**
 * End-of-session notification. Through the service worker when one controls the page (the only
 * way some mobile browsers allow it), otherwise the page's own Notification.
 */
export function notify(title: string, body: string): void {
  if (notificationPermission() !== 'granted') return
  const options: NotificationOptions = { body, tag: 'tomato' }
  const direct = () => {
    try {
      new Notification(title, options)
    } catch {
      // Not allowed from the page in this browser.
    }
  }
  const sw = typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : null
  if (!sw) return direct()
  // An active worker can show it even before it controls this page (first visit), and Android needs it to.
  void sw
    .getRegistration()
    .then((reg) => (reg?.active ? reg.showNotification(title, options) : direct()))
    .catch(direct)
}
