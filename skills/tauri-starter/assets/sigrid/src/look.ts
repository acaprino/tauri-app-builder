import {
  isFrameId, isThemePresetId, themePresetById,
  type FrameDef, type FrameId, type IconPack, type IconPackId, type ThemePreset,
} from '@acaprino/sigrid'

// Supply any ThemePreset (including extendTheme or defineTheme) and
// an independent frame. Use extendFrame for a custom FrameDef.
// The hidden desktop window holds this theme's ground until the page has painted. After a change of theme, put its
// `--color-paper` in light and in dark (the background of <body>) in `ground`, src-tauri/src/lib.rs.
const base: ThemePreset = themePresetById('ashfall')
const layout: FrameId | FrameDef = 'suite'

// Exercise the installed presets with Vite. Production always uses the app's configuration.
const preview = import.meta.env.DEV ? new URLSearchParams(location.search) : undefined
const themeId = preview?.get('theme')
const frameId = preview?.get('frame')
export const theme = isThemePresetId(themeId) ? themePresetById(themeId) : base
export const frame = isFrameId(frameId) ? frameId : layout

export const look = { theme, storageKey: '{{IDENTIFIER}}.scheme' }
export const motionKey = { storageKey: '{{IDENTIFIER}}.motion', defaultEnabled: false }
export const soundKey = '{{IDENTIFIER}}.sound'

// Load only the chosen glyphs. A new pack id in the toolkit fails type checking here.
export const icons = {
  dreamdiver: () => import('@acaprino/sigrid/icons-dreamdiver').then(m => m.DREAMDIVER_ICONS),
  lucide: () => import('@acaprino/sigrid/icons-lucide').then(m => m.LUCIDE_ICONS),
  tabler: () => import('@acaprino/sigrid/icons-tabler').then(m => m.TABLER_ICONS),
  phosphor: () => import('@acaprino/sigrid/icons-phosphor').then(m => m.PHOSPHOR_ICONS),
  hugeicons: () => import('@acaprino/sigrid/icons-hugeicons').then(m => m.HUGEICONS),
  remix: () => import('@acaprino/sigrid/icons-remix').then(m => m.REMIX_ICONS),
  'carbon': () => import('@acaprino/sigrid/icons-carbon').then(m => m.CARBON_ICONS),
  'coolicons': () => import('@acaprino/sigrid/icons-coolicons').then(m => m.COOLICONS),
  'keyline': () => import('@acaprino/sigrid/icons-keyline').then(m => m.KEYLINE_ICONS),
  'tdesign': () => import('@acaprino/sigrid/icons-tdesign').then(m => m.TDESIGN_ICONS),
  'siemens-ix': () => import('@acaprino/sigrid/icons-siemens-ix').then(m => m.SIEMENS_IX_ICONS),
  'iconaut': () => import('@acaprino/sigrid/icons-iconaut').then(m => m.ICONAUT_ICONS),
  'fluent': () => import('@acaprino/sigrid/icons-fluent').then(m => m.FLUENT_ICONS),
  'mingcute': () => import('@acaprino/sigrid/icons-mingcute').then(m => m.MINGCUTE_ICONS),
  'omakase': () => import('@acaprino/sigrid/icons-omakase').then(m => m.OMAKASE_ICONS),
} satisfies Record<IconPackId, () => Promise<IconPack>>
