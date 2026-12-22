import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Cluster, Column, Heading, Icon, Input, Section } from '@acaprino/sigrid/primitives'
import { FormField, ItemList, ItemRow } from '@acaprino/sigrid/components'
import { Places, ThemeShell, type ThemePlace } from '@acaprino/sigrid/layout'
import {
  CommandPalette, MotionChoice, PALETTE_COMMAND, SoundSettings, useCommand,
  useKeptMotion, useKeptSound, useMotionCommands, useSchemeCommands,
} from '@acaprino/sigrid/assemblies'
import { readHost } from '@acaprino/sigrid/tauri'
import { frame, look, motionKey, soundKey, theme } from './look'

const places = [
  { id: 'home', label: 'Focus', icon: 'now' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
] as const satisfies readonly ThemePlace[]
const current = () => places.find(item => item.id === location.hash.slice(1))?.id ?? places[0].id

function Settings() {
  const [motion, changeMotion] = useKeptMotion(motionKey)
  const [sound, changeSound] = useKeptSound(soundKey)
  return (
    <Column gap="lg" pad="lg" width="prose">
      <Section title="Interface" icon={<Icon name="play" />}>
        <MotionChoice value={motion} onChange={changeMotion} />
      </Section>
      <Section title="Sound" icon={<Icon name="notifications" />}>
        <SoundSettings value={sound} onChange={changeSound} pack={theme.soundPack ?? undefined} />
      </Section>
    </Column>
  )
}

// Made once: a change of place then shows this screen without rendering it again.
const settings = <Settings />

export function Workspace() {
  const [place, setPlace] = useState(current)
  const [draft, setDraft] = useState('')
  const [items, setItems] = useState<{ id: number; label: string; done: boolean }[]>([])
  const nextId = useRef(0)
  const pushed = useRef(false)
  const toggle = (id: number) => setItems(list => list.map(item =>
    item.id === id ? { ...item, done: !item.done } : item,
  ))
  useEffect(() => {
    const follow = () => {
      const active = current()
      if (active === 'home') pushed.current = false
      setPlace(active)
    }
    window.addEventListener('popstate', follow)
    window.addEventListener('hashchange', follow)
    return () => {
      window.removeEventListener('popstate', follow)
      window.removeEventListener('hashchange', follow)
    }
  }, [])
  const go = (id: string) => {
    if (id === current() || !places.some(item => item.id === id)) return
    if (id === 'home') {
      if (pushed.current) {
        pushed.current = false
        history.back()
      } else {
        history.replaceState(null, '', location.pathname + location.search)
        setPlace('home')
      }
      return
    }
    pushed.current = true
    location.hash = id
  }
  useCommand({
    id: 'focus.add', label: 'Add to list', when: place === 'home' && !!draft.trim(),
    run: () => {
      const entry = { id: nextId.current++, label: draft.trim(), done: false }
      setItems(list => [...list, entry])
      setDraft('')
    },
  })
  useSchemeCommands(look)
  useMotionCommands(motionKey)
  useCommand({ id: 'go.home', label: 'Go to Focus', keys: '1', run: () => go('home') })
  useCommand({ id: 'go.settings', label: 'Go to Settings', keys: '2', run: () => go('settings') })
  const home = (
    <Column pad="lg" gap="lg" width="prose">
      <Heading>Your list</Heading>
      <FormField label="What needs your attention?" help="Kept until you close this window.">
        <Input value={draft} onChange={event => setDraft(event.currentTarget.value)} />
      </FormField>
      <Cluster>
        <Button command="focus.add">Add to list</Button>
        <Button variant="secondary" command={PALETTE_COMMAND}>Commands</Button>
      </Cluster>
      {items.length > 0 && (
        <ItemList aria-label="Focus list">
          {items.map(item => (
            <ItemRow key={item.id} title={item.label} done={item.done} onClick={() => toggle(item.id)}
              control={<Checkbox aria-label={item.label} checked={item.done} onCheckedChange={() => toggle(item.id)} />}
            />
          ))}
        </ItemList>
      )}
    </Column>
  )
  // Places keeps each screen as it was left and prepares the others, so none opens on a blank frame. Give each a heading.
  const screens = { home, settings }
  return (
    <ThemeShell
      brand={document.title} frame={frame} tints={theme.tints}
      places={places} place={place} onPlaceChange={go} desktop={readHost().ownWindow}
      overlays={<CommandPalette />}
    >
      <Places current={place} screens={screens} />
    </ThemeShell>
  )
}
