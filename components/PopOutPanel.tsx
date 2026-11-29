'use client'

/**
 * Pop-out mini panel: a small always-on-top window (Document Picture-in-Picture, Chrome/Edge)
 * that floats over the game when it runs in Windowed Borderless mode. Rendered with a React
 * portal, so it shares the app's live state (runbook, sequence, detention, case values).
 */

import React, { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n/I18nProvider'
import { useRunbook } from '@/contexts/RunbookContext'
import { useSequence } from '@/contexts/SequenceContext'
import { useDuty } from '@/contexts/DutyContext'
import { useProductivity } from '@/contexts/ProductivityContext'
import { useCase } from '@/contexts/CaseContext'
import { useServerClock } from '@/components/ServerClock'
import { calculateRemainingArrestTimerSeconds, formatTimerDisplay } from '@/contexts/dutyHelpers'
import { listRunbooks } from '@/utils/runbooks'
import { chargeGroupLabel } from '@/utils/chargeGroups'
import { fillPlaceholders } from '@/utils/placeholders'

type PipWindow = Window & typeof globalThis

declare global {
  interface Window {
    documentPictureInPicture?: { requestWindow: (opts: { width: number; height: number }) => Promise<PipWindow>; window: PipWindow | null }
  }
}

/** Copy using the pop-out window's clipboard (the main window isn't focused while you click there). */
async function copyIn(win: PipWindow, text: string) {
  try {
    await win.navigator.clipboard.writeText(text)
  } catch {
    const ta = win.document.createElement('textarea')
    ta.value = text
    win.document.body.appendChild(ta)
    ta.select()
    win.document.execCommand('copy')
    ta.remove()
  }
}

function MiniPanel({ win, onClose }: { win: PipWindow; onClose: () => void }) {
  const t = useT()
  const clock = useServerClock()
  const { run, next: runNext, prev: runPrev, perform, start } = useRunbook()
  const { sequence, next: seqNext, prev: seqPrev } = useSequence()
  const { activeDetention } = useDuty()
  const { pinnedItems } = useProductivity()
  const { values, prepare } = useCase()
  const [timer, setTimer] = useState('')
  const [flash, setFlash] = useState('')

  useEffect(() => {
    if (!activeDetention) return setTimer('')
    const tick = () => setTimer(formatTimerDisplay(calculateRemainingArrestTimerSeconds(activeDetention)))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [activeDetention])

  const copied = (msg: string) => {
    setFlash(msg)
    setTimeout(() => setFlash(''), 1200)
  }

  // What the big card shows: a step-through sequence wins, then a runbook
  const seqText = sequence ? sequence.steps[sequence.index] : null
  const runStep = run ? run.steps[run.index] : null
  const runText = runStep && (runStep.type === 'command' || runStep.type === 'check') ? runStep.text : null

  const copyCurrent = useCallback(async () => {
    const text = seqText ?? (runStep?.type === 'command' ? runStep.text : null)
    if (!text) return
    await copyIn(win, text)
    copied(t('pip.copied'))
  }, [seqText, runStep, win, t])

  const next = useCallback(async () => {
    if (sequence) {
      const upcoming = sequence.steps[sequence.index + 1]
      seqNext()
      if (upcoming) {
        await copyIn(win, upcoming)
        copied(t('pip.copiedNext'))
      }
    } else if (run) {
      const upcoming = run.steps[run.index + 1]
      runNext()
      if (upcoming?.type === 'command') {
        await copyIn(win, upcoming.text)
        copied(t('pip.copiedNext'))
      }
    }
  }, [sequence, run, seqNext, runNext, win, t])

  // N / → / Enter inside the pop-out moves on too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'n' || k === 'arrowright' || k === 'enter') {
        e.preventDefault()
        next()
      } else if (k === 'p' || k === 'arrowleft') {
        e.preventDefault()
        sequence ? seqPrev() : runPrev()
      }
    }
    win.addEventListener('keydown', onKey)
    return () => win.removeEventListener('keydown', onKey)
  }, [win, next, sequence, seqPrev, runPrev])

  const pinnedCommands = pinnedItems.filter((p) => p.type === 'command').slice(0, 8)
  const active = Boolean(sequence || run)

  return (
    <div className="h-screen flex flex-col bg-background text-on-surface text-sm font-sans">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-outline-variant bg-surface-container-low">
        <span className="text-[10px] uppercase tracking-wider text-on-surface-variant">{t('clock.server')}</span>
        <span className="font-mono font-semibold tabular-nums">{clock.ready ? clock.time : '--:--'}</span>
        {timer && (
          <span className="ml-auto font-mono text-xs px-2 py-0.5 rounded-md bg-tertiary/15 text-tertiary border border-tertiary/30" title={t('arrest.title')}>
            ⏱ {timer}
          </span>
        )}
        <button onClick={onClose} className={`${timer ? '' : 'ml-auto'} text-on-surface-variant hover:text-on-surface px-1`} aria-label={t('common.close')}>
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {active ? (
          <div className="rounded-xl border border-primary/40 bg-surface-container p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
              <span className="truncate font-semibold text-primary">
                {sequence ? `▶ ${sequence.title}` : `${run!.icon || '📋'} ${run!.name}`}
              </span>
              <span className="font-mono flex-shrink-0">
                {sequence ? `${sequence.index + 1}/${sequence.steps.length}` : `${run!.index + 1}/${run!.steps.length}`}
              </span>
            </div>
            <div className="font-mono text-xs leading-relaxed bg-surface-dim border border-outline-variant/60 rounded-lg p-2.5 break-words min-h-[3rem]">
              {seqText ??
                runText ??
                (runStep?.type === 'charges' ? t('runbook.chargesStep', { name: chargeGroupLabel(runStep.groupId) }) : runStep ? t(`runbook.action.${(runStep as any).action}` as any) : '')}
            </div>
            <div className="flex gap-2">
              {(seqText || runStep?.type === 'command') && (
                <button onClick={copyCurrent} className="btn btn-secondary h-9 flex-1 text-xs">
                  {t('common.copy')}
                </button>
              )}
              {run && !sequence && runStep && runStep.type !== 'command' && (
                <button onClick={() => perform()} className="btn btn-secondary h-9 flex-1 text-xs">
                  {t(`runbook.do.${runStep.type === 'action' ? runStep.action : runStep.type}` as any)}
                </button>
              )}
              <button onClick={next} className="btn btn-primary h-9 flex-[2] text-xs">
                {t('pip.next')}
              </button>
            </div>
            {flash && <div className="text-[11px] text-secondary text-center">{flash}</div>}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="section-title">{t('pip.startRunbook')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {listRunbooks()
                .slice(0, 6)
                .map((rb) => (
                  <button
                    key={rb.id}
                    onClick={() => start(rb, { newCase: true })}
                    className="flex items-center gap-1.5 h-9 px-2 rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs text-left truncate"
                  >
                    <span>{rb.icon || '📋'}</span>
                    <span className="truncate">{rb.name}</span>
                  </button>
                ))}
            </div>
            <p className="text-[11px] text-on-surface-variant">{t('pip.caseNote')}</p>
          </div>
        )}

        {pinnedCommands.length > 0 && (
          <div className="space-y-1.5">
            <div className="section-title">{t('pip.pinned')}</div>
            {pinnedCommands.map((p) => {
              const text = (p.data?.text as string) || p.targetId
              return (
                <button
                  key={p.id}
                  onClick={async () => {
                    const v = await prepare([text])
                    if (!v) return
                    await copyIn(win, fillPlaceholders(text, v))
                    copied(t('pip.copied'))
                  }}
                  className="w-full text-left rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-high px-2.5 py-2"
                  title={fillPlaceholders(text, values)}
                >
                  <div className="text-xs font-medium truncate">{p.title}</div>
                  <div className="text-[11px] font-mono text-on-surface-variant truncate">{fillPlaceholders(text, values)}</div>
                </button>
              )
            })}
          </div>
        )}
      </div>
      <div className="px-3 py-1.5 border-t border-outline-variant text-[10px] text-on-surface-variant">{t('pip.footer')}</div>
    </div>
  )
}

