#!/usr/bin/env node
// Fill-in-the-blank placeholders (utils/placeholders.ts)
import assert from 'node:assert/strict'
import { findPlaceholders, missingPlaceholders, fillPlaceholders, humanizeKey } from '../utils/placeholders.ts'

const text = '/me runs {plate} for {suspect} at {location}; {dept} unit {callsign}, {plate} again'
assert.deepEqual(findPlaceholders(text), ['plate', 'suspect', 'location', 'dept', 'callsign'])
// automatic keys (dept, callsign, …) are never asked for; known values aren't either
assert.deepEqual(missingPlaceholders([text, 'stand by at {location}'], { suspect: 'John' }), ['plate', 'location'])
assert.equal(
  fillPlaceholders(text, { plate: 'ABC123', suspect: 'John', location: 'Legion', dept: 'LSPD', callsign: '' }),
  '/me runs ABC123 for John at Legion; LSPD unit {callsign}, ABC123 again'
)
assert.equal(fillPlaceholders('no placeholders {123} {a b}', { a: 'x' }), 'no placeholders {123} {a b}')
assert.equal(humanizeKey('license_plate'), 'License plate')
assert.equal(humanizeKey('witnessName'), 'Witness name')
console.log('Placeholders\n  ✓ find / missing (auto keys skipped) / fill / labels')
