import {
  isFrameId, isThemePresetId, themePresetById,
  type FrameDef, type FrameId, type IconPack, type IconPackId, type ThemePreset,
} from '@acaprino/sigrid'

// Supply any ThemePreset (including extendTheme or defineTheme) and optionally
// an independent named frame or a partial FrameDef such as { nav: 'rail' }.
const base: ThemePreset = themePresetById('ashfall')
const layout: FrameId | Partial<FrameDef> | undefined = undefined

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
  neotokyo: () => import('@acaprino/sigrid/icons-neotokyo').then(m => m.NEOTOKYO_ICONS),
  xiox: () => import('@acaprino/sigrid/icons-xiox').then(m => m.XIOX_ICONS),
  lucide: () => import('@acaprino/sigrid/icons-lucide').then(m => m.LUCIDE_ICONS),
  tabler: () => import('@acaprino/sigrid/icons-tabler').then(m => m.TABLER_ICONS),
  phosphor: () => import('@acaprino/sigrid/icons-phosphor').then(m => m.PHOSPHOR_ICONS),
  hugeicons: () => import('@acaprino/sigrid/icons-hugeicons').then(m => m.HUGEICONS),
  remix: () => import('@acaprino/sigrid/icons-remix').then(m => m.REMIX_ICONS),
} satisfies Record<IconPackId, () => Promise<IconPack>>
