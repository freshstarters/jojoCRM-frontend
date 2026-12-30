import { useState } from 'react'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { JojoIcon } from '../ai/JojoIcon.jsx'
import { startSmoothViewTransition } from '../../utils/motion.js'
import { Tilt3DStage } from './MotionPrimitives.jsx'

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
    tasksDue: '7 due today',
    bars: [
      { label: 'New', pct: 86, count: 24, tone: 'badge-info' },
      { label: 'Qualified', pct: 64, count: 16, tone: 'badge-indigo' },
      { label: 'Proposal', pct: 44, count: 9, tone: 'badge-violet' },
      { label: 'Won', pct: 32, count: 6, tone: 'badge-success' },
    ],
  },
  quarter: {
    label: 'Quarter',
    revenue: 'GHS 548,200.00',
    pipeline: 'GHS 1,190,000.00',
    winRate: '38.2%',
    tasksDue: '19 scheduled',
    bars: [
      { label: 'New', pct: 92, count: 68, tone: 'badge-info' },
      { label: 'Qualified', pct: 71, count: 47, tone: 'badge-indigo' },
      { label: 'Proposal', pct: 52, count: 29, tone: 'badge-violet' },
      { label: 'Won', pct: 38, count: 21, tone: 'badge-success' },
    ],
  },
}

const INITIAL_KANBAN_DEALS = [
  {
    id: 'd1',
    title: 'Solar Inverter Supply — Tema',
    account: 'Kora Industrial Ltd',
    amount: 96000,
    stage: 'Qualified',
  },
  {
    id: 'd2',
    title: 'Annual Fleet Servicing',
    account: 'Volta Haulage Co.',
    amount: 64500,
    stage: 'Proposal',
  },
  {
    id: 'd3',
    title: 'Accra Warehouse Restock',
    account: 'Osu Retail Mart',
    amount: 42000,
    stage: 'New',
  },
  {
    id: 'd4',
    title: 'Clinic Cold-Chain Maintenance',
    account: 'Airport Ridge Health',
    amount: 78000,
    stage: 'Won',
  },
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
      'Kora Industrial Ltd (Accra) has 2 open deals worth GHS 160,500.00, 1 issued invoice (INV-1042) with GHS 24,000.00 due in 5 days, and 3 completed site visits this quarter.',
    actionTitle: 'Suggested next step — Requires your confirmation',
    actionDetail:
      'Create a follow-up call task assigned to Emmanuel for tomorrow at 10:00 GMT to confirm Tema delivery timing.',
  },
  {
    id: 'draft',
    chip: 'Draft follow-up email for INV-1042',
    response:
      'Subject: Friendly reminder — Invoice INV-1042 (GHS 24,000.00)\n\nHello Efua, sharing a quick reminder ahead of the due date for INV-1042. Please let us know if you need the updated PDF receipt or warehouse dispatch sheet.',
    actionTitle: 'Send from connected Gmail/Outlook — Requires your confirmation',
    actionDetail:
      'Log email activity onto Contact Efua Mensah and Account Kora Industrial Ltd once confirmed.',
  },
  {
    id: 'win',
    chip: 'Estimate win probability & next step',
    response:
      'Solar Inverter Supply — Tema sits at Proposal stage with strong engagement (4 logged calls, signed site survey). Estimated win probability: 74%.',
    actionTitle: 'Update Deal note — Requires your confirmation',
    actionDetail:
      'Append recommended negotiation checklist and link the Accra Main Warehouse stock allocation.',
  },
]

