import { useEffect, useRef, useState } from 'react'
import { Button } from '../Button.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { JojoIcon } from '../ai/JojoIcon.jsx'
import { prefersReducedMotion } from '../../utils/motion.js'

const HERO_PACK_SCENES = {
  retail_trading: {
    key: 'retail_trading',
    shortLabel: 'Retail & Trading',
    workspaceName: 'Kora Industrial Ltd',
    contactLabel: 'Contact',
    primaryMetricLabel: 'Monthly Collected (GHS)',
    primaryMetricValue: 184500,
    secondaryLabel: 'Accra Warehouse Stock',
    secondaryValue: '142 SKUs tracked',
    activeTables: ['Deals', 'Invoices', 'Inventory', 'Suppliers', 'Shipments'],
    bars: [58, 74, 66, 89, 82, 95],
    pipelineDeals: [
      { title: 'Tema Solar Supply', amount: 'GHS 96,000', stage: 'Proposal', tone: 'badge-violet' },
      { title: 'Osu Retail Restock', amount: 'GHS 42,000', stage: 'Qualified', tone: 'badge-indigo' },
    ],
    jojoCard: {
      prompt: 'Issue INV-1042 & deduct 12 units from Accra Main?',
      confirmLabel: 'Confirm & Audit',
      doneLabel: 'Issued · Stock -12 logged',
    },
  },
  healthcare_wellness: {
    key: 'healthcare_wellness',
    shortLabel: 'Healthcare Clinic',
    workspaceName: 'Airport Ridge Health',
    contactLabel: 'Patient',
    primaryMetricLabel: 'Monthly Clinic Billing',
    primaryMetricValue: 126400,
    secondaryLabel: 'Follow-Up Visits Due',
    secondaryValue: '14 patients today',
    activeTables: ['Patients', 'Appointments', 'Visits', 'Invoices', 'Subscriptions'],
    bars: [64, 70, 81, 77, 90, 94],
    pipelineDeals: [
      { title: 'Maternal Care Plan', amount: 'GHS 3,600', stage: 'Active Plan', tone: 'badge-success' },
      { title: 'Corporate Wellness Pack', amount: 'GHS 28,500', stage: 'Scheduled', tone: 'badge-info' },
    ],
    jojoCard: {
      prompt: 'Send Arkesel SMS appointment reminders to 14 Patients?',
      confirmLabel: 'Confirm SMS Batch',
      doneLabel: '14 consented SMS queued',
    },
  },
  transport_logistics_storage: {
    key: 'transport_logistics_storage',
    shortLabel: 'Logistics & Fleet',
    workspaceName: 'Volta Haulage Co.',
    contactLabel: 'Contact',
    primaryMetricLabel: 'Active Freight Contracts',
    primaryMetricValue: 312800,
    secondaryLabel: 'Fleet & Shipments',
    secondaryValue: '28 vehicles active',
    activeTables: ['Vehicles', 'Shipments', 'Contracts', 'Jobs', 'Assets'],
    bars: [49, 68, 76, 84, 92, 88],
    pipelineDeals: [
      { title: 'Takoradi Port Corridor', amount: 'GHS 118,000', stage: 'In Transit', tone: 'badge-teal' },
      { title: 'Kumasi Cold-Chain Run', amount: 'GHS 54,000', stage: 'Dispatched', tone: 'badge-info' },
    ],
    jojoCard: {
      prompt: 'Create Draft Invoice from completed shipment SHP-409?',
      confirmLabel: 'Confirm Draft Invoice',
      doneLabel: 'Draft INV-2088 created',
    },
  },
  financial_services: {
    key: 'financial_services',
    shortLabel: 'Financial Services',
    workspaceName: 'Adabraka Advisory Group',
    contactLabel: 'Contact',
    primaryMetricLabel: 'Renewed Premium Volume',
    primaryMetricValue: 268900,
    secondaryLabel: 'Policies & Renewals',
    secondaryValue: '6 due in 14 days',
    activeTables: ['Policies', 'Contracts', 'Subscriptions', 'Tickets', 'Deals'],
    bars: [62, 69, 73, 85, 91, 97],
    pipelineDeals: [
      { title: 'Fleet Comprehensive Policy', amount: 'GHS 48,200', stage: 'Renewal Due', tone: 'badge-warn' },
      { title: 'Group Health Cover', amount: 'GHS 84,000', stage: 'Underwriting', tone: 'badge-indigo' },
    ],
    jojoCard: {
      prompt: 'Generate successor renewal Policy for POL-8821?',
      confirmLabel: 'Confirm Renewal',
      doneLabel: 'Renewal Policy PDF ready',
    },
  },
  education: {
    key: 'education',
    shortLabel: 'Education & Training',
    workspaceName: 'Legon Skills Institute',
    contactLabel: 'Student or Guardian',
    primaryMetricLabel: 'Term Tuition Collected',
    primaryMetricValue: 149200,
    secondaryLabel: 'Active Enrollments',
    secondaryValue: '320 students enrolled',
    activeTables: ['Programs', 'Enrollments', 'Invoices', 'Memberships', 'Tickets'],
    bars: [54, 72, 86, 80, 88, 93],
    pipelineDeals: [
      { title: 'Cohort 14 Admissions', amount: 'GHS 62,000', stage: 'Enrolling', tone: 'badge-info' },
      { title: 'Executive Short Course', amount: 'GHS 38,400', stage: 'Confirmed', tone: 'badge-success' },
    ],
    jojoCard: {
      prompt: 'Enroll 18 leads into Cohort 14 Program & draft invoices?',
      confirmLabel: 'Confirm Enrollment',
      doneLabel: '18 Enrollments logged',
    },
  },
}

