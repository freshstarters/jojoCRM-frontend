import { useState } from 'react'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { ArrowLeftIcon, ArrowRightIcon } from '../Icons.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { JojoIcon } from '../ai/JojoIcon.jsx'
import { startSmoothViewTransition } from '../../utils/motion.js'
import { ScrollUnfold3D, Tilt3DStage } from './MotionPrimitives.jsx'

const TOUR_TABS = [
  { id: 'dashboard', label: 'Dashboard & KPIs' },
  { id: 'deals', label: 'Deals Kanban' },
  { id: 'invoicing', label: 'GHS Invoicing & Stock' },
  { id: 'automations', label: 'Campaigns & Automations' },
  { id: 'jojo', label: 'Jojo AI Assistant' },
]

const DASHBOARD_PERIODS = {
  month: {
    label: 'This Month',
    revenue: 'GHS 184,500.00',
    pipeline: 'GHS 412,000.00',
    winRate: '34.8%',
    curvePath: 'M 4 64 C 42 56, 70 48, 108 38 C 148 28, 184 36, 224 18 C 258 8, 286 12, 316 6',
    bars: [
      { label: 'New', pct: 86, count: 24 },
      { label: 'Qualified', pct: 64, count: 16 },
      { label: 'Proposal', pct: 44, count: 9 },
      { label: 'Won', pct: 32, count: 6 },
    ],
  },
  quarter: {
    label: 'Quarter',
    revenue: 'GHS 548,200.00',
    pipeline: 'GHS 1,190,000.00',
    winRate: '38.2%',
    curvePath: 'M 4 60 C 46 46, 86 50, 128 32 C 168 18, 210 24, 252 14 C 280 9, 298 6, 316 4',
    bars: [
      { label: 'New', pct: 92, count: 68 },
      { label: 'Qualified', pct: 71, count: 47 },
      { label: 'Proposal', pct: 52, count: 29 },
      { label: 'Won', pct: 38, count: 21 },
    ],
  },
  ytd: {
    label: 'YTD',
    revenue: 'GHS 1,924,600.00',
    pipeline: 'GHS 2,840,000.00',
    winRate: '41.5%',
    curvePath: 'M 4 68 C 44 62, 82 42, 124 34 C 166 26, 204 16, 248 12 C 280 8, 300 4, 316 3',
    bars: [
      { label: 'New', pct: 96, count: 214 },
      { label: 'Qualified', pct: 78, count: 152 },
      { label: 'Proposal', pct: 59, count: 94 },
      { label: 'Won', pct: 42, count: 68 },
    ],
  },
}

const INITIAL_TODOS = [
  { id: 't1', label: 'Confirm Tema solar inverter delivery window', done: false },
  { id: 't2', label: 'Send commercial PDF for INV-1042', done: true },
  { id: 't3', label: 'Review Volta Haulage fleet renewal quote', done: false },
]

const INITIAL_KANBAN_DEALS = [
  { id: 'd1', title: 'Solar Inverter Supply — Tema', account: 'Kora Industrial Ltd', amount: 96000, stage: 'Qualified' },
  { id: 'd2', title: 'Annual Fleet Servicing', account: 'Volta Haulage Co.', amount: 64500, stage: 'Proposal' },
  { id: 'd3', title: 'Accra Warehouse Restock', account: 'Osu Retail Mart', amount: 42000, stage: 'New' },
  { id: 'd4', title: 'Clinic Cold-Chain Maintenance', account: 'Airport Ridge Health', amount: 78000, stage: 'Won' },
]

const KANBAN_STAGES = [
  { name: 'New', badge: 'badge-info' },
  { name: 'Qualified', badge: 'badge-indigo' },
  { name: 'Proposal', badge: 'badge-violet' },
  { name: 'Won', badge: 'badge-success' },
]

