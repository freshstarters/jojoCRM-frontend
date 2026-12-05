import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Select } from '../components/Select.jsx'
import { CampaignFormModal } from '../components/campaigns/CampaignFormModal.jsx'
import { CampaignInspectorDrawer } from '../components/campaigns/CampaignInspectorDrawer.jsx'
import { BulkActionBar } from '../components/crm/BulkActionBar.jsx'
import { CrmListPage, SelectRowCell } from '../components/crm/CrmListPage.jsx'
import { SharingBadge } from '../components/crm/RecordSharingControl.jsx'
import { RecordTagChips } from '../components/crm/RecordTagsControl.jsx'
import { SavedViewBar } from '../components/crm/SavedViewBar.jsx'
import { useCrmRecordsPane } from '../hooks/useCrmRecordsPane.js'
import { usePaneViewProps } from '../hooks/usePaneViewProps.js'
import {
  CAMPAIGN_CHANNELS,
  CAMPAIGN_FILTER_STATUSES,
  CAMPAIGN_STATUSES,
  getCampaignChannelBadgeClass,
  getCampaignChannelColor,
  getCampaignChannelLabel,
  getCampaignStatusBadgeClass,
} from '../service/campaignService.js'
import { isFieldHidden } from '../service/crmService.js'
import { fetchSmsWalletOverview, formatGhs } from '../service/smsWalletService.js'
import { VISIBILITY_FILTER_OPTIONS } from '../utils/crmFormOptions.js'
import { formatDateOnly } from '../utils/formatters.js'