const DEFAULT_ROTATION = { x: 11, y: -13 }

export function HeroSpatial3DStage({
  activePackKey = 'retail_trading',
  onSelectPack,
  onTrySignup,
}) {
  const scene = HERO_PACK_SCENES[activePackKey] || HERO_PACK_SCENES.retail_trading
  const stageRef = useRef(null)
  const dragStateRef = useRef({ active: false, startX: 0, startY: 0, baseX: DEFAULT_ROTATION.x, baseY: DEFAULT_ROTATION.y })

  const [rotation, setRotation] = useState(DEFAULT_ROTATION)
  const [isDragging, setIsDragging] = useState(false)
  const [isHovering, setIsHovering] = useState(false)
  const [jojoDoneMap, setJojoDoneMap] = useState({})
  const [isDesktop3D, setIsDesktop3D] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  )

  const isJojoDone = Boolean(jojoDoneMap[scene.key])
  const reduced = prefersReducedMotion()
  const enable3D = !reduced && isDesktop3D

  useEffect(() => {
    function handleResize() {
      setIsDesktop3D(window.innerWidth >= 640)
    }
    window.addEventListener('resize', handleResize, { passive: true })
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    function handleWindowPointerUp() {
      if (dragStateRef.current.active) {
        dragStateRef.current.active = false
        setIsDragging(false)
      }
    }
    window.addEventListener('pointerup', handleWindowPointerUp)
    return () => window.removeEventListener('pointerup', handleWindowPointerUp)
  }, [])

  function handlePointerDown(event) {
    if (!enable3D) return
    if (event.target.closest('button, a, input')) return
    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      baseX: rotation.x,
      baseY: rotation.y,
    }
    setIsDragging(true)
  }

  function handlePointerMove(event) {
    if (!enable3D) return
    const node = stageRef.current
    if (!node) return

    if (dragStateRef.current.active) {
      const dx = event.clientX - dragStateRef.current.startX
      const dy = event.clientY - dragStateRef.current.startY
      const nextY = Math.max(-28, Math.min(28, dragStateRef.current.baseY + dx * 0.16))
      const nextX = Math.max(-20, Math.min(24, dragStateRef.current.baseX - dy * 0.14))
      setRotation({ x: nextX, y: nextY })
      return
    }

    const rect = node.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    const nextY = -13 + (px - 0.5) * 20
    const nextX = 11 + (0.5 - py) * 16
    setRotation({ x: nextX, y: nextY })
  }

  function handlePointerLeave() {
    setIsHovering(false)
    if (!dragStateRef.current.active) {
      setRotation(DEFAULT_ROTATION)
    }
  }

  function handleConfirmJojo() {
    setJojoDoneMap((prev) => ({ ...prev, [scene.key]: true }))
  }

  const displayedTotal = scene.primaryMetricValue + (isJojoDone ? 12000 : 0)

  return (
    <div className="space-y-3">
      {/* Interactive 3D Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerEnter={() => setIsHovering(true)}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={() => {
          dragStateRef.current.active = false
          setIsDragging(false)
        }}
        className={`mkt-3d-scene relative pt-2 pb-4 sm:pt-10 sm:pb-8 sm:px-6 select-none ${
          enable3D ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        <div
          className={`mkt-3d-rig ${isDragging ? 'is-dragging' : ''}`.trim()}
          style={
            !enable3D
              ? undefined
              : {
                  transform: `rotateX(${rotation.x.toFixed(2)}deg) rotateY(${rotation.y.toFixed(2)}deg)`,
                }
          }
        >
          {/* Layer -2: Recessed 3D architectural grid plane */}
          <div className="mkt-3d-grid-plane" aria-hidden="true" />
          {/* Layer -1: Ambient depth shadow */}
          <div className="mkt-3d-shadow-plane" aria-hidden="true" />

          {/* Floating Layer +34px: Top-Left Pack Identity Chip */}
          <div className="mkt-3d-layer-mid mkt-float-slow hidden sm:flex items-center gap-2 absolute -top-9 -left-2 z-20 rounded-xl border crm-border bg-[var(--bg-modal)] px-3 py-1.5 text-[11px]">
            <span className="w-2 h-2 rounded-full bg-[var(--brand-primary)] shrink-0" />
            <span className="font-semibold text-main">{scene.shortLabel}</span>
            <span className="badge badge-indigo">
              Contact label: {scene.contactLabel}
            </span>
          </div>

          {/* Floating Layer +56px: Top-Right Live GHS Revenue & Sparkline Card */}
          <div className="mkt-3d-layer-high mkt-float-delayed hidden sm:block absolute -top-7 -right-3 z-30 w-52 rounded-xl border crm-border bg-[var(--bg-modal)] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-sub">
              <span>Paystack · GHS</span>
              <span className="badge badge-success">Live</span>
            </div>
            <div className="text-sm font-bold text-main num-tabular">
              GHS{' '}
              {displayedTotal.toLocaleString('en-GH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <svg
              viewBox="0 0 160 32"
              className="w-full h-7 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="mktSparkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 2 26 L 28 22 L 56 24 L 84 13 L 116 15 L 144 6 L 158 4 L 158 30 L 2 30 Z"
                fill="url(#mktSparkFill)"
              />
              <path
                d="M 2 26 L 28 22 L 56 24 L 84 13 L 116 15 L 144 6 L 158 4"
                fill="none"
                stroke="var(--brand-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="158" cy="4" r="3.2" fill="var(--brand-primary)" />
            </svg>
          </div>

          {/* Layer 0: Core Frosted 3D Workspace Chassis */}
          <div className="mkt-3d-base crm-card p-4 sm:p-5 space-y-4">
            {/* Simulated macOS/Workspace Top Chrome */}
            <div className="flex items-center justify-between gap-2 border-b crm-border pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full btn-primary flex items-center justify-center font-bold text-xs shrink-0">
                  {scene.workspaceName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-main truncate">
                    {scene.workspaceName}
                  </div>
                  <div className="text-[10px] text-sub truncate">
                    17 active tables · {scene.secondaryValue}
                  </div>
                </div>
              </div>
              <span className="badge badge-info shrink-0">Accra GMT</span>
            </div>

            {/* Active pack table pills */}
            <div className="flex flex-wrap gap-1.5">
              {scene.activeTables.map((tbl) => (
                <span key={tbl} className="badge badge-neutral">
                  {tbl}
                </span>
              ))}
            </div>

            {/* Mini interactive bar chart + record cards */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 rounded-xl border crm-border bg-[var(--bg-subtle)] p-3 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-sub">
                  {scene.primaryMetricLabel}
                </div>
                <div className="text-sm font-bold text-main num-tabular">
                  GHS{' '}
                  {displayedTotal.toLocaleString('en-GH', {
                    maximumFractionDigits: 0,
                  })}
                </div>
                <div className="flex items-end gap-1.5 h-16 pt-1">
                  {scene.bars.map((pct, i) => (
                    <div
                      key={`${scene.key}-bar-${i}`}
                      className="flex-1 rounded-t-md transition-all duration-500"
                      style={{
                        height: `${pct}%`,
                        backgroundColor:
                          i === scene.bars.length - 1
                            ? 'var(--brand-primary)'
                            : 'var(--brand-soft)',
                        border:
                          i === scene.bars.length - 1
                            ? 'none'
                            : '1px solid var(--border-color)',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="sm:col-span-7 space-y-2">
                {scene.pipelineDeals.map((deal) => (
                  <div
                    key={deal.title}
                    className="rounded-xl border crm-border bg-[var(--bg-subtle)] px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-main truncate">
                        {deal.title}
                      </div>
                      <div className="text-[11px] font-medium text-sub num-tabular">
                        {deal.amount}
                      </div>
                    </div>
                    <span className={`badge ${deal.tone} shrink-0`}>
                      {deal.stage}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom bar inside chassis */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t crm-border text-[11px] text-sub">
              <span>Role-scoped · Audited · Exportable</span>
              {onTrySignup ? (
                <button
                  type="button"
                  onClick={() => onTrySignup(scene.key)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--brand-text)] hover:underline cursor-pointer"
                >
                  <span>Use this pack</span>
                  <ArrowRightIcon className="w-3 h-3" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Floating Layer +56px: Bottom-Left Interactive Jojo AI Confirmation Card */}
          <div className="mkt-3d-layer-high mt-3 sm:mt-0 sm:absolute sm:-bottom-8 sm:-left-3 z-30 sm:w-64 rounded-xl border crm-border bg-[var(--bg-modal)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <JojoIcon className="w-4 h-4 text-[var(--brand-text)]" />
                <span className="text-[11px] font-semibold text-main">
                  Jojo AI · Confirm Action
                </span>
              </div>
              <span className="badge badge-violet">Safe</span>
            </div>
            <p className="text-[11px] text-body leading-snug">
              {scene.jojoCard.prompt}
            </p>
            <div className="flex items-center justify-between gap-2">
              {isJojoDone ? (
                <span className="badge badge-success w-full justify-center py-1">
                  {scene.jojoCard.doneLabel}
                </span>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleConfirmJojo}
                  className="w-full py-1 text-[11px]"
                >
                  {scene.jojoCard.confirmLabel}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3D Interactive Controls & Pack Switcher Bar */}
      <div className="pt-2 sm:pt-10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.values(HERO_PACK_SCENES).map((pack) => {
            const active = pack.key === scene.key
            return (
              <button
                key={pack.key}
                type="button"
                onClick={() => onSelectPack?.(pack.key)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'btn-primary border-transparent'
                    : 'crm-subtle text-body hover:text-main hover:bg-[var(--bg-hover)]'
                }`}
              >
                {pack.shortLabel}
              </button>
            )
          })}
        </div>

        <div className="hidden sm:flex items-center gap-2 text-sub">
          <span>
            {isDragging
              ? 'Orbiting 3D workspace...'
              : isHovering
                ? 'Drag to orbit 3D angle'
                : 'Interactive 3D · Hover or drag'}
          </span>
          <button
            type="button"
            onClick={() => setRotation(DEFAULT_ROTATION)}
            className="text-[11px] text-main underline underline-offset-2 hover:opacity-80 cursor-pointer"
          >
            Reset 3D
          </button>
        </div>
      </div>
    </div>
  )
}