const JOJO_PROMPTS = [
  {
    id: 'summary',
    chip: 'Summarize Kora Industrial account',
    response:
      'Kora Industrial Ltd (Accra) holds 2 open deals totaling GHS 160,500.00, 1 issued invoice (INV-1042) with GHS 24,000.00 due in 5 days, and 3 completed site visits this quarter.',
    actionTitle: 'Create follow-up call task',
    actionDetail: 'Assign to Emmanuel for tomorrow at 10:00 GMT to confirm Tema delivery.',
  },
  {
    id: 'draft',
    chip: 'Draft follow-up email for INV-1042',
    response:
      'Subject: Friendly reminder — Invoice INV-1042 (GHS 24,000.00)\n\nHello Efua, sharing a quick reminder ahead of the due date for INV-1042. Reply if you need the PDF receipt or warehouse dispatch sheet.',
    actionTitle: 'Send via connected Gmail/Outlook',
    actionDetail: 'Logs email Activity on Contact Efua Mensah and Account Kora Industrial Ltd.',
  },
  {
    id: 'win',
    chip: 'Estimate win probability & next step',
    response:
      'Solar Inverter Supply — Tema sits in Proposal stage with 4 logged calls and a signed site survey. Estimated win probability: 74%.',
    actionTitle: 'Log negotiation checklist note',
    actionDetail: 'Links Accra Main Warehouse allocation and schedules 48-hour owner reminder.',
  },
]