export function CampaignsPane({
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  initialViewId = null,
  initialPage = 1,
  onViewUrlChange,
  onPageUrlChange,
  quickCreateRequest = null,
  onClearQuickCreate,
  urlInspectRecordId = null,
  onInspectRecord,
  onCloseInspect,
  onOpenLinkedRecord,
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug
  const contactLabel = workspace?.contact_label || 'Contact'
  const contactPlural = workspace?.contact_plural_label || `${contactLabel}s`
  const roleName =
    permissions?.role_name || (permissions?.is_owner ? 'Owner' : 'Staff')

  const pane = useCrmRecordsPane({
    workspaceSlug,
    objectKey: 'campaign',
    permissions,
    permissionsRevision,
    enabled: true,
    initialPage,
    onPageUrlChange,
    urlInspectRecordId,
    onInspectRecord,
    onCloseInspect,
    needOptions: true,
    onAuditRecorded,
    onSessionExpired,
  })

  const fr = pane.fieldRights
  const hideChannel = isFieldHidden(fr, 'channel')
  const hideStatus = isFieldHidden(fr, 'status')
  const hideStartDate = isFieldHidden(fr, 'start_date')
  const hideEndDate = isFieldHidden(fr, 'end_date')
  const hideMembers = isFieldHidden(fr, 'members')

  const [createOpen, setCreateOpen] = useState(false)
  const [smsWallet, setSmsWallet] = useState(null)

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    function loadWallet() {
      fetchSmsWalletOverview(workspaceSlug)
        .then(({ response, data }) => {
          if (!cancelled && response.ok && data?.wallet) {
            setSmsWallet(data.wallet)
          }
        })
        .catch(() => {})
    }
    loadWallet()
    window.addEventListener('jojocrm:sms-wallet-updated', loadWallet)
    return () => {
      cancelled = true
      window.removeEventListener('jojocrm:sms-wallet-updated', loadWallet)
    }
  }, [workspaceSlug, permissionsRevision])

  const configuredChannels = useMemo(
    () => pane.optionsData?.constants?.campaign_channels || CAMPAIGN_CHANNELS,
    [pane.optionsData?.constants?.campaign_channels],
  )
  const configuredStatuses = useMemo(
    () => pane.optionsData?.constants?.campaign_statuses || CAMPAIGN_STATUSES,
    [pane.optionsData?.constants?.campaign_statuses],
  )

  const channelFilterOptions = useMemo(
    () => [
      { value: '', label: 'All channels' },
      ...configuredChannels.map((c) => ({ value: c.value, label: c.label })),
    ],
    [configuredChannels],
  )

  const statusFilterOptions = useMemo(() => {
    const base = pane.optionsData?.constants?.campaign_statuses || CAMPAIGN_STATUSES
    const merged = Array.from(new Set([...base, ...CAMPAIGN_FILTER_STATUSES]))
    return [
      { value: '', label: 'All statuses' },
      ...merged.map((s) => ({ value: s, label: s })),
    ]
  }, [pane.optionsData?.constants?.campaign_statuses])

  const channelMixSegments = useMemo(() => {
    if (hideChannel) return []
    const counts = pane.summary?.channel_counts || {}
    const total = configuredChannels.reduce(
      (sum, c) => sum + Number(counts[c.value] || 0),
      0,
    )
    return configuredChannels.map((c) => {
      const cnt = Number(counts[c.value] || 0)
      const pct = total > 0 ? (cnt / total) * 100 : 0
      return {
        key: c.value,
        name: c.label,
        count: cnt,
        pct,
        color: getCampaignChannelColor(c.value),
      }
    })
  }, [configuredChannels, pane.summary?.channel_counts, hideChannel])

  const columns = useMemo(() => {
    const cols = [{ key: 'name', label: 'Campaign', sortKey: 'name', fieldRightKey: 'name' }]
    if (!hideChannel) cols.push({ key: 'channel', label: 'Channel', sortKey: 'channel', fieldRightKey: 'channel' })
    if (!hideStartDate || !hideEndDate) {
      cols.push({ key: 'schedule', label: 'Schedule', sortKey: 'start_date', fieldRightKey: 'start_date' })
    }
    if (!hideMembers) cols.push({ key: 'members', label: 'Members' })
    if (!hideStatus) cols.push({ key: 'status', label: 'Status', sortKey: 'status', fieldRightKey: 'status' })
    cols.push({ key: 'sharing', label: 'Sharing' })
    cols.push({ key: 'action', label: 'Action', align: 'right' })
    return cols
  }, [hideChannel, hideStartDate, hideEndDate, hideMembers, hideStatus])

  const defaultColumnKeys = useMemo(() => columns.map((c) => c.key), [columns])

  const { listViewProps, savedViewBarProps, bulkActionBarProps } = usePaneViewProps({
    pane,
    workspaceSlug,
    objectKey: 'campaign',
    columns,
    defaultColumnKeys,
    initialViewId,
    onViewUrlChange,
    onSessionExpired,
  })

  const [handledQuickCreate, setHandledQuickCreate] = useState(null)
  if (
    quickCreateRequest &&
    quickCreateRequest !== handledQuickCreate &&
    quickCreateRequest.objectKey === 'campaign' &&
    pane.rights.canCreate
  ) {
    setHandledQuickCreate(quickCreateRequest)
    setCreateOpen(true)
  }

  useEffect(() => {
    if (handledQuickCreate && quickCreateRequest === handledQuickCreate) {
      onClearQuickCreate?.()
    }
  }, [handledQuickCreate, quickCreateRequest, onClearQuickCreate])

  return (
    <>
      <CrmListPage
        id="pane-campaigns"
        title="Campaigns"
        subtitle="One channel each (email, SMS, or phone-call tasks). Open a campaign to review and send."
        roleName={roleName}
        canRead={pane.rights.canRead}
        canCreate={pane.rights.canCreate}
        createLabel="New Campaign"
        onCreateClick={() => setCreateOpen(true)}
        csvConfig={{
          workspaceSlug: workspace?.slug,
          objectKey: 'campaign',
          objectLabel: 'Campaigns',
          permissions,
          onImported: pane.reload,
          onSessionExpired,
        }}
        stats={[
          {
            label: 'Visible campaigns',
            value: pane.totalCount,
            caption: 'Campaigns in this view',
          },
          ...(!hideStatus
            ? [
                {
                  label: 'Draft',
                  value: pane.summary?.draft_count ?? 0,
                  caption: 'Saved without sending',
                },
                {
                  label: 'Planned',
                  value: pane.summary?.planned_count ?? 0,
                  caption: 'Ready for upcoming window',
                },
                {
                  label: 'Sent',
                  value: pane.summary?.sent_count ?? 0,
                  caption: 'Executed campaigns',
                },
              ]
            : []),
          {
            label: 'SMS wallet',
            value: formatGhs(smsWallet?.balance_ghs || 0),
            caption: smsWallet?.approved_sender_id
              ? `Approved ID: ${smsWallet.approved_sender_id}`
              : smsWallet?.pending_sender_id
                ? `Sender ID pending: ${smsWallet.pending_sender_id}`
                : 'No approved Sender ID yet',
          },
        ]}
        extraContent={
          !hideChannel && channelMixSegments.length > 0 ? (
            <div className="crm-card px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="shrink-0 sm:w-40">
                <h3 className="text-xs font-semibold text-main leading-tight">
                  Channel mix
                </h3>
                <p className="text-[11px] text-sub leading-snug mt-0.5">
                  Email, SMS, and phone calls
                </p>
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="h-2.5 w-full rounded-full overflow-hidden crm-subtle flex">
                  {channelMixSegments.map((seg) =>
                    seg.pct > 0 ? (
                      <div
                        key={seg.key}
                        style={{
                          width: `${seg.pct}%`,
                          backgroundColor: seg.color,
                        }}
                        title={`${seg.name}: ${seg.count}`}
                      />
                    ) : null,
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                  {channelMixSegments.map((seg) => (
                    <span
                      key={seg.key}
                      className="inline-flex items-center gap-1.5 text-sub"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-medium text-main">{seg.name}</span>
                      <span className="num-tabular">({seg.count})</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null
        }
        toolbarCaption="Each campaign holds one channel, a schedule window, and a list of Leads and Contacts."
        searchValue={pane.search}
        onSearchChange={pane.setSearch}
        searchPlaceholder="Search campaigns..."
        tagFilterWorkspaceSlug={workspace?.slug}
        selectedTagIds={pane.filters.tag_ids ? String(pane.filters.tag_ids).split(',').filter(Boolean) : []}
        onTagFilterChange={(ids) => pane.updateFilter('tag_ids', ids.join(','))}
        filters={
          <>
            {!hideChannel ? (
              <div className="w-40">
                <Select
                  ariaLabel="Filter by channel"
                  value={pane.filters.channel || ''}
                  onChange={(val) => pane.updateFilter('channel', val)}
                  options={channelFilterOptions}
                />
              </div>
            ) : null}
            {!hideStatus ? (
              <div className="w-36">
                <Select
                  ariaLabel="Filter by campaign status"
                  value={pane.filters.status || ''}
                  onChange={(val) => pane.updateFilter('status', val)}
                  options={statusFilterOptions}
                />
              </div>
            ) : null}
            <div className="w-40">
              <Select
                ariaLabel="Filter by sharing"
                value={pane.filters.visibility || ''}
                onChange={(val) => pane.updateFilter('visibility', val)}
                options={VISIBILITY_FILTER_OPTIONS}
              />
            </div>
          </>
        }
        loading={pane.loading}
        error={pane.loadError}
        records={pane.records}
        emptyMessage="No campaigns yet."
        columns={columns}
        savedViewBar={<SavedViewBar {...savedViewBarProps} />}
        bulkActionBar={
          <BulkActionBar
            {...bulkActionBarProps}
            statusOptions={configuredStatuses}
          />
        }
        {...listViewProps}
        renderRow={(row, effectiveCols) => (
          <tr
            key={row.id}
            onClick={() => pane.openInspector(row.id)}
            className="hover:bg-slate-500/5 transition-colors cursor-pointer"
          >
            {listViewProps.selectable ? (
              <SelectRowCell
                checked={pane.selectedIds.includes(row.id)}
                onChange={() => pane.toggleSelected(row.id)}
                ariaLabel={`Select ${row.name || row.record_code}`}
              />
            ) : null}
            {effectiveCols.map((col) => {
              if (col.key === 'name') {
                return (
                  <td key={col.key} className="px-4 py-3 font-medium text-main">
                    <div>{row.name || row.record_code}</div>
                    <div className="text-[11px] text-sub num-tabular">
                      {row.record_code}
                    </div>
                    <RecordTagChips tags={row.tags} />
                  </td>
                )
              }
              if (col.key === 'channel') {
                return (
                  <td key={col.key} className="px-4 py-3">
                    <span className={getCampaignChannelBadgeClass(row.channel)}>
                      {getCampaignChannelLabel(row.channel)}
                    </span>
                  </td>
                )
              }
              if (col.key === 'schedule') {
                return (
                  <td key={col.key} className="px-4 py-3 text-sub num-tabular">
                    {[
                      !hideStartDate && row.start_date
                        ? formatDateOnly(row.start_date)
                        : '',
                      !hideEndDate && row.end_date
                        ? formatDateOnly(row.end_date)
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' to ') || '-'}
                  </td>
                )
              }
              if (col.key === 'members') {
                return (
                  <td key={col.key} className="px-4 py-3 font-medium text-main num-tabular">
                    {row.member_count ?? 0}
                  </td>
                )
              }
              if (col.key === 'status') {
                return (
                  <td key={col.key} className="px-4 py-3">
                    <span className={getCampaignStatusBadgeClass(row.status)}>
                      {row.status}
                    </span>
                  </td>
                )
              }
              if (col.key === 'sharing') {
                return (
                  <td key={col.key} className="px-4 py-3">
                    <SharingBadge record={row} />
                  </td>
                )
              }
              if (col.key === 'action') {
                return (
                  <td key={col.key} className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation()
                        pane.openInspector(row.id)
                      }}
                      className="px-2.5 py-1 text-[11px]"
                    >
                      Open
                    </Button>
                  </td>
                )
              }
              return null
            })}
          </tr>
        )}
        itemLabel="campaign"
        pluralLabel="campaigns"
      />

      <CampaignFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspace={workspace}
        workspaceSlug={workspaceSlug}
        user={user}
        permissions={permissions}
        fieldRights={fr}
        optionsData={pane.optionsData}
        onSubmitCreate={pane.createRecord}
        onSessionExpired={onSessionExpired}
      />

      <CampaignInspectorDrawer
        open={pane.inspectorOpen}
        onClose={pane.closeInspector}
        workspace={workspace}
        workspaceSlug={workspaceSlug}
        user={user}
        permissions={permissions}
        pane={pane}
        contactLabel={contactLabel}
        contactPlural={contactPlural}
        onOpenLinkedRecord={onOpenLinkedRecord}
        onCampaignMutated={pane.reload}
        onAuditRecorded={onAuditRecorded}
        onSessionExpired={onSessionExpired}
      />
    </>
  )
}
