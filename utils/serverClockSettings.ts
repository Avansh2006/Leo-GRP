/** Saved server clock setting for the active server (per server, in this browser). */
import { getActivePack, scopedStorage } from '@/servers'
import { ServerClockSetting, ClockConfig, toClockConfig } from './serverClock'

const KEY = 'leogrp_server_clock'
export const SERVER_CLOCK_EVENT = 'leogrp:server-clock-changed'

export function loadServerClockSetting(): ServerClockSetting | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = scopedStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ServerClockSetting) : null
  } catch {
    return null
  }
}

export function saveServerClockSetting(setting: ServerClockSetting | null) {
  if (setting) scopedStorage.setItem(KEY, JSON.stringify(setting))
  else scopedStorage.removeItem(KEY)
  window.dispatchEvent(new Event(SERVER_CLOCK_EVENT))
}

/** Zone + shift to use for every server time (officer setting, else the pack's time zone). */
export function getServerClockConfig(): ClockConfig {
  return toClockConfig(loadServerClockSetting(), getActivePack().server.rules.timeZone || 'UTC')
}
