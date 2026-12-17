import { useEffect, useState, type ReactNode } from 'react'
import { InteractionSound, MotionProvider } from '@acaprino/sigrid'
import { Toasts, type ToastItem } from '@acaprino/sigrid/components'
import { CommandsProvider, useKeptMotion, useKeptSound } from '@acaprino/sigrid/assemblies'
import { readHost, readPlatform, TauriNative, tauriApi, useZoom } from '@acaprino/sigrid/tauri'
import { motionKey, soundKey, theme } from './look'

// One native owner, independent of the shell, screens, router and input modality.
// Releases the native splash screen (Android/iOS) or hidden desktop window once Sigrid paints its first frame.
export function NativeRoot({ children }: { children: ReactNode }) {
  const [motion] = useKeptMotion(motionKey)
  const [sound] = useKeptSound(soundKey)
  const [notices, setNotices] = useState<ToastItem[]>([])
  const platform = readPlatform()
  useZoom({ onError: (call, error) => console.warn(call, error) })

  useEffect(() => {
    if (!readHost().native) return
    let cancelled = false
    let sent = false
    let f1 = 0
    let f2 = 0
    const send = () => {
      if (cancelled || sent) return
      sent = true
      void tauriApi.invoke('app_ready').catch((error: unknown) => console.warn('show', error))
    }
    const timer = setTimeout(send, 250)
    f1 = requestAnimationFrame(() => { f2 = requestAnimationFrame(send) })
    return () => {
      cancelled = true
      clearTimeout(timer)
      cancelAnimationFrame(f1)
      cancelAnimationFrame(f2)
    }
  }, [])

  return (
    <MotionProvider animated={motion.enabled} settings={motion.settings} pace={motion.pace} ease={motion.ease}>
      <CommandsProvider>
        <TauriNative
          windowTheme
          systemBars={platform === 'android' || platform === 'ios'}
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