function formatCompactGhs(amount) {
  return `GHS ${Number(amount).toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function InteractiveProductTour({ onNavigate }) {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [dashboardPeriod, setDashboardPeriod] = useState('month')
  const [deals, setDeals] = useState(INITIAL_KANBAN_DEALS)
  const [invoiceStatus, setInvoiceStatus] = useState('Draft')
  const [warehouseStock, setWarehouseStock] = useState(48)
  const [automationBranch, setAutomationBranch] = useState('high_value')
  const [selectedPromptId, setSelectedPromptId] = useState('summary')
  const [jojoConfirmed, setJojoConfirmed] = useState(false)

  function handleTabChange(nextTab) {
    startSmoothViewTransition(() => {
      setActiveTab(nextTab)
    })
  }

  function advanceDealStage(dealId) {
    setDeals((prev) =>
      prev.map((deal) => {
        if (deal.id !== dealId) return deal
        const idx = KANBAN_STAGES.findIndex((s) => s.name === deal.stage)
        const nextStage = KANBAN_STAGES[(idx + 1) % KANBAN_STAGES.length].name
        return { ...deal, stage: nextStage }
      }),
    )
  }

  function handleIssueOrVoidInvoice() {
    if (invoiceStatus === 'Draft') {
      setInvoiceStatus('Issued')
      setWarehouseStock((qty) => qty - 12)
    } else if (invoiceStatus === 'Issued') {
      setInvoiceStatus('Void')
      setWarehouseStock((qty) => qty + 12)
    } else {
      setInvoiceStatus('Draft')
      setWarehouseStock(48)
    }
  }

  const periodData = DASHBOARD_PERIODS[dashboardPeriod]
  const activePrompt =
    JOJO_PROMPTS.find((item) => item.id === selectedPromptId) || JOJO_PROMPTS[0]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Subtabs
          tabs={TOUR_TABS}
          activeTab={activeTab}
          onChange={handleTabChange}
          ariaLabel="Interactive CRM product tour"
        />
        <span className="text-[11px] text-sub">
          Interactive preview — click stages, invoice actions, or Jojo prompts
        </span>
      </div>

      <Tilt3DStage maxTiltDeg={4.5}>
        <div className="crm-card p-4 sm:p-5 space-y-4 overflow-hidden">
          {/* Simulated workspace chrome header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full btn-primary flex items-center justify-center font-bold text-[11px] shrink-0">
                K
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-main truncate">
                  Kora Industrial Ltd · Retail &amp; Trading Pack
                </div>
                <div className="text-[11px] text-sub truncate">
                  17 active tables · Accra GMT · GHS currency
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="badge badge-success">60-Day Trial Ready</span>
              <span className="badge badge-neutral">Audit Logged</span>
            </div>
          </div>

          {/* Tab 1: Dashboard & KPIs */}
          {activeTab === 'dashboard' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-main">
                    Executive Workspace Dashboard
                  </h3>
                  <p className="text-[11px] text-sub">
                    Rearrangeable KPI widgets, conversion funnel, and quick follow-up tasks.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg border crm-border bg-[var(--bg-subtle)]">
                  {['month', 'quarter'].map((key) => (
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
                    Follow-Up Queue
                  </div>
                  <div className="text-lg font-semibold text-main num-tabular">
                    {periodData.tasksDue}
                  </div>
                  <span className="badge badge-warn">Reminders active</span>
                </Card>
              </div>

              <Card variant="subtle" className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-main">
                    Pipeline Stage Conversion Funnel
                  </span>
                  <span className="text-[11px] text-sub num-tabular">
                    {periodData.label}
                  </span>
                </div>
                <div className="space-y-2">
                  {periodData.bars.map((bar) => (
                    <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-3 sm:col-span-2 text-body font-medium">
                        {bar.label}
                      </span>
                      <div className="col-span-7 sm:col-span-8 h-2.5 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${bar.pct}%`,
                            backgroundColor: 'var(--brand-primary)',
                          }}
                        />
                      </div>
                      <span className="col-span-2 text-right text-[11px] text-sub num-tabular">
                        {bar.count} deals
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* Tab 2: Deals Kanban */}
          {activeTab === 'deals' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-main">
                    Editable Multi-Pipeline Deals Kanban
                  </h3>
                  <p className="text-[11px] text-sub">
                    Click any deal card to move it across stages and see live GHS stage totals recalculate.
                  </p>
                </div>
                <span className="badge badge-info num-tabular">
                  Total:{' '}
                  {formatCompactGhs(
                    deals.reduce((sum, d) => sum + d.amount, 0),
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {KANBAN_STAGES.map((stage) => {
                  const stageDeals = deals.filter((d) => d.stage === stage.name)
                  const stageSum = stageDeals.reduce((s, d) => s + d.amount, 0)
                  return (
                    <Card variant="subtle" key={stage.name} className="p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`badge ${stage.badge}`}>{stage.name}</span>
                        <span className="text-[11px] font-medium text-sub num-tabular">
                          {stageDeals.length}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-main num-tabular border-b crm-border pb-2">
                        {formatCompactGhs(stageSum)}
                      </div>
                      <div className="space-y-2 min-h-[5.5rem]">
                        {stageDeals.length === 0 ? (
                          <div className="text-[11px] text-sub py-4 text-center">
                            No deals in {stage.name}
                          </div>
                        ) : (
                          stageDeals.map((deal) => (
                            <button
                              key={deal.id}
                              type="button"
                              onClick={() => advanceDealStage(deal.id)}
                              className="w-full text-left rounded-lg border crm-border bg-[var(--bg-modal)] p-2.5 space-y-1 hover:border-[var(--brand-primary)] transition-colors cursor-pointer"
                            >
                              <div className="text-xs font-semibold text-main leading-snug">
                                {deal.title}
                              </div>
                              <div className="text-[11px] text-sub">
                                {deal.account}
                              </div>
                              <div className="flex items-center justify-between pt-1 text-[11px]">
                                <span className="font-semibold text-main num-tabular">
                                  {formatCompactGhs(deal.amount)}
                                </span>
                                <span className="text-[10px] text-sub">
                                  Move stage
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>
          ) : null}

          {/* Tab 3: GHS Invoicing & Stock */}
          {activeTab === 'invoicing' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-main">
                      Invoice INV-1042 · Kora Industrial Ltd
                    </div>
                    <div className="text-[11px] text-sub">
                      Commercial PDF invoice · Stock moves on Issue &amp; returns on Void
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      invoiceStatus === 'Issued'
                        ? 'badge-success'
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
                          GHS 72,000.00
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-sub">
                    Payments record against balance; jojoCRM does not file GRA e-invoices.
                  </span>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleIssueOrVoidInvoice}
                    className="px-3 py-1.5 text-xs"
                  >
                    {invoiceStatus === 'Draft'
                      ? 'Issue invoice (-12 stock)'
                      : invoiceStatus === 'Issued'
                        ? 'Void invoice (+12 stock)'
                        : 'Reset to Draft'}
                  </Button>
                </div>
              </Card>

              <Card variant="subtle" className="lg:col-span-5 p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-main">
                    Multi-Warehouse Inventory Live Sync
                  </div>
                  <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-main">Accra Main Warehouse</span>
                      <span className="badge badge-info">Default</span>
                    </div>
                    <div className="text-xl font-semibold text-main num-tabular">
                      {warehouseStock} units
                    </div>
                    <div className="text-[11px] text-sub">
                      Reorder threshold: 20 units · Transfers audited on both sides
                    </div>
                  </div>
                  <div className="rounded-lg border crm-border p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-main">Kumasi Depot</span>
                      <span className="badge badge-neutral">Active</span>
                    </div>
                    <div className="text-sm font-semibold text-main num-tabular">
                      31 units on hand
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-sub border-t crm-border pt-2.5">
                  Last movement:{' '}
                  <span className="text-main font-medium">
                    {invoiceStatus === 'Issued'
                      ? 'Issued INV-1042 deducted 12 units'
                      : invoiceStatus === 'Void'
                        ? 'Voided INV-1042 restored 12 units'
                        : 'Draft invoice — stock unchanged'}
                  </span>
                </div>
              </Card>
            </div>
          ) : null}

          {/* Tab 4: Campaigns & Automations */}
          {activeTab === 'automations' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-main">
                      If / Else Automation Rule (No Loops, Audited)
                    </div>
                    <div className="text-[11px] text-sub">
                      Trigger: Deal stage changed to Proposal · Safe 1-second script sandbox
                    </div>
                  </div>
                  <div className="inline-flex gap-1">
                    <Button
                      type="button"
                      variant={automationBranch === 'high_value' ? 'primary' : 'secondary'}
                      onClick={() => setAutomationBranch('high_value')}
                      className="px-2.5 py-1 text-[11px]"
                    >
                      IF ≥ GHS 50,000
                    </Button>
                    <Button
                      type="button"
                      variant={automationBranch === 'standard' ? 'primary' : 'secondary'}
                      onClick={() => setAutomationBranch('standard')}
                      className="px-2.5 py-1 text-[11px]"
                    >
                      ELSE Standard
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="badge badge-info mr-2">Trigger</span>
                      <span className="font-medium text-main">
                        Deal field changed: stage = Proposal
                      </span>
                    </div>
                    <span className="text-[11px] text-sub">Instant</span>
                  </div>
                  <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-success">
                        {automationBranch === 'high_value' ? 'Matched IF Branch' : 'Matched ELSE Branch'}
                      </span>
                      <span className="text-[11px] text-sub">
                        HTTPS webhooks allowlist-checked
                      </span>
                    </div>
                    <p className="text-body leading-relaxed">
                      {automationBranch === 'high_value'
                        ? 'Create Owner review task, send in-app notification to Sales Lead, and dispatch allowlisted ERP webhook.'
                        : 'Log follow-up call activity for Deal owner and schedule 3-day reminder notification.'}
                    </p>
                  </div>
                </div>
              </Card>

              <Card variant="subtle" className="lg:col-span-5 p-4 space-y-3">
                <div className="text-xs font-semibold text-main">
                  Ghana Messaging Channels
                </div>
                <div className="space-y-2 text-xs">
                  <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-main">Arkesel SMS Wallet</span>
                      <span className="badge badge-success">Sender Approved</span>
                    </div>
                    <p className="text-[11px] text-sub">
                      Prepaid GHS wallet topped up via Paystack. Consent + opt-out enforced on every send.
                    </p>
                  </div>
                  <div className="rounded-lg border crm-border bg-[var(--bg-modal)] p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-main">Gmail, Outlook &amp; WhatsApp</span>
                      <span className="badge badge-info">Timeline Sync</span>
                    </div>
                    <p className="text-[11px] text-sub">
                      Two-way mail matching Contacts/Leads plus WhatsApp chats, voice audio, and call logs.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          ) : null}

          {/* Tab 5: Jojo AI Assistant */}
          {activeTab === 'jojo' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <JojoIcon className="w-5 h-5 text-[var(--brand-text)]" />
                  <span className="text-xs font-semibold text-main">
                    Ask Jojo (Permission-Scoped)
                  </span>
                </div>
                <p className="text-[11px] text-sub leading-relaxed">
                  Jojo only reads records your role is permitted to see and never sends an email or edits a record without explicit confirmation.
                </p>
                <div className="space-y-1.5">
                  {JOJO_PROMPTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedPromptId(item.id)
                        setJojoConfirmed(false)
                      }}
                      className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        selectedPromptId === item.id
                          ? 'brand-soft border-[var(--brand-primary)] text-main font-medium'
                          : 'crm-border bg-[var(--bg-subtle)] text-body hover:text-main'
                      }`}
                    >
                      {item.chip}
                    </button>
                  ))}
                </div>
              </div>

              <Card variant="subtle" className="lg:col-span-7 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-main">
                    Jojo Response
                  </span>
                  <span className="badge badge-info">Human-in-the-loop</span>
                </div>
                <p className="text-xs text-body whitespace-pre-line leading-relaxed rounded-lg border crm-border bg-[var(--bg-modal)] p-3">
                  {activePrompt.response}
                </p>
                <div className="rounded-lg border crm-border p-3 space-y-2 bg-[var(--bg-subtle)]">
                  <div className="text-[11px] font-semibold text-main">
                    {activePrompt.actionTitle}
                  </div>
                  <p className="text-[11px] text-sub">{activePrompt.actionDetail}</p>
                  <div className="flex items-center gap-2 pt-1">
                    {jojoConfirmed ? (
                      <span className="badge badge-success">
                        Confirmed &amp; logged to workspace audit trail
                      </span>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          onClick={() => setJojoConfirmed(true)}
                          className="px-3 py-1 text-[11px]"
                        >
                          Confirm action
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setJojoConfirmed(false)}
                          className="px-3 py-1 text-[11px]"
                        >
                          Decline
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            </div>
          ) : null}

          {onNavigate ? (
            <div className="border-t crm-border pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sub">
              <span>
                Every feature shown above is included on every paid seat — zero feature-gated tiers.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/signup')}
                className="font-medium text-main hover:underline cursor-pointer"
              >
                Launch your own workspace
              </button>
            </div>
          ) : null}
        </div>
      </Tilt3DStage>
    </div>
  )
}
