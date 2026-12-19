import { useId, useMemo, useState } from 'react'
import { getStageBadgeClass } from '../../service/crmService.js'
import { OBJECT_LABELS } from '../../utils/catalog.js'
import { formatDateOnly, formatDateTime, formatGhs } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { ArrowLeftIcon, ArrowRightIcon } from '../Icons.jsx'
import { Select } from '../Select.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'
import { DashboardPipelineAnalytics } from './DashboardPipelineAnalytics.jsx'

const SPAN_CLASS_MAP = {
  sm: 'lg:col-span-3',
  md: 'lg:col-span-6',
  lg: 'lg:col-span-12',
}

function buildSparklinePoints(values, width = 120, height = 28) {
  const safe = values && values.length >= 2 ? values : [0, 0, 0, 0]
  const maxVal = Math.max(...safe, 1)
  const stepX = width / Math.max(safe.length - 1, 1)
  const coords = safe.map((val, idx) => {
    const x = Number((idx * stepX).toFixed(2))
    const ratio = Math.max(0, Math.min(1, Number(val || 0) / maxVal))
    const y = Number((height - 4 - ratio * (height - 8)).toFixed(2))
    return [x, y]
  })
  const line = coords
    .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x},${y}`)
    .join(' ')
  return { line, area: `${line} L${width},${height} L0,${height} Z` }
}

export function DashboardWidgetCard({
  widget,
  index,
  totalCount,
  dashboardData,
  workspaceSlug = '',
  contactPlural = 'Contacts',
  userTimezone = 'Africa/Accra',
  selectedPipelineId = 'all',
  onPipelineChange,
  togglingTaskIds = {},
  onToggleTask,
  onQuickCreateTask,
  creatingTask = false,
  onSelectPane,
  onOpenRecord,
  onSessionExpired,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMoveWidget,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const spanClass = SPAN_CLASS_MAP[widget.span] || SPAN_CLASS_MAP.md

  const countsByObject = dashboardData?.counts_by_object || {}
  const openCounts = dashboardData?.open_counts || {}
  const dealSummary = dashboardData?.deal_summary || null
  const invoiceSummary = dashboardData?.invoice_summary || null
  const inventorySummary = dashboardData?.inventory_summary || null
  const taskSummary = dashboardData?.task_summary || null
  const breakdown = dashboardData?.activity_breakdown || null
  const activeDeals = dashboardData?.active_deals || []
  const activeTickets = dashboardData?.active_tickets || []
  const ghanaHubs = dashboardData?.ghana_hubs || null
  const recentRecords = dashboardData?.recent_records || []
  const velocitySeries = dashboardData?.velocity_series || {}
  const readableKeys = useMemo(
    () => dashboardData?.readable_object_keys || [],
    [dashboardData?.readable_object_keys],
  )
  const totalRecords = dashboardData?.total_records ?? 0

  const [quickSummary, setQuickSummary] = useState('')
  const [quickTargetType, setQuickTargetType] = useState('')
  const [quickTargetId, setQuickTargetId] = useState('')

  const targetTypeOptions = useMemo(
    () =>
      (readableKeys || [])
        .filter((k) => k !== 'activity')
        .map((k) => ({
          value: k,
          label: k === 'contact' ? contactPlural : OBJECT_LABELS[k]?.label || k,
        })),
    [readableKeys, contactPlural],
  )

  const effectiveTargetType =
    quickTargetType && targetTypeOptions.some((o) => o.value === quickTargetType)
      ? quickTargetType
      : targetTypeOptions[0]?.value || ''

  async function handleQuickTaskSubmit(e) {
    e.preventDefault()
    const summaryText = quickSummary.trim()
    if (!summaryText || !effectiveTargetType || !quickTargetId || !onQuickCreateTask) return
    const res = await onQuickCreateTask({
      summary: summaryText,
      target_type: effectiveTargetType,
      target_id: Number(quickTargetId),
    })
    if (res?.ok) {
      setQuickSummary('')
      setQuickTargetId('')
    }
  }

  function renderWidgetBody() {
    const preset = widget.preset

    if (preset === 'kpi_primary') {
      const hasDealAmount =
        dealSummary && dealSummary.total_amount !== null && dealSummary.total_amount !== undefined
      const weekPts = (velocitySeries.week || []).map((pt) =>
        dealSummary ? pt.value || pt.count : pt.count,
      )
      const spark = buildSparklinePoints(weekPts)
      return (
        <div
          onClick={() => onSelectPane?.(dealSummary ? 'deals' : 'accounts', dealSummary ? 'kanban' : '')}
          className="cursor-pointer flex flex-col justify-between h-full gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-sub uppercase tracking-wider">
                {widget.title || (dealSummary ? 'Open Pipeline' : 'Workspace Records')}
              </span>
              <p className="text-2xl font-bold text-main num-tabular mt-1 truncate">
                {dealSummary
                  ? hasDealAmount
                    ? formatGhs(dealSummary.open_pipeline_value ?? dealSummary.total_amount)
                    : `${dealSummary.open_count ?? dealSummary.total_count} Open`
                  : totalRecords}
              </p>
            </div>
            <span className="badge badge-info num-tabular shrink-0">
              {dealSummary ? `${dealSummary.open_count} open` : `${readableKeys.length} tables`}
            </span>
          </div>
          <p className="text-[11px] text-sub truncate num-tabular">
            {dealSummary
              ? hasDealAmount
                ? `Won: ${formatGhs(dealSummary.won_revenue ?? 0)} (${dealSummary.won_count}) · Lost: ${dealSummary.lost_count}`
                : 'Amount hidden by role · open pipeline'
              : `${countsByObject.contact ?? 0} ${contactPlural.toLowerCase()} · ${countsByObject.account ?? 0} accounts`}
          </p>
          <div className="h-7 w-full">
            <svg viewBox="0 0 120 28" className="w-full h-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={`wSpark-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={spark.area} fill={`url(#wSpark-${uid})`} />
              <path d={spark.line} fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      )
    }

    if (preset === 'kpi_secondary') {
      const openTasks = openCounts.task_open ?? 0
      const openLeads = openCounts.lead_open ?? 0
      const openJobs = openCounts.job_open ?? 0
      const showTasks = readableKeys.includes('activity')
      const showLeads = !showTasks && readableKeys.includes('lead')
      const label = showTasks ? 'Open Tasks' : showLeads ? 'Open Leads' : 'Open Jobs'
      const val = showTasks ? openTasks : showLeads ? openLeads : openJobs
      const paneId = showTasks ? 'activities' : showLeads ? 'leads' : 'jobs'
      return (
        <div
          onClick={() => onSelectPane?.(paneId)}
          className="cursor-pointer flex flex-col justify-between h-full gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-medium text-sub uppercase tracking-wider">
                {widget.title || label}
              </span>
              <p className="text-2xl font-bold text-main num-tabular mt-1">{val}</p>
            </div>
            <span className="badge badge-warn num-tabular">
              {taskSummary?.overdue_count ? `${taskSummary.overdue_count} overdue` : 'Active'}
            </span>
          </div>
          <p className="text-[11px] text-sub num-tabular">
            {showTasks
              ? `${taskSummary?.completed_count ?? 0} of ${taskSummary?.total_count ?? 0} tasks completed`
              : `${countsByObject[showLeads ? 'lead' : 'job'] ?? 0} total records`}
          </p>
        </div>
      )
    }

    if (preset === 'kpi_tertiary') {
      const hasTickets = readableKeys.includes('ticket')
      const hasPolicies = !hasTickets && readableKeys.includes('policy')
      const value = hasTickets
        ? openCounts.ticket_open ?? 0
        : hasPolicies
          ? countsByObject.policy ?? 0
          : countsByObject.contract ?? 0
      const subtitle = hasTickets
        ? `${countsByObject.ticket ?? 0} total tickets`
        : hasPolicies
          ? 'Active policy records'
          : `${countsByObject.contract ?? 0} contracts`
      const paneId = hasTickets ? 'tickets' : hasPolicies ? 'policies' : 'contracts'
      return (
        <div
          onClick={() => onSelectPane?.(paneId)}
          className="cursor-pointer flex flex-col justify-between h-full gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-medium text-sub uppercase tracking-wider">
                {widget.title || (hasTickets ? 'Open Tickets' : hasPolicies ? 'Policies' : 'Contracts')}
              </span>
              <p className="text-2xl font-bold text-main num-tabular mt-1">{value}</p>
            </div>
            <span className="badge badge-neutral num-tabular">Queue</span>
          </div>
          <p className="text-[11px] text-sub num-tabular">{subtitle}</p>
        </div>
      )
    }

    if (preset === 'kpi_quaternary') {
      const hasInv = Boolean(invoiceSummary)
      const hasOutstanding =
        hasInv &&
        invoiceSummary.total_outstanding !== null &&
        invoiceSummary.total_outstanding !== undefined
      return (
        <div
          onClick={() => onSelectPane?.(hasInv ? 'invoicing' : 'contacts', hasInv ? 'invoices' : '')}
          className="cursor-pointer flex flex-col justify-between h-full gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-sub uppercase tracking-wider">
                {widget.title || (hasInv ? 'Open Receivables' : contactPlural)}
              </span>
              <p className="text-2xl font-bold text-main num-tabular mt-1 truncate">
                {hasInv
                  ? hasOutstanding
                    ? formatGhs(invoiceSummary.total_outstanding)
                    : `${invoiceSummary.total_count ?? 0} invoices`
                  : countsByObject.contact ?? 0}
              </p>
            </div>
            <span className="badge badge-success num-tabular shrink-0">
              {hasInv
                ? invoiceSummary.overdue_count
                  ? `${invoiceSummary.overdue_count} overdue`
                  : 'Current'
                : `${countsByObject.account ?? 0} accounts`}
            </span>
          </div>
          <p className="text-[11px] text-sub truncate num-tabular">
            {hasInv
              ? hasOutstanding
                ? `${formatGhs(invoiceSummary.period_collected ?? invoiceSummary.total_collected ?? 0)} collected`
                : 'Amount hidden by role'
              : `${totalRecords} accessible records`}
          </p>
        </div>
      )
    }

    if (preset === 'pipeline_funnel') {
      if (!dealSummary) {
        return <p className="text-xs text-sub py-2">Pipeline analytics unavailable for your role.</p>
      }
      return (
        <DashboardPipelineAnalytics
          dealSummary={dealSummary}
          selectedPipelineId={selectedPipelineId}
          onPipelineChange={onPipelineChange}
        />
      )
    }

    if (preset === 'revenue_velocity') {
      const points = velocitySeries.month || velocitySeries.year || []
      const visiblePoints = points.slice(-10)
      const hasDealAmount =
        dealSummary && dealSummary.total_amount !== null && dealSummary.total_amount !== undefined
      const maxVal = Math.max(
        ...visiblePoints.map((p) => (hasDealAmount ? Number(p.value || 0) : Number(p.count || 0))),
        1,
      )
      const barWidthClass =
        visiblePoints.length <= 2
          ? 'max-w-[7.5rem]'
          : visiblePoints.length <= 4
            ? 'max-w-[4.75rem]'
            : visiblePoints.length <= 7
              ? 'max-w-[3.25rem]'
              : 'max-w-[2.25rem]'
      const barGapClass =
        visiblePoints.length <= 2
          ? 'gap-6'
          : visiblePoints.length <= 4
            ? 'gap-4'
            : 'gap-2'
      return (
        <div className="flex flex-col h-full gap-3">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub">Momentum across recent time buckets</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.(dealSummary ? 'deals' : 'activities')}
              className="px-2.5 py-1 text-xs"
            >
              View
            </Button>
          </div>
          {visiblePoints.length === 0 ? (
            <p className="text-xs text-sub py-4 flex-1 flex items-center justify-center">
              No velocity data in this period yet.
            </p>
          ) : (
            <div className={`flex-1 min-h-[12rem] flex items-end ${barGapClass} pt-4 px-1`}>
              {visiblePoints.map((pt) => {
                const raw = hasDealAmount ? Number(pt.value || 0) : Number(pt.count || 0)
                const hPct = raw > 0 ? Math.max(8, Math.round((raw / maxVal) * 100)) : 3
                const displayVal = hasDealAmount ? formatGhs(raw) : String(raw)
                return (
                  <div
                    key={pt.label}
                    className="flex-1 flex flex-col items-center justify-end gap-1.5 min-w-0 h-full"
                    data-tooltip={`${pt.label}: ${hasDealAmount ? formatGhs(raw) : `${raw} items`}`}
                  >
                    <div className="flex-1 w-full flex flex-col items-center justify-end gap-1.5 min-h-0 border-b crm-border">
                      <span className="text-[10px] font-medium text-sub num-tabular truncate max-w-full shrink-0">
                        {displayVal}
                      </span>
                      <div
                        className={`w-full ${barWidthClass} rounded-t-lg opacity-85 hover:opacity-100 transition-all`}
                        style={{
                          height: `${hPct}%`,
                          background:
                            'linear-gradient(to top, var(--brand-soft), var(--brand-primary))',
                          backgroundColor: 'var(--brand-primary)',
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-sub truncate w-full text-center shrink-0">
                      {pt.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'action_items') {
      const items = taskSummary?.items || []
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub num-tabular">
                {taskSummary?.open_count ?? 0} open · {taskSummary?.overdue_count ?? 0} overdue
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.('activities')}
              className="px-2.5 py-1 text-xs"
            >
              All Activities
            </Button>
          </div>
          {items.length === 0 ? (
            <p className="text-xs text-sub py-4">No action items yet.</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg crm-subtle"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {taskSummary?.can_toggle ? (
                      <Checkbox
                        checked={Boolean(item.is_completed)}
                        disabled={Boolean(togglingTaskIds[item.id])}
                        onChange={() => onToggleTask?.(item)}
                        ariaLabel={`Toggle ${item.summary}`}
                      />
                    ) : null}
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium truncate ${
                          item.is_completed ? 'line-through text-sub' : 'text-main'
                        }`}
                      >
                        {item.summary}
                      </div>
                      <div className="text-[11px] text-sub truncate">
                        {item.target_record_label}
                      </div>
                    </div>
                  </div>
                  {item.due_at ? (
                    <span
                      className={`badge text-[10px] shrink-0 num-tabular ${
                        item.is_overdue ? 'badge-danger' : 'badge-neutral'
                      }`}
                    >
                      {formatDateTime(item.due_at, userTimezone)}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
          {taskSummary?.can_create && targetTypeOptions.length > 0 && workspaceSlug ? (
            <form
              onSubmit={handleQuickTaskSubmit}
              className="pt-2.5 border-t crm-border space-y-2"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <Select
                  ariaLabel="Quick task parent type"
                  value={effectiveTargetType}
                  options={targetTypeOptions}
                  onChange={(val) => {
                    setQuickTargetType(val)
                    setQuickTargetId('')
                  }}
                  disabled={creatingTask}
                />
                <RecordRelationPicker
                  ariaLabel="Quick task parent record"
                  workspaceSlug={workspaceSlug}
                  objectKey={effectiveTargetType}
                  objectPluralLabel={
                    OBJECT_LABELS[effectiveTargetType]?.label || effectiveTargetType
                  }
                  value={quickTargetId}
                  allowEmpty={false}
                  placeholder="Link record..."
                  onChange={setQuickTargetId}
                  disabled={creatingTask || !effectiveTargetType}
                  onSessionExpired={onSessionExpired}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  className="crm-input flex-1 px-2.5 py-1.5 text-xs"
                  placeholder="New task..."
                  value={quickSummary}
                  onChange={(e) => setQuickSummary(e.target.value)}
                  disabled={creatingTask}
                />
                <Button
                  type="submit"
                  className="px-2.5 py-1.5 text-xs shrink-0"
                  disabled={creatingTask || !quickSummary.trim() || !quickTargetId}
                >
                  {creatingTask ? 'Adding...' : 'Add'}
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      )
    }

    if (preset === 'activity_mix') {
      const total = breakdown?.total || 0
      const rows = [
        { key: 'task', label: 'Tasks', count: breakdown?.task || 0, color: 'bg-amber-500' },
        { key: 'call', label: 'Calls', count: breakdown?.call || 0, color: 'bg-blue-500' },
        { key: 'meeting', label: 'Meetings', count: breakdown?.meeting || 0, color: 'bg-emerald-500' },
        { key: 'note', label: 'Notes', count: breakdown?.note || 0, color: 'bg-slate-400' },
      ]
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub num-tabular">{total} logged activities</p>
            </div>
          </div>
          {total === 0 ? (
            <p className="text-xs text-sub py-4">No activities in this period yet.</p>
          ) : (
            <div className="space-y-2.5">
              {rows.map((r) => {
                const pct = Math.round((r.count / total) * 100)
                return (
                  <div key={r.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-main font-medium">{r.label}</span>
                      <span className="text-sub num-tabular">
                        {r.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full crm-subtle overflow-hidden">
                      <div className={`h-full rounded-full ${r.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'active_deals') {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub">Recently updated deals</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.('deals', 'kanban')}
              className="px-2.5 py-1 text-xs"
            >
              Open Board
            </Button>
          </div>
          {activeDeals.length === 0 ? (
            <p className="text-xs text-sub py-4">No deals yet.</p>
          ) : (
            <div className="space-y-1.5">
              {activeDeals.map((deal) => (
                <div
                  key={deal.id}
                  onClick={() => onOpenRecord?.('deals', deal.id)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg crm-subtle crm-hover cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-main truncate">{deal.title}</div>
                    <div className="text-[11px] text-sub truncate">
                      {deal.account_name || deal.contact_name || deal.record_code}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {deal.stage ? (
                      <span className={getStageBadgeClass(deal.stage_tone, deal.stage)}>
                        {deal.stage}
                      </span>
                    ) : null}
                    {deal.amount !== undefined && deal.amount !== null ? (
                      <span className="text-xs font-semibold text-main num-tabular">
                        {formatGhs(deal.amount)}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'low_stock_reorder') {
      const items = inventorySummary?.low_stock_items || []
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub num-tabular">
                {inventorySummary?.low_stock_count ?? 0} low-stock SKUs across{' '}
                {inventorySummary?.tracked_product_count ?? 0} tracked products
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.('invoicing', 'warehouses')}
              className="px-2.5 py-1 text-xs"
            >
              Open Stock
            </Button>
          </div>
          {items.length === 0 ? (
            <p className="text-xs text-sub py-4">All tracked inventory levels are healthy.</p>
          ) : (
            <div className="space-y-1.5">
              {items.map((item, idx) => (
                <div
                  key={`${item.product_id}-${idx}`}
                  onClick={() => onOpenRecord?.('products', item.product_id)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg crm-subtle crm-hover cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-main truncate">{item.name}</div>
                    <div className="text-[11px] text-sub truncate">
                      {item.warehouse_name}
                      {item.sku ? ` · ${item.sku}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 num-tabular">
                    <span className="badge badge-danger text-[10px]">
                      On hand: {item.quantity_on_hand}
                    </span>
                    {item.reorder_level !== undefined ? (
                      <span className="text-[11px] text-sub">Min: {item.reorder_level}</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'receivables_summary') {
      const hasAmount =
        invoiceSummary &&
        invoiceSummary.total_outstanding !== null &&
        invoiceSummary.total_outstanding !== undefined
      const topList = invoiceSummary?.top_receivables || []
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub num-tabular">
                {invoiceSummary?.overdue_count ?? 0} overdue ·{' '}
                {hasAmount
                  ? `${formatGhs(invoiceSummary?.total_outstanding ?? 0)} open`
                  : 'Amounts hidden by role'}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.('invoicing', 'invoices')}
              className="px-2.5 py-1 text-xs"
            >
              Open Invoices
            </Button>
          </div>
          {hasAmount ? (
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="crm-subtle rounded-lg p-2.5">
                <div className="text-[10px] text-sub uppercase">Billed (Period)</div>
                <div className="font-semibold text-main num-tabular mt-0.5">
                  {formatGhs(invoiceSummary.period_invoiced ?? 0)}
                </div>
              </div>
              <div className="crm-subtle rounded-lg p-2.5">
                <div className="text-[10px] text-sub uppercase">Collected (Period)</div>
                <div className="font-semibold text-emerald-600 dark:text-emerald-400 num-tabular mt-0.5">
                  {formatGhs(invoiceSummary.period_collected ?? 0)}
                </div>
              </div>
              <div className="crm-subtle rounded-lg p-2.5">
                <div className="text-[10px] text-sub uppercase">Live Open</div>
                <div className="font-semibold text-amber-600 dark:text-amber-400 num-tabular mt-0.5">
                  {formatGhs(invoiceSummary.total_outstanding ?? 0)}
                </div>
              </div>
            </div>
          ) : null}
          {topList.length === 0 ? (
            <p className="text-xs text-sub py-2">No open receivables.</p>
          ) : (
            <div className="space-y-1.5">
              {topList.map((inv) => (
                <div
                  key={inv.id}
                  onClick={() => onOpenRecord?.('invoicing', inv.id)}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg crm-subtle crm-hover cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-main truncate">{inv.display_label}</div>
                    <div className="text-[11px] text-sub truncate">
                      {inv.account_name || inv.record_code}
                      {inv.due_date ? ` · Due ${formatDateOnly(inv.due_date)}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 num-tabular">
                    {inv.is_overdue ? <span className="badge badge-danger text-[10px]">Overdue</span> : null}
                    {inv.balance_due !== undefined ? (
                      <span className="font-semibold text-main">{formatGhs(inv.balance_due)}</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'ghana_hubs') {
      const regions = Object.entries(ghanaHubs?.regions || {})
        .map(([name, info]) => ({ name, count: info?.count || 0 }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count)
      return (
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
            <p className="text-xs text-sub">Regional presence across Ghana</p>
          </div>
          {regions.length === 0 ? (
            <p className="text-xs text-sub py-4">No regional location data yet.</p>
          ) : (
            <div className="space-y-2">
              {regions.slice(0, 6).map((r) => (
                <div key={r.name} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg crm-subtle">
                  <span className="font-medium text-main">{r.name}</span>
                  <span className="badge badge-info num-tabular">{r.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'active_tickets') {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
              <p className="text-xs text-sub">Support SLA queue</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectPane?.('tickets')}
              className="px-2.5 py-1 text-xs"
            >
              Open Tickets
            </Button>
          </div>
          {activeTickets.length === 0 ? (
            <p className="text-xs text-sub py-4">No active tickets.</p>
          ) : (
            <div className="space-y-1.5">
              {activeTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onOpenRecord?.('tickets', t.id)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg crm-subtle crm-hover cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-main truncate">{t.title}</div>
                    <div className="text-[11px] text-sub truncate">
                      {t.account_name || t.record_code}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {t.status ? (
                      <span className={getStageBadgeClass(t.status_tone, t.status)}>{t.status}</span>
                    ) : null}
                    {t.priority ? <span className="badge badge-neutral">{t.priority}</span> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (preset === 'recent_records') {
      return (
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-main">{widget.title}</h2>
            <p className="text-xs text-sub">Latest updated records</p>
          </div>
          {recentRecords.length === 0 ? (
            <p className="text-xs text-sub py-4">No recent records yet.</p>
          ) : (
            <div className="space-y-1.5">
              {recentRecords.slice(0, 6).map((rec) => (
                <div
                  key={`${rec.object_key}-${rec.id}`}
                  onClick={() => onOpenRecord?.(rec.pane_id, rec.id)}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg crm-subtle crm-hover cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-main truncate">{rec.display_label}</div>
                    <div className="text-[11px] text-sub truncate">{rec.meta}</div>
                  </div>
                  <span className="badge badge-neutral text-[10px] shrink-0">
                    {OBJECT_LABELS[rec.object_key]?.label || rec.object_key}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    return <p className="text-xs text-sub">Unsupported widget preset: {preset}</p>
  }

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart?.(e, index)}
      onDragOver={(e) => onDragOver?.(e, index)}
      onDrop={(e) => onDrop?.(e, index)}
      onDragEnd={onDragEnd}
      data-widget-id={widget.id}
      data-widget-preset={widget.preset}
      className={`${spanClass} group relative transition-all ${
        isDragging ? 'opacity-50 scale-[0.99]' : ''
      } ${isDragOver ? 'ring-2 ring-blue-500/60 rounded-2xl' : ''}`}
    >
      <div className="flex items-center justify-between gap-1 px-2 pt-1 pb-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <span
          className="text-[10px] font-medium text-sub cursor-grab active:cursor-grabbing select-none"
          title="Drag to reorder widget"
        >
          :: {widget.title}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMoveWidget?.(index, index - 1)}
            aria-label={`Move ${widget.title} earlier`}
            data-tooltip="Move earlier"
            className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
          >
            <ArrowLeftIcon className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={index >= totalCount - 1}
            onClick={() => onMoveWidget?.(index, index + 1)}
            aria-label={`Move ${widget.title} later`}
            data-tooltip="Move later"
            className="btn-secondary p-1 disabled:opacity-40 inline-flex items-center justify-center"
          >
            <ArrowRightIcon className="w-3 h-3" />
          </button>
        </div>
      </div>
      {widget.preset === 'pipeline_funnel' ? (
        renderWidgetBody()
      ) : (
        <Card className="rounded-2xl p-4 h-full">{renderWidgetBody()}</Card>
      )}
    </div>
  )
}
