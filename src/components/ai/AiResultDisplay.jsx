import { Button } from '../Button.jsx'
import {
  getCancellationRiskBadgeClass,
  getLeadScoreBadgeClass,
  getSentimentBadgeClass,
} from '../../service/aiService.js'

function BulletList({ title, items }) {
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">{title}</div>
      <ul className="list-disc pl-4 space-y-0.5 text-xs text-body">
        {items.map((item, idx) => (
          <li key={`${title}-${idx}`}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export function AiResultDisplay({
  run,
  onOpenRecord,
  onConfirmDuplicate,
  onDismissDuplicate,
  duplicateBusyId = null,
}) {
  if (!run) return null
  const r = run.result || {}
  const type = run.assist_type

  if (type === 'record_summary') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <p className="text-body leading-relaxed">{r.summary || 'No summary returned.'}</p>
        <BulletList title="Highlights" items={r.highlights} />
        <BulletList title="Gaps & risks" items={r.risks_or_gaps} />
      </div>
    )
  }

  if (type === 'contract_summary') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <p className="text-body leading-relaxed">{r.summary || 'No summary returned.'}</p>
        {r.renewal_attention ? (
          <div className="text-xs text-body">
            <span className="font-semibold text-main">Renewal note: </span>
            {r.renewal_attention}
          </div>
        ) : null}
        <BulletList title="Key terms" items={r.key_terms} />
        <BulletList title="Open items" items={r.open_items} />
      </div>
    )
  }

  if (type === 'deal_next_step') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2 text-xs">
        <div className="font-semibold text-main">{r.next_step}</div>
        <BulletList title="Why this step" items={r.rationale} />
      </div>
    )
  }

  if (type === 'deal_win_probability') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold num-tabular text-main">
            {r.win_probability !== null && r.win_probability !== undefined
              ? `${r.win_probability}%`
              : '—'}
          </span>
          {r.confidence ? <span className="badge badge-info">{r.confidence} confidence</span> : null}
        </div>
        {r.explanation ? <p className="text-body leading-relaxed">{r.explanation}</p> : null}
        <BulletList title="Positive signals" items={r.positive_signals} />
        <BulletList title="Risk factors" items={r.risk_factors} />
      </div>
    )
  }

  if (type === 'lead_score') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${getLeadScoreBadgeClass(r.lead_score)} text-xs num-tabular`}>
            Score: {r.lead_score ?? '—'} / 100
          </span>
          {r.tier ? <span className="badge badge-neutral">{r.tier}</span> : null}
        </div>
        {r.explanation ? <p className="text-body leading-relaxed">{r.explanation}</p> : null}
        <BulletList title="Scoring factors" items={r.factors} />
      </div>
    )
  }

  if (type === 'ticket_priority_sentiment') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {r.priority ? <span className="badge badge-info">Priority: {r.priority}</span> : null}
          {r.sentiment ? (
            <span className={getSentimentBadgeClass(r.sentiment)}>
              Sentiment: {r.sentiment}
            </span>
          ) : null}
        </div>
        {r.explanation ? <p className="text-body leading-relaxed">{r.explanation}</p> : null}
        <BulletList title="Signals" items={r.signals} />
      </div>
    )
  }

  if (type === 'subscription_cancellation_risk') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {r.cancellation_risk ? (
            <span className={getCancellationRiskBadgeClass(r.cancellation_risk)}>
              Risk: {r.cancellation_risk}
            </span>
          ) : null}
        </div>
        {r.explanation ? <p className="text-body leading-relaxed">{r.explanation}</p> : null}
        <BulletList title="Risk factors" items={r.risk_factors} />
        <BulletList title="Recommended actions" items={r.recommended_actions} />
      </div>
    )
  }

  if (type === 'workspace_question') {
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <p className="text-body leading-relaxed whitespace-pre-wrap">{r.answer || 'No answer returned.'}</p>
        <BulletList title="Key findings" items={r.key_findings} />
        {Array.isArray(r.citations) && r.citations.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              Cited records
            </div>
            <div className="flex flex-wrap gap-1.5">
              {r.citations.map((cite) => (
                <button
                  key={`${cite.object_key}:${cite.record_id}`}
                  type="button"
                  onClick={() => onOpenRecord?.(cite.object_key, cite.record_id)}
                  className="badge badge-info hover:opacity-80 cursor-pointer"
                >
                  {cite.record_code ? `${cite.record_code} · ` : ''}
                  {cite.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  if (type === 'duplicate_suggestions') {
    const suggestions = Array.isArray(r.suggestions) ? r.suggestions : []
    return (
      <div className="space-y-2.5 text-xs">
        <div className="p-3 rounded-xl crm-subtle border crm-border text-body">
          {r.summary || `Found ${suggestions.length} potential duplicate pair(s).`}
        </div>
        {suggestions.length === 0 ? null : (
          <div className="space-y-2">
            {suggestions.map((item, idx) => (
              <div
                key={`dup-${idx}`}
                className="p-3 rounded-xl crm-subtle border crm-border space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`badge ${
                      item.likelihood === 'High'
                        ? 'badge-danger'
                        : item.likelihood === 'Medium'
                          ? 'badge-warn'
                          : 'badge-neutral'
                    }`}
                  >
                    {item.likelihood} likelihood
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(item.signals || []).map((sig) => (
                      <span key={sig} className="badge badge-info text-[10px]">
                        {sig}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-body">{item.reason}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {[item.record_a, item.record_b].map((rec) =>
                    rec ? (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => onOpenRecord?.(r.object_key, rec.id)}
                        className="text-left p-2 rounded-lg border crm-border hover:bg-[var(--bg-subtle)] transition-colors space-y-0.5"
                      >
                        <div className="font-semibold text-main truncate">
                          {rec.display_label || rec.name}
                        </div>
                        <div className="text-[11px] text-sub num-tabular">{rec.record_code}</div>
                        {rec.email ? <div className="text-[11px] text-body truncate">{rec.email}</div> : null}
                        {rec.phone ? <div className="text-[11px] text-body num-tabular">{rec.phone}</div> : null}
                      </button>
                    ) : null,
                  )}
                </div>
                {item.suggestion_id && (onConfirmDuplicate || onDismissDuplicate) ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {item.status === 'merged' ? (
                      <span className="badge badge-success">Merged</span>
                    ) : item.status === 'dismissed' ? (
                      <span className="badge badge-neutral">Dismissed</span>
                    ) : (
                      <>
                        {onDismissDuplicate ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={duplicateBusyId === item.suggestion_id}
                            onClick={() => onDismissDuplicate(item)}
                          >
                            Dismiss
                          </Button>
                        ) : null}
                        {onConfirmDuplicate ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={duplicateBusyId === item.suggestion_id}
                            onClick={() => onConfirmDuplicate(item)}
                          >
                            {duplicateBusyId === item.suggestion_id ? 'Merging...' : 'Confirm & Merge'}
                          </Button>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
        <p className="text-[11px] text-sub">
          Fuzzy matches wait for confirmation. Exact email or phone matches auto-merge on save.
        </p>
      </div>
    )
  }

  if (type === 'paste_to_record') {
    return (
      <div className="p-3 rounded-xl crm-subtle border crm-border text-xs text-body">
        {r.summary || 'Extraction completed.'}
      </div>
    )
  }

  if (type === 'follow_up_draft' || type === 'ticket_reply_draft') {
    if (run.status === 'pending_confirmation') return null
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-1.5 text-xs">
        {r.subject ? (
          <div className="font-semibold text-main">Subject: {r.subject}</div>
        ) : null}
        <p className="text-body whitespace-pre-wrap leading-relaxed">{r.body || r.note_summary}</p>
      </div>
    )
  }

  if (type === 'campaign_message_draft') {
    if (run.status === 'pending_confirmation') return null
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-1.5 text-xs">
        {r.subject ? <div className="font-semibold text-main">Subject: {r.subject}</div> : null}
        <p className="text-body whitespace-pre-wrap leading-relaxed">{r.message_body}</p>
        {r.rationale ? <p className="text-[11px] text-sub">{r.rationale}</p> : null}
      </div>
    )
  }

  if (type === 'workspace_setup_advisor') {
    const bt = r.recommended_business_type || {}
    const cl = r.recommended_contact_label || {}
    const recTables = Array.isArray(r.recommended_tables) ? r.recommended_tables : []
    const offTables = Array.isArray(r.optional_tables_off) ? r.optional_tables_off : []
    return (
      <div className="p-3.5 rounded-xl crm-subtle border crm-border space-y-2.5 text-xs">
        <p className="text-body leading-relaxed">{r.summary || 'Setup recommendation ready.'}</p>
        <div className="flex flex-wrap gap-1.5">
          {bt.label ? <span className="badge badge-info">Business type: {bt.label}</span> : null}
          {cl.label ? <span className="badge badge-info">Contact label: {cl.label}</span> : null}
        </div>
        {recTables.length > 0 ? (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              Recommended tables
            </div>
            <div className="flex flex-wrap gap-1">
              {recTables.map((t) => (
                <span key={t.key} className="badge badge-success">{t.label}</span>
              ))}
            </div>
          </div>
        ) : null}
        {offTables.length > 0 ? (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sub">
              Optional tables off
            </div>
            <div className="flex flex-wrap gap-1">
              {offTables.map((t) => (
                <span key={t.key} className="badge badge-neutral">{t.label}</span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  return null
}
