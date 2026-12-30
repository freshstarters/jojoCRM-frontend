import { useMemo } from 'react'
import { isFieldHidden } from '../../service/crmService.js'
import {
  formatDayHeading,
  getAgendaRange,
  toDateKeyInTimezone,
} from '../../utils/agendaRange.js'
import { formatDateTime } from '../../utils/formatters.js'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { ArrowLeftIcon, ArrowRightIcon } from '../Icons.jsx'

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

function formatShortDate(dateKey) {
  if (!dateKey) return ''
  try {
    const [y, m, d] = dateKey.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
    }).format(dt)
  } catch {
    return dateKey
  }
}

function bookingStatusBadge(status) {
  if (status === 'Checked In') return 'badge badge-success'
  if (status === 'Confirmed') return 'badge badge-info'
  if (status === 'Pending') return 'badge badge-warn'
  if (status === 'Cancelled') return 'badge badge-danger'
  return 'badge badge-neutral'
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
  const isBooking = objectKey === 'booking'
  const range = useMemo(
    () => getAgendaRange(referenceDate, mode, userTimezone),
    [referenceDate, mode, userTimezone],
  )

  const hideAssignee = isBooking || isFieldHidden(fieldRights, 'assignee')
  const hideContact = isFieldHidden(fieldRights, 'contact')
  const hideStatus = (objectKey === 'appointment' || isBooking) && isFieldHidden(fieldRights, 'status')
  const hideTitle = (objectKey === 'appointment' || isBooking) && isFieldHidden(fieldRights, 'title')
  const hideReason = objectKey === 'visit' && isFieldHidden(fieldRights, 'reason')
  const hideFollowUp = objectKey === 'visit' && isFieldHidden(fieldRights, 'follow_up')
  const hideDateTime =
    objectKey === 'appointment'
      ? isFieldHidden(fieldRights, 'scheduled_at')
      : isBooking
        ? isFieldHidden(fieldRights, 'start_date')
        : isFieldHidden(fieldRights, 'date')

  const sortedRecords = useMemo(() => {
    const field = objectKey === 'appointment' ? 'scheduled_at' : isBooking ? 'start_date' : 'date'
    return [...records].sort((a, b) => {
      const ta = a[field] ? new Date(a[field]).getTime() : Number.MAX_SAFE_INTEGER
      const tb = b[field] ? new Date(b[field]).getTime() : Number.MAX_SAFE_INTEGER
      return ta - tb
    })
  }, [records, objectKey, isBooking])

  const groupedDays = useMemo(() => {
    const map = new Map()
    if (isBooking) {
      const rangeStart = range.from
      const rangeEnd = range.to
      for (const rec of sortedRecords) {
        const start = rec.start_date
        if (!start) {
          if (!map.has('unscheduled')) map.set('unscheduled', [])
          map.get('unscheduled').push(rec)
          continue
        }
        const end = rec.end_date && rec.end_date >= start ? rec.end_date : start
        const effStart = start < rangeStart ? rangeStart : start
        const effEnd = end > rangeEnd ? rangeEnd : end
        if (effEnd < effStart) continue
        const [sy, sm, sd] = effStart.split('-').map(Number)
        const [ey, em, ed] = effEnd.split('-').map(Number)
        const cur = new Date(Date.UTC(sy, sm - 1, sd, 12, 0, 0))
        const last = new Date(Date.UTC(ey, em - 1, ed, 12, 0, 0))
        while (cur <= last) {
          const dayKey = cur.toISOString().slice(0, 10)
          if (!map.has(dayKey)) map.set(dayKey, [])
          map.get(dayKey).push(rec)
          cur.setUTCDate(cur.getUTCDate() + 1)
        }
      }
      return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
    }

    const field = objectKey === 'appointment' ? 'scheduled_at' : 'date'
    for (const rec of sortedRecords) {
      const key = toDateKeyInTimezone(rec[field], userTimezone)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(rec)
    }
    return Array.from(map.entries())
  }, [sortedRecords, objectKey, isBooking, range.from, range.to, userTimezone])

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
            className="px-2.5 py-1 text-xs inline-flex items-center gap-1"
            onClick={() => onNavigate?.('prev')}
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span>Prev</span>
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
            className="px-2.5 py-1 text-xs inline-flex items-center gap-1"
            onClick={() => onNavigate?.('next')}
          >
            <span>Next</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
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
        <Card className="p-4"><CardListSkeleton count={4} label="Loading agenda" /></Card>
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
                  {formatDayHeading(dayKey, isBooking ? 'UTC' : userTimezone)}
                </h3>
                <span className="badge badge-neutral num-tabular">
                  {items.length}
                </span>
              </div>
              <div className="divide-y crm-border">
                {items.map((item) => {
                  const dtValue =
                    objectKey === 'appointment' ? item.scheduled_at : item.date
                  const timeStr = isBooking
                    ? ''
                    : !hideDateTime
                      ? formatTimeOnly(dtValue, userTimezone)
                      : ''
                  const spanStr =
                    isBooking && !hideDateTime && item.start_date
                      ? item.end_date && item.end_date > item.start_date
                        ? `${formatShortDate(item.start_date)} - ${formatShortDate(item.end_date)}`
                        : formatShortDate(item.start_date)
                      : ''
                  const primaryTitle = isBooking
                    ? !hideTitle
                      ? item.title || item.display_label || 'Booking'
                      : item.record_code || 'Booking'
                    : objectKey === 'appointment'
                      ? !hideTitle
                        ? item.title || item.display_label || 'Appointment'
                        : item.record_code || 'Appointment'
                      : !hideReason
                        ? item.reason || item.display_label || 'Visit'
                        : item.record_code || 'Visit'

                  return (
                    <button
                      key={`${dayKey}-${item.id}`}
                      type="button"
                      onClick={() => onInspect?.(item.id)}
                      className="w-full text-left py-2.5 px-2 rounded-lg crm-hover transition flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {!hideDateTime ? (
                          <span className="text-xs font-semibold text-main num-tabular shrink-0 min-w-14">
                            {isBooking ? spanStr || '—' : timeStr || '—'}
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-main truncate">
                            {primaryTitle}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-sub">
                            {isBooking && item.resource_name ? (
                              <span>{item.resource_name}</span>
                            ) : null}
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
                          <span className={isBooking ? bookingStatusBadge(item.status) : 'badge badge-info'}>
                            {item.status}
                          </span>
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
