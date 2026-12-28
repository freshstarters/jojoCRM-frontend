import { ACCENT_PRESET_OPTIONS } from '../utils/theme.js'

export function AccentOrbPicker({
  value = '',
  onChange,
  disabled = false,
  layout = 'wrap',
  ariaLabel = 'Accent color presets',
}) {
  const containerClass =
    layout === 'grid'
      ? 'grid grid-cols-5 gap-2.5 justify-items-center'
      : 'flex flex-wrap items-center gap-2 pt-1'

  return (
    <div className={containerClass} role="group" aria-label={ariaLabel}>
      {ACCENT_PRESET_OPTIONS.map((opt) => {
        const selected = value === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            data-tooltip={opt.label}
            aria-label={opt.label}
            aria-pressed={selected}
            onClick={() => onChange?.(opt.id, opt)}
            className={`w-6 h-6 rounded-full transition-transform hover:scale-110 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
              selected
                ? 'ring-2 ring-offset-2 ring-[var(--brand-primary)] ring-offset-[var(--bg-canvas)] scale-110'
                : 'ring-1 ring-black/10 dark:ring-white/15'
            }`}
            style={{ backgroundColor: opt.swatch }}
          />
        )
      })}
    </div>
  )
}
