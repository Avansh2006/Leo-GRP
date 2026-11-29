'use client'

/**
 * Runbooks: step-by-step scripts for common situations (traffic stop, store robbery…).
 * Pick one to run it; command steps copy themselves (N for the next step), charge steps open the
 * untick checklist, action steps copy the speaking script / arrest record.
 */

import React, { useEffect, useMemo, useState } from 'react'
import type { Runbook, RunbookStep } from '@/servers'
import { useT } from '@/i18n/I18nProvider'
import { useToast } from '@/components/ToastProvider'
import { useRunbook } from '@/contexts/RunbookContext'
import CommandText from '@/components/CommandText'
import { useChargeGroups } from '@/components/charges/ChargeGroups'
import {
  RUNBOOKS_EVENT,
  RunbookEntry,
  listHiddenRunbooks,
  listRunbooks,
  newRunbookId,
  removeRunbook,
  restoreRunbook,
  saveRunbook,
} from '@/utils/runbooks'

function useRunbooks() {
  const [list, setList] = useState<RunbookEntry[]>([])
  const [hidden, setHidden] = useState<Runbook[]>([])
  useEffect(() => {
    const load = () => {
      setList(listRunbooks())
      setHidden(listHiddenRunbooks())
    }
    load()
    window.addEventListener(RUNBOOKS_EVENT, load)
    return () => window.removeEventListener(RUNBOOKS_EVENT, load)
  }, [])
  return { list, hidden }
}

const STEP_ICON: Record<RunbookStep['type'], string> = { command: '💬', check: '☑️', charges: '⚖️', action: '⚡' }

function useStepLabel() {
  const t = useT()
  const groups = useChargeGroups()
  return (s: RunbookStep) => {
    if (s.type === 'command' || s.type === 'check') return s.text
    if (s.type === 'charges') {
      const g = groups.find((x) => x.id === s.groupId)
      return t('runbook.chargesStep', { name: g ? `${g.icon || ''} ${g.name}`.trim() : s.groupId })
    }
    return t(`runbook.action.${s.action}` as any)
  }
}

function Runner() {
  const t = useT()
  const label = useStepLabel()
  const { run, goTo, next, prev, stop, perform } = useRunbook()
  if (!run) return null
  const pct = Math.round((run.done.length / run.steps.length) * 100)

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-3 p-4 border-b border-outline-variant">
        <div className="w-10 h-10 rounded-lg bg-primary/10 ring-1 ring-inset ring-primary/20 flex items-center justify-center text-xl">{run.icon || '📋'}</div>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-on-surface-variant">{t('runbook.running')}</div>
          <h2 className="text-base font-semibold text-on-surface truncate">{run.name}</h2>
        </div>
        <span className="text-xs text-on-surface-variant font-mono">
          {t('runbook.progress', { done: run.done.length, total: run.steps.length })}
        </span>
        <button onClick={stop} className="btn btn-ghost h-8 text-xs">
          {t('runbook.stop')}
        </button>
      </div>
      <div className="h-1 bg-surface-container-high">
        <div className="h-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>

      <ol className="divide-y divide-outline-variant/50">
        {run.steps.map((s, i) => {
          const current = i === run.index
          const done = run.done.includes(i)
          return (
            <li
              key={i}
              onClick={() => goTo(i)}
              className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${current ? 'bg-primary/[0.07]' : 'hover:bg-surface-container'}`}
            >
              <span
                className={`mt-0.5 w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-[11px] font-mono border ${
                  done ? 'bg-secondary/15 border-secondary/40 text-secondary' : current ? 'border-primary text-primary' : 'border-outline-variant text-on-surface-variant'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-on-surface-variant mb-0.5">
                  {STEP_ICON[s.type]} {t(`runbook.type.${s.type}` as any)}
                </div>
                {s.type === 'command' ? (
                  <CommandText text={s.text} className={`block text-sm font-mono break-words ${done && !current ? 'text-on-surface-variant' : 'text-on-surface'}`} />
                ) : (
                  <div className={`text-sm ${done && !current ? 'text-on-surface-variant line-through decoration-outline/50' : 'text-on-surface'}`}>{label(s)}</div>
                )}
                {'note' in s && s.note && <div className="text-xs text-on-surface-variant mt-0.5">{s.note}</div>}
              </div>
              {current && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    perform(i)
                  }}
                  className="btn btn-secondary h-8 text-xs flex-shrink-0"
                >
                  {t(`runbook.do.${s.type === 'action' ? s.action : s.type}` as any)}
                </button>
              )}
            </li>
          )
        })}
      </ol>

      <div className="flex items-center gap-2 p-3 border-t border-outline-variant bg-surface-container-lowest/60">
        <span className="text-[11px] text-on-surface-variant hidden sm:inline">
          {t('runbook.keys')}
        </span>
        <div className="ml-auto flex gap-2">
          <button onClick={prev} disabled={run.index === 0} className="btn btn-ghost h-9 text-xs">
            ← {t('seq.prev')}
          </button>
          <button onClick={next} className="btn btn-primary h-9 text-xs">
            {run.index >= run.steps.length - 1 ? t('runbook.finish') : `${t('common.next')} →`}
          </button>
        </div>
      </div>
    </section>
  )
}

