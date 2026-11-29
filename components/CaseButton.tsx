'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useCase, useFieldLabel, KNOWN_FIELDS } from '@/contexts/CaseContext'
import { useT } from '@/i18n/I18nProvider'
import { useToast } from '@/components/ToastProvider'

/** Header button: the current case's fill-in values ({suspect}, {plate}…), editable, with "Clear case". */
export default function CaseButton() {
  const t = useT()
  const label = useFieldLabel()
  const { showToast } = useToast()
  const { values, setValue, clearCase } = useCase()
  const [open, setOpen] = useState(false)
  const [extra, setExtra] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const filled = Object.entries(values).filter(([, v]) => v?.trim())
  const keys = Array.from(new Set([...KNOWN_FIELDS.slice(0, 4), ...Object.keys(values)]))

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        title={t('case.buttonHint')}
        className={`flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs transition-colors ${
          filled.length ? 'border-primary/40 bg-primary/10 text-primary' : 'border-outline-variant bg-surface-container-low/80 text-on-surface-variant hover:text-on-surface'
        }`}
      >
        <span aria-hidden>🗂️</span>
        <span className="hidden lg:inline font-medium">{t('case.button')}</span>
        {filled.length > 0 && <span className="font-mono text-[10px] px-1 rounded bg-primary/20">{filled.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-outline-variant bg-surface-container-low shadow-pop p-4 space-y-3 z-50 animate-rise">
          <div>
            <div className="text-sm font-semibold text-on-surface">{t('case.title')}</div>
            <p className="text-xs text-on-surface-variant mt-0.5">{t('case.hint')}</p>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {keys.map((k) => (
              <label key={k} className="flex items-center gap-2">
                <span className="w-24 text-xs text-on-surface-variant truncate">{label(k)}</span>
                <input value={values[k] || ''} onChange={(e) => setValue(k, e.target.value)} className="input h-8 flex-1" />
                <code className="text-[10px] text-on-surface-variant">{`{${k}}`}</code>
              </label>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const k = extra.trim().replace(/[^a-zA-Z0-9_]/g, '_')
              if (k && /^[a-zA-Z]/.test(k)) setValue(k, values[k] || '')
              setExtra('')
            }}
          >
            <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={t('case.addField')} className="input h-8 flex-1" />
            <button className="btn btn-secondary h-8 text-xs">+</button>
          </form>
          <div className="flex justify-end pt-1 border-t border-outline-variant">
            <button
              onClick={() => {
                clearCase()
                showToast(t('case.cleared'), 'info')
                setOpen(false)
              }}
              className="btn btn-ghost h-8 text-xs mt-2"
            >
              {t('case.clear')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