function formatCompactGhs(amount) {
  return `GHS ${Number(amount).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function SidebarModuleIcon({ id }) {
  switch (id) {
    case 'dashboard':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      )
    case 'deals':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="4" width="5" height="16" rx="1.2" />
          <rect x="10" y="4" width="5" height="11" rx="1.2" />
          <rect x="17" y="4" width="4" height="14" rx="1.2" />
        </svg>
      )
    case 'invoicing':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M6 2h9l5 5v15H6z" />
          <path d="M14 2v6h6" />
          <line x1="9" y1="13" x2="15" y2="13" />
          <line x1="9" y1="17" x2="13" y2="17" />
        </svg>
      )
    case 'automations':
      return (
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M8.5 6h7M6 8.5v4a3 3 0 0 0 3 3h6.5" />
        </svg>
      )
    default:
      return <JojoIcon className="w-4 h-4" />
  }
}

export function InteractiveProductTour({ onNavigate }) {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [dashboardPeriod, setDashboardPeriod] = useState('month')
  const [todos, setTodos] = useState(INITIAL_TODOS)
  const [newTodoText, setNewTodoText] = useState('')

  const [deals, setDeals] = useState(INITIAL_KANBAN_DEALS)
  const [kanbanAudit, setKanbanAudit] = useState('Click any stage arrow to test live GHS pipeline updates.')

  const [invoiceStatus, setInvoiceStatus] = useState('Draft')
  const [invoicePaidGhs, setInvoicePaidGhs] = useState(0)
  const [accraStock, setAccraStock] = useState(48)
  const [kumasiStock, setKumasiStock] = useState(31)
  const [stockLog, setStockLog] = useState('Draft invoice — warehouse stock unchanged until issued.')

  const [automationBranch, setAutomationBranch] = useState('high_value')
  const [smsDraft, setSmsDraft] = useState(
    'Hello Efua, your Tema inverter order INV-1042 is scheduled for tomorrow at 10:00 AM. Reply STOP to opt out.',
  )

  const [selectedPromptId, setSelectedPromptId] = useState('summary')
  const [customQuestion, setCustomQuestion] = useState('')
  const [customReply, setCustomReply] = useState('')
  const [auditEntries, setAuditEntries] = useState([
    'Audit: Deal "Solar Inverter Supply" moved to Qualified by Emmanuel',
  ])

  function handleTabChange(nextTab) {
    startSmoothViewTransition(() => {
      setActiveTab(nextTab)
    })
  }

  function handleAddTodo(event) {
    event.preventDefault()
    const clean = newTodoText.trim()
    if (!clean) return
    setTodos((prev) => [{ id: `t-${Date.now()}`, label: clean, done: false }, ...prev])
    setNewTodoText('')
  }

  function moveDeal(dealId, direction) {
    setDeals((prev) =>
      prev.map((deal) => {
        if (deal.id !== dealId) return deal
        const idx = KANBAN_STAGES.findIndex((s) => s.name === deal.stage)
        const nextIdx = Math.max(0, Math.min(KANBAN_STAGES.length - 1, idx + direction))
        const nextStage = KANBAN_STAGES[nextIdx].name
        if (nextStage !== deal.stage) {
          setKanbanAudit(`Audit logged: "${deal.title}" moved ${deal.stage} -> ${nextStage}.`)
        }
        return { ...deal, stage: nextStage }
      }),
    )
  }

  function addSampleDeal() {
    const num = deals.length + 1
    const nextDeal = {
      id: `d-${Date.now()}`,
      title: `Kumasi Distribution Deal #${num}`,
      account: 'Ashanti Supply Hub',
      amount: 35000 + num * 4500,
      stage: 'New',
    }
    setDeals((prev) => [nextDeal, ...prev])
    setKanbanAudit(`Audit logged: Created "${nextDeal.title}" (${formatCompactGhs(nextDeal.amount)}) in New.`)
  }

  const invoiceTotal = 72000
  const invoiceRemaining = Math.max(0, invoiceTotal - invoicePaidGhs)

  function handleIssueInvoice() {
    if (invoiceStatus !== 'Draft') return
    setInvoiceStatus('Issued')
    setAccraStock((q) => q - 12)
    setStockLog('Issued INV-1042: Accra Main Warehouse deducted 12 units (audited).')
  }

  function handleRecordPayment() {
    if (invoiceStatus === 'Draft' || invoiceStatus === 'Void' || invoiceRemaining <= 0) return
    const nextPaid = Math.min(invoiceTotal, invoicePaidGhs + 24000)
    setInvoicePaidGhs(nextPaid)
    const nextStatus = nextPaid >= invoiceTotal ? 'Paid' : 'Partially Paid'
    setInvoiceStatus(nextStatus)
    setStockLog(`Recorded GHS 24,000.00 payment -> Status: ${nextStatus}. Stock unchanged by payment.`)
  }

  function handleVoidInvoice() {
    if (invoicePaidGhs > 0) {
      setStockLog('Blocked by PRD rule: Invoices with settled payments cannot be voided.')
      return
    }
    if (invoiceStatus === 'Issued') {
      setInvoiceStatus('Void')
      setAccraStock((q) => q + 12)
      setStockLog('Voided INV-1042: Restored 12 units back into Accra Main Warehouse.')
    } else {
      setInvoiceStatus('Draft')
      setInvoicePaidGhs(0)
      setAccraStock(48)
      setKumasiStock(31)
      setStockLog('Reset demo invoice to Draft and restored default warehouse counts.')
    }
  }

  function handleTransferStock() {
    if (accraStock < 5) {
      setStockLog('Insufficient stock in Accra Main for a 5-unit transfer.')
      return
    }
    setAccraStock((q) => q - 5)
    setKumasiStock((q) => q + 5)
    setStockLog('Transferred 5 units: Accra Main (-5) to Kumasi Depot (+5), both sides audited.')
  }

  function handleAskCustom(event) {
    event.preventDefault()
    const q = customQuestion.trim()
    if (!q) return
    setCustomReply(
      `Scoped workspace answer for "${q}": Kora Industrial Ltd currently shows 2 active deals (GHS 160,500.00), 48 units in Accra Main, and 1 open follow-up task. Only records visible to your role were inspected.`,
    )
    setCustomQuestion('')
  }

  const periodData = DASHBOARD_PERIODS[dashboardPeriod]
  const activePrompt =
    JOJO_PROMPTS.find((item) => item.id === selectedPromptId) || JOJO_PROMPTS[0]
  const smsSegments = Math.max(1, Math.ceil(smsDraft.length / 160))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Subtabs
          tabs={TOUR_TABS}
          activeId={activeTab}
          onChange={handleTabChange}
          ariaLabel="Interactive CRM product tour"
        />
        <span className="badge badge-info">
          Live Interactive Sandbox — Try every control below
        </span>
      </div>

      <ScrollUnfold3D>
        <Tilt3DStage maxTiltDeg={2.8}>
        <div className="crm-card p-3 sm:p-4 overflow-hidden">
          <div className="flex flex-col md:flex-row gap-3.5">
            {/* Mini workspace floating rail mirroring jojoCRM's real sidebar */}
            <aside
              aria-label="Preview workspace sidebar"
              className="flex md:flex-col items-center justify-between md:justify-start gap-1.5 rounded-xl border crm-border bg-[var(--bg-sidebar)] p-2 shrink-0 overflow-x-auto"
            >
              <div className="hidden md:flex w-8 h-8 rounded-full btn-primary items-center justify-center font-bold text-xs mb-2">
                K
              </div>
              {TOUR_TABS.map((tab) => {
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    title={tab.label}
                    aria-label={tab.label}
                    onClick={() => handleTabChange(tab.id)}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      isActive
                        ? 'brand-soft text-[var(--brand-text)] font-semibold'
                        : 'text-sub hover:text-main hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <SidebarModuleIcon id={tab.id} />
                  </button>
                )
              })}
            </aside>

            {/* Main interactive studio canvas */}
            <div className="flex-1 min-w-0 space-y-4 p-1 sm:p-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-main truncate">
                    Kora Industrial Ltd · Retail &amp; Trading Pack
                  </div>
                  <div className="text-[11px] text-sub truncate">
                    17 active tables · Accra GMT · Role-scoped &amp; audited
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="badge badge-success">60-Day Trial Ready</span>
                  <span className="badge badge-neutral">Live Sandbox</span>
                </div>
              </div>

              {/* TAB 1: Dashboard & KPIs */}
              <div key={activeTab} className="mkt-tab-panel-enter">
              {activeTab === 'dashboard' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-main">
                        Executive Workspace Dashboard
                      </h3>
                      <p className="text-[11px] text-sub">
                        Switch period filters, check off follow-ups, or add a live To-Do item.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 p-1 rounded-lg border crm-border bg-[var(--bg-subtle)]">
                      {['month', 'quarter', 'ytd'].map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDashboardPeriod(key)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            dashboardPeriod === key
                              ? 'bg-[var(--bg-modal)] text-main shadow-sm'
                              : 'text-sub hover:text-main'
                          }`}
                        >
                          {DASHBOARD_PERIODS[key].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Card variant="subtle" className="p-3.5 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-sub">
                        Collected Revenue
                      </div>
                      <div className="text-lg font-semibold text-main num-tabular">
                        {periodData.revenue}
                      </div>
                      <span className="badge badge-success">Settled in GHS</span>
                    </Card>
                    <Card variant="subtle" className="p-3.5 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-sub">
                        Open Deal Pipeline
                      </div>
                      <div className="text-lg font-semibold text-main num-tabular">
                        {periodData.pipeline}
                      </div>
                      <span className="badge badge-info">Win rate {periodData.winRate}</span>
                    </Card>
                    <Card variant="subtle" className="p-3.5 space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-sub">
                        Open Follow-Ups
                      </div>
                      <div className="text-lg font-semibold text-main num-tabular">
                        {todos.filter((t) => !t.done).length} remaining
                      </div>
                      <span className="badge badge-warn">
                        {todos.filter((t) => t.done).length} completed
                      </span>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                    {/* Revenue Curve + Conversion Bars */}
                    <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-main">
                          Revenue Velocity &amp; Funnel ({periodData.label})
                        </span>
                        <span className="badge badge-neutral">Live SVG</span>
                      </div>
                      <svg
                        viewBox="0 0 320 74"
                        className="w-full h-20 overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="tourAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d={`${periodData.curvePath} L 316 72 L 4 72 Z`}
                          fill="url(#tourAreaGrad)"
                        />
                        <path
                          d={periodData.curvePath}
                          fill="none"
                          stroke="var(--brand-primary)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="space-y-1.5 pt-1">
                        {periodData.bars.map((bar) => (
                          <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                            <span className="col-span-3 text-body font-medium">{bar.label}</span>
                            <div className="col-span-7 h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${bar.pct}%`,
                                  backgroundColor: 'var(--brand-primary)',
                                }}
                              />
                            </div>
                            <span className="col-span-2 text-right text-[11px] text-sub num-tabular">
                              {bar.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </Card>

                    {/* Interactive Quick To-Do */}
                    <Card variant="subtle" className="lg:col-span-5 p-4 space-y-3">
                      <div className="text-xs font-semibold text-main">
                        Quick Follow-Up To-Dos
                      </div>
                      <form onSubmit={handleAddTodo} className="flex gap-1.5">
                        <input
                          type="text"
                          value={newTodoText}
                          onChange={(e) => setNewTodoText(e.target.value)}
                          placeholder="Add a follow-up task..."
                          className="crm-input flex-1 px-2.5 py-1.5 text-xs"
                        />
                        <Button type="submit" variant="primary" className="px-2.5 py-1.5 text-xs">
                          Add
                        </Button>
                      </form>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {todos.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border crm-border bg-[var(--bg-modal)] px-2.5 py-2"
                          >
                            <Checkbox
                              id={`demo-todo-${item.id}`}
                              checked={item.done}
                              onChange={() =>
                                setTodos((prev) =>
                                  prev.map((t) =>
                                    t.id === item.id ? { ...t, done: !t.done } : t,
                                  ),
                                )
                              }
                            >
                              <span
                                className={`text-xs ${
                                  item.done ? 'line-through text-sub' : 'text-main'
                                }`}
                              >
                                {item.label}
                              </span>
                            </Checkbox>
                          </div>
                        ))}
                      </div>
                    </Card>
                  </div>
                </div>
              ) : null}

              {/* TAB 2: Deals Kanban */}
              {activeTab === 'deals' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-main">
                        Editable Multi-Pipeline Deals Kanban
                      </h3>
                      <p className="text-[11px] text-sub">{kanbanAudit}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="badge badge-info num-tabular">
                        Pipeline: {formatCompactGhs(deals.reduce((s, d) => s + d.amount, 0))}
                      </span>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={addSampleDeal}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        + Quick Deal
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {KANBAN_STAGES.map((stage, stageIdx) => {
                      const stageDeals = deals.filter((d) => d.stage === stage.name)
                      const stageSum = stageDeals.reduce((s, d) => s + d.amount, 0)
                      return (
                        <Card variant="subtle" key={stage.name} className="p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className={`badge ${stage.badge}`}>{stage.name}</span>
                            <span className="text-[11px] font-medium text-sub num-tabular">
                              {stageDeals.length}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-main num-tabular border-b crm-border pb-1.5">
                            {formatCompactGhs(stageSum)}
                          </div>
                          <div className="space-y-2 min-h-[6rem]">
                            {stageDeals.length === 0 ? (
                              <div className="text-[11px] text-sub py-4 text-center">
                                No deals
                              </div>
                            ) : (
                              stageDeals.map((deal) => (
                                <div
                                  key={deal.id}
                                  className="rounded-lg border crm-border bg-[var(--bg-modal)] p-2.5 space-y-1.5"
                                >
                                  <div className="text-xs font-semibold text-main leading-snug">
                                    {deal.title}
                                  </div>
                                  <div className="text-[11px] text-sub">{deal.account}</div>
                                  <div className="flex items-center justify-between pt-1 border-t crm-border">
                                    <span className="text-[11px] font-semibold text-main num-tabular">
                                      {formatCompactGhs(deal.amount)}
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        aria-label={`Move ${deal.title} back`}
                                        disabled={stageIdx === 0}
                                        onClick={() => moveDeal(deal.id, -1)}
                                        className="btn-secondary p-1 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowLeftIcon className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`Move ${deal.title} forward`}
                                        disabled={stageIdx === KANBAN_STAGES.length - 1}
                                        onClick={() => moveDeal(deal.id, 1)}
                                        className="btn-secondary p-1 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowRightIcon className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              {/* TAB 3: GHS Invoicing & Stock */}
              {activeTab === 'invoicing' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-main">
                          Invoice INV-1042 · Kora Industrial Ltd
                        </h3>
                        <div className="text-[11px] text-sub">
                          Test real stock movement on Issue, Payment recording &amp; Void protection
                        </div>
                      </div>
                      <span
                        className={`badge ${
                          invoiceStatus === 'Paid'
                            ? 'badge-success'
                            : invoiceStatus === 'Issued' || invoiceStatus === 'Partially Paid'
                              ? 'badge-info'
                              : invoiceStatus === 'Void'
                                ? 'badge-danger'
                                : 'badge-warn'
                        }`}
                      >
                        {invoiceStatus}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-lg border crm-border">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b crm-border text-[11px] uppercase text-sub">
                            <th className="py-2 px-3 font-medium">Product</th>
                            <th className="py-2 px-3 font-medium">Warehouse</th>
                            <th className="py-2 px-3 font-medium text-right">Qty</th>
                            <th className="py-2 px-3 font-medium text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="py-2.5 px-3 font-medium text-main">
                              5kVA Hybrid Inverter
                            </td>
                            <td className="py-2.5 px-3 text-body">Accra Main</td>
                            <td className="py-2.5 px-3 text-right num-tabular">12</td>
                            <td className="py-2.5 px-3 text-right font-semibold text-main num-tabular">
                              {formatCompactGhs(invoiceTotal)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-2.5">
                        <div className="text-[10px] uppercase text-sub">Paid</div>
                        <div className="font-semibold text-main num-tabular">
                          {formatCompactGhs(invoicePaidGhs)}
                        </div>
                      </div>
                      <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-2.5">
                        <div className="text-[10px] uppercase text-sub">Remaining Balance</div>
                        <div className="font-semibold text-main num-tabular">
                          {formatCompactGhs(invoiceRemaining)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        disabled={invoiceStatus !== 'Draft'}
                        onClick={handleIssueInvoice}
                        className="px-3 py-1.5 text-xs"
                      >
                        1. Issue (-12 stock)
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={
                          invoiceStatus === 'Draft' ||
                          invoiceStatus === 'Void' ||
                          invoiceRemaining <= 0
                        }
                        onClick={handleRecordPayment}
                        className="px-3 py-1.5 text-xs"
                      >
                        2. Record +GHS 24k
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleVoidInvoice}
                        className="px-3 py-1.5 text-xs"
                      >
                        {invoiceStatus === 'Issued' ? 'Void (+12 stock)' : 'Reset Demo'}
                      </Button>
                    </div>
                  </Card>

                  <Card variant="subtle" className="lg:col-span-5 p-4 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-main">
                          Multi-Warehouse Live Stock
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleTransferStock}
                          className="px-2.5 py-1 text-[11px]"
                        >
                          Transfer 5 units
                        </Button>
                      </div>
                      <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-main">Accra Main Warehouse</span>
                          <span className="badge badge-info">Default</span>
                        </div>
                        <div className="text-xl font-semibold text-main num-tabular">
                          {accraStock} units
                        </div>
                      </div>
                      <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-main">Kumasi Depot</span>
                          <span className="badge badge-neutral">Active</span>
                        </div>
                        <div className="text-xl font-semibold text-main num-tabular">
                          {kumasiStock} units
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-body border-t crm-border pt-2.5">
                      {stockLog}
                    </div>
                  </Card>
                </div>
              ) : null}

              {/* TAB 4: Campaigns & Automations */}
              {activeTab === 'automations' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-main">
                          Live If / Else Automation Simulator
                        </h3>
                        <p className="text-[11px] text-sub">
                          No loops · SSRF-protected webhooks · 1-second script sandbox
                        </p>
                      </div>
                      <div className="inline-flex gap-1">
                        <Button
                          type="button"
                          variant={automationBranch === 'high_value' ? 'primary' : 'secondary'}
                          onClick={() => setAutomationBranch('high_value')}
                          className="px-2.5 py-1 text-[11px]"
                        >
                          Deal ≥ GHS 50k
                        </Button>
                        <Button
                          type="button"
                          variant={automationBranch === 'standard' ? 'primary' : 'secondary'}
                          onClick={() => setAutomationBranch('standard')}
                          className="px-2.5 py-1 text-[11px]"
                        >
                          Standard Deal
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="badge badge-info">Trigger</span>
                          <span className="font-medium text-main">Deal stage changed to Proposal</span>
                        </div>
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand-primary)] mkt-flow-active" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div
                          className={`rounded-lg border p-3 space-y-1 transition-all ${
                            automationBranch === 'high_value'
                              ? 'border-[var(--brand-primary)] bg-[var(--bg-modal)] shadow-sm'
                              : 'crm-border opacity-55'
                          }`}
                        >
                          <span className="badge badge-success">IF ≥ GHS 50,000</span>
                          <p className="text-[11px] text-body leading-relaxed pt-1">
                            Assign Owner review task, notify Sales Lead, and fire allowlisted ERP webhook.
                          </p>
                        </div>
                        <div
                          className={`rounded-lg border p-3 space-y-1 transition-all ${
                            automationBranch === 'standard'
                              ? 'border-[var(--brand-primary)] bg-[var(--bg-modal)] shadow-sm'
                              : 'crm-border opacity-55'
                          }`}
                        >
                          <span className="badge badge-indigo">ELSE Standard</span>
                          <p className="text-[11px] text-body leading-relaxed pt-1">
                            Create follow-up call activity and set 3-day reminder notification.
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>

                  <Card variant="subtle" className="lg:col-span-5 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-main">
                        Arkesel SMS Segment Preview
                      </span>
                      <span className="badge badge-success">Sender: KORAINDUST</span>
                    </div>
                    <textarea
                      rows={3}
                      value={smsDraft}
                      onChange={(e) => setSmsDraft(e.target.value)}
                      aria-label="Test SMS draft"
                      className="crm-input w-full px-2.5 py-2 text-xs resize-none"
                    />
                    <div className="flex items-center justify-between text-[11px] text-sub num-tabular">
                      <span>{smsDraft.length} chars · {smsSegments} SMS segment(s)</span>
                      <span className="badge badge-info">Consent + STOP checked</span>
                    </div>
                  </Card>
                </div>
              ) : null}

              {/* TAB 5: Jojo AI Assistant */}
              {activeTab === 'jojo' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  <div className="lg:col-span-5 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <JojoIcon className="w-5 h-5 text-[var(--brand-text)]" />
                      <h3 className="text-sm font-semibold text-main">
                        Ask Jojo (Permission-Scoped)
                      </h3>
                    </div>
                    <div className="space-y-1.5">
                      {JOJO_PROMPTS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedPromptId(item.id)
                            setCustomReply('')
                          }}
                          className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                            selectedPromptId === item.id && !customReply
                              ? 'brand-soft border-[var(--brand-primary)] text-main font-medium'
                              : 'crm-border bg-[var(--bg-subtle)] text-body hover:text-main'
                          }`}
                        >
                          {item.chip}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleAskCustom} className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={customQuestion}
                        onChange={(e) => setCustomQuestion(e.target.value)}
                        placeholder="Ask Jojo a workspace question..."
                        className="crm-input flex-1 px-2.5 py-1.5 text-xs"
                      />
                      <Button type="submit" variant="primary" className="px-3 py-1.5 text-xs">
                        Ask
                      </Button>
                    </form>
                  </div>

                  <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-main">Jojo Response</span>
                      <span className="badge badge-info">Human-in-the-loop</span>
                    </div>
                    <p className="text-xs text-body whitespace-pre-line leading-relaxed rounded-lg border crm-border bg-[var(--bg-modal)] p-3">
                      {customReply || activePrompt.response}
                    </p>
                    <div className="rounded-lg border crm-border p-3 space-y-2 bg-[var(--bg-subtle)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-main">
                          {activePrompt.actionTitle}
                        </span>
                        <Button
                          type="button"
                          variant="primary"
                          onClick={() =>
                            setAuditEntries((prev) => [
                              `Audit (AI Confirmed): ${activePrompt.actionTitle}`,
                              ...prev.slice(0, 3),
                            ])
                          }
                          className="px-3 py-1 text-[11px]"
                        >
                          Confirm &amp; Execute
                        </Button>
                      </div>
                      <p className="text-[11px] text-sub">{activePrompt.actionDetail}</p>
                    </div>
                    <div className="space-y-1 border-t crm-border pt-2">
                      <div className="text-[10px] uppercase tracking-wider text-sub">
                        Live Record Audit Trail
                      </div>
                      {auditEntries.map((line, i) => (
                        <div key={`${line}-${i}`} className="text-[11px] text-body truncate">
                          • {line}
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              ) : null}
              </div>

              {onNavigate ? (
                <div className="border-t crm-border pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sub">
                  <span>
                    Every workflow above is included on every paid seat — no feature-gated tiers.
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/signup')}
                    className="inline-flex items-center gap-1 font-semibold text-main hover:underline cursor-pointer"
                  >
                    <span>Launch your own workspace</span>
                    <ArrowRightIcon className="w-3 h-3" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        </Tilt3DStage>
      </ScrollUnfold3D>
    </div>
  )
}