function StepEditor({ step, onChange, onRemove, onUp, canUp }: { step: RunbookStep; onChange: (s: RunbookStep) => void; onRemove: () => void; onUp: () => void; canUp: boolean }) {
  const t = useT()
  const groups = useChargeGroups()
  const setType = (type: RunbookStep['type']) => {
    if (type === step.type) return
    if (type === 'command' || type === 'check') onChange({ type, text: 'text' in step ? step.text : '' } as RunbookStep)
    else if (type === 'charges') onChange({ type, groupId: groups[0]?.id || '' })
    else onChange({ type: 'action', action: 'arrestScript' })
  }
  return (
    <div className="rounded-lg border border-outline-variant bg-surface-container p-3 space-y-2">
      <div className="flex items-center gap-2">
        <select value={step.type} onChange={(e) => setType(e.target.value as RunbookStep['type'])} className="input h-8 w-40 text-xs" aria-label={t('runbook.stepType')}>
          {(['command', 'check', 'charges', 'action'] as const).map((ty) => (
            <option key={ty} value={ty}>
              {STEP_ICON[ty]} {t(`runbook.type.${ty}` as any)}
            </option>
          ))}
        </select>
        <div className="ml-auto flex gap-1">
          <button onClick={onUp} disabled={!canUp} className="btn btn-ghost h-8 w-8 px-0" aria-label={t('sidebar.moveUp')}>
            ↑
          </button>
          <button onClick={onRemove} className="btn btn-ghost h-8 w-8 px-0 hover:text-error" aria-label={t('common.remove')}>
            ✕
          </button>
        </div>
      </div>
      {(step.type === 'command' || step.type === 'check') && (
        <input
          value={step.text}
          onChange={(e) => onChange({ ...step, text: e.target.value })}
          placeholder={step.type === 'command' ? t('runbook.commandPlaceholder') : t('runbook.checkPlaceholder')}
          className="input w-full font-mono text-xs"
          aria-label={t('runbook.stepText')}
        />
      )}
      {step.type === 'charges' && (
        <select value={step.groupId} onChange={(e) => onChange({ ...step, groupId: e.target.value })} className="input w-full text-xs" aria-label={t('groups.title')}>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.icon} {g.name}
            </option>
          ))}
        </select>
      )}
      {step.type === 'action' && (
        <select value={step.action} onChange={(e) => onChange({ ...step, action: e.target.value as any })} className="input w-full text-xs" aria-label={t('runbook.stepType')}>
          {(['arrestScript', 'arrestRecord', 'openArrestCenter'] as const).map((a) => (
            <option key={a} value={a}>
              {t(`runbook.action.${a}` as any)}
            </option>
          ))}
        </select>
      )}
      {step.type !== 'check' && (
        <input
          value={('note' in step && step.note) || ''}
          onChange={(e) => onChange({ ...step, note: e.target.value || undefined } as RunbookStep)}
          placeholder={t('runbook.notePlaceholder')}
          className="input w-full h-8 text-xs"
          aria-label={t('runbook.note')}
        />
      )}
    </div>
  )
}

