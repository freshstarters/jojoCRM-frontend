export function toDateKeyInTimezone(isoString, timeZone) {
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

export function formatDayHeading(dateKey, timeZone) {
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
