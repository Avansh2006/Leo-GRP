'use client'

/**
 * The runbook in progress: steps with case values filled in, current step, done marks.
 * Command steps copy themselves when reached (like step-through), N / → / Enter moves on,
 * P / ← goes back. Survives page changes within the tab.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Runbook, RunbookStep } from '@/servers'
import { useCase } from '@/contexts/CaseContext'
import { useDuty } from '@/contexts/DutyContext'
import { useSequence } from '@/contexts/SequenceContext'
import { useToast } from '@/components/ToastProvider'
import { useT } from '@/i18n/I18nProvider'
import { fillPlaceholders } from '@/utils/placeholders'
import { loadAllLawData, LawEntry } from '@/utils/htmlParser'
import { listChargeGroups, ChargeGroup } from '@/utils/chargeGroups'
import { GroupChecklist } from '@/components/charges/ChargeGroups'

export interface ActiveRun {
  runbookId: string
  name: string
  icon?: string
  steps: RunbookStep[]
  index: number
  done: number[]
}

interface RunbookContextValue {
  run: ActiveRun | null
  start: (rb: Runbook, opts?: { newCase?: boolean }) => Promise<boolean>
  goTo: (index: number) => void
  next: () => void
  prev: () => void
  stop: () => void
  /** Perform the current (or given) step: copy, open charges, run the action, or tick */
  perform: (index?: number) => void
}

const RunbookContext = createContext<RunbookContextValue | null>(null)
const STORAGE_KEY = 'leogrp_active_runbook'

function stepTexts(steps: RunbookStep[]): string[] {
  return steps.flatMap((s) => (s.type === 'command' || s.type === 'check' ? [s.text] : []))
}

export function RunbookProvider({ children }: { children: React.ReactNode }) {
  const t = useT()
  const { showToast } = useToast()
  const { prepare, clearCase } = useCase()
  const { sequence } = useSequence()
  const { activeDetention, addChargeToDetention, generateArrestScript, formatCompleteArrestRecord, setIsArrestCommandCenterOpen } = useDuty()
  const [run, setRun] = useState<ActiveRun | null>(null)
  const [groupDialog, setGroupDialog] = useState<{ group: ChargeGroup; laws: LawEntry[]; stepIndex: number } | null>(null)

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY)
      if (saved) setRun(JSON.parse(saved))
    } catch {}
  }, [])
  useEffect(() => {
    try {
      if (run) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(run))
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
  }, [run])

  const copy = (text: string) => navigator.clipboard?.writeText(text).catch(() => {})

  const markDone = useCallback((i: number) => setRun((r) => (r && !r.done.includes(i) ? { ...r, done: [...r.done, i] } : r)), [])

  const performStep = useCallback(
    async (r: ActiveRun, i: number) => {
      const step = r.steps[i]
      if (!step) return
      if (step.type === 'command') {
        copy(step.text)
        markDone(i)
        showToast(t('runbook.copiedStep', { n: i + 1 }), 'success')
      } else if (step.type === 'check') {
        markDone(i)
      } else if (step.type === 'charges') {
        const group = listChargeGroups().find((g) => g.id === step.groupId)
        if (!group) {
          showToast(t('runbook.groupMissing'), 'error')
          return
        }
        const { allEntries } = await loadAllLawData()
        setGroupDialog({ group, laws: allEntries, stepIndex: i })
      } else if (step.action === 'openArrestCenter') {
        setIsArrestCommandCenterOpen(true)
        markDone(i)
      } else if (!activeDetention) {
        showToast(t('runbook.needDetention'), 'info')
        setIsArrestCommandCenterOpen(true)
      } else {
        copy(step.action === 'arrestScript' ? generateArrestScript() : formatCompleteArrestRecord())
        markDone(i)
        showToast(step.action === 'arrestScript' ? t('runbook.scriptCopied') : t('runbook.recordCopied'), 'success')
      }
    },
    [activeDetention, formatCompleteArrestRecord, generateArrestScript, markDone, setIsArrestCommandCenterOpen, showToast, t]
  )

  const start = useCallback(
    async (rb: Runbook, opts: { newCase?: boolean } = {}) => {
      if (opts.newCase) clearCase()
      const values = await prepare(stepTexts(rb.steps))
      if (!values) return false
      const steps = rb.steps.map((s) => (s.type === 'command' || s.type === 'check' ? { ...s, text: fillPlaceholders(s.text, values) } : s))
      const fresh: ActiveRun = { runbookId: rb.id, name: rb.name, icon: rb.icon, steps, index: 0, done: [] }
      setRun(fresh)
      if (steps[0]?.type === 'command') {
        copy((steps[0] as { text: string }).text)
        fresh.done = [0]
        setRun({ ...fresh })
      }
      return true
    },
    [clearCase, prepare]
  )

  const goTo = useCallback((index: number) => setRun((r) => (r ? { ...r, index: Math.max(0, Math.min(index, r.steps.length - 1)) } : r)), [])

  const next = useCallback(() => {
    setRun((r) => {
      if (!r) return r
      const done = r.done.includes(r.index) || r.steps[r.index]?.type !== 'check' ? r.done : [...r.done, r.index]
      if (r.index >= r.steps.length - 1) {
        showToast(t('runbook.finished', { name: r.name }), 'success')
        return null
      }
      const index = r.index + 1
      const step = r.steps[index]
      if (step.type === 'command') {
        copy(step.text)
        return { ...r, index, done: done.includes(index) ? done : [...done, index] }
      }
      return { ...r, index, done }
    })
  }, [showToast, t])

  const prev = useCallback(() => setRun((r) => (r && r.index > 0 ? { ...r, index: r.index - 1 } : r)), [])
  const stop = useCallback(() => setRun(null), [])
  const perform = useCallback((i?: number) => run && performStep(run, i ?? run.index), [run, performStep])

  // Keyboard (only when no step-through sequence is running, which uses the same keys)
  useEffect(() => {
    if (!run || sequence) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role=dialog]')) return
      const k = e.key.toLowerCase()
      if (k === 'n' || k === 'arrowright' || k === 'enter') {
        e.preventDefault()
        next()
      } else if (k === 'p' || k === 'arrowleft') {
        e.preventDefault()
        prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [run, sequence, next, prev])

  return (
    <RunbookContext.Provider value={{ run, start, goTo, next, prev, stop, perform }}>
      {children}
      {groupDialog && (
        <GroupChecklist
          key={groupDialog.group.id}
          group={groupDialog.group}
          laws={groupDialog.laws}
          existingCodes={new Set((activeDetention?.charges || []).map((c) => c.code))}
          onApply={(entries) => {
            entries.forEach((e) => addChargeToDetention(e))
            markDone(groupDialog.stepIndex)
            showToast(t('groups.applied', { n: entries.length, name: groupDialog.group.name }), 'success')
          }}
          onEdit={() => setGroupDialog(null)}
          onClose={() => setGroupDialog(null)}
        />
      )}
    </RunbookContext.Provider>
  )
}

export function useRunbook(): RunbookContextValue {
  const ctx = useContext(RunbookContext)
  if (!ctx) throw new Error('useRunbook must be used inside RunbookProvider')
  return ctx
}
