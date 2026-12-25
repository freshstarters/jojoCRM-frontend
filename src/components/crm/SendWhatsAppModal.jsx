import { useEffect, useState } from 'react'
import { useToast } from '../../hooks/useToast.js'
import {
  fetchWhatsAppStatus,
  sendRecordWhatsApp,
} from '../../service/whatsappService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Subtabs } from '../Subtabs.jsx'

const WHATSAPP_MODE_TABS = [
  { id: 'text', label: 'Text' },
  { id: 'audio', label: 'Audio / Voice' },
  { id: 'template', label: 'Template' },
]

export function SendWhatsAppModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel,
  record,
  onSent,
  onSessionExpired,
}) {
  const { showToast } = useToast()
  const [loadedForOpen, setLoadedForOpen] = useState(false)
  const [connection, setConnection] = useState(null)
  const [mode, setMode] = useState('text')
  const [body, setBody] = useState('')
  const [audioFile, setAudioFile] = useState(null)
  const [templateName, setTemplateName] = useState('')
  const [templateLanguage, setTemplateLanguage] = useState('en_US')
  const [templateParams, setTemplateParams] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !workspaceSlug) return undefined
    let cancelled = false

    fetchWhatsAppStatus(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        setLoadedForOpen(true)
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not verify WhatsApp connection status.')
          return
        }
        setError('')
        setConnection(data?.whatsapp_connection || null)
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedForOpen(true)
          setError('Could not load WhatsApp connection status.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug, onSessionExpired])

  const statusLoading = open && !loadedForOpen

  function handleClose() {
    if (sending) return
    setLoadedForOpen(false)
    setError('')
    setBody('')
    setAudioFile(null)
    setTemplateName('')
    setTemplateLanguage('en_US')
    setTemplateParams('')
    setMode('text')
    onClose?.()
  }

  const recordPhone = (record?.phone || '').trim()
  const isConnected = Boolean(connection?.connected)

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending || !record?.id) return
    setError('')

    if (!isConnected) {
      setError('Connect a WhatsApp Business number in Settings > WhatsApp first.')
      return
    }
    if (!recordPhone) {
      setError('This record does not have a phone number.')
      return
    }

    if (mode === 'text' && !body.trim()) {
      setError('Enter a WhatsApp message before sending.')
      return
    }
    if (mode === 'audio') {
      if (!audioFile) {
        setError('Select an audio file to send.')
        return
      }
      if (audioFile.type && !audioFile.type.toLowerCase().startsWith('audio/')) {
        setError('Only audio files (audio/*) can be sent and stored.')
        return
      }
    }
    if (mode === 'template' && !templateName.trim()) {
      setError('Enter the approved Meta template name.')
      return
    }

    setSending(true)
    try {
      const payload =
        mode === 'template'
          ? {
              mode: 'template',
              template_name: templateName.trim(),
              template_language: templateLanguage.trim() || 'en_US',
              body_parameters: templateParams
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : {
              mode,
              body: body.trim(),
            }

      const { response, data } = await sendRecordWhatsApp(
        workspaceSlug,
        objectKey,
        record.id,
        payload,
        mode === 'audio' ? audioFile : null,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not send WhatsApp message.')
        return
      }
      showToast('WhatsApp message sent.', { tone: 'success' })
      onSent?.(data?.activity)
      handleClose()
    } catch {
      setError('Unable to reach the server while sending WhatsApp message.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`Send WhatsApp to ${record?.display_label || objectLabel}`}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={sending}
            onClick={handleClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="send-whatsapp-form"
            variant="primary"
            disabled={sending || statusLoading || !isConnected || !recordPhone}
            className="px-3 py-1.5 text-xs font-medium"
          >
            {sending ? 'Sending...' : 'Send WhatsApp'}
          </Button>
        </>
      }
    >
      <form id="send-whatsapp-form" onSubmit={handleSubmit} className="space-y-3">
        <FeedbackNotice message={error} tone="danger" />

        <div className="crm-subtle px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sub">To: </span>
            <span className="font-medium text-main num-tabular">
              {recordPhone || 'No phone number on record'}
            </span>
          </div>
          {statusLoading ? (
            <span className="text-[11px] text-sub">Checking WhatsApp...</span>
          ) : isConnected ? (
            <span className="badge badge-success num-tabular">
              From: {connection.display_phone_number || connection.phone_number_id}
            </span>
          ) : (
            <span className="badge badge-warn">WhatsApp not connected</span>
          )}
        </div>

        <Subtabs
          tabs={WHATSAPP_MODE_TABS}
          activeTab={mode}
          onChange={setMode}
        />

        {mode === 'text' ? (
          <div>
            <label htmlFor="wa-send-body" className="block text-[11px] font-medium text-sub mb-1">
              Message
            </label>
            <textarea
              id="wa-send-body"
              rows={4}
              maxLength={4096}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a WhatsApp message..."
              className="crm-input w-full px-3 py-2 text-xs resize-y"
            />
          </div>
        ) : null}

        {mode === 'audio' ? (
          <div className="space-y-2">
            <label htmlFor="wa-send-audio" className="block text-[11px] font-medium text-sub">
              Audio / voice recording (audio/* only)
            </label>
            <input
              id="wa-send-audio"
              type="file"
              accept="audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-sub"
            />
            <p className="text-[11px] text-sub">
              Only audio files are supported and stored in CRM file storage for inline timeline playback. Non-audio media is never stored.
            </p>
          </div>
        ) : null}

        {mode === 'template' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="wa-template-name" className="block text-[11px] font-medium text-sub mb-1">
                  Approved template name
                </label>
                <input
                  id="wa-template-name"
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. order_update"
                  className="crm-input w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="wa-template-lang" className="block text-[11px] font-medium text-sub mb-1">
                  Language code
                </label>
                <input
                  id="wa-template-lang"
                  type="text"
                  value={templateLanguage}
                  onChange={(e) => setTemplateLanguage(e.target.value)}
                  placeholder="en_US"
                  className="crm-input w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div>
              <label htmlFor="wa-template-params" className="block text-[11px] font-medium text-sub mb-1">
                Body parameters (comma-separated, optional)
              </label>
              <input
                id="wa-template-params"
                type="text"
                value={templateParams}
                onChange={(e) => setTemplateParams(e.target.value)}
                placeholder="e.g. Ama Mensah, INV-1042"
                className="crm-input w-full px-3 py-1.5 text-xs"
              />
            </div>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}
