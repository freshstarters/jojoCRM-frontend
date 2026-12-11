export function Switch({
  checked = false,
  disabled = false,
  onChange,
  label = '',
  ariaLabel = '',
  className = '',
}) {
  return (
    <label className={`crm-switch ${disabled ? 'is-disabled' : ''} ${className}`.trim()}>
      <input
        type="checkbox"
        className="crm-switch-input"
        checked={Boolean(checked)}
        disabled={disabled}
        aria-label={ariaLabel || label || undefined}
        onChange={(event) => onChange?.(event.target.checked, event)}
      />
      <span className="crm-switch-track" aria-hidden="true">
        <span className="crm-switch-thumb" />
      </span>
      {label ? <span className="text-xs text-body">{label}</span> : null}
    </label>
  )
}
