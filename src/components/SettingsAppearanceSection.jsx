import { useCallback, useEffect, useState } from 'react'
import {
  deleteWorkspaceLogo,
  fetchWorkspaceTheme,
  updatePersonalAppearance,
  updateWorkspaceTheme,
  uploadWorkspaceLogo,
} from '../service/themeService.js'
import {
  ACCENT_PRESET_OPTIONS,
  FONT_OPTIONS,
  applyEffectiveTheme,
  isValidHexColor,
} from '../utils/theme.js'
import { Button } from './Button.jsx'
import { Card } from './Card.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'
import { Select } from './Select.jsx'
import { WorkspaceLogoMark } from './WorkspaceLogoMark.jsx'

function ColorTokenField({
  id,
  label,
  value,
  fallbackHex,
  disabled,
  error,
  onChange,
}) {
  const pickerValue = isValidHexColor(value) ? value : fallbackHex
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-main">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={pickerValue}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-8 w-10 rounded border crm-border bg-transparent cursor-pointer shrink-0 p-0.5 disabled:opacity-50"
        />
        <input
          id={id}
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={fallbackHex}
          className="crm-input w-full px-2.5 py-1.5 text-xs font-mono"
        />
      </div>
      {error ? (
        <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  )
}

export function SettingsAppearanceSection({
  workspace,
  themeData: initialThemeData,
  onThemeUpdated,
  onAuditRecorded,
  onSessionExpired,
}) {
  const slug = workspace?.slug || ''
  const [themeData, setThemeData] = useState(initialThemeData || null)
  const [loadedSlug, setLoadedSlug] = useState(initialThemeData ? slug : '')
  const loading = Boolean(slug && !initialThemeData && loadedSlug !== slug)
  const [loadError, setLoadError] = useState('')

  // Personal appearance state
  const [personalMode, setPersonalMode] = useState(
    initialThemeData?.personal_preferences?.mode || '',
  )
  const [personalAccent, setPersonalAccent] = useState(
    initialThemeData?.personal_preferences?.accent_preset || '',
  )
  const [personalFont, setPersonalFont] = useState(
    initialThemeData?.personal_preferences?.font_key || '',
  )
  const [savingPersonal, setSavingPersonal] = useState(false)
  const [personalStatus, setPersonalStatus] = useState('')
  const [personalError, setPersonalError] = useState('')

  // Workspace theme state
  const [presetKey, setPresetKey] = useState(
    initialThemeData?.workspace_theme?.preset_key || 'default_blue',
  )
  const [wsMode, setWsMode] = useState(
    initialThemeData?.workspace_theme?.mode || 'light',
  )
  const [wsAccentPreset, setWsAccentPreset] = useState(
    initialThemeData?.workspace_theme?.accent_preset || 'blue',
  )
  const [primaryColor, setPrimaryColor] = useState(
    initialThemeData?.workspace_theme?.primary_color || '#2563EB',
  )
  const [accentColor, setAccentColor] = useState(
    initialThemeData?.workspace_theme?.accent_color || '#0EA5E9',
  )
  const [surfaceColor, setSurfaceColor] = useState(
    initialThemeData?.workspace_theme?.surface_color || '#EEF2F7',
  )
  const [wsFont, setWsFont] = useState(
    initialThemeData?.workspace_theme?.font_key || 'inter',
  )
  const [savingWs, setSavingWs] = useState(false)
  const [wsStatus, setWsStatus] = useState('')
  const [wsError, setWsError] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)

  const syncFromBundle = useCallback(
    (bundle) => {
      if (!bundle) return
      setThemeData(bundle)
      setPersonalMode(bundle.personal_preferences?.mode || '')
      setPersonalAccent(bundle.personal_preferences?.accent_preset || '')
      setPersonalFont(bundle.personal_preferences?.font_key || '')
      setPresetKey(bundle.workspace_theme?.preset_key || 'default_blue')
      setWsMode(bundle.workspace_theme?.mode || 'light')
      setWsAccentPreset(bundle.workspace_theme?.accent_preset || 'blue')
      setPrimaryColor(bundle.workspace_theme?.primary_color || '')
      setAccentColor(bundle.workspace_theme?.accent_color || '')
      setSurfaceColor(bundle.workspace_theme?.surface_color || '')
      setWsFont(bundle.workspace_theme?.font_key || 'inter')
      if (bundle.effective) {
        applyEffectiveTheme(bundle.effective)
      }
      onThemeUpdated?.(bundle)
    },
    [onThemeUpdated],
  )

  useEffect(() => {
    if (!slug) return undefined
    let cancelled = false
    fetchWorkspaceTheme(slug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setLoadError(data?.error || 'Could not load appearance settings.')
          return
        }
        syncFromBundle(data)
      })
      .catch(() => {
        if (!cancelled) setLoadError('Network error while loading appearance settings.')
      })
      .finally(() => {
        if (!cancelled) setLoadedSlug(slug)
      })
    return () => {
      cancelled = true
    }
  }, [slug, onSessionExpired, syncFromBundle])

  const canManageTheme = Boolean(themeData?.can_manage_theme)
  const presets = Array.isArray(themeData?.presets) ? themeData.presets : []

  const primaryColorError =
    primaryColor.trim() && !isValidHexColor(primaryColor)
      ? 'Enter a 6-digit hex color (e.g. #2563EB). Pasted CSS is not accepted.'
      : ''
  const accentColorError =
    accentColor.trim() && !isValidHexColor(accentColor)
      ? 'Enter a 6-digit hex color (e.g. #0EA5E9). Pasted CSS is not accepted.'
      : ''
  const surfaceColorError =
    surfaceColor.trim() && !isValidHexColor(surfaceColor)
      ? 'Enter a 6-digit hex color (e.g. #EEF2F7). Pasted CSS is not accepted.'
      : ''

  async function handleSavePersonal(e) {
    e.preventDefault()
    if (!slug) return
    setSavingPersonal(true)
    setPersonalError('')
    setPersonalStatus('')
    try {
      const { response, data } = await updatePersonalAppearance(slug, {
        mode: personalMode,
        accent_preset: personalAccent,
        font_key: personalFont,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setPersonalError(data?.error || 'Could not save personal preferences.')
        return
      }
      syncFromBundle(data)
      setPersonalStatus('Personal appearance preferences saved.')
    } catch {
      setPersonalError('Network error while saving personal preferences.')
    } finally {
      setSavingPersonal(false)
    }
  }

  async function handleResetPersonal() {
    if (!slug) return
    setSavingPersonal(true)
    setPersonalError('')
    setPersonalStatus('')
    try {
      const { response, data } = await updatePersonalAppearance(slug, { reset: true })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setPersonalError(data?.error || 'Could not reset personal preferences.')
        return
      }
      syncFromBundle(data)
      setPersonalStatus('Personal appearance reset to workspace defaults.')
    } catch {
      setPersonalError('Network error while resetting personal preferences.')
    } finally {
      setSavingPersonal(false)
    }
  }

  function handleSelectPreset(nextPresetKey) {
    setPresetKey(nextPresetKey)
    const match = presets.find((p) => p.key === nextPresetKey)
    if (match) {
      setWsMode(match.mode)
      setWsAccentPreset(match.accent_preset)
      setPrimaryColor(match.primary_color)
      setAccentColor(match.accent_color)
      setSurfaceColor(match.surface_color)
      setWsFont(match.font_key)
    }
  }

  async function handleSaveWorkspaceTheme(e) {
    e.preventDefault()
    if (!slug || !canManageTheme) return
    if (primaryColorError || accentColorError || surfaceColorError) {
      setWsError('Fix invalid color values before saving. Pasted CSS is not accepted.')
      return
    }
    setSavingWs(true)
    setWsError('')
    setWsStatus('')
    try {
      const { response, data } = await updateWorkspaceTheme(slug, {
        preset_key: presetKey,
        mode: wsMode,
        accent_preset: wsAccentPreset,
        primary_color: primaryColor.trim(),
        accent_color: accentColor.trim(),
        surface_color: surfaceColor.trim(),
        font_key: wsFont,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setWsError(data?.error || 'Could not update workspace theme tokens.')
        return
      }
      syncFromBundle(data)
      onAuditRecorded?.()
      setWsStatus('Workspace theme tokens saved.')
    } catch {
      setWsError('Network error while saving workspace theme tokens.')
    } finally {
      setSavingWs(false)
    }
  }

  async function handleResetWorkspaceTheme() {
    if (!slug || !canManageTheme) return
    setSavingWs(true)
    setWsError('')
    setWsStatus('')
    try {
      const { response, data } = await updateWorkspaceTheme(slug, { reset: true })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setWsError(data?.error || 'Could not reset workspace theme.')
        return
      }
      syncFromBundle(data)
      onAuditRecorded?.()
      setWsStatus('Workspace theme reset to Default Blue.')
    } catch {
      setWsError('Network error while resetting workspace theme.')
    } finally {
      setSavingWs(false)
    }
  }

  async function handleLogoFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !slug || !canManageTheme) return
    setUploadingLogo(true)
    setWsError('')
    setWsStatus('')
    try {
      const { response, data } = await uploadWorkspaceLogo(slug, file)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setWsError(data?.error || 'Could not upload workspace logo.')
        return
      }
      syncFromBundle(data)
      onAuditRecorded?.()
      setWsStatus('Workspace logo updated.')
    } catch {
      setWsError('Network error while uploading workspace logo.')
    } finally {
      setUploadingLogo(false)
    }
  }

  async function handleDeleteLogo() {
    if (!slug || !canManageTheme) return
    setUploadingLogo(true)
    setWsError('')
    setWsStatus('')
    try {
      const { response, data } = await deleteWorkspaceLogo(slug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setWsError(data?.error || 'Could not remove workspace logo.')
        return
      }
      syncFromBundle(data)
      onAuditRecorded?.()
      setWsStatus('Workspace logo removed.')
    } catch {
      setWsError('Network error while removing workspace logo.')
    } finally {
      setUploadingLogo(false)
    }
  }

  if (loading && !themeData) {
    return (
      <Card className="p-6">
        <p className="text-xs text-sub">Loading appearance settings...</p>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <FeedbackNotice message={loadError} tone="danger" />

      {/* Personal Appearance */}
      <Card className="p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 border-b crm-border pb-4">
          <div>
            <h2 className="text-base font-semibold text-main">Personal Appearance</h2>
            <p className="text-xs text-sub mt-0.5">
              Customize light/dark mode, accent color, and font for your own view without affecting other workspace members.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={savingPersonal}
            onClick={handleResetPersonal}
            className="px-3 py-1.5 text-xs shrink-0"
          >
            Reset to workspace default
          </Button>
        </div>

        <FeedbackNotice message={personalError} tone="danger" />
        <FeedbackNotice message={personalStatus} tone="success" />

        <form onSubmit={handleSavePersonal} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-main">Surface Mode</label>
              <Select
                value={personalMode}
                onChange={setPersonalMode}
                options={[
                  { value: '', label: 'Workspace default' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-main">Accent Preset</label>
                <button
                  type="button"
                  onClick={() => setPersonalAccent('')}
                  className={`text-[11px] px-2 py-0.5 rounded border ${
                    personalAccent === ''
                      ? 'brand-soft border-[var(--brand-primary)] text-brand font-medium'
                      : 'crm-border text-sub hover:text-main'
                  }`}
                >
                  Workspace default
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {ACCENT_PRESET_OPTIONS.map((opt) => {
                  const selected = personalAccent === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-tooltip={opt.label}
                      aria-label={opt.label}
                      aria-pressed={selected}
                      onClick={() => setPersonalAccent(opt.id)}
                      className={`w-6 h-6 rounded-full transition-transform hover:scale-110 focus:outline-none ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-[var(--brand-primary)] ring-offset-[var(--bg-canvas)] scale-110'
                          : 'ring-1 ring-black/10 dark:ring-white/15'
                      }`}
                      style={{ backgroundColor: opt.swatch }}
                    />
                  )
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-main">Font</label>
              <Select
                value={personalFont}
                onChange={setPersonalFont}
                options={[
                  { value: '', label: 'Workspace default' },
                  ...FONT_OPTIONS.map((f) => ({ value: f.id, label: f.label })),
                ]}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              disabled={savingPersonal}
              className="px-4 py-2 text-xs font-semibold"
            >
              {savingPersonal ? 'Saving...' : 'Save personal preferences'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Workspace Brand & Theme Tokens */}
      <Card className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b crm-border pb-4">
          <div>
            <h2 className="text-base font-semibold text-main">
              Workspace Brand &amp; Theme Tokens
            </h2>
            <p className="text-xs text-sub mt-0.5">
              Set the workspace business logo, preset theme, default light/dark mode, color tokens, and font across the shell, dashboard, and record pages.
            </p>
          </div>
          {canManageTheme ? (
            <Button
              type="button"
              variant="secondary"
              disabled={savingWs}
              onClick={handleResetWorkspaceTheme}
              className="px-3 py-1.5 text-xs shrink-0"
            >
              Reset tokens
            </Button>
          ) : null}
        </div>

        {!canManageTheme ? (
          <FeedbackNotice
            message="Only the workspace Owner or a role with the theme-and-layouts switch can edit workspace brand tokens and logo."
            tone="info"
          />
        ) : null}

        <FeedbackNotice message={wsError} tone="danger" />
        <FeedbackNotice message={wsStatus} tone="success" />

        {/* Workspace Logo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg crm-subtle border crm-border">
          <div className="flex items-center gap-3 min-w-0">
            <WorkspaceLogoMark
              workspaceName={workspace?.name || workspace?.slug || 'W'}
              logoUrl={themeData?.workspace_theme?.logo_url || ''}
              size="lg"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-main">Workspace Business Logo</div>
              <div className="text-[11px] text-sub truncate">
                {themeData?.workspace_theme?.has_logo
                  ? themeData.workspace_theme.logo_filename || 'Custom logo active'
                  : 'No custom logo uploaded (PNG, JPEG, or WEBP up to 2 MB).'}
              </div>
            </div>
          </div>

          {canManageTheme ? (
            <div className="flex items-center gap-2 shrink-0">
              <label className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer inline-flex items-center">
                <span>{uploadingLogo ? 'Uploading...' : 'Upload logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingLogo}
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
              </label>
              {themeData?.workspace_theme?.has_logo ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={uploadingLogo}
                  onClick={handleDeleteLogo}
                  className="px-3 py-1.5 text-xs"
                >
                  Remove
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Preset Themes & Token Controls */}
        <form onSubmit={handleSaveWorkspaceTheme} className="space-y-4">
          {presets.length > 0 ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-main">Preset Themes</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {presets.map((preset) => {
                  const active = presetKey === preset.key
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      disabled={!canManageTheme || savingWs}
                      onClick={() => handleSelectPreset(preset.key)}
                      className={`px-2.5 py-2 rounded-lg border crm-border text-left text-xs transition-all disabled:opacity-60 ${
                        active ? 'ring-2 ring-[var(--brand-primary)] brand-soft' : 'crm-subtle'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: preset.primary_color }}
                        />
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: preset.accent_color }}
                        />
                      </div>
                      <div className="font-medium text-main truncate">{preset.label}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-main">
                Default Surface Mode
              </label>
              <Select
                value={wsMode}
                onChange={setWsMode}
                disabled={!canManageTheme}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-main">
                Default Accent Preset
              </label>
              <Select
                value={wsAccentPreset}
                onChange={setWsAccentPreset}
                disabled={!canManageTheme}
                options={ACCENT_PRESET_OPTIONS.map((o) => ({
                  value: o.id,
                  label: o.label,
                }))}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-main">
                Default Font
              </label>
              <Select
                value={wsFont}
                onChange={setWsFont}
                disabled={!canManageTheme}
                options={FONT_OPTIONS.map((f) => ({
                  value: f.id,
                  label: f.label,
                }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <ColorTokenField
              id="ws-primary-color"
              label="Primary Color"
              value={primaryColor}
              fallbackHex="#2563EB"
              disabled={!canManageTheme}
              error={primaryColorError}
              onChange={(val) => {
                setPrimaryColor(val)
                setPresetKey('custom')
              }}
            />
            <ColorTokenField
              id="ws-accent-color"
              label="Accent Color"
              value={accentColor}
              fallbackHex="#0EA5E9"
              disabled={!canManageTheme}
              error={accentColorError}
              onChange={(val) => {
                setAccentColor(val)
                setPresetKey('custom')
              }}
            />
            <ColorTokenField
              id="ws-surface-color"
              label="Surface Color"
              value={surfaceColor}
              fallbackHex="#EEF2F7"
              disabled={!canManageTheme}
              error={surfaceColorError}
              onChange={(val) => {
                setSurfaceColor(val)
                setPresetKey('custom')
              }}
            />
          </div>

          {canManageTheme ? (
            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                variant="primary"
                disabled={savingWs}
                className="px-4 py-2 text-xs font-semibold"
              >
                {savingWs ? 'Saving...' : 'Save workspace theme'}
              </Button>
            </div>
          ) : null}
        </form>
      </Card>
    </div>
  )
}
