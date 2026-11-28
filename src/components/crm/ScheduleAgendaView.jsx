import { useMemo } from 'react'
import { isFieldHidden } from '../../service/crmService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'

function toDateKeyInTimezone(isoString, timeZone) {
  if (!isoString) return 'unscheduled'
  try {
    const dt = new Date(isoString)
    if (Number.isNaN(dt.getTime())) return 'unscheduled'
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'Africa/Accra',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dt)
    const y = parts.find((p) => p.type === 'year')?.value
    const m = parts.find((p) => p.type === 'month')?.value
    const d = parts.find((p) => p.type === 'day')?.value
    return y && m && d ? `${y}-${m}-${d}` : 'unscheduled'
  } catch {
    return 'unscheduled'
  }
}

function formatDayHeading(dateKey, timeZone) {
  if (!dateKey || dateKey === 'unscheduled') return 'Unscheduled'
  try {
    const [y, m, d] = dateKey.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || 'Africa/Accra',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dt)
  } catch {
    return dateKey
  }
}

function formatTimeOnly(isoString, timeZone) {
  if (!isoString) return ''
  try {
    const dt = new Date(isoString)
    if (Number.isNaN(dt.getTime())) return ''
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || 'Africa/Accra',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt)
  } catch {
    return formatDateTime(isoString, timeZone)
  }
}

export function getAgendaRange(referenceDate, mode, timeZone) {
  const base = referenceDate instanceof Date ? new Date(referenceDate) : new Date()
  const dayKey = toDateKeyInTimezone(base.toISOString(), timeZone)
  const [y, m, d] = dayKey.split('-').map(Number)
  const anchor = new Date(Date.UTC(y, m - 1, d, 0, 0, 0))

  if (mode === 'week') {
    const dow = anchor.getUTCDay()
    const diffToMonday = dow === 0 ? -6 : 1 - dow
    const start = new Date(anchor)
    start.setUTCDate(anchor.getUTCDate() + diffToMonday)
    const end = new Date(start)
    end.setUTCDate(start.getUTCDate() + 6)
    return {
      from: start.toISOString().slice(0, 10),
      to: end.toISOString().slice(0, 10),
      label: `${formatDayHeading(start.toISOString().slice(0, 10), 'UTC')} - ${formatDayHeading(
        end.toISOString().slice(0, 10),
        'UTC',
      )}`,
    }
  }

  return {
    from: dayKey,
    to: dayKey,
    label: formatDayHeading(dayKey, timeZone),
  }
}

