import { useMemo, useState } from 'react'
import { useToast } from '../../hooks/useToast.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'
import {
  downloadImportErrorsCsv,
  executeCsvImport,
  previewCsvImport,
} from '../../service/csvService.js'

export function CsvImportModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel = 'Record',
  onImportComplete,
  onSessionExpired,
}) {
  const { showToast } = useToast()
  const [step, setStep] = useState('select') // 'select' | 'map' | 'result'
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewData, setPreviewData] = useState(null)
  const [mapping, setMapping] = useState({})
  const [resultData, setResultData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function resetState() {
    setStep('select')
    setSelectedFile(null)
    setPreviewData(null)
    setMapping({})
    setResultData(null)
    setLoading(false)
    setError('')
  }

  function handleClose() {
    if (loading) return
    resetState()
    onClose?.()
  }

  const targetFieldOptions = useMemo(() => {
    const fields = previewData?.target_fields || []
    return [
      { value: '', label: '-- Skip column --' },
      ...fields.map((f) => ({
        value: f.key,
        label: f.required ? `${f.label} *` : f.label,
      })),
    ]
  }, [previewData?.target_fields])

  const mappedCount = useMemo(
    () => Object.values(mapping).filter(Boolean).length,
    [mapping],
  )

  async function handlePreviewSubmit(event) {
    event?.preventDefault()
    if (!selectedFile) {
      setError('Select a CSV file to preview.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { response, data } = await previewCsvImport(
        workspaceSlug,
        objectKey,
        selectedFile,
      )
      if (response.status === 401) {
        onSessionExpired?.()
        return
      }
      if (!response.ok) {
        setError(data.error || 'Unable to preview CSV file.')
        return
      }
      setPreviewData(data)
      setMapping(data.suggested_mapping || {})
      setStep('map')
    } catch {
      setError('Network error while previewing CSV file.')
    } finally {
      setLoading(false)
    }
  }

  function handleMappingChange(csvHeader, nextTargetKey) {
    setMapping((prev) => {
      const updated = { ...prev }
      if (nextTargetKey) {
        for (const [hdr, val] of Object.entries(updated)) {
          if (hdr !== csvHeader && val === nextTargetKey) {
            updated[hdr] = ''
          }
        }
      }
      updated[csvHeader] = nextTargetKey
      return updated
    })
  }

  async function handleExecuteImport() {
    if (!selectedFile) return
    if (mappedCount === 0) {
      setError('Map at least one CSV column before importing.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { response, data } = await executeCsvImport(
        workspaceSlug,
        objectKey,
        selectedFile,
        mapping,
      )
      if (response.status === 401) {
        onSessionExpired?.()
        return
      }
      if (!response.ok) {
        setError(data.error || 'Unable to import CSV rows.')
        return
      }
      setResultData(data)
      setStep('result')
      const createdCount = Number(data.created_count || 0)
      const mergedCount = Number(data.merged_count || 0)
      const errorCount = Array.isArray(data.errors) ? data.errors.length : Number(data.error_count || 0)
      if (createdCount > 0) {
        onImportComplete?.(data)
        showToast(
          errorCount > 0
            ? `Imported ${createdCount} record(s) with ${errorCount} error(s).`
            : `Imported ${createdCount} record(s).`,
          { tone: errorCount > 0 ? 'warn' : 'success' },
        )
      } else if (errorCount > 0) {
        showToast(`Import finished with ${errorCount} error(s).`, { tone: 'warn' })
      }
    } catch {
      setError('Network error while importing CSV rows.')
    } finally {
      setLoading(false)
    }
  }

  const footer =
    step === 'select' ? (
      <>
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={handleClose}
          className="px-3 py-1.5 text-xs"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={loading || !selectedFile}
          onClick={handlePreviewSubmit}
          className="px-3 py-1.5 text-xs"
        >
          {loading ? 'Reading CSV...' : 'Preview mapping'}
        </Button>
      </>
    ) : step === 'map' ? (
      <>
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => {
            setError('')
            setStep('select')
          }}
          className="px-3 py-1.5 text-xs"
        >
          Back
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={handleClose}
          className="px-3 py-1.5 text-xs"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={loading || mappedCount === 0}
          onClick={handleExecuteImport}
          className="px-3 py-1.5 text-xs"
        >
          {loading
            ? 'Importing...'
            : `Import ${previewData?.total_rows ?? 0} rows`}
        </Button>
      </>
    ) : (
      <>
        {Array.isArray(resultData?.errors) && resultData.errors.length > 0 ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => downloadImportErrorsCsv(resultData.errors, objectKey)}
            className="px-3 py-1.5 text-xs"
          >
            Download error CSV
          </Button>
        ) : null}
        <Button
          type="button"
          variant="primary"
          onClick={handleClose}
          className="px-3 py-1.5 text-xs"
        >
          Done
        </Button>
      </>
    )

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`Import ${objectLabel} CSV`}
      subtitle={
        step === 'select'
          ? 'Upload a UTF-8 CSV file to preview and map columns.'
          : step === 'map'
            ? `Review column mappings for ${previewData?.total_rows ?? 0} rows before creating records.`
            : 'Import summary and row-level validation results.'
      }
      maxWidthClass="max-w-2xl"
      footer={footer}
    >
      <div className="space-y-4">
        <FeedbackNotice tone="danger" message={error} />

        {step === 'select' ? (
          <form onSubmit={handlePreviewSubmit} className="space-y-3">
            <div className="crm-subtle p-4 space-y-2">
              <label
                htmlFor="csvImportFileInput"
                className="block text-xs font-medium text-main"
              >
                CSV file
              </label>
              <input
                id="csvImportFileInput"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  setError('')
                  setSelectedFile(e.target.files?.[0] || null)
                }}
                className="block w-full text-xs text-body file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--border-color)] file:text-xs file:font-medium file:bg-[var(--bg-surface)] file:text-[var(--text-primary)] cursor-pointer"
              />
              <p className="text-[11px] text-sub">
                Maximum 5 MB and 5,000 rows per upload. Required fields are validated per row; failed rows are reported without stopping valid rows.
              </p>
            </div>
          </form>
        ) : null}

        {step === 'map' && previewData ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-sub">
                File: <strong className="text-main">{selectedFile?.name}</strong>
              </span>
              <span className="badge badge-info num-tabular">
                {previewData.total_rows} data {previewData.total_rows === 1 ? 'row' : 'rows'}
              </span>
            </div>

            <div className="border crm-border rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b crm-border text-[11px] font-semibold uppercase text-sub crm-subtle">
                    <th className="py-2.5 px-3 font-medium">CSV column</th>
                    <th className="py-2.5 px-3 font-medium">Sample value</th>
                    <th className="py-2.5 px-3 font-medium">Target field</th>
                  </tr>
                </thead>
                <tbody className="divide-y crm-border text-xs">
                  {(previewData.headers || []).map((header) => {
                    const sampleVal =
                      previewData.sample_rows?.[0]?.[header] ?? ''
                    return (
                      <tr key={header}>
                        <td className="py-2 px-3 font-medium text-main">
                          {header}
                        </td>
                        <td className="py-2 px-3 text-sub max-w-[12rem] truncate">
                          {sampleVal || <span className="italic">empty</span>}
                        </td>
                        <td className="py-2 px-3">
                          <Select
                            ariaLabel={`Map ${header}`}
                            value={mapping[header] ?? ''}
                            onChange={(val) => handleMappingChange(header, val)}
                            options={targetFieldOptions}
                            className="w-full text-xs"
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {Array.isArray(previewData.sample_rows) &&
            previewData.sample_rows.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase text-sub">
                  Sample rows (first {previewData.sample_rows.length})
                </p>
                <div className="border crm-border rounded-lg overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b crm-border crm-subtle text-sub">
                        {(previewData.headers || []).map((hdr) => (
                          <th key={hdr} className="py-1.5 px-2.5 font-medium whitespace-nowrap">
                            {hdr}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y crm-border">
                      {previewData.sample_rows.map((row, idx) => (
                        <tr key={idx}>
                          {(previewData.headers || []).map((hdr) => (
                            <td key={hdr} className="py-1.5 px-2.5 text-body whitespace-nowrap max-w-[10rem] truncate">
                              {row[hdr] || ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 'result' && resultData ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-success num-tabular">
                {resultData.created_count} created
              </span>
              {Number(resultData.merged_count || 0) > 0 ? (
                <span className="badge badge-info num-tabular">
                  {resultData.merged_count} auto-merged
                </span>
              ) : null}
              <span
                className={`badge num-tabular ${
                  resultData.failed_count > 0 ? 'badge-danger' : 'badge-neutral'
                }`}
              >
                {resultData.failed_count} failed
              </span>
              <span className="text-xs text-sub num-tabular">
                of {resultData.total_rows} total rows
              </span>
            </div>

            {Array.isArray(resultData.errors) && resultData.errors.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-main">
                  Validation errors ({resultData.errors.length})
                </p>
                <div className="border crm-border rounded-lg overflow-x-auto max-h-64">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b crm-border text-[11px] font-semibold uppercase text-sub crm-subtle">
                        <th className="py-2 px-3 font-medium">Row</th>
                        <th className="py-2 px-3 font-medium">Field</th>
                        <th className="py-2 px-3 font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y crm-border text-xs">
                      {resultData.errors.map((err, idx) => (
                        <tr key={`${err.row_number}-${err.field}-${idx}`}>
                          <td className="py-2 px-3 font-medium text-main num-tabular whitespace-nowrap">
                            Row {err.row_number}
                          </td>
                          <td className="py-2 px-3 text-sub whitespace-nowrap">
                            {err.field}
                          </td>
                          <td className="py-2 px-3 text-body">
                            {err.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="crm-subtle px-3.5 py-3 text-xs text-sub">
                All rows passed validation and were imported.
              </div>
            )}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
