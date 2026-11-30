import { useMemo, useState } from 'react'
import { getStageColor } from '../../service/crmService.js'
import { formatGhs } from '../../utils/formatters.js'
import { Card } from '../Card.jsx'
import { Select } from '../Select.jsx'

export function DashboardPipelineAnalytics({
  dealSummary,
  selectedPipelineId: controlledPipelineId,
  onPipelineChange,
}) {
  const funnels = useMemo(
    () => (Array.isArray(dealSummary?.pipeline_funnels) ? dealSummary.pipeline_funnels : []),
    [dealSummary],
  )
  const [internalPipelineId, setInternalPipelineId] = useState('all')
  const selectedPipelineId =
    controlledPipelineId !== undefined ? String(controlledPipelineId || 'all') : internalPipelineId

  function handlePipelineSelect(val) {
    if (onPipelineChange) {
      onPipelineChange(val)
    } else {
      setInternalPipelineId(val)
    }
  }

  const activeFunnel = useMemo(() => {
    if (!funnels.length) return null
    if (selectedPipelineId && selectedPipelineId !== 'all') {
      const found = funnels.find((f) => String(f.pipeline_id) === String(selectedPipelineId))
      if (found) return found
    }
    return funnels.find((f) => f.is_default) || funnels[0]
  }, [funnels, selectedPipelineId])

  const pipelineOptions = useMemo(
    () => [
      { value: 'all', label: 'All pipelines' },
      ...funnels.map((f) => ({
        value: String(f.pipeline_id),
        label: f.is_default ? `${f.pipeline_name} (Default)` : f.pipeline_name,
      })),
    ],
    [funnels],
  )

  if (!dealSummary) return null

  const cycleVelocity = dealSummary.cycle_velocity || { avg_days: null, closed_count: 0 }
  const winLossReasons = dealSummary.win_loss_reasons || { won: [], lost: [] }
  const hasAmounts =
    dealSummary.open_pipeline_value !== null && dealSummary.open_pipeline_value !== undefined

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <Card className="lg:col-span-7 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b crm-border pb-3">
          <div>
            <h2 className="text-sm font-semibold text-main">
              Stage Conversion Funnel
            </h2>
            <p className="text-xs text-sub mt-0.5">
              Cumulative progression across open and won stages
            </p>
          </div>
          {pipelineOptions.length > 0 ? (
            <div className="w-48">
              <Select
                id="dashboard-funnel-pipeline-select"
                ariaLabel="Select pipeline for conversion funnel and analytics"
                value={selectedPipelineId}
                onChange={handlePipelineSelect}
                options={pipelineOptions}
              />
            </div>
          ) : null}
        </div>

        {!activeFunnel || !activeFunnel.steps?.length ? (
          <p className="text-xs text-sub py-2">
            No stage funnel data available for your role.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="badge badge-info num-tabular">
                {activeFunnel.open_count} open
              </span>
              <span className="badge badge-success num-tabular">
                {activeFunnel.won_count} won
              </span>
              <span className="badge badge-danger num-tabular">
                {activeFunnel.lost_count} lost
              </span>
              {activeFunnel.win_rate !== null && activeFunnel.win_rate !== undefined ? (
                <span className="badge badge-neutral num-tabular">
                  Win rate: {activeFunnel.win_rate}%
                </span>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {activeFunnel.steps.map((step, idx) => {
                const widthPct = Math.max(
                  step.cumulative_count > 0 ? 6 : 0,
                  Math.min(100, Number(step.overall_conversion_pct || 0)),
                )
                const barColor = getStageColor(step.tone, step.name)
                return (
                  <div key={step.stage_id ?? step.name} className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: barColor }}
                        />
                        <span className="font-medium text-main truncate">
                          {step.name}
                        </span>
                        {step.outcome === 'won' ? (
                          <span className="badge badge-success text-[10px] py-0 px-1.5">
                            Won
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] num-tabular">
                        <span className="text-main font-semibold">
                          {step.cumulative_count}{' '}
                          {step.cumulative_count === 1 ? 'deal' : 'deals'}
                        </span>
                        {step.cumulative_amount !== null &&
                        step.cumulative_amount !== undefined ? (
                          <span className="text-sub">
                            {formatGhs(step.cumulative_amount)}
                          </span>
                        ) : null}
                        <span
                          className="badge badge-neutral text-[10px] py-0 px-1.5"
                          data-tooltip={
                            idx === 0
                              ? 'Top of funnel'
                              : `${step.step_conversion_pct}% from previous stage · ${step.overall_conversion_pct}% overall`
                          }
                        >
                          {idx === 0 ? '100%' : `${step.step_conversion_pct}%`}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full crm-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </Card>

      <Card className="lg:col-span-5 rounded-2xl p-5 space-y-4">
        <div className="border-b crm-border pb-3">
          <h2 className="text-sm font-semibold text-main">
            Cycle Velocity &amp; Win / Loss Outcomes
          </h2>
          <p className="text-xs text-sub mt-0.5">
            {selectedPipelineId !== 'all' && activeFunnel
              ? `Scoped to ${activeFunnel.pipeline_name}`
              : 'All pipelines combined'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="crm-subtle rounded-lg p-3">
            <div className="text-[11px] text-sub">Avg Cycle Duration</div>
            <div className="text-lg font-bold text-main num-tabular mt-0.5">
              {cycleVelocity.avg_days !== null && cycleVelocity.avg_days !== undefined
                ? `${cycleVelocity.avg_days}d`
                : 'No closed deals'}
            </div>
            <div className="text-[11px] text-sub num-tabular">
              {cycleVelocity.closed_count}{' '}
              {cycleVelocity.closed_count === 1 ? 'closed deal' : 'closed deals'}
            </div>
          </div>

          <div className="crm-subtle rounded-lg p-3">
            <div className="text-[11px] text-sub">Won vs Lost Revenue</div>
            {hasAmounts ? (
              <>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 num-tabular mt-1">
                  Won: {formatGhs(dealSummary.won_revenue ?? 0)}
                </div>
                <div className="text-xs font-medium text-rose-600 dark:text-rose-400 num-tabular mt-0.5">
                  Lost: {formatGhs(dealSummary.lost_revenue ?? 0)}
                </div>
              </>
            ) : (
              <div className="text-xs text-sub mt-1">Amount hidden by role</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Won Reasons
            </div>
            {winLossReasons.won.length === 0 ? (
              <p className="text-[11px] text-sub">No won deals recorded yet.</p>
            ) : (
              <div className="space-y-1">
                {winLossReasons.won.slice(0, 4).map((item) => (
                  <div
                    key={item.reason}
                    className="flex items-center justify-between gap-2 crm-subtle px-2.5 py-1.5 rounded-md"
                  >
                    <span className="truncate text-main">{item.reason}</span>
                    <span className="badge badge-success text-[10px] py-0 px-1.5 num-tabular shrink-0">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              Lost Reasons
            </div>
            {winLossReasons.lost.length === 0 ? (
              <p className="text-[11px] text-sub">No lost deals recorded yet.</p>
            ) : (
              <div className="space-y-1">
                {winLossReasons.lost.slice(0, 4).map((item) => (
                  <div
                    key={item.reason}
                    className="flex items-center justify-between gap-2 crm-subtle px-2.5 py-1.5 rounded-md"
                  >
                    <span className="truncate text-main">{item.reason}</span>
                    <span className="badge badge-danger text-[10px] py-0 px-1.5 num-tabular shrink-0">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
