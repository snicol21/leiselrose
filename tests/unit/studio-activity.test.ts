import { describe, expect, it } from 'vitest'
import { clientInviteStatusLabel } from '../../src/lib/invite-status'
import { buildStudioActivity } from '../../src/lib/studio-activity'
import { clampZoom, nextDoubleTapZoom, zoomAroundPoint } from '../../src/lib/photo-zoom'

describe('studio activity and invite labels', () => {
  it('labels invite progress with dates Leisel can scan quickly', () => {
    expect(clientInviteStatusLabel({ accountEnabled: false })).toBe('Not invited yet')
    expect(
      clientInviteStatusLabel({
        accountEnabled: true,
        welcomeSentAt: '2026-12-24T18:00:00.000Z',
      }),
    ).toBe('Invite sent Dec 24')
    expect(
      clientInviteStatusLabel({
        inviteAcceptedAt: '2026-12-24T18:00:00.000Z',
        firstSignedInAt: '2026-12-24T18:00:00.000Z',
        lastLoginAt: '2026-12-24T19:00:00.000Z',
      }),
    ).toBe('Active · signed in Dec 24')
  })

  it('builds a recent activity feed from studio records', () => {
    const items = buildStudioActivity({
      clients: [
        {
          id: 1,
          displayName: 'Millie',
          createdAt: '2026-12-20T12:00:00.000Z',
          welcomeSentAt: '2026-12-21T12:00:00.000Z',
          firstSignedInAt: '2026-12-22T12:00:00.000Z',
        },
      ],
      appointments: [
        {
          id: 9,
          clientName: 'Millie',
          scheduledFor: '2026-12-28T16:00:00.000Z',
          createdAt: '2026-12-23T12:00:00.000Z',
          reminderSentAt: '2026-12-24T12:00:00.000Z',
          status: 'scheduled',
        },
      ],
      sets: [
        {
          id: 4,
          title: 'Peach Glass Almonds',
          clientName: 'Millie',
          createdAt: '2026-12-22T15:00:00.000Z',
        },
      ],
    })
    expect(items[0]?.title).toContain('Reminder recorded for Millie')
    expect(items.some((item) => item.title.includes('signed in for the first time'))).toBe(true)
    expect(items.some((item) => item.title.includes('Appointment scheduled'))).toBe(true)
    expect(items.some((item) => item.title.includes('Saved Peach Glass Almonds'))).toBe(true)
    expect(items.find((item) => item.kind === 'set_saved')?.href).toBe('/studio/sets/4')
    expect(items.find((item) => item.id === 'sms-8')).toBeUndefined()
  })

  it('sends reminder and invite texts to the SMS log entry', () => {
    const items = buildStudioActivity({
      messages: [
        {
          id: 8,
          kind: 'reminder',
          clientId: 1,
          clientName: 'Leisel',
          sentAt: '2026-12-25T18:15:00.000Z',
          status: 'dry_run',
        },
        {
          id: 9,
          kind: 'invite',
          clientId: 1,
          clientName: 'Leisel',
          sentAt: '2026-12-25T18:16:00.000Z',
          status: 'sent',
        },
      ],
    })
    expect(items.find((item) => item.id === 'sms-8')?.href).toBe('/studio/sms?kind=reminder&id=8')
    expect(items.find((item) => item.id === 'sms-9')?.href).toBe('/studio/sms?kind=invite&id=9')
  })

  it('labels automatic reminder texts in the activity feed', () => {
    const items = buildStudioActivity({
      messages: [
        {
          id: 11,
          kind: 'reminder',
          clientId: 1,
          clientName: 'Leisel',
          sentAt: '2026-12-25T18:15:00.000Z',
          status: 'sent',
          automatic: true,
        },
      ],
    })
    expect(items.find((item) => item.id === 'sms-11')?.title).toBe('Reminder text sent automatically')
  })

  it('omits opted-out reminder texts from the activity feed', () => {
    const items = buildStudioActivity({
      messages: [
        {
          id: 3,
          kind: 'reminder',
          clientId: 5,
          clientName: 'Millie',
          sentAt: '2026-12-25T18:15:00.000Z',
          status: 'skipped_opt_out',
        },
      ],
    })
    expect(items).toHaveLength(0)
  })
})

describe('photo zoom helpers', () => {
  it('clamps zoom and toggles double-tap between 1x and 2.5x', () => {
    expect(clampZoom(0.2)).toBe(1)
    expect(clampZoom(9)).toBe(4)
    expect(nextDoubleTapZoom(1)).toBe(2.5)
    expect(nextDoubleTapZoom(2.5)).toBe(1)
    expect(zoomAroundPoint({
      currentScale: 1,
      nextScale: 2.5,
      panX: 0,
      panY: 0,
      originX: 40,
      originY: -10,
    })).toEqual({ scale: 2.5, panX: -60, panY: 15 })
  })
})
