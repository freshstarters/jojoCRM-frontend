export function LoadingSpinner({ size = 'sm', className = '', label = '' }) {
  const sizeClass =
    size === 'lg'
      ? 'w-6 h-6'
      : size === 'md'
        ? 'w-4 h-4'
        : 'w-3.5 h-3.5'

  return (
    <svg
      className={`crm-spinner animate-spin shrink-0 ${sizeClass} ${className}`.trim()}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8V1C5.925 1 1 5.925 1 12h3z"
      />
    </svg>
  )
}

export function LoadingState({ label = 'Loading', size = 'sm', className = '' }) {
  return (
    <div
      className={`inline-flex items-center justify-center gap-2 text-xs text-sub ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <LoadingSpinner size={size} />
      {label ? <span>{label}</span> : null}
    </div>
  )
}