/** Header button that opens the pop-out panel (hidden where the browser can't do it). */
export default function PopOutButton() {
  const t = useT()
  const [supported, setSupported] = useState(false)
  const [win, setWin] = useState<PipWindow | null>(null)

  useEffect(() => setSupported(typeof window !== 'undefined' && 'documentPictureInPicture' in window), [])

  const open = async () => {
    if (!window.documentPictureInPicture) return
    if (win) return win.focus()
    const pip = await window.documentPictureInPicture.requestWindow({ width: 360, height: 460 })
    // Same styles, theme and fonts as the app
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => pip.document.head.appendChild(node.cloneNode(true)))
    pip.document.documentElement.className = document.documentElement.className
    const scheme = document.documentElement.getAttribute('data-color-scheme')
    if (scheme) pip.document.documentElement.setAttribute('data-color-scheme', scheme)
    pip.document.body.className = document.body.className.replace('overflow-hidden', '')
    pip.document.title = t('pip.title')
    pip.addEventListener('pagehide', () => setWin(null))
    setWin(pip)
  }

  if (!supported) return null
  return (
    <>
      <button
        onClick={open}
        title={t('pip.buttonHint')}
        className={`hidden md:flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs transition-colors ${
          win ? 'border-primary/40 bg-primary/10 text-primary' : 'border-outline-variant bg-surface-container-low/80 text-on-surface-variant hover:text-on-surface'
        }`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2" strokeWidth={2} />
          <rect x="12" y="11" width="7" height="6" rx="1" strokeWidth={2} />
        </svg>
        <span className="hidden xl:inline font-medium">{t('pip.button')}</span>
      </button>
      {win && createPortal(<MiniPanel win={win} onClose={() => win.close()} />, win.document.body)}
    </>
  )
}
