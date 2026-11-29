/**
 * Runbooks: server pack defaults plus the officer's own. Editing a default saves a personal copy
 * that replaces it; defaults can be hidden and restored. Saved per server in this browser.
 */
import { getActivePack, scopedStorage } from '@/servers'
import type { Runbook } from '@/servers'

const CUSTOM_KEY = 'leogrp_custom_runbooks'
const HIDDEN_KEY = 'leogrp_hidden_runbooks'
export const RUNBOOKS_EVENT = 'leogrp:runbooks-changed'

export interface RunbookEntry extends Runbook {
  source: 'default' | 'custom' | 'edited'
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback
  try {
    const raw = scopedStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  scopedStorage.setItem(key, JSON.stringify(value))
  window.dispatchEvent(new Event(RUNBOOKS_EVENT))
}

const custom = () => readJson<Runbook[]>(CUSTOM_KEY, []).filter((r) => r && r.id && Array.isArray(r.steps))
const hidden = () => new Set(readJson<string[]>(HIDDEN_KEY, []))
const defaults = () => getActivePack().presets.runbooks || []

export function listRunbooks(): RunbookEntry[] {
  const own = custom()
  const ownById = new Map(own.map((r) => [r.id, r]))
  const hide = hidden()
  const defaultIds = new Set(defaults().map((d) => d.id))
  return [
    ...defaults()
      .filter((d) => !hide.has(d.id))
      .map((d) => (ownById.has(d.id) ? { ...ownById.get(d.id)!, source: 'edited' as const } : { ...d, source: 'default' as const })),
    ...own.filter((r) => !defaultIds.has(r.id)).map((r) => ({ ...r, source: 'custom' as const })),
  ]
}

export function getRunbook(id: string): RunbookEntry | undefined {
  return listRunbooks().find((r) => r.id === id)
}

export function listHiddenRunbooks(): Runbook[] {
  const hide = hidden()
  return defaults().filter((d) => hide.has(d.id))
}

export function newRunbookId(): string {
  return `rb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function saveRunbook(rb: Runbook) {
  const clean: Runbook = { id: rb.id, name: rb.name.trim(), description: rb.description.trim(), icon: rb.icon || undefined, steps: rb.steps }
  writeJson(CUSTOM_KEY, [...custom().filter((r) => r.id !== clean.id), clean])
}

export function removeRunbook(rb: RunbookEntry) {
  if (rb.source === 'custom' || rb.source === 'edited') writeJson(CUSTOM_KEY, custom().filter((r) => r.id !== rb.id))
  if (rb.source === 'default') writeJson(HIDDEN_KEY, Array.from(new Set([...hidden(), rb.id])))
}

export function restoreRunbook(id: string) {
  writeJson(HIDDEN_KEY, Array.from(hidden()).filter((h) => h !== id))
}
