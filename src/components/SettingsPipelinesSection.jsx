import { useEffect, useMemo, useState } from 'react'
import {
  canUserManageSalesSettings,
  createPipelineStage,
  createWorkspacePipeline,
  deleteWorkspacePipeline,
  getStageBadgeClass,
  getStageColor,
  listWorkspacePipelines,
  removePipelineStage,
  reorderPipelineStages,
  setDefaultPipeline,
  updatePipelineStage,
  updateWorkspacePipeline,
} from '../service/crmService.js'
import { formatGhs } from '../utils/formatters.js'
import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'
import { Modal } from './Modal.jsx'
import { RefreshButton } from './RefreshButton.jsx'
import { Select } from './Select.jsx'

const DEFAULT_TONE_OPTIONS = [
  { value: 'neutral', label: 'Slate (Neutral)' },
  { value: 'info', label: 'Blue (Info)' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'teal', label: 'Teal' },
  { value: 'success', label: 'Emerald (Success)' },
  { value: 'warn', label: 'Amber (Warm)' },
  { value: 'orange', label: 'Orange' },
  { value: 'danger', label: 'Rose (Danger)' },
  { value: 'pink', label: 'Pink' },
]

const DEFAULT_OUTCOME_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

function getOutcomeBadgeClass(outcome) {
  if (outcome === 'won') return 'badge badge-success'
  if (outcome === 'lost') return 'badge badge-danger'
  return 'badge badge-neutral'
}

function getOutcomeLabel(outcome) {
  if (outcome === 'won') return 'Won'
  if (outcome === 'lost') return 'Lost'
  return 'Open'
}

