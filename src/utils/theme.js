const THEME_CHANGE_EVENT = 'jojocrm:theme-change'
const STORAGE_MODE_KEY = 'jojocrm_theme'
const STORAGE_BUNDLE_KEY = 'jojocrm_theme_effective'

export const ALLOWED_MODES = ['light', 'dark']
export const ALLOWED_ACCENT_PRESETS = [
  'blue',
  'slate',
  'emerald',
  'indigo',
  'sky',
  'cyan',
  'teal',
  'green',
  'lime',
  'amber',
  'orange',
  'red',
  'rose',
  'pink',
  'fuchsia',
  'purple',
  'violet',
  'zinc',
  'stone',
  'gold',
]
export const ALLOWED_FONTS = [
  'inter',
  'jakarta',
  'system',
  'dm_sans',
  'manrope',
  'work_sans',
  'nunito',
  'ibm_plex',
  'space_grotesk',
  'outfit',
  'rubik',
  'lato',
  'source_sans',
  'roboto',
  'poppins',
]

export const ACCENT_PRESET_OPTIONS = [
  { id: 'blue', label: 'Blue', swatch: '#2563EB' },
  { id: 'sky', label: 'Sky', swatch: '#0284C7' },
  { id: 'cyan', label: 'Cyan', swatch: '#0891B2' },
  { id: 'teal', label: 'Teal', swatch: '#0D9488' },
  { id: 'emerald', label: 'Emerald', swatch: '#059669' },
  { id: 'green', label: 'Green', swatch: '#16A34A' },
  { id: 'lime', label: 'Lime', swatch: '#65A30D' },
  { id: 'gold', label: 'Gold', swatch: '#CA8A04' },
  { id: 'amber', label: 'Amber', swatch: '#D97706' },
  { id: 'orange', label: 'Orange', swatch: '#EA580C' },
  { id: 'red', label: 'Red', swatch: '#DC2626' },
  { id: 'rose', label: 'Rose', swatch: '#E11D48' },
  { id: 'pink', label: 'Pink', swatch: '#DB2777' },
  { id: 'fuchsia', label: 'Fuchsia', swatch: '#C026D3' },
  { id: 'purple', label: 'Purple', swatch: '#9333EA' },
  { id: 'violet', label: 'Violet', swatch: '#7C3AED' },
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5' },
  { id: 'slate', label: 'Slate', swatch: '#334155' },
  { id: 'zinc', label: 'Zinc', swatch: '#3F3F46' },
  { id: 'stone', label: 'Stone', swatch: '#57534E' },
]

export const FONT_OPTIONS = [
  { id: 'inter', label: 'Inter (Standard B2B Sans)' },
  { id: 'jakarta', label: 'Plus Jakarta Sans (Modern Geometric)' },
  { id: 'dm_sans', label: 'DM Sans (Crisp UI)' },
  { id: 'manrope', label: 'Manrope (Clean Tech)' },
  { id: 'work_sans', label: 'Work Sans (Editorial Sans)' },
  { id: 'nunito', label: 'Nunito (Rounded Friendly)' },
  { id: 'ibm_plex', label: 'IBM Plex Sans (Precision Enterprise)' },
  { id: 'space_grotesk', label: 'Space Grotesk (Distinctive Geometric)' },
  { id: 'outfit', label: 'Outfit (Contemporary Display)' },
  { id: 'rubik', label: 'Rubik (Balanced Soft)' },
  { id: 'lato', label: 'Lato (Warm Corporate)' },
  { id: 'source_sans', label: 'Source Sans 3 (Readable Docs)' },
  { id: 'roboto', label: 'Roboto (Neutral Android/Web)' },
  { id: 'poppins', label: 'Poppins (Geometric Bold)' },
  { id: 'system', label: 'System UI (Native OS)' },
]

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const PRESET_LIGHT_SURFACES = new Set([
  '#EEF2F7',
  '#F1F5F9',
  '#ECFDF5',
  '#EEF2FF',
  '#FFFBEB',
])

function normalizeDarkTintRgb(rgb) {
  // Keep only hue/chroma at obsidian lightness so custom surface_color never washes out dark mode.
  const maxChannel = Math.max(rgb.r, rgb.g, rgb.b, 1)
  const scale = Math.min(1, 48 / maxChannel)
  return {
    r: Math.round(rgb.r * scale),
    g: Math.round(rgb.g * scale),
    b: Math.round(rgb.b * scale),
  }
}

export function isValidHexColor(value) {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim())
}

