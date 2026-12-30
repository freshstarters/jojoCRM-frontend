import { useState } from 'react'
import { Button } from './Button.jsx'

const DISMISS_STORAGE_PREFIX = 'jojocrm:billing-warn-dismissed:'

function isSessionDismissed(milestoneKey) {
  if (!milestoneKey) return false
  try {
    return window.sessionStorage.getItem(`${DISMISS_STORAGE_PREFIX}${milestoneKey}`) === '1'
  } catch {
    return false
  }
}

export function BillingExpiryWarningBanner({
  warning = null,
  onBillingPage = false,
  onOpenBilling,
}) {
  const [dismissedKey, setDismissedKey] = useState('')

  if (!warning || !warning.title) {
    return null
  }

  const milestoneKey = String(warning.milestone_key || '')
  const isDismissible = Boolean(warning.dismissible)
  if (isDismissible && (dismissedKey === milestoneKey || isSessionDismissed(milestoneKey))) {
    return null
  }

  const isDanger = warning.severity === 'danger'

  function handleDismiss() {
    if (!isDismissible) return
    try {
      window.sessionStorage.setItem(`${DISMISS_STORAGE_PREFIX}${milestoneKey}`, '1')
    } catch {
      // Ignore storage errors
    }
    setDismissedKey(milestoneKey)
  }

  return (
    <div
      role="alert"
      data-testid="billing-expiry-warning-banner"
      className="mb-3 rounded-xl border crm-border crm-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
      style={{
        borderColor: isDanger
          ? 'color-mix(in srgb, var(--danger-fg, #e11d48) 35%, var(--border-subtle))'
          : 'color-mix(in srgb, var(--warn-fg, #d97706) 35%, var(--border-subtle))',
        background: isDanger
          ? 'color-mix(in srgb, var(--danger-bg, #fff1f2) 50%, var(--bg-surface))'
          : 'color-mix(in srgb, var(--warn-bg, #fffbeb) 55%, var(--bg-surface))',
      }}
    >
      <div className="space-y-0.5 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className={isDanger ? 'badge badge-danger' : 'badge badge-warn'}>
            {isDanger ? 'Action needed soon' : 'Upcoming billing'}
          </span>
          <span className="font-semibold text-main">{warning.title}</span>
        </div>
        <p className="text-sub">{warning.message}</p>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        {!onBillingPage ? (
          <Button
            type="button"
            variant="primary"
            className="px-3 py-1.5 text-xs font-medium"
            onClick={onOpenBilling}
          >
            {warning.kind === 'trial_ending' ? 'Review Billing' : 'Renew Now'}
          </Button>
        ) : null}
        {isDismissible ? (
          <button
            type="button"
            onClick={handleDismiss}
            className="text-[11px] font-medium text-sub hover:text-main"
            aria-label="Dismiss billing warning for this session"
          >
            Dismiss
          </button>
        ) : null}
      </div>
    </div>
  )
}
