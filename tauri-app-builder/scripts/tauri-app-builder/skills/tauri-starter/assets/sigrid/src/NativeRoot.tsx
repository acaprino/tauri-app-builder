import { useState, type ReactNode } from 'react'
import { InteractionSound, MotionProvider } from '@acaprino/sigrid'
import { Toasts, type ToastItem } from '@acaprino/sigrid/components'
import { CommandsProvider, useKeptMotion, useKeptSound } from '@acaprino/sigrid/assemblies'
import { TauriNative, useZoom } from '@acaprino/sigrid/tauri'
import { motionKey, soundKey, theme } from './look'

// One native owner, independent of the shell, screens, router and input modality.
// Releases the native splash screen (Android/iOS) or hidden desktop window once Sigrid paints its first frame.
export function NativeRoot({ children }: { children: ReactNode }) {
  const [motion] = useKeptMotion(motionKey)
  const [sound] = useKeptSound(soundKey)
  const [notices, setNotices] = useState<ToastItem[]>([])
  useZoom({ onError: (call, error) => console.warn(call, error) })

  return (
    <MotionProvider animated={motion.enabled} settings={motion.settings} pace={motion.pace} ease={motion.ease}>
      <CommandsProvider>
        <TauriNative
          plugin ready windowTheme
          onExitPrompt={() => setNotices([{ id: 'exit', text: 'Press back again to exit.' }])}
          onError={(call, error) => console.warn(call, error)}
        />
        <InteractionSound {...sound} pack={theme.soundPack ?? undefined} />
        {children}
        <Toasts items={notices} durationMs={2000} onDismiss={() => setNotices([])} />
      </CommandsProvider>
    </MotionProvider>
  )
}
