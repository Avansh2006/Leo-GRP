'use client'

/**
 * Charge groups: pick a situation (e.g. Store Robbery), get a checklist of every rule break that
 * commonly applies, untick what doesn't, add the rest. Includes a manager to create, edit, hide and
 * restore groups.
 */

import React, { useEffect, useMemo, useState } from 'react'
import { useServerPack } from '@/servers'
import { useT } from '@/i18n/I18nProvider'
import { useToast } from '@/components/ToastProvider'
import type { LawEntry } from '@/utils/htmlParser'
import { calculateTotals, parseFineAmount, parseSentenceMonths } from '@/utils/chargeCalculator'
import { money } from '@/utils/reports'
import {
  CHARGE_GROUPS_EVENT,
  ChargeGroup,
  listChargeGroups,
  listHiddenDefaults,
  newGroupId,
  removeChargeGroup,
  restoreDefaultGroup,
  saveChargeGroup,
} from '@/utils/chargeGroups'

export function useChargeGroups() {
  const [groups, setGroups] = useState<ChargeGroup[]>([])
  useEffect(() => {
    const load = () => setGroups(listChargeGroups())
    load()
    window.addEventListener(CHARGE_GROUPS_EVENT, load)
    return () => window.removeEventListener(CHARGE_GROUPS_EVENT, load)
  }, [])
  return groups
}

function Overlay({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl border border-outline-variant bg-surface-container-low shadow-pop animate-rise"
      >
        {children}
      </div>
    </div>
  )
}