function hexToRgb(hex) {
  const clean = hex.trim().replace('#', '')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function mixRgb(a, b, weightB) {
  const wA = 1 - weightB
  return {
    r: Math.round(a.r * wA + b.r * weightB),
    g: Math.round(a.g * wA + b.g * weightB),
    b: Math.round(a.b * wA + b.b * weightB),
  }
}

function rgbToHex({ r, g, b }) {
  const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

function rgba({ r, g, b }, alpha) {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const CUSTOM_CSS_VARS = [
  '--brand-primary',
  '--brand-hover',
  '--brand-soft',
  '--brand-text',
  '--grad-glow-1',
  '--grad-glow-2',
  '--grad-glow-3',
  '--bg-canvas',
  '--bg-gradient-base',
  '--bg-surface',
  '--bg-sidebar',
  '--bg-subtle',
]

function clearCustomCssVars(style) {
  for (const prop of CUSTOM_CSS_VARS) {
    style.removeProperty(prop)
  }
}

export function readCurrentTheme() {
  if (typeof document === 'undefined') {
    return 'light'
  }
  return document.documentElement.getAttribute('data-theme') === 'dark'
    ? 'dark'
    : 'light'
}

export function readCurrentAccent() {
  if (typeof document === 'undefined') {
    return 'blue'
  }
  const attr = document.documentElement.getAttribute('data-accent') || 'blue'
  return ALLOWED_ACCENT_PRESETS.includes(attr) ? attr : 'blue'
}

export function readCurrentFont() {
  if (typeof document === 'undefined') {
    return 'inter'
  }
  const attr = document.documentElement.getAttribute('data-font') || 'inter'
  return ALLOWED_FONTS.includes(attr) ? attr : 'inter'
}

export function readCurrentLogoUrl() {
  if (typeof document === 'undefined') {
    return ''
  }
  return document.documentElement.getAttribute('data-logo-url') || ''
}

export function applyThemeToDocument(nextTheme) {
  if (typeof document === 'undefined') {
    return
  }
  const normalizedTheme = nextTheme === 'dark' ? 'dark' : 'light'
  try {
    const rawBundle = window.localStorage.getItem(STORAGE_BUNDLE_KEY)
    if (rawBundle) {
      const parsed = JSON.parse(rawBundle)
      if (parsed && typeof parsed === 'object') {
        applyEffectiveTheme({ ...parsed, mode: normalizedTheme })
        return
      }
    }
  } catch {
    // Fallback to attribute toggle below
  }
  const html = document.documentElement
  html.setAttribute('data-theme', normalizedTheme)
  if (normalizedTheme === 'dark') {
    html.classList.add('dark')
  } else {
    html.classList.remove('dark')
  }
  try {
    window.localStorage.setItem(STORAGE_MODE_KEY, normalizedTheme)
  } catch {
    // Ignore storage errors in restricted environments
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(THEME_CHANGE_EVENT, { detail: normalizedTheme }),
    )
  }
}

export function applyEffectiveTheme(effective) {
  if (typeof document === 'undefined' || !effective) {
    return
  }
  const html = document.documentElement
  const mode = effective.mode === 'dark' ? 'dark' : 'light'
  const accentPreset = ALLOWED_ACCENT_PRESETS.includes(effective.accent_preset)
    ? effective.accent_preset
    : 'blue'
  const fontKey = ALLOWED_FONTS.includes(effective.font_key)
    ? effective.font_key
    : 'inter'

  html.setAttribute('data-theme', mode)
  if (mode === 'dark') {
    html.classList.add('dark')
  } else {
    html.classList.remove('dark')
  }
  html.setAttribute('data-accent', accentPreset)
  html.setAttribute('data-font', fontKey)
  if (typeof effective.logo_url === 'string' && effective.logo_url.trim()) {
    html.setAttribute('data-logo-url', effective.logo_url.trim())
  } else if ('logo_url' in effective) {
    html.removeAttribute('data-logo-url')
  }

  const style = html.style
  clearCustomCssVars(style)

  if (isValidHexColor(effective.primary_color)) {
    const primaryRgb = hexToRgb(effective.primary_color)
    const hoverHex = rgbToHex(mixRgb(primaryRgb, { r: 0, g: 0, b: 0 }, 0.16))
    const textHex =
      mode === 'dark'
        ? rgbToHex(mixRgb(primaryRgb, { r: 255, g: 255, b: 255 }, 0.38))
        : effective.primary_color.trim().toUpperCase()
    style.setProperty('--brand-primary', effective.primary_color.trim().toUpperCase())
    style.setProperty('--brand-hover', hoverHex)
    style.setProperty('--brand-soft', rgba(primaryRgb, mode === 'dark' ? 0.22 : 0.12))
    style.setProperty('--brand-text', textHex)
    style.setProperty('--grad-glow-1', rgba(primaryRgb, mode === 'dark' ? 0.3 : 0.22))
  }

  if (isValidHexColor(effective.accent_color)) {
    const accentRgb = hexToRgb(effective.accent_color)
    style.setProperty('--grad-glow-2', rgba(accentRgb, mode === 'dark' ? 0.22 : 0.18))
    style.setProperty('--grad-glow-3', rgba(accentRgb, mode === 'dark' ? 0.16 : 0.12))
  }

  if (isValidHexColor(effective.surface_color)) {
    const upperSurface = effective.surface_color.trim().toUpperCase()
    const surfaceRgb = hexToRgb(upperSurface)
    if (mode === 'dark') {
      if (!PRESET_LIGHT_SURFACES.has(upperSurface)) {
        const darkTint = normalizeDarkTintRgb(surfaceRgb)
        const darkBase = { r: 9, g: 9, b: 11 }
        const darkMid = { r: 15, g: 18, b: 26 }
        const darkCard = { r: 24, g: 24, b: 29 }
        const darkSidebar = { r: 18, g: 18, b: 23 }
        const darkSubtle = { r: 34, g: 34, b: 42 }
        const canvasHex = rgbToHex(mixRgb(darkBase, darkTint, 0.35))
        const midHex = rgbToHex(mixRgb(darkMid, darkTint, 0.38))
        const cardRgb = mixRgb(darkCard, darkTint, 0.38)
        const sidebarRgb = mixRgb(darkSidebar, darkTint, 0.38)
        const subtleRgb = mixRgb(darkSubtle, darkTint, 0.38)
        style.setProperty('--bg-canvas', canvasHex)
        style.setProperty(
          '--bg-gradient-base',
          `linear-gradient(135deg, ${canvasHex} 0%, ${midHex} 55%, ${canvasHex} 100%)`,
        )
        style.setProperty('--bg-surface', rgba(cardRgb, 0.3))
        style.setProperty('--bg-sidebar', rgba(sidebarRgb, 0.38))
        style.setProperty('--bg-subtle', rgba(subtleRgb, 0.28))
      }
    } else if (upperSurface !== '#EEF2F7') {
      const white = { r: 255, g: 255, b: 255 }
      const canvasRgb = mixRgb(surfaceRgb, white, 0.28)
      const midRgb = mixRgb(surfaceRgb, white, 0.12)
      const endRgb = mixRgb(surfaceRgb, { r: 203, g: 213, b: 225 }, 0.25)
      const cardRgb = mixRgb(surfaceRgb, white, 0.65)
      const sidebarRgb = mixRgb(surfaceRgb, white, 0.58)
      style.setProperty('--bg-canvas', rgbToHex(canvasRgb))
      style.setProperty(
        '--bg-gradient-base',
        `linear-gradient(135deg, ${rgbToHex(canvasRgb)} 0%, ${rgbToHex(midRgb)} 50%, ${rgbToHex(endRgb)} 100%)`,
      )
      style.setProperty('--bg-surface', rgba(cardRgb, 0.42))
      style.setProperty('--bg-sidebar', rgba(sidebarRgb, 0.48))
      style.setProperty('--bg-subtle', rgba(cardRgb, 0.32))
    }
  }

  try {
    window.localStorage.setItem(STORAGE_MODE_KEY, mode)
    window.localStorage.setItem(
      STORAGE_BUNDLE_KEY,
      JSON.stringify({
        mode,
        accent_preset: accentPreset,
        font_key: fontKey,
        primary_color: effective.primary_color || '',
        accent_color: effective.accent_color || '',
        surface_color: effective.surface_color || '',
        logo_url: effective.logo_url || '',
      }),
    )
  } catch {
    // Ignore storage errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: mode }))
  }
}

export function subscribeThemeChange(listener) {
  if (typeof window === 'undefined' || typeof listener !== 'function') {
    return () => {}
  }
  function handleThemeEvent(event) {
    listener(event?.detail === 'dark' ? 'dark' : readCurrentTheme())
  }
  function handleStorageEvent(event) {
    if (event.key === STORAGE_MODE_KEY || event.key === STORAGE_BUNDLE_KEY) {
      listener(readCurrentTheme())
    }
  }
  window.addEventListener(THEME_CHANGE_EVENT, handleThemeEvent)
  window.addEventListener('storage', handleStorageEvent)
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, handleThemeEvent)
    window.removeEventListener('storage', handleStorageEvent)
  }
}

export function initSavedTheme() {
  if (typeof window === 'undefined') {
    return
  }
  try {
    const rawBundle = window.localStorage.getItem(STORAGE_BUNDLE_KEY)
    if (rawBundle) {
      const parsed = JSON.parse(rawBundle)
      if (parsed && typeof parsed === 'object') {
        applyEffectiveTheme(parsed)
        return
      }
    }
    const saved = window.localStorage.getItem(STORAGE_MODE_KEY)
    if (saved === 'dark' || saved === 'light') {
      applyThemeToDocument(saved)
    }
  } catch {
    // Ignore storage errors
  }
}
