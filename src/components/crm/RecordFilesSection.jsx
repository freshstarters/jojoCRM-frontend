import { useRef, useState } from 'react'
import {
  deleteRecordFile,
  fetchRecordFiles,
  formatFileSize,
  getRecordFileDownloadUrl,
  uploadRecordFile,
} from '../../service/fileAndTagService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { useToast } from '../../hooks/useToast.js'

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024

export function RecordFilesSection({
  workspaceSlug,
  objectKey,
  recordId,
  files = [],
  filesReadable = true,
  canUpload = false,
  userTimezone = 'Africa/Accra',
  onFilesChanged,
  onSessionExpired,
}) {
  const [itemsOverride, setItemsOverride] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [errorState, setErrorState] = useState({ recordId: null, message: '' })
  const [noticeState, setNoticeState] = useState({ recordId: null, message: '' })
  const fileInputRef = useRef(null)
  const { showToast } = useToast()

  const items =
    itemsOverride &&
    itemsOverride.recordId === recordId &&
    itemsOverride.filesProp === files
      ? itemsOverride.items
      : Array.isArray(files)
        ? files
        : []

  const error = errorState.recordId === recordId ? errorState.message : ''
  const notice = noticeState.recordId === recordId ? noticeState.message : ''

  function setItems(next) {
    setItemsOverride({ recordId, filesProp: files, items: next })
  }

  function setError(message) {
    setErrorState({ recordId, message })
  }

  function setNotice(message) {
    setNoticeState({ recordId, message })
  }

  if (!filesReadable) {
    return null
  }

  async function handleFilesSelected(fileList) {
    const file = fileList?.[0]
    if (!file || uploading) return
    setError('')
    setNotice('')

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('File exceeds the maximum allowed size of 100 MB.')
      return
    }

    setUploading(true)
    const { response, data } = await uploadRecordFile(
      workspaceSlug,
      objectKey,
      recordId,
      file,
    )
    setUploading(false)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not upload file attachment.')
      return
    }
    const next = Array.isArray(data.files) ? data.files : items
    setItems(next)
    setNotice(`Uploaded ${file.name}.`)
    onFilesChanged?.(next)
  }

  async function handleRefresh() {
    setError('')
    const { response, data } = await fetchRecordFiles(workspaceSlug, objectKey, recordId)
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not load files.')
      return
    }
    const next = Array.isArray(data.files) ? data.files : []
    setItems(next)
    onFilesChanged?.(next)
  }

  async function handleDelete(fileItem) {
    if (deletingId) return
    setDeletingId(fileItem.id)
    setError('')
    setNotice('')
    const { response, data } = await deleteRecordFile(
      workspaceSlug,
      objectKey,
      recordId,
      fileItem.id,
    )
    setDeletingId(null)
    if (response.status === 401) {
      onSessionExpired?.()
      return
    }
    if (!response.ok) {
      setError(data?.error || 'Could not delete file.')
      return
    }
    const next = Array.isArray(data.files)
      ? data.files
      : items.filter((f) => f.id !== fileItem.id)
    setItems(next)
    setNotice(`Removed ${fileItem.name}.`)
    onFilesChanged?.(next)
  }

  return (
    <div className="crm-card p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-main">
            Files ({items.length})
          </h3>
          <p className="text-[11px] text-sub">
            Cloudflare R2 attachments (max 100 MB per file).
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            onClick={handleRefresh}
            className="px-2 py-1 text-[11px]"
          >
            Refresh
          </Button>
          {canUpload ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 text-[11px] font-medium"
              >
                {uploading ? 'Uploading...' : 'Attach file'}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {canUpload ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragActive(false)
            handleFilesSelected(e.dataTransfer?.files)
          }}
          className={`rounded-lg border border-dashed px-3 py-2 text-[11px] text-sub text-center transition-colors ${
            dragActive ? 'border-blue-500 bg-blue-500/5 text-main' : 'crm-border'
          }`}
        >
          {uploading
            ? 'Streaming file to Cloudflare R2...'
            : 'Drop a file here or click Attach file (up to 100 MB).'}
        </div>
      ) : null}

      <FeedbackNotice tone="danger" message={error} />
      <FeedbackNotice tone="success" message={notice} />

      {items.length === 0 ? (
        <p className="text-xs text-sub">No files attached yet.</p>
      ) : (
        <div className="divide-y crm-border border crm-border rounded-lg overflow-hidden">
          {items.map((fileItem) => (
            <div
              key={fileItem.id}
              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-main truncate">{fileItem.name}</p>
                <p className="text-[11px] text-sub num-tabular">
                  {formatFileSize(fileItem.file_size)}
                  {fileItem.uploaded_by?.name ? ` · ${fileItem.uploaded_by.name}` : ''}
                  {fileItem.created_at
                    ? ` · ${formatDateTime(fileItem.created_at, userTimezone)}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={getRecordFileDownloadUrl(
                    workspaceSlug,
                    objectKey,
                    recordId,
                    fileItem.id,
                  )}
                  download={fileItem.name}
                  className="btn-secondary px-2 py-1 text-[11px] inline-flex items-center"
                >
                  Download
                </a>
                {canUpload ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={deletingId === fileItem.id}
                    onClick={() => handleDelete(fileItem)}
                    className="px-2 py-1 text-[11px] text-rose-600"
                  >
                    {deletingId === fileItem.id ? '...' : 'Delete'}
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
