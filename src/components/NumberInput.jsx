import { ChevronDownIcon, ChevronUpIcon } from './Icons.jsx'

/**
 * NumberInput — custom stepper matching the .crm-number-wrap template pattern.
 *
 * Props:
 *   id          string   — input id for label association
 *   value       string | number
 *   onChange    (newValue: string) => void   — called with the raw string value
 *   min         number   (default: undefined)
 *   max         number   (default: undefined)
 *   step        number   (default: 1)
 *   placeholder string
 *   disabled    bool
 *   required    bool
 *   compact     bool     — uses .is-compact variant (narrower controls)
 *   className   string   — extra classes on the outer .crm-number-wrap div
 */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder,
  disabled = false,
  required = false,
  compact = false,
  className = '',
}) {
  const decimals = (() => {
    const str = String(step || '')
    const dot = str.indexOf('.')
    return dot >= 0 ? str.length - dot - 1 : 0
  })()

  function bump(dir) {
    const cur = parseFloat(value)
    const base = Number.isFinite(cur) ? cur : (min != null ? parseFloat(min) : 0)
    let next = base + dir * step
    if (min != null) next = Math.max(parseFloat(min), next)
    if (max != null) next = Math.min(parseFloat(max), next)
    const result = decimals > 0
      ? next.toFixed(decimals)
      : String(Math.round(next * 1000) / 1000)
    onChange?.(result)
  }

  const wrapClass = [
    'crm-number-wrap',
    compact ? 'is-compact' : 'w-full',
    className,
  ].filter(Boolean).join(' ')

  return (
    <div className={wrapClass}>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
        className="crm-input w-full px-3 py-2 num-tabular"
      />
      <div className="crm-number-controls">
        {compact ? (
          <>
            <button
              type="button"
              className="crm-number-btn"
              aria-label="Increase value"
              disabled={disabled}
              onClick={() => bump(1)}
            >
              <ChevronUpIcon className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              className="crm-number-btn"
              aria-label="Decrease value"
              disabled={disabled}
              onClick={() => bump(-1)}
            >
              <ChevronDownIcon className="w-2.5 h-2.5" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="crm-number-btn"
              aria-label="Decrease value"
              disabled={disabled}
              onClick={() => bump(-1)}
            >
              &minus;
            </button>
            <button
              type="button"
              className="crm-number-btn"
              aria-label="Increase value"
              disabled={disabled}
              onClick={() => bump(1)}
            >
              +
            </button>
          </>
        )}
      </div>
    </div>
  )
}