/** Checklist for one group: everything ticked, officer unticks what doesn't apply. */
export function GroupChecklist({
  group,
  laws,
  existingCodes,
  onApply,
  onEdit,
  onClose,
}: {
  group: ChargeGroup
  laws: LawEntry[]
  existingCodes: Set<string>
  onApply: (entries: LawEntry[]) => void
  onEdit: () => void
  onClose: () => void
}) {
  const t = useT()
  const pack = useServerPack()
  const byCode = useMemo(() => new Map(laws.map((l) => [l.code, l])), [laws])
  const rows = group.chargeCodes.map((code) => ({ code, law: byCode.get(code), already: existingCodes.has(code) }))
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(rows.filter((r) => r.law && !r.already).map((r) => r.code)))
  const chosen = rows.filter((r) => r.law && ticked.has(r.code)).map((r) => r.law!)
  const totals = calculateTotals(
    chosen.map((l) => ({ fineAmount: parseFineAmount(l.fine), sentenceMonths: parseSentenceMonths(l.sentence), stars: l.stars, bail: l.bail })),
    pack.server.rules
  )
  const toggle = (code: string) =>
    setTicked((prev) => {
      const next = new Set(prev)
      next.has(code) ? next.delete(code) : next.add(code)
      return next
    })
  const selectable = rows.filter((r) => r.law && !r.already)

  return (
    <Overlay onClose={onClose} label={group.name}>
      <div className="flex items-start gap-3 p-5 border-b border-outline-variant">
        <div className="w-10 h-10 rounded-lg bg-primary/10 ring-1 ring-inset ring-primary/20 flex items-center justify-center text-xl">{group.icon || '📁'}</div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-on-surface">{group.name}</h2>
          <p className="text-xs text-on-surface-variant">{group.description || t('groups.checklistHint')}</p>
        </div>
        <button onClick={onClose} className="btn btn-ghost h-8 w-8 px-0" aria-label={t('common.close')}>
          ✕
        </button>
      </div>

      <div className="flex items-center justify-between px-5 py-2 text-xs text-on-surface-variant border-b border-outline-variant/60">
        <span>{t('groups.tickedOf', { n: ticked.size, total: selectable.length })}</span>
        <div className="flex gap-3">
          <button className="hover:text-on-surface" onClick={() => setTicked(new Set(selectable.map((r) => r.code)))}>
            {t('groups.all')}
          </button>
          <button className="hover:text-on-surface" onClick={() => setTicked(new Set())}>
            {t('groups.none')}
          </button>
        </div>
      </div>

      <ul className="flex-1 overflow-y-auto divide-y divide-outline-variant/50">
        {rows.map(({ code, law, already }) => (
          <li key={code}>
            <label
              className={`flex items-center gap-3 px-5 py-2.5 ${law && !already ? 'cursor-pointer hover:bg-surface-container' : 'opacity-60'} ${
                ticked.has(code) ? '' : 'text-on-surface-variant'
              }`}
            >
              <input
                type="checkbox"
                className="w-4 h-4 accent-[rgb(var(--c-primary))]"
                checked={ticked.has(code)}
                disabled={!law || already}
                onChange={() => toggle(code)}
              />
              <span className="font-mono text-xs w-24 flex-shrink-0 text-primary">{code}</span>
              <span className="flex-1 min-w-0 text-sm truncate">{law ? law.description || '—' : t('groups.missing')}</span>
              {already && <span className="badge border-secondary/30 text-secondary bg-secondary/10">{t('groups.already')}</span>}
              {law && !already && (
                <span className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-on-surface-variant flex-shrink-0">
                  <span className="w-24 text-right truncate">{law.fine && law.fine !== '-' ? law.fine.split('+')[0].trim() : '—'}</span>
                  <span className="w-16 text-right">{parseSentenceMonths(law.sentence) ? `${parseSentenceMonths(law.sentence)}m` : '—'}</span>
                  <span className="w-14 text-right">{law.stars && law.stars !== '-' ? law.stars : ''}</span>
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3 p-4 border-t border-outline-variant bg-surface-container-lowest/60 rounded-b-xl">
        <div className="flex gap-4 text-xs">
          <span>
            <span className="text-on-surface-variant">{t('calc.fine')} </span>
            <strong className="text-secondary font-mono">{money(totals.fineTotal)}</strong>
          </span>
          <span>
            <span className="text-on-surface-variant">{t('calc.sentence')} </span>
            <strong className="text-tertiary font-mono">{t('calc.months', { n: totals.sentenceMonths })}</strong>
            {totals.sentenceCapped && <span className="text-on-surface-variant"> ({t('calc.max')})</span>}
          </span>
          {totals.maxStars && <span className="text-tertiary">{totals.maxStars}</span>}
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={onEdit} className="btn btn-ghost h-9 text-xs">
            {t('groups.edit')}
          </button>
          <button
            disabled={chosen.length === 0}
            onClick={() => {
              onApply(chosen)
              onClose()
            }}
            className="btn btn-primary"
          >
            {t('groups.add', { n: chosen.length })}
          </button>
        </div>
      </div>
    </Overlay>
  )
}

/** Create / edit one group. */
function GroupEditor({ group, laws, onClose }: { group: ChargeGroup | null; laws: LawEntry[]; onClose: () => void }) {
  const t = useT()
  const { showToast } = useToast()
  const [name, setName] = useState(group?.name || '')
  const [icon, setIcon] = useState(group?.icon || '📁')
  const [description, setDescription] = useState(group?.description || '')
  const [codes, setCodes] = useState<string[]>(group?.chargeCodes || [])
  const [q, setQ] = useState('')
  const byCode = useMemo(() => new Map(laws.map((l) => [l.code, l])), [laws])
  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return []
    return laws
      .filter((l) => l.documentType !== 'procedure' && !codes.includes(l.code))
      .filter((l) => l.code.toLowerCase().includes(term) || (l.description || '').toLowerCase().includes(term))
      .slice(0, 8)
  }, [q, laws, codes])

  const save = () => {
    if (!name.trim() || codes.length === 0) return
    saveChargeGroup({ id: group?.id || newGroupId(), name, description, icon, chargeCodes: codes })
    showToast(t('groups.saved', { name: name.trim() }), 'success')
    onClose()
  }

  return (
    <Overlay onClose={onClose} label={group ? t('groups.editTitle') : t('groups.newTitle')}>
      <div className="p-5 border-b border-outline-variant">
        <h2 className="text-base font-semibold text-on-surface">{group ? t('groups.editTitle') : t('groups.newTitle')}</h2>
        {group?.source === 'default' && <p className="text-xs text-on-surface-variant mt-0.5">{t('groups.editDefaultHint')}</p>}
      </div>
      <div className="p-5 space-y-3 overflow-y-auto">
        <div className="flex gap-2">
          <input value={icon} onChange={(e) => setIcon(e.target.value.slice(0, 4))} className="input w-14 text-center text-lg" aria-label={t('groups.icon')} />
          <input value={name} onChange={(e) => setName(e.target.value)} className="input flex-1" placeholder={t('groups.namePlaceholder')} aria-label={t('groups.name')} />
        </div>
        <input value={description} onChange={(e) => setDescription(e.target.value)} className="input w-full" placeholder={t('groups.descPlaceholder')} aria-label={t('groups.description')} />

        <div className="relative">
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input w-full" placeholder={t('groups.searchPlaceholder')} aria-label={t('groups.search')} />
          {results.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-lg border border-outline-variant bg-surface-container shadow-pop overflow-hidden">
              {results.map((l) => (
                <li key={l.code}>
                  <button
                    onClick={() => {
                      setCodes((c) => [...c, l.code])
                      setQ('')
                    }}
                    className="w-full flex gap-3 px-3 py-2 text-left text-sm hover:bg-surface-container-high"
                  >
                    <span className="font-mono text-xs text-primary w-24 flex-shrink-0">{l.code}</span>
                    <span className="truncate">{l.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="section-title">{t('groups.chargesInGroup', { n: codes.length })}</div>
        <ul className="rounded-lg border border-outline-variant divide-y divide-outline-variant/60">
          {codes.length === 0 && <li className="px-3 py-3 text-xs text-on-surface-variant">{t('groups.emptyCodes')}</li>}
          {codes.map((code, i) => (
            <li key={code} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="font-mono text-xs text-primary w-24 flex-shrink-0">{code}</span>
              <span className="flex-1 truncate">{byCode.get(code)?.description || t('groups.missing')}</span>
              <button
                disabled={i === 0}
                onClick={() => setCodes((c) => c.map((x, j) => (j === i - 1 ? c[i] : j === i ? c[i - 1] : x)))}
                className="text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                aria-label={t('sidebar.moveUp')}
              >
                ↑
              </button>
              <button onClick={() => setCodes((c) => c.filter((x) => x !== code))} className="text-on-surface-variant hover:text-error" aria-label={t('common.remove')}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-end gap-2 p-4 border-t border-outline-variant">
        <button onClick={onClose} className="btn btn-ghost">
          {t('common.cancel')}
        </button>
        <button onClick={save} disabled={!name.trim() || codes.length === 0} className="btn btn-primary">
          {t('common.save')}
        </button>
      </div>
    </Overlay>
  )
}

/** Manage all groups: edit, delete/hide, restore hidden defaults, create new. */
function GroupManager({ laws, onClose }: { laws: LawEntry[]; onClose: () => void }) {
  const t = useT()
  const groups = useChargeGroups()
  const [hidden, setHidden] = useState(listHiddenDefaults())
  const [editing, setEditing] = useState<ChargeGroup | null | 'new'>(null)
  useEffect(() => {
    const load = () => setHidden(listHiddenDefaults())
    window.addEventListener(CHARGE_GROUPS_EVENT, load)
    return () => window.removeEventListener(CHARGE_GROUPS_EVENT, load)
  }, [])

  if (editing) return <GroupEditor group={editing === 'new' ? null : editing} laws={laws} onClose={() => setEditing(null)} />

  return (
    <Overlay onClose={onClose} label={t('groups.manage')}>
      <div className="flex items-center justify-between p-5 border-b border-outline-variant">
        <div>
          <h2 className="text-base font-semibold text-on-surface">{t('groups.manage')}</h2>
          <p className="text-xs text-on-surface-variant">{t('groups.manageHint')}</p>
        </div>
        <button onClick={() => setEditing('new')} className="btn btn-primary h-9 text-xs">
          + {t('groups.new')}
        </button>
      </div>
      <ul className="flex-1 overflow-y-auto divide-y divide-outline-variant/50">
        {groups.map((g) => (
          <li key={g.id} className="flex items-center gap-3 px-5 py-3">
            <span className="text-lg w-7 text-center">{g.icon || '📁'}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-on-surface truncate">
                {g.name}{' '}
                <span className="text-[10px] uppercase tracking-wide text-on-surface-variant ml-1">
                  {g.source === 'default' ? t('groups.tagDefault') : g.source === 'edited' ? t('groups.tagEdited') : t('groups.tagMine')}
                </span>
              </div>
              <div className="text-xs text-on-surface-variant">{t('groups.count', { n: g.chargeCodes.length })}</div>
            </div>
            <button onClick={() => setEditing(g)} className="btn btn-ghost h-8 text-xs">
              {t('groups.edit')}
            </button>
            <button onClick={() => removeChargeGroup(g)} className="btn btn-ghost h-8 text-xs hover:text-error">
              {g.source === 'default' ? t('groups.hide') : g.source === 'edited' ? t('groups.undoEdit') : t('common.remove')}
            </button>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <div className="p-4 border-t border-outline-variant">
          <div className="section-title mb-2">{t('groups.hidden')}</div>
          <div className="flex flex-wrap gap-2">
            {hidden.map((h) => (
              <button key={h.id} onClick={() => restoreDefaultGroup(h.id)} className="btn btn-secondary h-8 text-xs">
                {h.icon} {h.name} · {t('groups.restore')}
              </button>
            ))}
          </div>
        </div>
      )}
    </Overlay>
  )
}

/**
 * Group chips + checklist + manager. Calls onApply with the law entries the officer kept.
 * `existingCodes` = charges already added (shown as "already added", not re-added).
 */
export default function ChargeGroupPicker({
  laws,
  existingCodes,
  onApply,
  compact = false,
}: {
  laws: LawEntry[]
  existingCodes: string[]
  onApply: (entries: LawEntry[], group: ChargeGroup) => void
  compact?: boolean
}) {
  const t = useT()
  const groups = useChargeGroups()
  const [open, setOpen] = useState<ChargeGroup | null>(null)
  const [editing, setEditing] = useState<ChargeGroup | null>(null)
  const [managing, setManaging] = useState(false)
  const existing = useMemo(() => new Set(existingCodes), [existingCodes])

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="section-title">{t('groups.title')}</span>
        <button onClick={() => setManaging(true)} className="text-xs text-primary hover:underline">
          {t('groups.manageShort')}
        </button>
      </div>
      {groups.length === 0 ? (
        <p className="text-xs text-on-surface-variant">{t('groups.none_yet')}</p>
      ) : (
        <div className={`flex flex-wrap gap-1.5 ${compact ? 'max-h-28 overflow-y-auto' : ''}`}>
          {groups.map((g) => (
            <button
              key={g.id}
              onClick={() => setOpen(g)}
              title={g.description}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-high hover:border-primary/40 text-xs text-on-surface transition-colors"
            >
              <span>{g.icon || '📁'}</span>
              <span className="font-medium">{g.name}</span>
              <span className="text-on-surface-variant font-mono">{g.chargeCodes.length}</span>
            </button>
          ))}
        </div>
      )}
      {open && (
        <GroupChecklist
          key={open.id}
          group={open}
          laws={laws}
          existingCodes={existing}
          onApply={(entries) => onApply(entries, open)}
          onEdit={() => {
            setEditing(open)
            setOpen(null)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {editing && <GroupEditor group={editing} laws={laws} onClose={() => setEditing(null)} />}
      {managing && <GroupManager laws={laws} onClose={() => setManaging(false)} />}
    </div>
  )
}
