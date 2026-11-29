'use client'

/**
 * Case details for the incident in progress: values for fill-in-the-blank commands such as
 * {suspect}, {plate} or {location}. Asked once (only what's missing), then reused by commands,
 * step-through sequences and runbooks until the officer clears the case.
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { scopedStorage } from '@/servers'
import { useUserProfile } from '@/contexts/UserProfileContext'
import { useDuty } from '@/contexts/DutyContext'
import { useT } from '@/i18n/I18nProvider'
import { fillPlaceholders, humanizeKey, missingPlaceholders } from '@/utils/placeholders'
import { serverParts } from '@/utils/serverClock'
import { getServerClockConfig } from '@/utils/serverClockSettings'

const KEY = 'leogrp_case_values'
export const KNOWN_FIELDS = ['suspect', 'plate', 'vehicle', 'location', 'passport', 'weapon', 'item'] as const

interface CaseContextValue {
  values: Record<string, string>
  setValue: (key: string, value: string) => void
  clearCase: () => void
  /** Values for these texts (automatic + saved), asking for anything missing. null = cancelled. */
  prepare: (texts: string[]) => Promise<Record<string, string> | null>
  /** Fill + copy one command; returns false if the officer cancelled. */
  copyFilled: (text: string) => Promise<string | null>
  fill: (text: string, values: Record<string, string>) => string
}

const CaseContext = createContext<CaseContextValue | null>(null)

interface PendingPrompt {
  keys: string[]
  resolve: (v: Record<string, string> | null) => void
}

export function useFieldLabel() {
  const t = useT()
  return (key: string) => ((KNOWN_FIELDS as readonly string[]).includes(key) ? t(`case.field.${key}` as any) : humanizeKey(key))
}

function CasePrompt({ keys, initial, onDone }: { keys: string[]; initial: Record<string, string>; onDone: (v: Record<string, string> | null) => void }) {
  const t = useT()
  const label = useFieldLabel()
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(keys.map((k) => [k, initial[k] || ''])))
  const firstRef = useRef<HTMLInputElement>(null)
  useEffect(() => firstRef.current?.focus(), [])
  const ready = keys.every((k) => draft[k]?.trim())

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={() => onDone(null)}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={t('case.promptTitle')}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onDone(draft)
        }}
        className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-low shadow-pop animate-rise"
      >
        <div className="p-5 border-b border-outline-variant">
          <h2 className="text-base font-semibold text-on-surface">{t('case.promptTitle')}</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('case.promptHint')}</p>
        </div>
        <div className="p-5 space-y-3">
          {keys.map((k, i) => (
            <label key={k} className="block">
              <span className="text-xs font-medium text-on-surface-variant">{label(k)}</span>
              <input
                ref={i === 0 ? firstRef : undefined}
                value={draft[k]}
                onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
                className="input w-full mt-1"
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-outline-variant">
          <button type="button" onClick={() => onDone(null)} className="btn btn-ghost">
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={!ready} className="btn btn-primary">
            {t('case.useValues')}
          </button>
        </div>
      </form>
    </div>
  )
}

export function CaseProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useUserProfile()
  const { currentOrganization } = useDuty()
  const [values, setValues] = useState<Record<string, string>>({})
  const [pending, setPending] = useState<PendingPrompt | null>(null)

  useEffect(() => {
    try {
      setValues(JSON.parse(scopedStorage.getItem(KEY) || '{}'))
    } catch {}
  }, [])

  const persist = useCallback((next: Record<string, string>) => {
    setValues(next)
    try {
      scopedStorage.setItem(KEY, JSON.stringify(next))
    } catch {}
  }, [])

  const autoValues = useCallback((): Record<string, string> => {
    const clock = serverParts(getServerClockConfig())
    return {
      dept: currentOrganization || '',
      officer: profile?.name || '',
      badge: profile?.badgeNumber || '',
      callsign: profile?.callsign || '',
      time: clock.time,
      date: clock.date,
    }
  }, [currentOrganization, profile?.name, profile?.badgeNumber, profile?.callsign])

  const prepare = useCallback(
    (texts: string[]) => {
      const merged = { ...values, ...autoValues() }
      const missing = missingPlaceholders(texts, merged)
      if (missing.length === 0) return Promise.resolve(merged)
      return new Promise<Record<string, string> | null>((resolve) => {
        setPending({
          keys: missing,
          resolve: (entered) => {
            setPending(null)
            if (!entered) return resolve(null)
            const saved = { ...values, ...entered }
            persist(saved)
            resolve({ ...saved, ...autoValues() })
          },
        })
      })
    },
    [values, autoValues, persist]
  )

  const copyFilled = useCallback(
    async (text: string) => {
      const v = await prepare([text])
      if (!v) return null
      const filled = fillPlaceholders(text, v)
      await navigator.clipboard?.writeText(filled).catch(() => {})
      return filled
    },
    [prepare]
  )

  const value: CaseContextValue = {
    values,
    setValue: (k, v) => persist({ ...values, [k]: v }),
    clearCase: () => persist({}),
    prepare,
    copyFilled,
    fill: fillPlaceholders,
  }

  return (
    <CaseContext.Provider value={value}>
      {children}
      {pending && <CasePrompt keys={pending.keys} initial={values} onDone={pending.resolve} />}
    </CaseContext.Provider>
  )
}

export function useCase(): CaseContextValue {
  const ctx = useContext(CaseContext)
  if (!ctx) throw new Error('useCase must be used inside CaseProvider')
  return ctx
}
