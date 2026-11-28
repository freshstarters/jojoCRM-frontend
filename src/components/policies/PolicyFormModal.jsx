import { useState } from 'react'
import { POLICY_STATUSES, renewPolicyRecord } from '../../service/commercialService.js'
import {
  filterWritablePayload,
  isFieldHidden,
  isFieldReadOnly,
} from '../../service/crmService.js'
import { formatGhs } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { DatePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'
import { RecordRelationPicker } from '../crm/RecordRelationPicker.jsx'
import { RecordSharingControl } from '../crm/RecordSharingControl.jsx'
import { PolicyScheduleFieldsSection } from './PolicyScheduleFieldsSection.jsx'

function addDaysIso(isoDate, days) {
  const base = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return isoDate
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

function diffDaysIso(startIso, endIso) {
  const s = new Date(`${startIso}T00:00:00Z`)
  const e = new Date(`${endIso}T00:00:00Z`)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 365
  const days = Math.round((e.getTime() - s.getTime()) / 86400000)
  return days > 0 ? days : 365
}

function buildInitialForm(prefill = null, renewPolicy = null) {
  const today = new Date().toISOString().slice(0, 10)
  if (renewPolicy) {
    const nextEffective = renewPolicy.expiry_date
      ? addDaysIso(renewPolicy.expiry_date, 1)
      : renewPolicy.renewal_date
        ? addDaysIso(renewPolicy.renewal_date, 1)
        : today
    const duration =
      renewPolicy.effective_date && renewPolicy.expiry_date
        ? diffDaysIso(renewPolicy.effective_date, renewPolicy.expiry_date)
        : 365
    const nextExpiry = addDaysIso(nextEffective, duration)
    const nextRenewal = addDaysIso(nextExpiry, -30)
    const priorRef = renewPolicy.policy_number || renewPolicy.record_code || renewPolicy.title || 'prior policy'
    const baseTitle = renewPolicy.title || ''
    return {
      policy_number: '',
      title: baseTitle ? `${baseTitle} (Renewal)` : '',
      product_id: renewPolicy.product_id ? String(renewPolicy.product_id) : '',
      product_name: renewPolicy.product_name || '',
      carrier: renewPolicy.carrier || '',
      account_id: renewPolicy.account_id ? String(renewPolicy.account_id) : '',
      contact_id: renewPolicy.contact_id ? String(renewPolicy.contact_id) : '',
      premium: renewPolicy.premium ?? '',
      billing_frequency: renewPolicy.billing_frequency || '',
      coverage_amount: renewPolicy.coverage_amount ?? '',
      effective_date: nextEffective,
      expiry_date: nextExpiry,
      status: 'Active',
      renewal_date: nextRenewal,
      beneficiary_summary: renewPolicy.beneficiary_summary || '',
      claims_notes: renewPolicy.claims_notes || '',
      notes: renewPolicy.notes
        ? `Renewed from ${priorRef}. ${renewPolicy.notes}`
        : `Renewed from ${priorRef}.`,
      visibility: renewPolicy.visibility || 'workspace',
      shared_role_id: renewPolicy.shared_role_id ? String(renewPolicy.shared_role_id) : '',
    }
  }
  return {
    policy_number: '',
    title: '',
    product_id: '',
    product_name: '',
    carrier: '',
    account_id: prefill?.account_id ? String(prefill.account_id) : '',
    contact_id: prefill?.contact_id ? String(prefill.contact_id) : '',
    premium: '',
    billing_frequency: '',
    coverage_amount: '',
    effective_date: '',
    expiry_date: '',
    status: 'Active',
    renewal_date: addDaysIso(today, 365),
    beneficiary_summary: '',
    claims_notes: '',
    notes: '',
    visibility: 'workspace',
    shared_role_id: '',
  }
}

export function PolicyFormModal({
  open,
  onClose,
  workspace,
  workspaceSlug,
  fieldRights = {},
  optionsData = {},
  contactLabel = 'Contact',
  contactPlural = 'Contacts',
  prefill = null,
  renewPolicy = null,
  onSubmitCreate,
  onRenewed,
  onSessionExpired,
}) {
  const enabledKeys = new Set(workspace?.enabled_object_keys || [])
  const productEnabled = enabledKeys.has('product')
  const isRenew = Boolean(renewPolicy?.id)
  const prefillSource = renewPolicy || prefill

  const [form, setForm] = useState(() => buildInitialForm(prefill, renewPolicy))
  const [pickedProduct, setPickedProduct] = useState(() => renewPolicy?.product || null)
  const [pickedAccount, setPickedAccount] = useState(() => prefillSource?.account || null)
  const [pickedContact, setPickedContact] = useState(() => prefillSource?.contact || null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [prevSessionKey, setPrevSessionKey] = useState('')

  const sessionKey = open
    ? renewPolicy?.id
      ? `renew-${renewPolicy.id}`
      : `${prefill?.account_id || ''}:${prefill?.contact_id || ''}:new`
    : ''
  if (open && sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey)
    setForm(buildInitialForm(prefill, renewPolicy))
    setPickedProduct(renewPolicy?.product || null)
    setPickedAccount(prefillSource?.account || null)
    setPickedContact(prefillSource?.contact || null)
    setError('')
  } else if (!open && prevSessionKey) {
    setPrevSessionKey('')
  }

  const hideProduct = isFieldHidden(fieldRights, 'product')
  const hideAccount = isFieldHidden(fieldRights, 'account')
  const hideContact = isFieldHidden(fieldRights, 'contact')
  const hidePremium = isFieldHidden(fieldRights, 'premium')
  const hideStatus = isFieldHidden(fieldRights, 'status')
  const hideRenewal = isFieldHidden(fieldRights, 'renewal_date')
  const hideNotes = isFieldHidden(fieldRights, 'notes')

  const allContacts = optionsData.contacts || []
  const compatibleFallbackContacts = form.account_id
    ? allContacts.filter(
        (c) => !c.account_id || String(c.account_id) === String(form.account_id),
      )
    : allContacts

  const statusOptions = (optionsData.constants?.policy_statuses || POLICY_STATUSES).map(
    (s) => ({ value: s, label: s }),
  )

  function handleProductSelect(val, rec) {
    setPickedProduct(rec || null)
    setForm((f) => ({
      ...f,
      product_id: val,
      product_name: rec ? rec.name || '' : f.product_name,
      premium:
        rec && (!f.premium || f.premium === '') && rec.unit_price !== undefined
          ? Number(rec.unit_price).toFixed(2)
          : f.premium,
    }))
  }

  function handleAccountOrContactChange(field, val, rec) {
    if (field === 'account_id') {
      setPickedAccount(rec || null)
      let nextContactId = form.contact_id
      if (val && form.contact_id) {
        const currentCon =
          (pickedContact?.id === Number(form.contact_id) ? pickedContact : null) ||
          allContacts.find((c) => String(c.id) === String(form.contact_id))
        if (currentCon?.account_id && String(currentCon.account_id) !== String(val)) {
          nextContactId = ''
          setPickedContact(null)
        }
      }
      setForm((f) => ({ ...f, account_id: val, contact_id: nextContactId }))
      return
    }
    setPickedContact(rec || null)
    const nextAccId = rec?.account_id ? String(rec.account_id) : form.account_id
    if (rec?.account_id && rec?.account) {
      setPickedAccount(rec.account)
    }
    setForm((f) => ({ ...f, contact_id: val, account_id: nextAccId }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!hideProduct && !form.product_id && !form.product_name.trim()) {
      setError('Select or enter a finance product.')
      return
    }
    if (!hideAccount && !hideContact && !form.account_id && !form.contact_id) {
      setError(`Link this policy to an Account or ${contactLabel}.`)
      return
    }
    if (!hidePremium && form.premium === '') {
      setError('Premium (GHS) is required.')
      return
    }
    if (!hideRenewal && !form.renewal_date) {
      setError('Renewal date is required.')
      return
    }

    const raw = {
      policy_number: form.policy_number.trim(),
      title: form.title.trim(),
      product_id: form.product_id ? Number(form.product_id) : null,
      product_name: form.product_name.trim(),
      carrier: form.carrier.trim(),
      account_id: form.account_id ? Number(form.account_id) : null,
      contact_id: form.contact_id ? Number(form.contact_id) : null,
      premium: form.premium,
      billing_frequency: form.billing_frequency,
      coverage_amount: form.coverage_amount === '' ? null : form.coverage_amount,
      effective_date: form.effective_date || null,
      expiry_date: form.expiry_date || null,
      status: form.status,
      renewal_date: form.renewal_date,
      beneficiary_summary: form.beneficiary_summary,
      claims_notes: form.claims_notes,
      notes: form.notes,
    }

    const payload = filterWritablePayload(raw, fieldRights, {
      product_id: 'product',
      product_name: 'product',
      account_id: 'account',
      contact_id: 'contact',
    })
    payload.visibility = form.visibility
    if (form.visibility === 'role' && form.shared_role_id) {
      payload.shared_role_id = Number(form.shared_role_id)
    }

    setSubmitting(true)
    try {
      if (isRenew) {
        const { response, data } = await renewPolicyRecord(
          workspaceSlug,
          renewPolicy.id,
          payload,
        )
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || data?.detail || 'Could not renew policy.')
          return
        }
        onRenewed?.(data)
        onClose()
        return
      }

      const res = await onSubmitCreate(payload)
      if (!res?.ok) {
        setError(res?.error || 'Could not create policy.')
        return
      }
      setForm(buildInitialForm(null))
      setPickedProduct(null)
      setPickedAccount(null)
      setPickedContact(null)
      onClose()
    } catch {
      setError('Network error while creating policy.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title={isRenew ? 'Renew Policy' : 'New Policy'}
      subtitle={
        isRenew
          ? `Pre-filled from "${renewPolicy.title || renewPolicy.policy_number || renewPolicy.record_code}". Saving marks the prior policy Renewed.`
          : `Record a finance product, premium, status, and renewal linked to an Account or ${contactLabel.toLowerCase()}.`
      }
      maxWidthClass="max-w-xl"
      onClose={() => {
        if (!submitting) onClose()
      }}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={onClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="policy-create-form"
            variant="primary"
            disabled={submitting}
            className="px-3 py-1.5 text-xs font-semibold"
          >
            {submitting ? 'Saving...' : 'Save Policy'}
          </Button>
        </>
      }
    >
      <form id="policy-create-form" onSubmit={handleSubmit} className="space-y-3 text-xs">
        <FeedbackNotice tone="danger" message={error} />

        {!hideProduct ? (
          <div className="space-y-2">
            {productEnabled ? (
              <div className="space-y-1">
                <FieldLabel
                  htmlFor="new-policy-product-picker"
                  label="Catalog Product (optional)"
                  readOnly={isFieldReadOnly(fieldRights, 'product')}
                />
                <RecordRelationPicker
                  id="new-policy-product-picker"
                  ariaLabel="Catalog Product"
                  workspaceSlug={workspaceSlug}
                  objectKey="product"
                  objectPluralLabel="Products"
                  value={form.product_id}
                  selectedRecord={pickedProduct}
                  fallbackOptions={optionsData.products || []}
                  allowEmpty
                  emptyLabel="Custom finance product"
                  searchPlaceholder="Search Products..."
                  getOptionMeta={(p) =>
                    [p.sku, p.unit_price !== undefined ? formatGhs(p.unit_price) : '']
                      .filter(Boolean)
                      .join(' · ')
                  }
                  onChange={handleProductSelect}
                  disabled={submitting || isFieldReadOnly(fieldRights, 'product')}
                  onSessionExpired={onSessionExpired}
                />
              </div>
            ) : null}

            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-policy-product-name"
                label="Finance product name"
                readOnly={isFieldReadOnly(fieldRights, 'product')}
              />
              <input
                id="new-policy-product-name"
                type="text"
                required={!isFieldReadOnly(fieldRights, 'product') && !form.product_id}
                value={form.product_name}
                onChange={(e) => setForm((f) => ({ ...f, product_name: e.target.value }))}
                placeholder="e.g. SME Advisory Retainer or Motor Comprehensive"
                disabled={submitting || isFieldReadOnly(fieldRights, 'product')}
                className="crm-input w-full px-3 py-2"
              />
            </div>
          </div>
        ) : null}

        {!hideAccount || !hideContact ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!hideAccount ? (
              <div className="space-y-1">
                <FieldLabel
                  htmlFor="new-policy-account"
                  label="Account"
                  readOnly={isFieldReadOnly(fieldRights, 'account')}
                />
                <RecordRelationPicker
                  id="new-policy-account"
                  ariaLabel="Account"
                  workspaceSlug={workspaceSlug}
                  objectKey="account"
                  objectPluralLabel="Accounts"
                  value={form.account_id}
                  selectedRecord={pickedAccount}
                  fallbackOptions={optionsData.accounts || []}
                  allowEmpty
                  emptyLabel="Optional Account"
                  searchPlaceholder="Search Accounts..."
                  getOptionMeta={(acc) => acc.city || acc.email || ''}
                  onChange={(val, rec) =>
                    handleAccountOrContactChange('account_id', val, rec)
                  }
                  disabled={submitting || isFieldReadOnly(fieldRights, 'account')}
                  onSessionExpired={onSessionExpired}
                />
              </div>
            ) : null}

            {!hideContact ? (
              <div className="space-y-1">
                <FieldLabel
                  htmlFor="new-policy-contact"
                  label={contactLabel}
                  readOnly={isFieldReadOnly(fieldRights, 'contact')}
                />
                <RecordRelationPicker
                  id="new-policy-contact"
                  ariaLabel={contactLabel}
                  workspaceSlug={workspaceSlug}
                  objectKey="contact"
                  objectPluralLabel={contactPlural}
                  value={form.contact_id}
                  selectedRecord={pickedContact}
                  fallbackOptions={compatibleFallbackContacts}
                  queryParams={
                    form.account_id ? { compatible_account_id: form.account_id } : undefined
                  }
                  allowEmpty
                  emptyLabel={`Optional ${contactLabel}`}
                  searchPlaceholder={`Search ${contactPlural}...`}
                  getOptionMeta={(c) => c.email || c.phone || ''}
                  onChange={(val, rec) =>
                    handleAccountOrContactChange('contact_id', val, rec)
                  }
                  disabled={submitting || isFieldReadOnly(fieldRights, 'contact')}
                  onSessionExpired={onSessionExpired}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {!hidePremium ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-policy-premium"
                label="Premium (GHS)"
                readOnly={isFieldReadOnly(fieldRights, 'premium')}
              />
              <input
                id="new-policy-premium"
                type="number"
                step="0.01"
                min="0"
                required={!isFieldReadOnly(fieldRights, 'premium')}
                value={form.premium}
                onChange={(e) => setForm((f) => ({ ...f, premium: e.target.value }))}
                placeholder="0.00"
                disabled={submitting || isFieldReadOnly(fieldRights, 'premium')}
                className="crm-input w-full px-3 py-2 num-tabular"
              />
            </div>
          ) : null}

          {!hideStatus ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-policy-status"
                label="Status"
                readOnly={isFieldReadOnly(fieldRights, 'status')}
              />
              <Select
                id="new-policy-status"
                ariaLabel="Policy status"
                value={form.status}
                onChange={(val) => setForm((f) => ({ ...f, status: val }))}
                options={statusOptions}
                disabled={submitting || isFieldReadOnly(fieldRights, 'status')}
              />
            </div>
          ) : null}

          {!hideRenewal ? (
            <div className="space-y-1">
              <FieldLabel
                htmlFor="new-policy-renewal"
                label="Renewal date"
                readOnly={isFieldReadOnly(fieldRights, 'renewal_date')}
              />
              <DatePicker
                id="new-policy-renewal"
                ariaLabel="Renewal date"
                value={form.renewal_date}
                onChange={(val) => setForm((f) => ({ ...f, renewal_date: val }))}
                disabled={submitting || isFieldReadOnly(fieldRights, 'renewal_date')}
              />
            </div>
          ) : null}
        </div>

        {!hideNotes ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor="new-policy-notes"
              label="Notes"
              readOnly={isFieldReadOnly(fieldRights, 'notes')}
            />
            <textarea
              id="new-policy-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Optional coverage summary or renewal notes (no bank account or KYC details)..."
              disabled={submitting || isFieldReadOnly(fieldRights, 'notes')}
              className="crm-input w-full px-3 py-2"
            />
          </div>
        ) : null}

        <PolicyScheduleFieldsSection
          idPrefix="new-policy"
          values={form}
          fieldRights={fieldRights}
          disabled={submitting}
          onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
        />

        <RecordSharingControl
          idPrefix="new-policy-sharing"
          visibility={form.visibility}
          sharedRoleId={form.shared_role_id}
          roles={optionsData.roles || []}
          disabled={submitting}
          onChange={(next) => setForm((f) => ({ ...f, ...next }))}
        />
      </form>
    </Modal>
  )
}
