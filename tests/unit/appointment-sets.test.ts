import { describe, expect, it } from 'vitest'
import {
  appointmentLinkStateChanged,
  groupLinkableSets,
  isHistoricalAppointment,
  planAppointmentSetLink,
  planSetClientUnlink,
  setMatchesQuery,
  type AppointmentLinkState,
  type LinkableSetOption,
  type SetLinkState,
} from '../../src/lib/appointment-sets'

const appointment: AppointmentLinkState = {
  id: 10,
  clientId: 3,
  nailSetId: null,
  status: 'completed',
}

const unassigned: SetLinkState = { id: 21, clientId: null, appointmentId: null }
const sameClient: SetLinkState = { id: 22, clientId: 3, appointmentId: null }
const otherClient: SetLinkState = { id: 23, clientId: 8, appointmentId: 44 }

function option(partial: Partial<LinkableSetOption> & Pick<LinkableSetOption, 'id' | 'title'>): LinkableSetOption {
  return {
    notes: '',
    completedAt: '2026-12-20T12:00:00.000Z',
    clientId: null,
    clientName: null,
    appointmentId: null,
    linkedAppointmentLabel: null,
    photoUrl: null,
    photoAlt: partial.title,
    ...partial,
  }
}

describe('appointment set linking helpers', () => {
  it('links an unassigned set to the appointment client and both sides of the relationship', () => {
    expect(
      planAppointmentSetLink({
        appointment,
        nextSetId: 21,
        sets: [unassigned],
        appointments: [appointment],
      }),
    ).toEqual({
      appointmentPatches: [{ id: 10, nailSetId: 21 }],
      setPatches: [{ id: 21, appointmentId: 10, clientId: 3 }],
    })
  })

  it('relinks a set from another appointment and reassigns the client', () => {
    const previous: AppointmentLinkState = {
      id: 44,
      clientId: 8,
      nailSetId: 23,
      status: 'completed',
    }
    expect(
      planAppointmentSetLink({
        appointment,
        nextSetId: 23,
        sets: [otherClient],
        appointments: [appointment, previous],
      }),
    ).toEqual({
      appointmentPatches: [
        { id: 44, nailSetId: null },
        { id: 10, nailSetId: 23 },
      ],
      setPatches: [{ id: 23, appointmentId: 10, clientId: 3 }],
    })
  })

  it('changes the linked set and unlinks the previous set without clearing its client', () => {
    const linkedAppointment = { ...appointment, nailSetId: 22 }
    expect(
      planAppointmentSetLink({
        appointment: linkedAppointment,
        nextSetId: 21,
        sets: [sameClient, unassigned],
        appointments: [linkedAppointment],
      }),
    ).toEqual({
      appointmentPatches: [{ id: 10, nailSetId: 21 }],
      setPatches: [
        { id: 22, appointmentId: null },
        { id: 21, appointmentId: 10, clientId: 3 },
      ],
    })
  })

  it('unlinks a set from an appointment and leaves the set assigned to the client', () => {
    const linkedAppointment = { ...appointment, nailSetId: 22 }
    expect(
      planAppointmentSetLink({
        appointment: linkedAppointment,
        nextSetId: null,
        sets: [{ ...sameClient, appointmentId: 10 }],
        appointments: [linkedAppointment],
      }),
    ).toEqual({
      appointmentPatches: [{ id: 10, nailSetId: null }],
      setPatches: [{ id: 22, appointmentId: null }],
    })
  })

  it('rejects linking a canceled appointment or a missing set', () => {
    expect(
      planAppointmentSetLink({
        appointment: { ...appointment, status: 'canceled' },
        nextSetId: 21,
        sets: [unassigned],
        appointments: [appointment],
      }).error,
    ).toMatch(/Canceled/)
    expect(
      planAppointmentSetLink({
        appointment,
        nextSetId: 99,
        sets: [unassigned],
        appointments: [appointment],
      }).error,
    ).toMatch(/existing nail set/)
  })

  it('unlinks when a set client no longer matches the appointment client', () => {
    expect(
      planSetClientUnlink({
        set: { id: 22, clientId: 3, appointmentId: 10 },
        nextClientId: 8,
        appointment,
      }),
    ).toEqual({
      appointmentPatches: [{ id: 10, nailSetId: null }],
      setPatches: [{ id: 22, appointmentId: null }],
    })
    expect(
      planSetClientUnlink({
        set: { id: 22, clientId: 3, appointmentId: 10 },
        nextClientId: 3,
        appointment,
      }),
    ).toEqual({ appointmentPatches: [], setPatches: [] })
  })

  it('shows unassigned sets first and searches title, date, and notes', () => {
    const sets = [
      option({ id: 1, title: 'Assigned chrome', clientId: 3, clientName: 'Avery Lane', notes: 'Soft glam' }),
      option({ id: 2, title: 'Lookbook peaches', notes: 'Holiday shimmer', completedAt: '2026-12-04T12:00:00.000Z' }),
      option({ id: 3, title: 'Other client set', clientId: 8, clientName: 'Riley Chen' }),
    ]
    const grouped = groupLinkableSets(sets, 3)
    expect(grouped.unassigned.map((set) => set.id)).toEqual([2])
    expect(grouped.thisClient.map((set) => set.id)).toEqual([1])
    expect(grouped.otherClients.map((set) => set.id)).toEqual([3])
    const lookbookSet = sets[1]
    if (!lookbookSet) throw new Error('Expected a lookbook set option')
    expect(setMatchesQuery(lookbookSet, 'holiday')).toBe(true)
    expect(setMatchesQuery(lookbookSet, 'Dec 4')).toBe(true)
    expect(groupLinkableSets(sets, 3, 'riley').otherClients.map((set) => set.id)).toEqual([3])
  })

  it('treats completed and past scheduled appointments as historical', () => {
    const now = new Date('2026-12-25T12:00:00.000Z')
    expect(isHistoricalAppointment({ scheduledFor: '2026-12-20T12:00:00.000Z', status: 'scheduled' }, now)).toBe(true)
    expect(isHistoricalAppointment({ scheduledFor: '2026-12-28T12:00:00.000Z', status: 'scheduled' }, now)).toBe(false)
    expect(isHistoricalAppointment({ scheduledFor: '2026-12-28T12:00:00.000Z', status: 'completed' }, now)).toBe(true)
  })

  it('detects when a concurrent linker changed the set or appointment state', () => {
    expect(
      appointmentLinkStateChanged(
        { appointment, sets: [unassigned] },
        { appointment, sets: [unassigned] },
      ),
    ).toBe(false)
    expect(
      appointmentLinkStateChanged(
        { appointment, sets: [unassigned] },
        { appointment, sets: [{ ...unassigned, clientId: 8, appointmentId: 44 }] },
      ),
    ).toBe(true)
    expect(
      appointmentLinkStateChanged(
        { appointment, sets: [unassigned] },
        { appointment: { ...appointment, nailSetId: 22 }, sets: [unassigned] },
      ),
    ).toBe(true)
  })
})
