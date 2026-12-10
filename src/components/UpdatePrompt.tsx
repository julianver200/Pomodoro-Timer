import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Registers the service worker (production only) and, when a new version is waiting, offers a
 * non-blocking Reload. A running session survives the reload through the saved timer state.
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <div className="toast">
      <p className="toast__text" role="status">
        Update available.
      </p>
      <button type="button" className="btn btn--sm btn--primary" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button type="button" className="btn btn--sm" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  )
}
