import {
  formatAssistTypeLabel,
  getAssistStatusBadgeClass,
} from '../../service/aiService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { AiConfirmationPanel } from './AiConfirmationPanel.jsx'
import { AiResultDisplay } from './AiResultDisplay.jsx'
import { JojoIcon } from './JojoIcon.jsx'

export function JojoMessageBubble({
  message,
  userTimezone = 'Africa/Accra',
  busy = false,
  duplicateBusyId = null,
  onOpenRecord,
  onPinRecord,
  onSelectCandidate,
  onConfirmRun,
  onDeclineRun,
  onConfirmDuplicate,
  onDismissDuplicate,
  onOpenMailboxSettings,
}) {
  if (!message) return null
  const isUser = message.role === 'user'
  const run = message.assist_run || null
  const meta = message.metadata || {}
  const disambiguation = meta.disambiguation || null
  const candidates = Array.isArray(disambiguation?.candidates) ? disambiguation.candidates : []
  const citations = Array.isArray(run?.result?.citations) ? run.result.citations : []

  if (isUser) {
    const modeLabel =
      meta.mode && meta.mode !== 'chat' && meta.mode !== 'workspace_question'
        ? formatAssistTypeLabel(meta.mode)
        : ''
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] space-y-1">
          <div className="rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs leading-relaxed border crm-border bg-[var(--brand-soft)] text-main whitespace-pre-wrap break-words">
            {modeLabel ? (
              <div className="mb-1">
                <span className="badge badge-info text-[10px]">{modeLabel}</span>
              </div>
            ) : null}
            {message.content}
          </div>
          {message.created_at ? (
            <div className="text-[10px] text-sub text-right num-tabular pr-1">
              {formatDateTime(message.created_at, userTimezone)}
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start items-start gap-2">
      <div className="w-6 h-6 rounded-full border crm-border bg-[var(--bg-subtle)] flex items-center justify-center shrink-0 mt-0.5">
        <JojoIcon className="w-3.5 h-3.5 text-[var(--brand-text)]" />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs border crm-border crm-subtle space-y-2.5">
          {run ? (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-semibold text-main">
                {formatAssistTypeLabel(run.assist_type)}
                {run.record_label && run.assist_type !== 'workspace_question'
                  ? ` · ${run.record_label}`
                  : ''}
              </span>
              <span className={getAssistStatusBadgeClass(run.status)}>
                {String(run.status || '').replace(/_/g, ' ')}
              </span>
            </div>
          ) : null}

          {message.redacted ? (
            <p className="text-sub italic leading-relaxed">{message.content}</p>
          ) : run ? (
            <>
              <AiResultDisplay
                run={run}
                duplicateBusyId={duplicateBusyId}
                onOpenRecord={onOpenRecord}
                onConfirmDuplicate={onConfirmDuplicate}
                onDismissDuplicate={onDismissDuplicate}
              />

              {citations.length > 0 && onPinRecord ? (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="text-[10px] text-sub mr-0.5">Focus:</span>
                  {citations.slice(0, 4).map((cite) => (
                    <button
                      key={`pin-${cite.object_key}:${cite.record_id}`}
                      type="button"
                      onClick={() => onPinRecord(cite.object_key, cite.record_id, cite.label)}
                      className="text-[10px] px-1.5 py-0.5 rounded border crm-border text-sub hover:text-main hover:bg-[var(--bg-subtle)] transition-colors"
                    >
                      Pin {cite.record_code || cite.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {run.status === 'pending_confirmation' ? (
                <AiConfirmationPanel
                  key={`${run.id}:${run.status}`}
                  run={run}
                  busy={busy}
                  onConfirm={(overrides) => onConfirmRun?.(run.id, overrides)}
                  onDecline={() => onDeclineRun?.(run.id)}
                  onOpenMailboxSettings={onOpenMailboxSettings}
                />
              ) : null}

              {run.status === 'confirmed' && run.execution_result?.message ? (
                <div className="text-[11px] text-sub border-t crm-border pt-2">
                  {run.execution_result.message}
                </div>
              ) : null}

              {run.status === 'declined' ? (
                <div className="text-[11px] text-sub border-t crm-border pt-2">
                  Declined. No records were changed and nothing was sent.
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-body leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </p>
          )}

          {candidates.length > 0 && !message.redacted ? (
            <div className="space-y-1.5 pt-1">
              {candidates.map((cand) => (
                <button
                  key={`${cand.object_key}:${cand.record_id}`}
                  type="button"
                  disabled={busy}
                  onClick={() => onSelectCandidate?.(cand, disambiguation)}
                  className="w-full text-left px-2.5 py-2 rounded-lg border crm-border hover:bg-[var(--brand-soft)] transition-colors flex items-center justify-between gap-2 disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-main truncate">{cand.label}</div>
                    <div className="text-[10px] text-sub num-tabular">
                      {cand.object_label}
                      {cand.record_code ? ` · ${cand.record_code}` : ''}
                    </div>
                  </div>
                  <span className="badge badge-info shrink-0 text-[10px]">Select</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {message.created_at ? (
          <div className="text-[10px] text-sub num-tabular pl-1 flex items-center gap-2">
            <span>{formatDateTime(message.created_at, userTimezone)}</span>
            {run?.object_key &&
            run?.record_id &&
            run.object_key !== 'workspace' &&
            onOpenRecord ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenRecord(run.object_key, run.record_id)}
                className="px-1.5 py-0 text-[10px]"
              >
                Open record
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
