import { describe, expect, it } from 'vitest'
import { preset, reducer } from '../mobile/state'
import { summarize } from '../mobile/summary'
import { accept, BRIDGE, describe as describeMsg, envelope, isEnvelope } from './bridge'

const origin = 'http://localhost:5173'
const parent = {}
const phone = envelope('patient', { type: 'phone', summary: summarize(preset('pain', '10:41')) }, '10:41')

describe('isEnvelope()', () => {
  it('takes every kind of message the two apps send', () => {
    const msgs = [
      { type: 'ready' },
      { type: 'reset' },
      phone.msg,
      { type: 'going', id: 'wallace', by: 'Dana' },
      { type: 'helped', id: 'wallace', by: 'Dana' },
      { type: 'nurse', id: 'bennett' },
      { type: 'dayStep', id: 'bennett', step: 2, label: 'Room 3 ready' },
    ]
    for (const msg of msgs) expect(isEnvelope({ bridge: BRIDGE, from: 'clinic', at: '10:41', msg })).toBe(true)
  })

  it('turns away anything with the wrong shape', () => {
    const bad = [
      null,
      'hello',
      { bridge: 'other/1', from: 'clinic', at: '10:41', msg: { type: 'ready' } },
      { bridge: BRIDGE, from: 'someone', at: '10:41', msg: { type: 'ready' } },
      { bridge: BRIDGE, from: 'clinic', msg: { type: 'ready' } },
      { bridge: BRIDGE, from: 'clinic', at: '10:41', msg: { type: 'delete' } },
      { bridge: BRIDGE, from: 'clinic', at: '10:41', msg: { type: 'going', id: 'kim', by: 'Dana' } },
      { bridge: BRIDGE, from: 'clinic', at: '10:41', msg: { type: 'going', id: 'wallace', by: '' } },
      { bridge: BRIDGE, from: 'clinic', at: '10:41', msg: { type: 'dayStep', id: 'bennett', step: 1.5, label: 'Lab done' } },
      { bridge: BRIDGE, from: 'patient', at: '10:41', msg: { type: 'phone', summary: { id: 'bennett' } } },
    ]
    for (const x of bad) expect(isEnvelope(x)).toBe(false)
  })
})

describe('accept()', () => {
  it('keeps a message from the expected window on the same origin', () => {
    expect(accept({ origin, source: parent, data: phone }, { origin, source: parent })).toEqual(phone)
  })

  it('drops messages from another origin or another window', () => {
    expect(accept({ origin: 'https://example.com', source: parent, data: phone }, { origin, source: parent })).toBeNull()
    expect(accept({ origin, source: {}, data: phone }, { origin, source: parent })).toBeNull()
    expect(accept({ origin, source: null, data: phone }, { origin, source: null })).toBeNull()
  })
})

describe('describe()', () => {
  it('names the FHIR resource each message stands for', () => {
    const s = reducer(preset('pain', '10:41'), { type: 'answer', patch: { pain: 7 } })
    const next = reducer(s, { type: 'next', at: '10:42' })
    const e = next.events[0]
    const msg = envelope('patient', { type: 'phone', summary: summarize(next), event: { text: e.text, resource: e.resource, kind: e.kind } }, '10:42')
    expect(describeMsg(msg).resource).toContain('LOINC 72514-3')
    expect(describeMsg(envelope('clinic', { type: 'going', id: 'wallace', by: 'Dana' }, '10:43'))).toEqual({ text: 'Dana is going to Dorothy', resource: 'Communication.status = in-progress' })
    expect(describeMsg(envelope('clinic', { type: 'dayStep', id: 'bennett', step: 1, label: 'Lab done' }, '10:50')).resource).toContain('fulfilled')
  })
})