export function ScheduleAgendaView({
  records = [],
  loading = false,
  userTimezone = 'Africa/Accra',
  mode = 'day',
  referenceDate,
  onNavigate,
  objectKey = 'appointment',
  fieldRights = {},
  contactLabel = 'Contact',
  onInspect,
}) {
  const range = useMemo(
    () => getAgendaRange(referenceDate, mode, userTimezone),
    [referenceDate, mode, userTimezone],
  )

  const hideAssignee = isFieldHidden(fieldRights, 'assignee')
  const hideContact = isFieldHidden(fieldRights, 'contact')
  const hideStatus = objectKey === 'appointment' && isFieldHidden(fieldRights, 'status')
  const hideTitle = objectKey === 'appointment' && isFieldHidden(fieldRights, 'title')
  const hideReason = objectKey === 'visit' && isFieldHidden(fieldRights, 'reason')
  const hideFollowUp = objectKey === 'visit' && isFieldHidden(fieldRights, 'follow_up')
  const hideDateTime =
    objectKey === 'appointment'
      ? isFieldHidden(fieldRights, 'scheduled_at')
      : isFieldHidden(fieldRights, 'date')

  const sortedRecords = useMemo(() => {
    const field = objectKey === 'appointment' ? 'scheduled_at' : 'date'
    return [...records].sort((a, b) => {
      const ta = a[field] ? new Date(a[field]).getTime() : Number.MAX_SAFE_INTEGER
      const tb = b[field] ? new Date(b[field]).getTime() : Number.MAX_SAFE_INTEGER
      return ta - tb
    })
  }, [records, objectKey])

  const groupedDays = useMemo(() => {
    const field = objectKey === 'appointment' ? 'scheduled_at' : 'date'
    const map = new Map()
    for (const rec of sortedRecords) {
      const key = toDateKeyInTimezone(rec[field], userTimezone)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(rec)
    }
    return Array.from(map.entries())
  }, [sortedRecords, objectKey, userTimezone])

  const assigneeBusyCounts = useMemo(() => {
    if (hideAssignee) return []
    const counts = new Map()
    for (const rec of sortedRecords) {
      const label =
        rec.assignee?.display_name || rec.assignee?.email || 'Unassigned'
      counts.set(label, (counts.get(label) || 0) + 1)
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }))
  }, [sortedRecords, hideAssignee])

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            className="px-2.5 py-1 text-xs"
            onClick={() => onNavigate?.('prev')}
          >
            Prev
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="px-2.5 py-1 text-xs"
            onClick={() => onNavigate?.('today')}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="px-2.5 py-1 text-xs"
            onClick={() => onNavigate?.('next')}
          >
            Next
          </Button>
        </div>

        <div className="text-xs font-semibold text-main">{range.label}</div>

        <div className="text-[11px] text-sub num-tabular">
          {sortedRecords.length} {sortedRecords.length === 1 ? 'item' : 'items'} · {userTimezone}
        </div>
      </Card>

      {!hideAssignee && assigneeBusyCounts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-sub">
            Assignee load:
          </span>
          {assigneeBusyCounts.map((entry) => (
            <span key={entry.name} className="badge badge-neutral num-tabular">
              {entry.name}: {entry.count}
            </span>
          ))}
        </div>
      ) : null}

      {loading ? (
        <Card className="p-6 text-xs text-sub">Loading agenda...</Card>
      ) : groupedDays.length === 0 ? (
        <Card className="p-6">
          <p className="text-xs text-sub crm-subtle inline-block px-2.5 py-1.5 rounded-lg">
            No scheduled items for this period.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedDays.map(([dayKey, items]) => (
            <Card key={dayKey} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b crm-border pb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-main">
                  {formatDayHeading(dayKey, userTimezone)}
                </h3>
                <span className="badge badge-neutral num-tabular">
                  {items.length}
                </span>
              </div>
              <div className="divide-y crm-border">
                {items.map((item) => {
                  const dtValue =
                    objectKey === 'appointment' ? item.scheduled_at : item.date
                  const timeStr = !hideDateTime ? formatTimeOnly(dtValue, userTimezone) : ''
                  const primaryTitle =
                    objectKey === 'appointment'
                      ? !hideTitle
                        ? item.title || item.display_label || 'Appointment'
                        : item.record_code || 'Appointment'
                      : !hideReason
                        ? item.reason || item.display_label || 'Visit'
                        : item.record_code || 'Visit'

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onInspect?.(item.id)}
                      className="w-full text-left py-2.5 px-2 rounded-lg crm-hover transition flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {!hideDateTime ? (
                          <span className="text-xs font-semibold text-main num-tabular w-14 shrink-0">
                            {timeStr || '—'}
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-main truncate">
                            {primaryTitle}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-sub">
                            {!hideContact && item.contact?.name ? (
                              <span>
                                {contactLabel}: {item.contact.name}
                              </span>
                            ) : null}
                            {!hideAssignee ? (
                              <span>
                                {item.assignee?.display_name ||
                                  item.assignee?.email ||
                                  'Unassigned'}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!hideStatus && item.status ? (
                          <span className="badge badge-info">{item.status}</span>
                        ) : null}
                        {!hideFollowUp && item.follow_up ? (
                          <span className="badge badge-warn">Follow-up</span>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
