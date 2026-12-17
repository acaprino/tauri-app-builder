import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DREAMDIVER_ICONS, IconProvider } from '@acaprino/sigrid'
import { applyKeptMotion, applyKeptScheme } from '@acaprino/sigrid/assemblies'
import { icons, look, motionKey, theme } from './look'
import { NativeRoot } from './NativeRoot'
import { Workspace } from './Workspace'
import './app.css'

applyKeptScheme(look)
applyKeptMotion(motionKey)
const root = createRoot(document.getElementById('root')!)
void icons[theme.iconPack]().catch(error => {
  console.error('Could not load icon pack', error)
  return DREAMDIVER_ICONS
}).then(pack => root.render(
  <StrictMode>
    <IconProvider pack={pack}>
      <NativeRoot><Workspace /></NativeRoot>
    </IconProvider>
  </StrictMode>,
))