export function SettingsPipelinesSection({
  workspace,
  permissions,
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug
  const [pipelinesPayload, setPipelinesPayload] = useState(null)
  const [selectedPipelineId, setSelectedPipelineId] = useState(null)
  const [loading, setLoading] = useState(Boolean(workspaceSlug))
  const [loadError, setLoadError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')

  const [newPipelineName, setNewPipelineName] = useState('')
  const [creatingPipeline, setCreatingPipeline] = useState(false)
  const [settingDefault, setSettingDefault] = useState(false)

  const [deletePipelineTarget, setDeletePipelineTarget] = useState(null)
  const [movePipelineDestId, setMovePipelineDestId] = useState('')
  const [movePipelineStageId, setMovePipelineStageId] = useState('')
  const [deletingPipeline, setDeletingPipeline] = useState(false)

  const [draftPipelineName, setDraftPipelineName] = useState(null)
  const [savingPipelineName, setSavingPipelineName] = useState(false)

  const [draftOrderIds, setDraftOrderIds] = useState(null)
  const [draggedStageId, setDraggedStageId] = useState(null)
  const [savingOrder, setSavingOrder] = useState(false)

  const [newStageName, setNewStageName] = useState('')
  const [newStageTone, setNewStageTone] = useState('info')
  const [newStageOutcome, setNewStageOutcome] = useState('open')
  const [addingStage, setAddingStage] = useState(false)

  const [editingStageId, setEditingStageId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editTone, setEditTone] = useState('info')
  const [editOutcome, setEditOutcome] = useState('open')
  const [savingStageEdit, setSavingStageEdit] = useState(false)

  const [removeTarget, setRemoveTarget] = useState(null)
  const [moveToStageId, setMoveToStageId] = useState('')
  const [removingStage, setRemovingStage] = useState(false)

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false

    listWorkspacePipelines(workspaceSlug, { force: refreshTick > 0 })
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setLoadError(data?.error || data?.detail || 'Could not load sales pipelines.')
          return
        }
        setLoadError('')
        setPipelinesPayload(data)
        setSelectedPipelineId((prev) => {
          const exists = (data?.pipelines || []).some((p) => p.id === prev)
          return exists ? prev : (data?.default_pipeline_id || data?.pipelines?.[0]?.id || null)
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Network error while loading pipeline settings.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [workspaceSlug, refreshTick, onSessionExpired])

  const pipelines = useMemo(
    () => pipelinesPayload?.pipelines || [],
    [pipelinesPayload?.pipelines],
  )

  const activePipeline = useMemo(() => {
    if (!pipelines.length) return null
    return (
      pipelines.find((p) => p.id === selectedPipelineId) ||
      pipelines.find((p) => p.is_default) ||
      pipelines[0]
    )
  }, [pipelines, selectedPipelineId])

  const canManageSales = useMemo(() => {
    if (pipelinesPayload?.permissions?.can_manage_sales_settings !== undefined) {
      return Boolean(pipelinesPayload.permissions.can_manage_sales_settings)
    }
    return canUserManageSalesSettings(permissions)
  }, [pipelinesPayload, permissions])

  const serverStages = useMemo(
    () => activePipeline?.stages || [],
    [activePipeline?.stages],
  )
  const serverOrderIds = useMemo(
    () => serverStages.map((stage) => stage.id),
    [serverStages],
  )

  const orderedStages = useMemo(() => {
    if (!draftOrderIds) return serverStages
    const byId = new Map(serverStages.map((stage) => [stage.id, stage]))
    const ordered = draftOrderIds.map((id) => byId.get(id)).filter(Boolean)
    return ordered.length === serverStages.length ? ordered : serverStages
  }, [draftOrderIds, serverStages])

  const isOrderDirty = useMemo(() => {
    if (!draftOrderIds || draftOrderIds.length !== serverOrderIds.length) return false
    return draftOrderIds.some((id, idx) => id !== serverOrderIds[idx])
  }, [draftOrderIds, serverOrderIds])

  const wonStageCount = useMemo(
    () => serverStages.filter((s) => s.outcome === 'won').length,
    [serverStages],
  )
  const lostStageCount = useMemo(
    () => serverStages.filter((s) => s.outcome === 'lost').length,
    [serverStages],
  )

  const toneOptions = useMemo(() => {
    const raw = pipelinesPayload?.tone_choices
    const base =
      Array.isArray(raw) && raw.length > 0
        ? raw.map((choice) => ({
            value: choice.value,
            label:
              DEFAULT_TONE_OPTIONS.find((opt) => opt.value === choice.value)?.label ||
              choice.label,
          }))
        : DEFAULT_TONE_OPTIONS
    return base.map((opt) => ({
      ...opt,
      swatchColor: getStageColor(opt.value),
    }))
  }, [pipelinesPayload?.tone_choices])

  const outcomeOptions = useMemo(() => {
    const raw = pipelinesPayload?.outcome_choices
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((choice) => ({ value: choice.value, label: choice.label }))
    }
    return DEFAULT_OUTCOME_OPTIONS
  }, [pipelinesPayload?.outcome_choices])

  const pipelineNameValue =
    draftPipelineName ?? (activePipeline?.name || 'Sales Pipeline')

  const isBusy =
    creatingPipeline ||
    settingDefault ||
    deletingPipeline ||
    savingPipelineName ||
    savingOrder ||
    addingStage ||
    savingStageEdit ||
    removingStage

  function handleSelectPipeline(pipelineId) {
    if (isBusy) return
    setSelectedPipelineId(pipelineId)
    setDraftPipelineName(null)
    setDraftOrderIds(null)
    setEditingStageId(null)
    setActionError('')
    setActionSuccess('')
  }

  function handleRefresh() {
    setLoadError('')
    setActionError('')
    setActionSuccess('')
    setDraftOrderIds(null)
    setDraftPipelineName(null)
    setEditingStageId(null)
    setLoading(true)
    setRefreshTick((prev) => prev + 1)
  }

  function refreshFromServer(successMessage) {
    setDraftOrderIds(null)
    setDraftPipelineName(null)
    setActionError('')
    if (successMessage) setActionSuccess(successMessage)
    setRefreshTick((prev) => prev + 1)
    onAuditRecorded?.()
  }

  async function handleCreatePipeline(event) {
    event.preventDefault()
    if (!canManageSales || !workspaceSlug) return
    const trimmed = newPipelineName.trim()
    if (!trimmed) {
      setActionError('Enter a name for the new pipeline.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setCreatingPipeline(true)
    try {
      const { response, data } = await createWorkspacePipeline(workspaceSlug, {
        name: trimmed,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not create pipeline.')
        return
      }
      setNewPipelineName('')
      if (data?.pipeline?.id) {
        setSelectedPipelineId(data.pipeline.id)
      }
      refreshFromServer(data?.message || `Created pipeline "${trimmed}".`)
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setCreatingPipeline(false)
    }
  }

  async function handleSetDefaultPipeline() {
    if (!canManageSales || !workspaceSlug || !activePipeline || activePipeline.is_default) return
    setActionError('')
    setActionSuccess('')
    setSettingDefault(true)
    try {
      const { response, data } = await setDefaultPipeline(workspaceSlug, activePipeline.id)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not set default pipeline.')
        return
      }
      refreshFromServer(data?.message || `"${activePipeline.name}" is now the default pipeline.`)
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setSettingDefault(false)
    }
  }

  function openDeletePipelineModal() {
    if (!activePipeline || activePipeline.is_default) return
    const others = pipelines.filter((p) => p.id !== activePipeline.id)
    const firstOther = others.find((p) => p.is_default) || others[0] || null
    setDeletePipelineTarget(activePipeline)
    setMovePipelineDestId(firstOther ? String(firstOther.id) : '')
    setMovePipelineStageId(firstOther?.stages?.[0] ? String(firstOther.stages[0].id) : '')
    setActionError('')
    setActionSuccess('')
  }

  function handleDestPipelineChange(nextPid) {
    setMovePipelineDestId(nextPid)
    const targetP = pipelines.find((p) => String(p.id) === String(nextPid))
    setMovePipelineStageId(targetP?.stages?.[0] ? String(targetP.stages[0].id) : '')
  }

  async function handleConfirmDeletePipeline() {
    if (!canManageSales || !workspaceSlug || !deletePipelineTarget) return
    const hasDeals = Number(deletePipelineTarget.deal_count || 0) > 0
    if (hasDeals && (!movePipelineDestId || !movePipelineStageId)) {
      setActionError('Select a destination pipeline and stage for existing deals.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setDeletingPipeline(true)
    try {
      const payload = hasDeals
        ? {
            move_to_pipeline_id: Number(movePipelineDestId),
            move_to_stage_id: Number(movePipelineStageId),
          }
        : {}
      const { response, data } = await deleteWorkspacePipeline(
        workspaceSlug,
        deletePipelineTarget.id,
        payload,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not delete pipeline.')
        setDeletePipelineTarget(null)
        return
      }
      setDeletePipelineTarget(null)
      setPipelinesPayload(data)
      setSelectedPipelineId(data?.default_pipeline_id || data?.pipelines?.[0]?.id || null)
      setDraftOrderIds(null)
      setDraftPipelineName(null)
      setActionSuccess(data?.message || 'Deleted pipeline.')
      onAuditRecorded?.()
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setDeletingPipeline(false)
    }
  }

  async function handleSavePipelineName(event) {
    event.preventDefault()
    if (!canManageSales || !workspaceSlug || !activePipeline) return
    const trimmed = pipelineNameValue.trim()
    if (!trimmed) {
      setActionError('Pipeline name is required.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setSavingPipelineName(true)
    try {
      const { response, data } = await updateWorkspacePipeline(
        workspaceSlug,
        activePipeline.id,
        { name: trimmed },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not rename pipeline.')
        return
      }
      setDraftPipelineName(null)
      if (data?.changed) {
        refreshFromServer(data?.message || 'Pipeline name updated.')
      } else {
        setActionSuccess(data?.message || 'Pipeline name unchanged.')
      }
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setSavingPipelineName(false)
    }
  }

  function moveStageInDraft(index, delta) {
    if (!canManageSales || isBusy) return
    const targetIndex = index + delta
    if (targetIndex < 0 || targetIndex >= orderedStages.length) return
    const nextIds = orderedStages.map((stage) => stage.id)
    const [moved] = nextIds.splice(index, 1)
    nextIds.splice(targetIndex, 0, moved)
    setDraftOrderIds(nextIds)
    setActionError('')
    setActionSuccess('')
  }

  function handleStageDragOver(event, targetId) {
    if (!canManageSales || isBusy || editingStageId !== null) return
    event.preventDefault()
    if (!draggedStageId || draggedStageId === targetId) return
    const currentIds = orderedStages.map((stage) => stage.id)
    const fromIdx = currentIds.indexOf(draggedStageId)
    const toIdx = currentIds.indexOf(targetId)
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return
    const nextIds = [...currentIds]
    const [moved] = nextIds.splice(fromIdx, 1)
    nextIds.splice(toIdx, 0, moved)
    setDraftOrderIds(nextIds)
  }

  async function handleSaveOrder() {
    if (!canManageSales || !workspaceSlug || !activePipeline || !isOrderDirty) return
    setActionError('')
    setActionSuccess('')
    setSavingOrder(true)
    try {
      const { response, data } = await reorderPipelineStages(
        workspaceSlug,
        activePipeline.id,
        draftOrderIds,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not save stage order.')
        return
      }
      refreshFromServer(data?.message || 'Pipeline stage order saved.')
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setSavingOrder(false)
    }
  }

  async function handleAddStage(event) {
    event.preventDefault()
    if (!canManageSales || !workspaceSlug || !activePipeline) return
    const trimmed = newStageName.trim()
    if (!trimmed) {
      setActionError('Enter a name for the new stage.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setAddingStage(true)
    try {
      const { response, data } = await createPipelineStage(
        workspaceSlug,
        activePipeline.id,
        {
          name: trimmed,
          tone: newStageTone,
          outcome: newStageOutcome,
        },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not add stage.')
        return
      }
      setNewStageName('')
      setNewStageTone('info')
      setNewStageOutcome('open')
      refreshFromServer(data?.message || 'Added pipeline stage.')
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setAddingStage(false)
    }
  }

  function startEditStage(stage) {
    setEditingStageId(stage.id)
    setEditName(stage.name)
    setEditTone(stage.tone || 'info')
    setEditOutcome(stage.outcome || 'open')
    setActionError('')
    setActionSuccess('')
  }

  async function handleSaveStageEdit(event) {
    event.preventDefault()
    if (!canManageSales || !workspaceSlug || !activePipeline || !editingStageId) return
    const trimmed = editName.trim()
    if (!trimmed) {
      setActionError('Stage name cannot be empty.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setSavingStageEdit(true)
    try {
      const { response, data } = await updatePipelineStage(
        workspaceSlug,
        activePipeline.id,
        editingStageId,
        {
          name: trimmed,
          tone: editTone,
          outcome: editOutcome,
        },
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not update stage.')
        return
      }
      setEditingStageId(null)
      refreshFromServer(data?.message || 'Updated pipeline stage.')
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setSavingStageEdit(false)
    }
  }

  function openRemoveModal(stage) {
    const alternatives = orderedStages.filter((item) => item.id !== stage.id)
    setRemoveTarget(stage)
    setMoveToStageId(alternatives[0] ? String(alternatives[0].id) : '')
    setActionError('')
    setActionSuccess('')
  }

  async function handleConfirmRemoveStage() {
    if (!canManageSales || !workspaceSlug || !activePipeline || !removeTarget) return
    if (removeTarget.deal_count > 0 && !moveToStageId) {
      setActionError('Select a destination stage for existing deals.')
      return
    }
    setActionError('')
    setActionSuccess('')
    setRemovingStage(true)
    try {
      const { response, data } = await removePipelineStage(
        workspaceSlug,
        activePipeline.id,
        removeTarget.id,
        removeTarget.deal_count > 0 ? Number(moveToStageId) : null,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not remove stage.')
        setRemoveTarget(null)
        setRefreshTick((prev) => prev + 1)
        return
      }
      setRemoveTarget(null)
      refreshFromServer(data?.message || 'Removed pipeline stage.')
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setRemovingStage(false)
    }
  }

  const destinationStageOptions = useMemo(() => {
    if (!removeTarget) return []
    return orderedStages
      .filter((stage) => stage.id !== removeTarget.id)
      .map((stage) => ({
        value: String(stage.id),
        label: `${stage.name} (${stage.deal_count} ${stage.deal_count === 1 ? 'deal' : 'deals'})`,
      }))
  }, [removeTarget, orderedStages])

  const destPipelineOptions = useMemo(() => {
    if (!deletePipelineTarget) return []
    return pipelines
      .filter((p) => p.id !== deletePipelineTarget.id)
      .map((p) => ({
        value: String(p.id),
        label: `${p.name}${p.is_default ? ' (Default)' : ''}`,
      }))
  }, [deletePipelineTarget, pipelines])

  const destPipelineStageOptions = useMemo(() => {
    const targetP = pipelines.find((p) => String(p.id) === String(movePipelineDestId))
    return (targetP?.stages || []).map((s) => ({
      value: String(s.id),
      label: `${s.name} (${getOutcomeLabel(s.outcome)})`,
    }))
  }, [pipelines, movePipelineDestId])

  const totalWorkspaceDeals = useMemo(
    () => pipelines.reduce((sum, p) => sum + Number(p.deal_count || 0), 0),
    [pipelines],
  )

  return (
    <div className="space-y-5">
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-main">
            Sales Pipelines &amp; Stage Outcomes
          </h2>
          <p className="text-xs text-sub">
            Manage multiple sales pipelines, customize stage names and tones, and assign each stage an Open, Won, or Lost outcome for accurate revenue and funnel analytics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pipelinesPayload ? (
            <>
              <span className="badge badge-info num-tabular">
                {pipelines.length} {pipelines.length === 1 ? 'pipeline' : 'pipelines'}
              </span>
              <span className="badge badge-neutral num-tabular">
                {totalWorkspaceDeals}{' '}
                {totalWorkspaceDeals === 1 ? 'deal' : 'deals'}
              </span>
            </>
          ) : null}
          <RefreshButton
            loading={loading}
            label="Refresh pipelines"
            onClick={handleRefresh}
          />
        </div>
      </Card>

      {!canManageSales && (
        <FeedbackNotice
          tone="info"
          message="Read-only view: only the workspace Owner or a role with Theme & layouts or Users & roles access can edit pipeline settings."
        />
      )}

      <FeedbackNotice tone="danger" message={loadError} />
      <FeedbackNotice tone="danger" message={actionError} />
      <FeedbackNotice tone="success" message={actionSuccess} />

      {loading && !pipelinesPayload ? (
        <Card className="p-6">
          <p className="text-xs text-sub">Loading pipeline settings...</p>
        </Card>
      ) : null}

      {pipelinesPayload && activePipeline ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-4 p-4 space-y-3">
            <div className="flex items-center justify-between border-b crm-border pb-2.5">
              <h3 className="text-sm font-semibold text-main">Pipelines</h3>
              <span className="text-[11px] text-sub num-tabular">
                {pipelines.length} total
              </span>
            </div>

            <div className="space-y-1.5">
              {pipelines.map((pipe) => {
                const isSelected = pipe.id === activePipeline.id
                return (
                  <button
                    key={pipe.id}
                    type="button"
                    onClick={() => handleSelectPipeline(pipe.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors text-xs ${
                      isSelected
                        ? 'brand-soft border-current font-medium'
                        : 'crm-subtle crm-border hover:opacity-90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-main truncate">
                        {pipe.name}
                      </span>
                      {pipe.is_default ? (
                        <span className="badge badge-info shrink-0">Default</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-sub num-tabular">
                      <span>
                        {pipe.stage_count} {pipe.stage_count === 1 ? 'stage' : 'stages'}
                      </span>
                      <span>·</span>
                      <span>
                        {pipe.deal_count} {pipe.deal_count === 1 ? 'deal' : 'deals'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {canManageSales ? (
              <form
                onSubmit={handleCreatePipeline}
                className="pt-3 border-t crm-border space-y-2 text-xs"
              >
                <label
                  htmlFor="newPipelineNameInput"
                  className="block font-medium text-main"
                >
                  New pipeline
                </label>
                <div className="flex gap-2">
                  <input
                    id="newPipelineNameInput"
                    type="text"
                    maxLength={120}
                    value={newPipelineName}
                    onChange={(e) => setNewPipelineName(e.target.value)}
                    placeholder="e.g. Renewals"
                    disabled={isBusy}
                    className="crm-input flex-1 px-2.5 py-1.5"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isBusy || !newPipelineName.trim()}
                    className="px-3 py-1.5 text-xs shrink-0"
                  >
                    {creatingPipeline ? 'Adding...' : 'Add'}
                  </Button>
                </div>
              </form>
            ) : null}
          </Card>

          <div className="lg:col-span-8 space-y-5">
            <Card className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-main">
                    Pipeline settings
                  </h3>
                  <p className="text-xs text-sub mt-0.5">
                    Rename this pipeline, set it as default, or delete it.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activePipeline.is_default ? (
                    <span className="badge badge-info">Default pipeline</span>
                  ) : canManageSales ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isBusy}
                      onClick={handleSetDefaultPipeline}
                      className="px-2.5 py-1 text-xs"
                    >
                      {settingDefault ? 'Setting...' : 'Set as default'}
                    </Button>
                  ) : null}
                  {canManageSales ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isBusy || activePipeline.is_default}
                      data-tooltip={
                        activePipeline.is_default
                          ? pipelines.length <= 1
                            ? 'Cannot delete the only pipeline'
                            : 'Set another pipeline as default first'
                          : `Delete ${activePipeline.name}`
                      }
                      onClick={openDeletePipelineModal}
                      className="px-2.5 py-1 text-xs text-rose-600"
                    >
                      Delete
                    </Button>
                  ) : null}
                </div>
              </div>

              <form
                onSubmit={handleSavePipelineName}
                className="flex flex-col sm:flex-row gap-2.5 sm:items-end text-xs"
              >
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor="pipelineNameInput"
                    className="block font-medium text-main"
                  >
                    Pipeline title
                  </label>
                  <input
                    id="pipelineNameInput"
                    type="text"
                    maxLength={120}
                    required
                    disabled={!canManageSales || isBusy}
                    value={pipelineNameValue}
                    onChange={(e) => setDraftPipelineName(e.target.value)}
                    className="crm-input w-full px-3 py-2"
                  />
                </div>
                {canManageSales ? (
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={
                      isBusy ||
                      !pipelineNameValue.trim() ||
                      pipelineNameValue.trim() === activePipeline.name
                    }
                    className="px-4 py-2 text-xs font-medium shrink-0"
                  >
                    {savingPipelineName ? 'Saving...' : 'Save name'}
                  </Button>
                ) : null}
              </form>
            </Card>

            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-main">
                    Ordered stages ({activePipeline.name})
                  </h3>
                  <p className="text-xs text-sub mt-0.5">
                    {canManageSales
                      ? 'Drag rows or use arrows to reorder. Every pipeline keeps at least one Won and one Lost stage.'
                      : 'Stages appear left-to-right in this order on the Deals Kanban board.'}
                  </p>
                </div>
                {canManageSales && isOrderDirty ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => setDraftOrderIds(null)}
                      className="px-3 py-1.5 text-xs"
                    >
                      Discard
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={isBusy}
                      onClick={handleSaveOrder}
                      className="px-3 py-1.5 text-xs font-semibold"
                    >
                      {savingOrder ? 'Saving order...' : 'Save order'}
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                {orderedStages.map((stage, idx) => {
                  const isEditing = editingStageId === stage.id
                  const isSoleWon = stage.outcome === 'won' && wonStageCount <= 1
                  const isSoleLost = stage.outcome === 'lost' && lostStageCount <= 1
                  const canRemove =
                    orderedStages.length > 1 &&
                    !isSoleWon &&
                    !isSoleLost &&
                    !isOrderDirty &&
                    !isBusy

                  return (
                    <div
                      key={stage.id}
                      draggable={canManageSales && !isBusy && !isEditing}
                      onDragStart={() => setDraggedStageId(stage.id)}
                      onDragOver={(e) => handleStageDragOver(e, stage.id)}
                      onDragEnd={() => setDraggedStageId(null)}
                      className={`crm-subtle p-3 rounded-lg transition-colors ${
                        draggedStageId === stage.id ? 'opacity-60' : ''
                      } ${canManageSales && !isEditing ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={handleSaveStageEdit}
                          className="flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs"
                        >
                          <span className="badge badge-neutral num-tabular shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            maxLength={100}
                            required
                            aria-label="Edit stage name"
                            value={editName}
                            disabled={savingStageEdit}
                            onChange={(e) => setEditName(e.target.value)}
                            className="crm-input flex-1 px-3 py-1.5"
                          />
                          <div className="w-full sm:w-36">
                            <Select
                              ariaLabel="Stage tone"
                              value={editTone}
                              onChange={setEditTone}
                              options={toneOptions}
                              disabled={savingStageEdit}
                            />
                          </div>
                          <div className="w-full sm:w-28">
                            <Select
                              ariaLabel="Stage outcome"
                              value={editOutcome}
                              onChange={setEditOutcome}
                              options={outcomeOptions}
                              disabled={savingStageEdit}
                            />
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={savingStageEdit}
                              onClick={() => setEditingStageId(null)}
                              className="px-2.5 py-1.5 text-xs"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              variant="primary"
                              disabled={savingStageEdit}
                              className="px-3 py-1.5 text-xs font-medium"
                            >
                              {savingStageEdit ? 'Saving...' : 'Save'}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-[11px] font-semibold text-sub num-tabular w-5 text-center">
                              {idx + 1}
                            </span>
                            <span className={getStageBadgeClass(stage.tone, stage.name)}>
                              {stage.name}
                            </span>
                            <span className={getOutcomeBadgeClass(stage.outcome)}>
                              {getOutcomeLabel(stage.outcome)}
                            </span>
                            <span className="badge badge-neutral num-tabular">
                              {stage.deal_count}{' '}
                              {stage.deal_count === 1 ? 'deal' : 'deals'}
                            </span>
                            {stage.total_amount !== null &&
                            stage.total_amount !== undefined ? (
                              <span className="text-sub num-tabular">
                                {formatGhs(stage.total_amount)}
                              </span>
                            ) : null}
                          </div>

                          {canManageSales ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                type="button"
                                variant="secondary-icon"
                                disabled={idx === 0 || isBusy}
                                onClick={() => moveStageInDraft(idx, -1)}
                                data-tooltip="Move stage up"
                                aria-label={`Move ${stage.name} up`}
                              >
                                <svg
                                  className="w-3.5 h-3.5"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <line x1="12" y1="19" x2="12" y2="5" />
                                  <polyline points="5 12 12 5 19 12" />
                                </svg>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary-icon"
                                disabled={idx === orderedStages.length - 1 || isBusy}
                                onClick={() => moveStageInDraft(idx, 1)}
                                data-tooltip="Move stage down"
                                aria-label={`Move ${stage.name} down`}
                              >
                                <svg
                                  className="w-3.5 h-3.5"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <line x1="12" y1="5" x2="12" y2="19" />
                                  <polyline points="19 12 12 19 5 12" />
                                </svg>
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={isOrderDirty || isBusy}
                                data-tooltip={
                                  isOrderDirty
                                    ? 'Save or discard stage order changes first'
                                    : `Edit ${stage.name}`
                                }
                                onClick={() => startEditStage(stage)}
                                className="px-2.5 py-1 text-xs"
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={!canRemove}
                                data-tooltip={
                                  isSoleWon || isSoleLost
                                    ? `Keep at least one ${getOutcomeLabel(stage.outcome)} stage`
                                    : orderedStages.length <= 1
                                      ? 'A pipeline must keep at least one stage'
                                      : isOrderDirty
                                        ? 'Save or discard stage order changes first'
                                        : `Remove ${stage.name}`
                                }
                                onClick={() => openRemoveModal(stage)}
                                className="px-2.5 py-1 text-xs text-rose-600"
                              >
                                Remove
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {canManageSales ? (
                <form
                  onSubmit={handleAddStage}
                  className="pt-3 border-t crm-border flex flex-col sm:flex-row flex-wrap gap-2.5 sm:items-end text-xs"
                >
                  <div className="flex-1 min-w-[180px] space-y-1">
                    <label
                      htmlFor="newStageNameInput"
                      className="block font-medium text-main"
                    >
                      Add stage
                    </label>
                    <input
                      id="newStageNameInput"
                      type="text"
                      maxLength={100}
                      value={newStageName}
                      onChange={(e) => setNewStageName(e.target.value)}
                      placeholder="New stage name (e.g. Negotiation)..."
                      disabled={isBusy}
                      className="crm-input w-full px-3 py-2"
                    />
                  </div>
                  <div className="w-full sm:w-40 space-y-1">
                    <label
                      htmlFor="newStageToneSelect"
                      className="block font-medium text-main"
                    >
                      Stage tone
                    </label>
                    <Select
                      id="newStageToneSelect"
                      ariaLabel="New stage tone"
                      value={newStageTone}
                      onChange={setNewStageTone}
                      options={toneOptions}
                      disabled={isBusy}
                    />
                  </div>
                  <div className="w-full sm:w-28 space-y-1">
                    <label
                      htmlFor="newStageOutcomeSelect"
                      className="block font-medium text-main"
                    >
                      Outcome
                    </label>
                    <Select
                      id="newStageOutcomeSelect"
                      ariaLabel="New stage outcome"
                      value={newStageOutcome}
                      onChange={setNewStageOutcome}
                      options={outcomeOptions}
                      disabled={isBusy}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className={getStageBadgeClass(newStageTone, newStageName)}>
                      {newStageName.trim() || 'Preview'}
                    </span>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isBusy || !newStageName.trim()}
                      className="px-4 py-2 text-xs font-medium shrink-0"
                    >
                      {addingStage ? 'Adding...' : 'Add stage'}
                    </Button>
                  </div>
                </form>
              ) : null}
            </Card>
          </div>
        </div>
      ) : null}

      <Modal
        open={Boolean(removeTarget)}
        title={removeTarget ? `Remove "${removeTarget.name}"?` : 'Remove stage'}
        subtitle={
          removeTarget?.deal_count > 0
            ? 'Move existing deals on this stage to another stage before removal'
            : 'Remove this empty stage from the pipeline'
        }
        onClose={() => {
          if (!removingStage) setRemoveTarget(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={removingStage}
              onClick={() => setRemoveTarget(null)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={
                removingStage ||
                (removeTarget?.deal_count > 0 && !moveToStageId)
              }
              onClick={handleConfirmRemoveStage}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              {removingStage
                ? 'Removing...'
                : removeTarget?.deal_count > 0
                  ? 'Move deals & remove'
                  : 'Remove stage'}
            </Button>
          </>
        }
      >
        {removeTarget ? (
          <div className="space-y-3 text-xs">
            {removeTarget.deal_count > 0 ? (
              <>
                <p className="text-sub leading-relaxed">
                  <span className="font-semibold text-main">
                    {removeTarget.name}
                  </span>{' '}
                  currently holds{' '}
                  <span className="font-semibold text-main num-tabular">
                    {removeTarget.deal_count}{' '}
                    {removeTarget.deal_count === 1 ? 'deal' : 'deals'}
                  </span>
                  . Choose the stage where those deals should be moved:
                </p>
                <div className="space-y-1">
                  <label
                    htmlFor="removeStageTargetSelect"
                    className="block font-medium text-main"
                  >
                    Move deals to stage
                  </label>
                  <Select
                    id="removeStageTargetSelect"
                    ariaLabel="Destination stage for deals"
                    value={moveToStageId}
                    onChange={setMoveToStageId}
                    options={destinationStageOptions}
                    disabled={removingStage}
                  />
                </div>
              </>
            ) : (
              <p className="text-sub leading-relaxed">
                No deals are currently in{' '}
                <span className="font-semibold text-main">
                  {removeTarget.name}
                </span>
                . Removing it updates the pipeline and Kanban columns immediately.
              </p>
            )}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deletePipelineTarget)}
        title={
          deletePipelineTarget
            ? `Delete "${deletePipelineTarget.name}"?`
            : 'Delete pipeline'
        }
        subtitle={
          deletePipelineTarget?.deal_count > 0
            ? 'Move existing deals to another pipeline before deletion'
            : 'Delete this empty pipeline'
        }
        onClose={() => {
          if (!deletingPipeline) setDeletePipelineTarget(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={deletingPipeline}
              onClick={() => setDeletePipelineTarget(null)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={
                deletingPipeline ||
                (Number(deletePipelineTarget?.deal_count || 0) > 0 &&
                  (!movePipelineDestId || !movePipelineStageId))
              }
              onClick={handleConfirmDeletePipeline}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              {deletingPipeline
                ? 'Deleting...'
                : Number(deletePipelineTarget?.deal_count || 0) > 0
                  ? 'Move deals & delete'
                  : 'Delete pipeline'}
            </Button>
          </>
        }
      >
        {deletePipelineTarget ? (
          <div className="space-y-3 text-xs">
            {Number(deletePipelineTarget.deal_count || 0) > 0 ? (
              <>
                <p className="text-sub leading-relaxed">
                  <span className="font-semibold text-main">
                    {deletePipelineTarget.name}
                  </span>{' '}
                  currently holds{' '}
                  <span className="font-semibold text-main num-tabular">
                    {deletePipelineTarget.deal_count}{' '}
                    {deletePipelineTarget.deal_count === 1 ? 'deal' : 'deals'}
                  </span>
                  . Choose the destination pipeline and stage:
                </p>
                <div className="space-y-1">
                  <label
                    htmlFor="deletePipeDestSelect"
                    className="block font-medium text-main"
                  >
                    Destination pipeline
                  </label>
                  <Select
                    id="deletePipeDestSelect"
                    ariaLabel="Destination pipeline"
                    value={movePipelineDestId}
                    onChange={handleDestPipelineChange}
                    options={destPipelineOptions}
                    disabled={deletingPipeline}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="deletePipeStageSelect"
                    className="block font-medium text-main"
                  >
                    Destination stage
                  </label>
                  <Select
                    id="deletePipeStageSelect"
                    ariaLabel="Destination stage"
                    value={movePipelineStageId}
                    onChange={setMovePipelineStageId}
                    options={destPipelineStageOptions}
                    disabled={deletingPipeline}
                  />
                </div>
              </>
            ) : (
              <p className="text-sub leading-relaxed">
                No deals are currently in{' '}
                <span className="font-semibold text-main">
                  {deletePipelineTarget.name}
                </span>
                . Deleting it removes the pipeline and its stages immediately.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
