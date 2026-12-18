import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { updatePersonalAppearance } from '../service/themeService.js'
import {
  ACCENT_PRESET_OPTIONS,
  FONT_OPTIONS,
  applyEffectiveTheme,
  readCurrentAccent,
  readCurrentFont,
  readCurrentTheme,
  subscribeThemeChange,
} from '../utils/theme.js'
import { Button } from './Button.jsx'
import { Select } from './Select.jsx'

export function AppearancePopover({
  workspaceSlug,
  themeData,
  onThemeUpdated,
  onOpenSettingsAppearance,
  onSessionExpired,
}) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState(readCurrentTheme)
  const [accent, setAccent] = useState(readCurrentAccent)
  const [fontKey, setFontKey] = useState(readCurrentFont)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const containerRef = useRef(null)
  const portalRef = useRef(null)
  const [menuPos, setMenuPos] = useState({ top: 64, right: 16 })

  const updateMenuPosition = useCallback(() => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setMenuPos({
      top: Math.round(rect.bottom + 8),
      right: Math.max(12, Math.round(window.innerWidth - rect.right)),
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return undefined
    updateMenuPosition()
    window.addEventListener('resize', updateMenuPosition)
    window.addEventListener('scroll', updateMenuPosition, true)
    return () => {
      window.removeEventListener('resize', updateMenuPosition)
      window.removeEventListener('scroll', updateMenuPosition, true)
    }
  }, [open, updateMenuPosition])

  useEffect(() => {
    return subscribeThemeChange(() => {
      setMode(readCurrentTheme())
      setAccent(readCurrentAccent())
      setFontKey(readCurrentFont())
    })
  }, [])

  useEffect(() => {
    if (!open) return undefined
    function handleOutsideClick(event) {
      if (
        containerRef.current?.contains(event.target) ||
        portalRef.current?.contains(event.target)
      ) {
        return
      }
      if (event.target?.closest?.('[role="listbox"]')) {
        return
      }
      setOpen(false)
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  async function savePersonalPatch(patch) {
    if (!workspaceSlug) return
    setSaving(true)
    setError('')
    try {
      const { response, data } = await updatePersonalAppearance(workspaceSlug, patch)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not update appearance.')
        return
      }
      if (data?.effective) {
        applyEffectiveTheme(data.effective)
      }
      onThemeUpdated?.(data)
    } catch {
      setError('Network error while saving appearance.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="icon"
        onClick={() => setOpen((prev) => !prev)}
        data-tooltip="Appearance"
        aria-label="Appearance"
        aria-expanded={open}
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="13.5" cy="6.5" r=".5" />
          <circle cx="17.5" cy="10.5" r=".5" />
          <circle cx="8.5" cy="7.5" r=".5" />
          <circle cx="6.5" cy="12.5" r=".5" />
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
        </svg>
      </Button>

      {open
        ? createPortal(
            <div
              ref={portalRef}
              className="fixed w-72 crm-card p-4 shadow-xl space-y-4 z-50"
              style={{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }}
              role="dialog"
              aria-label="Personal appearance"
            >
              <div className="flex items-center justify-between border-b crm-border pb-2.5">
                <span className="text-xs font-semibold text-main">Personal Appearance</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="text-xs text-sub hover:text-main"
                  aria-label="Close appearance menu"
                >
                  Close
                </button>
              </div>

              {error ? (
                <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
              ) : null}

              <div>
                <label className="block text-[11px] font-medium text-sub mb-1.5">
                  Surface Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => savePersonalPatch({ mode: 'light' })}
                    className={`py-1.5 text-xs font-medium flex items-center justify-center ${
                      mode === 'light' ? 'ring-1 ring-[var(--brand-primary)]' : ''
                    }`}
                  >
                    Light
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => savePersonalPatch({ mode: 'dark' })}
                    className={`py-1.5 text-xs font-medium flex items-center justify-center ${
                      mode === 'dark' ? 'ring-1 ring-[var(--brand-primary)]' : ''
                    }`}
                  >
                    Dark
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-sub mb-2">
                  Personal Accent Color
                </label>
                <div className="grid grid-cols-5 gap-2.5 justify-items-center">
                  {ACCENT_PRESET_OPTIONS.map((opt) => {
                    const selected = accent === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={saving}
                        data-tooltip={opt.label}
                        aria-label={opt.label}
                        aria-pressed={selected}
                        onClick={() => savePersonalPatch({ accent_preset: opt.id })}
                        className={`w-6 h-6 rounded-full transition-transform hover:scale-110 focus:outline-none ${
                          selected
                            ? 'ring-2 ring-offset-2 ring-[var(--brand-primary)] ring-offset-[var(--bg-canvas)] scale-110'
                            : 'ring-1 ring-black/10 dark:ring-white/15'
                        }`}
                        style={{ backgroundColor: opt.swatch }}
                      />
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-sub mb-1.5">
                  Typography Preset
                </label>
                <Select
                  value={fontKey}
                  onChange={(val) => savePersonalPatch({ font_key: val })}
                  options={FONT_OPTIONS.map((f) => ({ value: f.id, label: f.label }))}
                  disabled={saving}
                />
              </div>

              <div className="flex items-center justify-between pt-1 border-t crm-border">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => savePersonalPatch({ reset: true })}
                  className="text-[11px] text-sub hover:text-main"
                >
                  Reset to workspace default
                </button>
                {onOpenSettingsAppearance ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      onOpenSettingsAppearance()
                    }}
                    className="text-[11px] font-medium brand-text hover:underline"
                  >
                    {themeData?.can_manage_theme ? 'Brand tokens' : 'More'}
                  </button>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
