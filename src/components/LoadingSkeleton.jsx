import { Card } from './Card.jsx'

export function TableSkeleton({ rows = 5, className = '', label = 'Loading records' }) {
  return (
    <div
      className={`p-4 space-y-3 animate-pulse ${className}`.trim()}
      role="status"
      aria-label={label}
    >
      <div className="grid grid-cols-12 gap-3 pb-2 border-b crm-border">
        <div className="col-span-3 h-2.5 rounded crm-subtle" />
        <div className="col-span-3 h-2.5 rounded crm-subtle" />
        <div className="col-span-2 h-2.5 rounded crm-subtle" />
        <div className="col-span-2 h-2.5 rounded crm-subtle" />
        <div className="col-span-2 h-2.5 rounded crm-subtle" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="grid grid-cols-12 gap-3 items-center py-2">
          <div className="col-span-3 h-3.5 rounded crm-subtle" />
          <div className="col-span-3 h-3.5 rounded crm-subtle" />
          <div className="col-span-2 h-5 w-20 rounded-full crm-subtle" />
          <div className="col-span-2 h-3.5 rounded crm-subtle" />
          <div className="col-span-2 h-3.5 w-16 rounded crm-subtle justify-self-end" />
        </div>
      ))}
    </div>
  )
}

export function DrawerSkeleton({ rows = 6, className = '', label = 'Loading details' }) {
  return (
    <div
      className={`space-y-4 py-2 animate-pulse ${className}`.trim()}
      role="status"
      aria-label={label}
    >
      <div className="space-y-2 pb-3 border-b crm-border">
        <div className="h-3 w-24 rounded crm-subtle" />
        <div className="h-5 w-48 rounded crm-subtle" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="h-2.5 w-20 rounded crm-subtle" />
            <div
              className={`h-8 rounded-lg crm-subtle ${idx % 2 === 0 ? 'w-full' : 'w-5/6'}`}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export function CardListSkeleton({ count = 3, className = '', label = 'Loading items' }) {
  return (
    <div
      className={`space-y-2.5 animate-pulse ${className}`.trim()}
      role="status"
      aria-label={label}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="crm-subtle p-3 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3 w-24 rounded bg-[var(--bg-surface)] opacity-70" />
            <div className="h-2.5 w-12 rounded bg-[var(--bg-surface)] opacity-70" />
          </div>
          <div className="h-3.5 w-3/4 rounded bg-[var(--bg-surface)] opacity-70" />
          <div className="h-3 w-1/2 rounded bg-[var(--bg-surface)] opacity-50" />
        </div>
      ))}
    </div>
  )
}

export function ViewSkeleton({ className = '', label = 'Loading view' }) {
  return (
    <section
      className={`space-y-4 ${className}`.trim()}
      role="status"
      aria-label={label}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((slot) => (
          <Card key={slot} className="rounded-xl p-4 h-32 animate-pulse">
            <div className="h-3 w-24 rounded crm-subtle" />
            <div className="h-6 w-32 rounded crm-subtle mt-3" />
          </Card>
        ))}
      </div>
      <Card className="rounded-xl overflow-hidden">
        <TableSkeleton rows={4} label="" />
      </Card>
    </section>
  )
}
