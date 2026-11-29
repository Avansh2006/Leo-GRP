'use client'

/**
 * Live server clock (header chip) and its one-time setup: pick the server's time zone, or type the
 * time shown on the server. Every report time uses this clock.
 */

import React, { useEffect, useRef, useState } from 'react'
import { useServerPack } from '@/servers'
import { useT } from '@/i18n/I18nProvider'
import { useToast } from '@/components/ToastProvider'
import { COMMON_ZONES, ServerClockSetting, clockLabel, isValidTimeZone, offsetFromServerTime, serverParts, toClockConfig } from '@/utils/serverClock'
import { SERVER_CLOCK_EVENT, loadServerClockSetting, saveServerClockSetting } from '@/utils/serverClockSettings'

/** Current server time, ticking every second. `ready` is false until the browser has loaded settings. */
export function useServerClock() {
  const pack = useServerPack()
  const [setting, setSetting] = useState<ServerClockSetting | null>(null)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    const load = () => setSetting(loadServerClockSetting())
    load()
    setNow(new Date())
    const tick = setInterval(() => setNow(new Date()), 1000)
    window.addEventListener(SERVER_CLOCK_EVENT, load)
    return () => {
      clearInterval(tick)
      window.removeEventListener(SERVER_CLOCK_EVENT, load)
    }
  }, [])

  const config = toClockConfig(setting, pack.server.rules.timeZone || 'UTC')
  if (!now) return { ready: false as const, setting, config }
  return { ready: true as const, setting, config, ...serverParts(config, now), label: clockLabel(setting, config, now) }
}

function ClockSettings({ onClose }: { onClose: () => void }) {
  const t = useT()
  const { showToast } = useToast()
  const pack = useServerPack()
  const current = loadServerClockSetting()
  const [tab, setTab] = useState<'zone' | 'offset'>(current?.mode === 'offset' ? 'offset' : 'zone')
  const [zone, setZone] = useState(current?.mode === 'zone' ? current.timeZone : pack.server.rules.timeZone || 'UTC')
  const [hhmm, setHhmm] = useState('')
  const zoneValid = isValidTimeZone(zone)
  const preview = tab === 'offset' ? offsetFromServerTime(hhmm) : null

  const save = () => {
    if (tab === 'zone') {
      if (!zoneValid) return
      saveServerClockSetting({ mode: 'zone', timeZone: zone })
    } else {
      if (preview === null) return
      saveServerClockSetting({ mode: 'offset', offsetMinutes: preview })
    }
    showToast(t('clock.saved'), 'success')
    onClose()
  }

  return (
    <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-outline-variant bg-surface-container-low shadow-pop p-4 space-y-3 z-50 animate-rise">
      <div>
        <div className="text-sm font-semibold text-on-surface">{t('clock.title')}</div>
        <p className="text-xs text-on-surface-variant mt-0.5">{t('clock.hint')}</p>
      </div>
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-container-lowest border border-outline-variant">
        {(['zone', 'offset'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setTab(m)}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${tab === m ? 'bg-surface-container-high text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            {m === 'zone' ? t('clock.byZone') : t('clock.byTime')}
          </button>
        ))}
      </div>
      {tab === 'zone' ? (
        <div className="space-y-1.5">
          <input
            list="leo-zones"
            value={zone}
            onChange={(e) => setZone(e.target.value.trim())}
            className={`input w-full ${zoneValid ? '' : 'border-error'}`}
            aria-label={t('clock.zoneLabel')}
            placeholder="Europe/Berlin"
          />
          <datalist id="leo-zones">
            {COMMON_ZONES.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
          {!zoneValid && <p className="text-[11px] text-error">{t('clock.zoneInvalid')}</p>}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label className="text-xs text-on-surface-variant">{t('clock.timeLabel')}</label>
          <input type="time" value={hhmm} onChange={(e) => setHhmm(e.target.value)} className="input w-full" aria-label={t('clock.timeLabel')} />
          {preview !== null && (
            <p className="text-[11px] text-on-surface-variant">
              {t('clock.offsetPreview', { offset: clockLabel({ mode: 'offset', offsetMinutes: preview }, toClockConfig({ mode: 'offset', offsetMinutes: preview })) })}
            </p>
          )}
        </div>
      )}
      <div className="flex justify-between gap-2 pt-1">
        <button
          onClick={() => {
            saveServerClockSetting(null)
            showToast(t('clock.reset'), 'info')
            onClose()
          }}
          className="btn btn-ghost h-8 text-xs"
        >
          {t('clock.useDefault', { zone: pack.server.rules.timeZone || 'UTC' })}
        </button>
        <button onClick={save} disabled={tab === 'zone' ? !zoneValid : preview === null} className="btn btn-primary h-8 text-xs">
          {t('common.save')}
        </button>
      </div>
    </div>
  )
}

/** Header chip: live server time; click to set it. */
export default function ServerClockChip() {
  const t = useT()
  const clock = useServerClock()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        title={t('clock.chipHint')}
        className="hidden md:flex items-center gap-2 h-9 px-3 rounded-lg border border-outline-variant bg-surface-container-low/80 hover:bg-surface-container transition-colors"
      >
        <span className="hidden xl:inline text-[10px] uppercase tracking-wider text-on-surface-variant">{t('clock.server')}</span>
        <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
          {clock.ready ? `${clock.time}:${clock.seconds}` : '--:--:--'}
        </span>
        <span className="text-[10px] text-on-surface-variant">{clock.ready ? clock.label : ''}</span>
        {!clock.setting && clock.ready && <span className="w-1.5 h-1.5 rounded-full bg-tertiary" aria-label={t('clock.notSet')} />}
      </button>
      {open && <ClockSettings onClose={() => setOpen(false)} />}
    </div>
  )
}
