'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRunbook } from '@/contexts/RunbookContext'
import { useSequence } from '@/contexts/SequenceContext'
import { useT } from '@/i18n/I18nProvider'
import { chargeGroupLabel } from '@/utils/chargeGroups'

/** Compact runner shown on other pages while a runbook is in progress. */
export default function RunbookBar() {
  const t = useT()
  const pathname = usePathname()
  const { run, next, prev, stop, perform } = useRunbook()
  const { sequence } = useSequence()
  if (!run || pathname === '/runbooks') return null
  const step = run.steps[run.index]
  const text =
    step.type === 'command' || step.type === 'check'
      ? step.text
      : step.type === 'charges'
        ? t('runbook.chargesStep', { name: chargeGroupLabel(step.groupId) })
        : t(`runbook.action.${step.action}` as any)

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 -translate-x-1/2 z-40 w-[min(680px,calc(100vw-2rem))] rounded-xl border border-primary/40 bg-surface-container-high/95 backdrop-blur-xl shadow-pop p-3 ${
        sequence ? 'bottom-36' : 'bottom-4'
      }`}
    >
      <div className="flex items-center gap-2 text-[11px] text-on-surface-variant mb-1.5">
        <span>{run.icon}</span>
        <Link href="/runbooks" className="font-semibold text-primary truncate hover:underline">
          {run.name}
        </Link>
        <span className="ml-auto font-mono">{t('runbook.stepOf', { n: run.index + 1, total: run.steps.length })}</span>
      </div>
      <div className="text-xs text-on-surface font-mono break-words bg-surface-dim/80 border border-outline-variant/60 rounded-lg px-2.5 py-2">{text}</div>
      <div className="flex items-center gap-1.5 mt-2">
        {step.type !== 'command' && (
          <button onClick={() => perform()} className="btn btn-secondary h-8 text-xs">
            {t(`runbook.do.${step.type === 'action' ? step.action : step.type}` as any)}
          </button>
        )}
        <div className="ml-auto flex gap-1.5">
          <button onClick={prev} disabled={run.index === 0} className="btn btn-ghost h-8 text-xs">
            ←
          </button>
          <button onClick={next} className="btn btn-primary h-8 text-xs">
            {run.index >= run.steps.length - 1 ? t('runbook.finish') : `${t('common.next')} →`}
          </button>
          <button onClick={stop} className="btn btn-ghost h-8 w-8 px-0" aria-label={t('runbook.stop')}>
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}
