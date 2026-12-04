/**
 * Toast context — provides showToast() throughout the app.
 *
 * Usage (wrap app root in ToastProvider, then call useToast() anywhere):
 *
 *   const { showToast } = useToast()
 *   showToast('Saved successfully', { tone: 'success' })
 *   showToast('Something went wrong', { tone: 'danger' })
 *
 * tones: 'info' | 'success' | 'warn' | 'danger'
 * duration: milliseconds before auto-dismiss (default 4200, 0 = no auto-dismiss)
 */
import { useCallback, useRef, useState } from 'react'
import { ToastContext } from '../hooks/useToast.js'

let _nextId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const dismiss = useCallback((id) => {
    // mark leaving -> CSS transition -> remove
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    )
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 170)
    clearTimeout(timers.current[id])
    delete timers.current[id]
  }, [])

  const showToast = useCallback(
    (message, opts = {}) => {
      const id = _nextId++
      const tone = opts.tone || 'info'
      const duration = typeof opts.duration === 'number' ? opts.duration : 4200

      setToasts((prev) => {
        // cap the visible stack at 4
        const trimmed = prev.length >= 4 ? prev.slice(1) : prev
        return [...trimmed, { id, message, tone, leaving: false }]
      })

      if (duration > 0) {
        timers.current[id] = setTimeout(() => dismiss(id), duration)
      }

      return id
    },
    [dismiss],
  )

  const pauseTimer = useCallback((id) => {
    clearTimeout(timers.current[id])
  }, [])

  const resumeTimer = useCallback(
    (id, remaining = 1800) => {
      timers.current[id] = setTimeout(() => dismiss(id), remaining)
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <ToastRegion
        toasts={toasts}
        onDismiss={dismiss}
        onMouseEnter={pauseTimer}
        onMouseLeave={resumeTimer}
      />
    </ToastContext.Provider>
  )
}

function ToastRegion({ toasts, onDismiss, onMouseEnter, onMouseLeave }) {
  if (toasts.length === 0) return null

  return (
    <div
      id="crmToastRegion"
      aria-live="polite"
      aria-atomic="false"
      style={{
        position: 'fixed',
        bottom: '1.25rem',
        right: '1.25rem',
        zIndex: 10020,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '0.5rem',
        pointerEvents: 'none',
        maxWidth: '24rem',
        width: 'calc(100vw - 2rem)',
      }}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`crm-toast${toast.leaving ? ' is-leaving' : ''}`}
          data-tone={toast.tone}
          onMouseEnter={() => onMouseEnter(toast.id)}
          onMouseLeave={() => onMouseLeave(toast.id)}
        >
          <span className="crm-toast-dot" aria-hidden="true" />
          <span className="font-medium text-main flex-1 leading-snug">
            {toast.message}
          </span>
          <button
            type="button"
            className="text-sub hover:text-main p-0.5 rounded shrink-0"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
          >
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  )
}
