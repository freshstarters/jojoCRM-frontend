import { useEffect, useMemo, useState } from 'react'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { fetchBusinessTypesCatalog } from '../../utils/api.js'
import { startSmoothViewTransition } from '../../utils/motion.js'
import { SpotlightBentoCard } from './MotionPrimitives.jsx'

export function BusinessPacksShowcase({ onSelectPack, compact = false }) {
  const [catalog, setCatalog] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedKey, setSelectedKey] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchBusinessTypesCatalog()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok || !Array.isArray(data?.business_types)) {
          setError(data?.error || 'Could not load the business-type catalog.')
          return
        }
        setCatalog(data)
        if (data.business_types.length > 0) {
          setSelectedKey((prev) => prev || data.business_types[0].key)
        }
        setError('')
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to load the 20 Ghana-ready business packs.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const businessTypes = useMemo(() => catalog?.business_types || [], [catalog])
  const coreObjects = useMemo(() => catalog?.core_objects || [], [catalog])
  const objectsByKey = useMemo(() => {
    const map = {}
    for (const obj of [...(catalog?.core_objects || []), ...(catalog?.catalog_objects || [])]) {
      map[obj.key] = obj
    }
    return map
  }, [catalog])

  const filteredTypes = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return businessTypes
    return businessTypes.filter((bt) => {
      const hay = `${bt.label} ${bt.description || ''} ${(bt.pack_object_keys || []).join(' ')}`.toLowerCase()
      return hay.includes(q)
    })
  }, [businessTypes, search])

  const activePack = useMemo(() => {
    if (!businessTypes.length) return null
    return (
      businessTypes.find((bt) => bt.key === selectedKey) ||
      filteredTypes[0] ||
      businessTypes[0]
    )
  }, [businessTypes, filteredTypes, selectedKey])

  if (loading) {
    return <CardListSkeleton count={3} label="Loading 20 Ghana-ready business packs" />
  }

  if (error) {
    return <FeedbackNotice tone="danger" message={error} />
  }

  if (!activePack) {
    return (
      <p className="text-xs text-sub">
        No business packs are available right now.
      </p>
    )
  }

  const packObjectKeys = activePack.pack_object_keys || activePack.pack_objects || []
  const resolvedPackObjects = packObjectKeys.map((item) => {
    if (typeof item === 'string') {
      return objectsByKey[item] || { key: item, label: item.replace(/_/g, ' ') }
    }
    return item
  })

  const visibleGridTypes = compact ? filteredTypes.slice(0, 12) : filteredTypes

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-info num-tabular">
              {businessTypes.length} Business Types
            </span>
            <span className="badge badge-neutral num-tabular max-w-full whitespace-normal text-left">
              5 Core + 12 Pack Tables (17 Day-One)
            </span>
          </div>
          <p className="text-xs text-sub">
            Pick your industry at signup to start with the exact tables your team needs—then turn on more packs or add custom tables anytime.
          </p>
        </div>

        <div className="w-full sm:w-64 shrink-0">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter 20 industries..."
            aria-label="Filter business types"
            className="crm-input w-full px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left selectable industry grid */}
        <div className="lg:col-span-7 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {visibleGridTypes.length === 0 ? (
            <Card variant="subtle" className="sm:col-span-2 p-4 text-xs text-sub">
              No business types matched &ldquo;{search}&rdquo;.
            </Card>
          ) : (
            visibleGridTypes.map((bt) => {
              const isSelected = bt.key === activePack.key
              return (
                <button
                  key={bt.key}
                  type="button"
                  onClick={() =>
                    startSmoothViewTransition(() => setSelectedKey(bt.key))
                  }
                  className={`min-w-0 w-full text-left rounded-xl border p-3 transition-all cursor-pointer ${
                    isSelected
                      ? 'crm-card border-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'crm-subtle hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-main truncate">
                      {bt.label}
                    </span>
                    {bt.contact_label && bt.contact_label !== 'Contact' ? (
                      <span className="badge badge-indigo shrink-0">
                        {bt.contact_label}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-sub mt-1 line-clamp-1">
                    {bt.description || '5 shared core tables + 12 starter pack tables'}
                  </div>
                </button>
              )
            })
          )}
          {compact && filteredTypes.length > visibleGridTypes.length ? (
            <div className="sm:col-span-2 text-[11px] text-sub pt-1">
              Showing {visibleGridTypes.length} of {filteredTypes.length} packs — search above to find any of the 20 industries.
            </div>
          ) : null}
        </div>

        {/* Right live pack breakdown card */}
        <SpotlightBentoCard className="lg:col-span-5 min-w-0 p-4 sm:p-5 space-y-4">
          <div className="space-y-1 border-b crm-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-sub">
                Selected Pack
              </span>
              <span className="badge badge-success num-tabular">17 Starter Tables</span>
            </div>
            <h3 className="text-base font-semibold text-main tracking-tight">
              {activePack.label}
            </h3>
            {activePack.description ? (
              <p className="text-xs text-sub leading-relaxed">
                {activePack.description}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-sub">
              5 Shared Core Objects
            </div>
            <div className="flex flex-wrap gap-1.5">
              {coreObjects.map((obj) => (
                <span key={obj.key} className="badge badge-neutral">
                  {obj.key === 'contact' && activePack.contact_label
                    ? `Contact (${activePack.contact_label})`
                    : obj.label}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-sub">
              12 Included Pack Objects
            </div>
            <div className="flex flex-wrap gap-1.5">
              {resolvedPackObjects.map((obj) => (
                <span key={obj.key} className="badge badge-info">
                  {obj.label}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t crm-border flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-sub">
              Zero placeholder screens — full CRUD, search, roles &amp; audit.
            </span>
            {onSelectPack ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => onSelectPack(activePack.key)}
                className="w-full sm:w-auto px-3.5 py-2 text-xs inline-flex items-center justify-center gap-1.5"
              >
                <span className="truncate">Start with {activePack.label}</span>
                <ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />
              </Button>
            ) : null}
          </div>
        </SpotlightBentoCard>
      </div>
    </div>
  )
}
