import { Button } from './Button.jsx'

export function UnpaidWorkspaceBanner({
  isOwner = false,
  canViewBillingTab = false,
  onBillingPage = false,
  onOpenBilling,
}) {
  return (
    <div
      role="alert"
      data-testid="unpaid-workspace-banner"
      className="mb-3 rounded-xl border crm-border crm-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
      style={{
        borderColor: 'color-mix(in srgb, var(--danger-fg, #e11d48) 35%, var(--border-subtle))',
        background: 'color-mix(in srgb, var(--danger-bg, #fff1f2) 55%, var(--bg-surface))',
      }}
    >
      <div className="space-y-0.5 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-danger text-[10px] py-0 px-1.5 uppercase tracking-wide">
            Read-only
          </span>
          <span className="font-semibold text-main">
            Workspace unpaid — editing and sending are paused
          </span>
        </div>
        <p className="text-sub">
          You can still sign in, open records, and export data. Creating, editing, deleting,
          bulk actions, sending messages, automations, scripts, and AI features are disabled
          until a seat billing payment is completed.
        </p>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        {onBillingPage ? (
          <span className="text-[11px] font-medium text-main">
            Complete payment below to restore full access.
          </span>
        ) : isOwner || canViewBillingTab ? (
          <Button
            type="button"
            variant="primary"
            className="px-3 py-1.5 text-xs font-medium"
            onClick={onOpenBilling}
          >
            Open Billing
          </Button>
        ) : (
          <span className="text-[11px] font-medium text-sub">
            Contact your workspace Owner to restore access.
          </span>
        )}
      </div>
    </div>
  )
}
