/**
 * Charge groups (e.g. "Store Robbery"): the server pack ships defaults, and each officer can add
 * their own, edit any group (an edit saves a personal copy that replaces the default) and hide
 * defaults they don't use. Saved per server in this browser.
 */
import { getActivePack, scopedStorage } from '@/servers'
import type { ChargeTemplate } from '@/servers'

const CUSTOM_KEY = 'customChargeTemplates' // existing key, kept so earlier saved templates still show
const HIDDEN_KEY = 'leogrp_hidden_charge_groups'
export const CHARGE_GROUPS_EVENT = 'leogrp:charge-groups-changed'

export interface ChargeGroup extends ChargeTemplate {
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
  window.dispatchEvent(new Event(CHARGE_GROUPS_EVENT))
}

const customGroups = () => readJson<ChargeTemplate[]>(CUSTOM_KEY, []).filter((g) => g && g.id && Array.isArray(g.chargeCodes))
const hiddenIds = () => new Set(readJson<string[]>(HIDDEN_KEY, []))

/** All groups to show: defaults (unless hidden or replaced by an edit) followed by the officer's own. */
export function listChargeGroups(): ChargeGroup[] {
  const defaults = getActivePack().presets.chargeTemplates
  const custom = customGroups()
  const hidden = hiddenIds()
  const customById = new Map(custom.map((g) => [g.id, g]))
  const fromDefaults: ChargeGroup[] = defaults
    .filter((d) => !hidden.has(d.id))
    .map((d) => (customById.has(d.id) ? { ...customById.get(d.id)!, source: 'edited' as const } : { ...d, source: 'default' as const }))
  const defaultIds = new Set(defaults.map((d) => d.id))
  const own: ChargeGroup[] = custom.filter((g) => !defaultIds.has(g.id)).map((g) => ({ ...g, source: 'custom' as const }))
  return [...fromDefaults, ...own]
}

/** Display name like "🏪 Store Robbery" for a group id (falls back to the id). */
export function chargeGroupLabel(id: string): string {
  const g = listChargeGroups().find((x) => x.id === id)
  return g ? `${g.icon || ''} ${g.name}`.trim() : id
}

export function listHiddenDefaults(): ChargeTemplate[] {
  const hidden = hiddenIds()
  return getActivePack().presets.chargeTemplates.filter((d) => hidden.has(d.id))
}

export function newGroupId(): string {
  return `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

/** Create or update (editing a default stores a personal copy under the same id). */
export function saveChargeGroup(group: ChargeTemplate) {
  const clean: ChargeTemplate = {
    id: group.id,
    name: group.name.trim(),
    description: group.description.trim(),
    icon: group.icon || undefined,
    chargeCodes: Array.from(new Set(group.chargeCodes)),
  }
  const list = customGroups().filter((g) => g.id !== clean.id)
  writeJson(CUSTOM_KEY, [...list, clean])
}

/** Delete an own group, undo edits to a default, or hide a default. */
export function removeChargeGroup(group: ChargeGroup) {
  if (group.source === 'custom' || group.source === 'edited') {
    writeJson(CUSTOM_KEY, customGroups().filter((g) => g.id !== group.id))
  }
  if (group.source === 'default') {
    writeJson(HIDDEN_KEY, Array.from(new Set([...hiddenIds(), group.id])))
  }
}

export function restoreDefaultGroup(id: string) {
  writeJson(HIDDEN_KEY, Array.from(hiddenIds()).filter((h) => h !== id))
}
