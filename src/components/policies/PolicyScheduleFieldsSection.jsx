import { POLICY_BILLING_FREQUENCIES } from '../../service/commercialService.js'
import { isFieldHidden, isFieldReadOnly } from '../../service/crmService.js'
import { DatePicker } from '../DateTimePicker.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Select } from '../Select.jsx'
import { FieldLabel } from '../crm/FieldLabel.jsx'

export function PolicyScheduleFieldsSection({
  idPrefix,
  values,
  fieldRights = {},
  disabled = false,
  onChange,
}) {
  const hidePolicyNumber = isFieldHidden(fieldRights, 'policy_number')
  const hideTitle = isFieldHidden(fieldRights, 'title')
  const hideCarrier = isFieldHidden(fieldRights, 'carrier')
  const hideBillingFreq = isFieldHidden(fieldRights, 'billing_frequency')
  const hideCoverage = isFieldHidden(fieldRights, 'coverage_amount')
  const hideEffective = isFieldHidden(fieldRights, 'effective_date')
  const hideExpiry = isFieldHidden(fieldRights, 'expiry_date')
  const hideBeneficiary = isFieldHidden(fieldRights, 'beneficiary_summary')
  const hideClaims = isFieldHidden(fieldRights, 'claims_notes')

  const freqOptions = [
    { value: '', label: 'Select frequency' },
    ...POLICY_BILLING_FREQUENCIES.map((freq) => ({ value: freq, label: freq })),
  ]

  return (
    <div className="crm-subtle rounded-xl p-3 space-y-3 border crm-border">
      <div className="space-y-1">
        <h3 className="text-xs font-semibold text-main">Schedule &amp; Coverage</h3>
        <FeedbackNotice
          tone="info"
          message="Security policy: bank account numbers and KYC documents are strictly prohibited and rejected by API guards."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!hidePolicyNumber ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-policy-number`}
              label="Policy number"
              readOnly={isFieldReadOnly(fieldRights, 'policy_number')}
            />
            <input
              id={`${idPrefix}-policy-number`}
              type="text"
              value={values.policy_number || ''}
              placeholder="e.g. POL-GH-2026-001"
              disabled={disabled || isFieldReadOnly(fieldRights, 'policy_number')}
              onChange={(e) => onChange({ policy_number: e.target.value })}
              className="crm-input w-full px-3 py-1.5"
            />
          </div>
        ) : null}

        {!hideTitle ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-title`}
              label="Schedule title"
              readOnly={isFieldReadOnly(fieldRights, 'title')}
            />
            <input
              id={`${idPrefix}-title`}
              type="text"
              value={values.title || ''}
              placeholder="e.g. Commercial Fire & Theft Cover"
              disabled={disabled || isFieldReadOnly(fieldRights, 'title')}
              onChange={(e) => onChange({ title: e.target.value })}
              className="crm-input w-full px-3 py-1.5"
            />
          </div>
        ) : null}

        {!hideCarrier ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-carrier`}
              label="Carrier"
              readOnly={isFieldReadOnly(fieldRights, 'carrier')}
            />
            <input
              id={`${idPrefix}-carrier`}
              type="text"
              value={values.carrier || ''}
              placeholder="e.g. Star Assurance Ghana"
              disabled={disabled || isFieldReadOnly(fieldRights, 'carrier')}
              onChange={(e) => onChange({ carrier: e.target.value })}
              className="crm-input w-full px-3 py-1.5"
            />
          </div>
        ) : null}

        {!hideBillingFreq ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-billing-frequency`}
              label="Billing frequency"
              readOnly={isFieldReadOnly(fieldRights, 'billing_frequency')}
            />
            <Select
              id={`${idPrefix}-billing-frequency`}
              ariaLabel="Billing frequency"
              value={values.billing_frequency || ''}
              onChange={(val) => onChange({ billing_frequency: val })}
              options={freqOptions}
              disabled={disabled || isFieldReadOnly(fieldRights, 'billing_frequency')}
            />
          </div>
        ) : null}

        {!hideCoverage ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-coverage-amount`}
              label="Coverage amount (GHS)"
              readOnly={isFieldReadOnly(fieldRights, 'coverage_amount')}
            />
            <input
              id={`${idPrefix}-coverage-amount`}
              type="number"
              step="0.01"
              min="0"
              value={values.coverage_amount ?? ''}
              placeholder="0.00"
              disabled={disabled || isFieldReadOnly(fieldRights, 'coverage_amount')}
              onChange={(e) => onChange({ coverage_amount: e.target.value })}
              className="crm-input w-full px-3 py-1.5 num-tabular"
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!hideEffective ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-effective-date`}
              label="Effective date"
              readOnly={isFieldReadOnly(fieldRights, 'effective_date')}
            />
            <DatePicker
              id={`${idPrefix}-effective-date`}
              ariaLabel="Effective date"
              value={values.effective_date || ''}
              onChange={(val) => onChange({ effective_date: val })}
              disabled={disabled || isFieldReadOnly(fieldRights, 'effective_date')}
            />
          </div>
        ) : null}

        {!hideExpiry ? (
          <div className="space-y-1">
            <FieldLabel
              htmlFor={`${idPrefix}-expiry-date`}
              label="Expiry date"
              readOnly={isFieldReadOnly(fieldRights, 'expiry_date')}
            />
            <DatePicker
              id={`${idPrefix}-expiry-date`}
              ariaLabel="Expiry date"
              value={values.expiry_date || ''}
              onChange={(val) => onChange({ expiry_date: val })}
              disabled={disabled || isFieldReadOnly(fieldRights, 'expiry_date')}
            />
          </div>
        ) : null}
      </div>

      {!hideBeneficiary ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor={`${idPrefix}-beneficiary-summary`}
            label="Beneficiary summary"
            readOnly={isFieldReadOnly(fieldRights, 'beneficiary_summary')}
          />
          <textarea
            id={`${idPrefix}-beneficiary-summary`}
            rows={2}
            value={values.beneficiary_summary || ''}
            placeholder="Primary insured / beneficiary summary..."
            disabled={disabled || isFieldReadOnly(fieldRights, 'beneficiary_summary')}
            onChange={(e) => onChange({ beneficiary_summary: e.target.value })}
            className="crm-input w-full px-3 py-1.5"
          />
        </div>
      ) : null}

      {!hideClaims ? (
        <div className="space-y-1">
          <FieldLabel
            htmlFor={`${idPrefix}-claims-notes`}
            label="Claims notes"
            readOnly={isFieldReadOnly(fieldRights, 'claims_notes')}
          />
          <textarea
            id={`${idPrefix}-claims-notes`}
            rows={2}
            value={values.claims_notes || ''}
            placeholder="Claims contact, deductible, or incident instructions..."
            disabled={disabled || isFieldReadOnly(fieldRights, 'claims_notes')}
            onChange={(e) => onChange({ claims_notes: e.target.value })}
            className="crm-input w-full px-3 py-1.5"
          />
        </div>
      ) : null}
    </div>
  )
}