function RunbookEditor({ rb, onClose }: { rb: RunbookEntry | null; onClose: () => void }) {
  const t = useT()
  const { showToast } = useToast()
  const [name, setName] = useState(rb?.name || '')
  const [icon, setIcon] = useState(rb?.icon || '📋')
  const [description, setDescription] = useState(rb?.description || '')
  const [steps, setSteps] = useState<RunbookStep[]>(rb?.steps || [{ type: 'command', text: '' }])
  const valid = name.trim() && steps.length > 0 && steps.every((s) => (s.type === 'command' || s.type === 'check' ? s.text.trim() : true))

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={rb ? t('runbook.editTitle') : t('runbook.newTitle')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-outline-variant bg-surface-container-low shadow-pop animate-rise"
      >
        <div className="p-5 border-b border-outline-variant">
          <h2 className="text-base font-semibold text-on-surface">{rb ? t('runbook.editTitle') : t('runbook.newTitle')}</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">{t('runbook.editorHint')}</p>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          <div className="flex gap-2">
            <input value={icon} onChange={(e) => setIcon(e.target.value.slice(0, 4))} className="input w-14 text-center text-lg" aria-label={t('groups.icon')} />
            <input value={name} onChange={(e) => setName(e.target.value)} className="input flex-1" placeholder={t('runbook.namePlaceholder')} aria-label={t('groups.name')} />
          </div>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="input w-full" placeholder={t('groups.descPlaceholder')} aria-label={t('groups.description')} />
          <div className="section-title pt-1">{t('runbook.steps', { n: steps.length })}</div>
          {steps.map((s, i) => (
            <StepEditor
              key={i}
              step={s}
              canUp={i > 0}
              onUp={() => setSteps((arr) => arr.map((x, j) => (j === i - 1 ? arr[i] : j === i ? arr[i - 1] : x)))}
              onRemove={() => setSteps((arr) => arr.filter((_, j) => j !== i))}
              onChange={(next) => setSteps((arr) => arr.map((x, j) => (j === i ? next : x)))}
            />
          ))}
          <button onClick={() => setSteps((arr) => [...arr, { type: 'command', text: '' }])} className="btn btn-secondary w-full">
            + {t('runbook.addStep')}
          </button>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-outline-variant">
          <button onClick={onClose} className="btn btn-ghost">
            {t('common.cancel')}
          </button>
          <button
            disabled={!valid}
            onClick={() => {
              saveRunbook({ id: rb?.id || newRunbookId(), name, description, icon, steps })
              showToast(t('groups.saved', { name: name.trim() }), 'success')
              onClose()
            }}
            className="btn btn-primary"
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function RunbooksPage() {
  const t = useT()
  const { list, hidden } = useRunbooks()
  const { run, start } = useRunbook()
  const [editing, setEditing] = useState<RunbookEntry | null | 'new'>(null)
  const [newCase, setNewCase] = useState(true)
  const sorted = useMemo(() => list, [list])

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-on-surface">{t('runbook.title')}</h1>
          <p className="text-sm text-on-surface-variant mt-1">{t('runbook.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-on-surface-variant">
            <input type="checkbox" checked={newCase} onChange={(e) => setNewCase(e.target.checked)} className="accent-[rgb(var(--c-primary))]" />
            {t('runbook.newCase')}
          </label>
          <button onClick={() => setEditing('new')} className="btn btn-primary">
            + {t('runbook.new')}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-3">
          {sorted.length === 0 && <div className="card p-6 text-sm text-on-surface-variant">{t('runbook.empty')}</div>}
          {sorted.map((rb) => (
            <div key={rb.id} className={`card p-4 flex gap-3 ${run?.runbookId === rb.id ? 'ring-1 ring-primary/40' : ''}`}>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-xl flex-shrink-0">{rb.icon || '📋'}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-on-surface truncate">{rb.name}</h3>
                  <span className="text-[10px] uppercase tracking-wide text-on-surface-variant">
                    {rb.source === 'default' ? t('groups.tagDefault') : rb.source === 'edited' ? t('groups.tagEdited') : t('groups.tagMine')}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant line-clamp-2">{rb.description}</p>
                <div className="flex items-center gap-1 mt-2">
                  <button onClick={() => start(rb, { newCase })} className="btn btn-primary h-8 text-xs whitespace-nowrap">
                    ▶ {t('runbook.start')}
                  </button>
                  <span className="text-[11px] text-on-surface-variant ml-1 whitespace-nowrap">{t('runbook.steps', { n: rb.steps.length })}</span>
                  <div className="ml-auto flex">
                    <button onClick={() => setEditing(rb)} className="btn btn-ghost h-8 text-xs">
                      {t('groups.edit')}
                    </button>
                    <button onClick={() => removeRunbook(rb)} className="btn btn-ghost h-8 text-xs hover:text-error">
                      {rb.source === 'default' ? t('groups.hide') : rb.source === 'edited' ? t('groups.undoEdit') : t('common.remove')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {hidden.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hidden.map((h) => (
                <button key={h.id} onClick={() => restoreRunbook(h.id)} className="btn btn-secondary h-8 text-xs">
                  {h.icon} {h.name} · {t('groups.restore')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-4 self-start">
          {run ? (
            <Runner />
          ) : (
            <div className="card p-8 text-center">
              <div className="text-3xl mb-2">🗂️</div>
              <div className="text-sm font-medium text-on-surface">{t('runbook.pickOne')}</div>
              <p className="text-xs text-on-surface-variant mt-1 max-w-sm mx-auto">{t('runbook.pickOneHint')}</p>
            </div>
          )}
        </div>
      </div>

      {editing && <RunbookEditor rb={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
