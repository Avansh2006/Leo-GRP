'use client'

import React, { useEffect, useState } from 'react'
import { useT } from '@/i18n/I18nProvider'

const KEY = 'leogrp_tip_borderless_dismissed'

/** One-time tip: Windowed Borderless makes alt-tab instant, and the pop-out panel can float over the game. */
export default function BorderlessTip() {
  const t = useT()
  const [show, setShow] = useState(false)
  useEffect(() => setShow(localStorage.getItem(KEY) !== '1'), [])
  if (!show) return null
  return (
    <section className="card p-4 flex gap-3 items-start border-primary/30">
      <div className="w-9 h-9 rounded-lg bg-primary/10 ring-1 ring-inset ring-primary/20 flex items-center justify-center flex-shrink-0" aria-hidden>
        🖥️
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="text-sm font-semibold text-on-surface">{t('tip.borderlessTitle')}</h2>
        <p className="text-xs text-on-surface-variant mt-0.5">{t('tip.borderlessBody')}</p>
      </div>
      <button
        onClick={() => {
          localStorage.setItem(KEY, '1')
          setShow(false)
        }}
        className="btn btn-ghost h-8 text-xs flex-shrink-0"
      >
        {t('tip.dismiss')}
      </button>
    </section>
  )
}
