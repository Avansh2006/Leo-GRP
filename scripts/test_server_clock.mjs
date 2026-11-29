#!/usr/bin/env node
// Server clock maths (utils/serverClock.ts) and offset-aware report formatting.
import assert from 'node:assert/strict'
import { offsetFromServerTime, toClockConfig, serverParts, clockLabel } from '../utils/serverClock.ts'
import { formatDate } from '../utils/templates.ts'

const at = (iso) => new Date(iso)
const cases = []
const test = (n, f) => cases.push([n, f])

test('offset from typed server time, rounded to 15 min', () => {
  assert.equal(offsetFromServerTime('21:07', at('2026-11-29T18:06:40Z')), 180) // UTC+3
  assert.equal(offsetFromServerTime('23:35', at('2026-11-29T18:06:00Z')), 330) // UTC+5:30
  assert.equal(offsetFromServerTime('13:00', at('2026-11-29T18:00:00Z')), -300) // UTC-5
})
test('offset across midnight picks a real zone', () => {
  assert.equal(offsetFromServerTime('01:00', at('2026-11-29T22:00:00Z')), 180) // next day, UTC+3
  assert.equal(offsetFromServerTime('23:00', at('2026-11-29T02:00:00Z')), -180) // previous day, UTC-3
})
test('rejects bad input', () => {
  assert.equal(offsetFromServerTime('25:00'), null)
  assert.equal(offsetFromServerTime('abc'), null)
})
test('zone mode uses the zone; invalid zone falls back', () => {
  assert.deepEqual(toClockConfig({ mode: 'zone', timeZone: 'Asia/Kolkata' }), { timeZone: 'Asia/Kolkata', shiftMs: 0 })
  assert.deepEqual(toClockConfig({ mode: 'zone', timeZone: 'Mars/Base' }, 'UTC'), { timeZone: 'UTC', shiftMs: 0 })
  assert.deepEqual(toClockConfig(null, 'Europe/Berlin'), { timeZone: 'Europe/Berlin', shiftMs: 0 })
})
test('server parts and labels', () => {
  const now = at('2026-11-29T23:30:15Z')
  assert.deepEqual(serverParts(toClockConfig({ mode: 'offset', offsetMinutes: 180 }), now), { date: '2026-11-30', time: '02:30', seconds: '15' })
  assert.deepEqual(serverParts(toClockConfig({ mode: 'zone', timeZone: 'Asia/Kolkata' }), now), { date: '2026-11-30', time: '05:00', seconds: '15' })
  assert.equal(clockLabel({ mode: 'offset', offsetMinutes: 330 }, toClockConfig({ mode: 'offset', offsetMinutes: 330 }), now), 'UTC+5:30')
  assert.equal(clockLabel(null, toClockConfig(null, 'UTC'), now), 'UTC')
  assert.equal(clockLabel({ mode: 'zone', timeZone: 'America/New_York' }, toClockConfig({ mode: 'zone', timeZone: 'America/New_York' }), now), 'UTC−5')
})
test('report dates honour the offset', () => {
  assert.equal(formatDate('2026-11-29T23:30:00Z', 'dd/MM/yyyy HH:mm', { timeZone: 'UTC', shiftMs: 180 * 60_000 }), '30/11/2026 02:30')
})

let failed = 0
console.log('Server clock')
for (const [n, f] of cases) {
  try {
    f()
    console.log(`  ✓ ${n}`)
  } catch (e) {
    failed++
    console.log(`  ✗ ${n}: ${e.message}`)
  }
}
process.exit(failed ? 1 : 0)
