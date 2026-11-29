'use client'

import React from 'react'
import { useCase } from '@/contexts/CaseContext'

/**
 * Command text with fill-in-the-blank placeholders highlighted: known case values are shown
 * filled in, missing ones as a {placeholder} chip (asked for when the command is copied).
 */
export default function CommandText({ text, className }: { text: string; className?: string }) {
  const { values } = useCase()
  const parts = text.split(/(\{[a-zA-Z][a-zA-Z0-9_]{0,30}\})/g)
  return (
    <code className={className}>
      {parts.map((p, i) => {
        const m = /^\{([a-zA-Z][a-zA-Z0-9_]{0,30})\}$/.exec(p)
        if (!m) return <React.Fragment key={i}>{p}</React.Fragment>
        const v = values[m[1]]?.trim()
        return v ? (
          <mark key={i} className="bg-primary/15 text-primary rounded px-0.5">
            {v}
          </mark>
        ) : (
          <mark key={i} className="bg-tertiary/15 text-tertiary rounded px-1 border border-dashed border-tertiary/40">
            {m[1]}
          </mark>
        )
      })}
    </code>
  )
}
