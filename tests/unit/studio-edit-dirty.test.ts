import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  saveChangesDisabled,
  studioAppointmentEditSnapshot,
  studioClientEditSnapshot,
  studioSetDetailsSnapshot,
  studioSetEditIsDirty,
  studioSetPhotosSnapshot,
  studioSnapshotsAreDirty,
  type StudioAppointmentEditDraft,
  type StudioClientEditDraft,
  type StudioSetDetailsDraft,
} from '../../src/lib/studio-edit-dirty'

const ROOT = path.resolve(__dirname, '../..')

const details: StudioSetDetailsDraft = {
  title: 'Peach Glass Almonds',
  notes: 'Soft glam',
  completedAt: '2026-12-20',
  shape: 'Almond',
  length: 'Medium',
  technique: 'Gel-X',
  tags: ['bridal'],
  colorTags: ['peach'],
  vibeTags: ['glossy'],
  featuredInLookbook: true,
  leiselsPick: false,
  clientId: '12',
  price: '65.00',
  tip: '10.00',
}

const clientDraft: StudioClientEditDraft = {
  firstName: 'Millie',
  lastName: 'Rose',
  phone: '+18015551234',
  email: 'millie@example.com',
  smsOptIn: true,
}

const appointmentDraft: StudioAppointmentEditDraft = {
  scheduledFor: '2026-12-28T16:00',
  plannedStyle: 'Soft glam',
  notes: 'Bring inspo photos',
}

describe('studio edit dirty tracking', () => {
  it('treats matching details and photos as clean', () => {
    const detailsSnap = studioSetDetailsSnapshot(details)
    const photosSnap = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 },
    ])
    expect(studioSetEditIsDirty(detailsSnap, detailsSnap, photosSnap, photosSnap)).toBe(false)
    expect(saveChangesDisabled(false, false)).toBe(true)
  })

  it('flags title, notes, shape, length, service, tags, pricing, and visibility edits', () => {
    const saved = studioSetDetailsSnapshot(details)
    const photos = studioSetPhotosSnapshot([])
    const edits: StudioSetDetailsDraft[] = [
      { ...details, title: 'Updated title' },
      { ...details, notes: 'New notes' },
      { ...details, shape: 'Coffin' },
      { ...details, length: 'Long' },
      { ...details, technique: 'Builder gel' },
      { ...details, tags: ['bridal', 'party'] },
      { ...details, price: '70.00' },
      { ...details, featuredInLookbook: false },
    ]
    for (const edit of edits) {
      expect(studioSetEditIsDirty(saved, studioSetDetailsSnapshot(edit), photos, photos)).toBe(true)
    }
    expect(saveChangesDisabled(true, false)).toBe(false)
  })

  it('returns to clean when a details edit is reverted to the saved value', () => {
    const saved = studioSetDetailsSnapshot(details)
    const photos = studioSetPhotosSnapshot([])
    const edited = studioSetDetailsSnapshot({ ...details, title: 'Updated title' })
    expect(studioSetEditIsDirty(saved, edited, photos, photos)).toBe(true)
    expect(studioSetEditIsDirty(saved, studioSetDetailsSnapshot(details), photos, photos)).toBe(false)
    expect(saveChangesDisabled(false, false)).toBe(true)
  })

  it('treats tag remove and re-add as clean even if tag order changes', () => {
    const saved = studioSetDetailsSnapshot({ ...details, tags: ['bridal', 'party'] })
    const reverted = studioSetDetailsSnapshot({ ...details, tags: ['party', 'bridal'] })
    const photos = studioSetPhotosSnapshot([])
    expect(studioSetEditIsDirty(saved, reverted, photos, photos)).toBe(false)
  })

  it('flags photo order, framing, alt text, added, and removed photos', () => {
    const detailsSnap = studioSetDetailsSnapshot(details)
    const saved = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 },
      { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
    ])
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
          { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, alt: 'Cover', focalX: 22, focalY: 50, focalZoom: 1 },
          { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1.4 },
          { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, alt: 'Updated cover', focalX: 50, focalY: 50, focalZoom: 1 },
          { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([
          { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 },
          { key: '2', persistedId: 2, alt: 'Side', focalX: 40, focalY: 60, focalZoom: 1.2 },
          { key: 'draft-3', persistedId: null, alt: 'New photo', focalX: 50, focalY: 50, focalZoom: 1 },
        ]),
      ),
    ).toBe(true)
    expect(
      studioSetEditIsDirty(
        detailsSnap,
        detailsSnap,
        saved,
        studioSetPhotosSnapshot([{ key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 }]),
      ),
    ).toBe(true)
  })

  it('returns to clean when photo framing is reverted to the saved crop', () => {
    const detailsSnap = studioSetDetailsSnapshot(details)
    const saved = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, alt: 'Cover', focalX: 50, focalY: 50, focalZoom: 1 },
    ])
    const framed = studioSetPhotosSnapshot([
      { key: '1', persistedId: 1, alt: 'Cover', focalX: 22, focalY: 70, focalZoom: 1.3 },
    ])
    expect(studioSetEditIsDirty(detailsSnap, detailsSnap, saved, framed)).toBe(true)
    expect(studioSetEditIsDirty(detailsSnap, detailsSnap, saved, saved)).toBe(false)
  })

  it('tracks client and appointment edit drafts, including revert to the saved values', () => {
    const savedClient = studioClientEditSnapshot(clientDraft)
    expect(studioSnapshotsAreDirty(savedClient, studioClientEditSnapshot(clientDraft))).toBe(false)
    expect(
      studioSnapshotsAreDirty(savedClient, studioClientEditSnapshot({ ...clientDraft, firstName: 'Amelia' })),
    ).toBe(true)
    expect(
      studioSnapshotsAreDirty(savedClient, studioClientEditSnapshot({ ...clientDraft, smsOptIn: false })),
    ).toBe(true)
    expect(studioSnapshotsAreDirty(savedClient, studioClientEditSnapshot(clientDraft))).toBe(false)

    const savedAppointment = studioAppointmentEditSnapshot(appointmentDraft)
    expect(studioSnapshotsAreDirty(savedAppointment, studioAppointmentEditSnapshot(appointmentDraft))).toBe(false)
    expect(
      studioSnapshotsAreDirty(
        savedAppointment,
        studioAppointmentEditSnapshot({ ...appointmentDraft, notes: 'Running late' }),
      ),
    ).toBe(true)
    expect(studioSnapshotsAreDirty(savedAppointment, studioAppointmentEditSnapshot(appointmentDraft))).toBe(false)
  })

  it('disables Save changes unless the form is dirty and idle', () => {
    expect(saveChangesDisabled(false, false)).toBe(true)
    expect(saveChangesDisabled(true, false)).toBe(false)
    expect(saveChangesDisabled(true, true)).toBe(true)
    expect(saveChangesDisabled(false, true)).toBe(true)
  })

  it('wires Save changes buttons to dirty state and leaves create buttons unchanged', () => {
    const editSet = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
    const sticky = readFileSync(path.join(ROOT, 'src/components/StickySaveBar.tsx'), 'utf8')
    const clients = readFileSync(path.join(ROOT, 'src/components/ClientsManager.tsx'), 'utf8')
    const appointments = readFileSync(path.join(ROOT, 'src/components/AppointmentsManager.tsx'), 'utf8')
    const logSet = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
    const admins = readFileSync(path.join(ROOT, 'src/components/AdminsManager.tsx'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

    expect(editSet).toContain("disabled={saveChangesDisabled(dirty, pending)}")
    expect(editSet).toContain("{pending ? 'Saving...' : 'Save changes'}")
    expect(editSet).toContain('setSavedDetails(currentDetails)')
    expect(editSet).toContain('setSavedPhotos(nextPhotos)')
    expect(sticky).toContain("disabled={saveChangesDisabled(dirty, pending)}")
    expect(clients).toContain("disabled={saveChangesDisabled(dirty, saving)}")
    expect(clients).toContain("{saving ? 'Saving...' : 'Save changes'}")
    expect(clients).toContain("{saving ? 'Saving...' : 'Save client'}")
    expect(clients).toContain('disabled={saving}')
    expect(appointments).toContain("disabled={saveChangesDisabled(dirty, saving)}")
    expect(appointments).toContain("{saving ? 'Saving...' : 'Save changes'}")
    expect(appointments).toContain("{saving ? 'Saving...' : 'Save appointment'}")
    expect(logSet).toContain("{pending ? progress || 'Saving...' : 'Save set'}")
    expect(logSet).toContain('saveLabel="Save set"')
    expect(editSet).not.toContain('saveLabel=')
    expect(sticky).toContain("saveLabel = 'Save changes'")
    expect(logSet).toContain('disabled={pending}')
    expect(admins).toContain("{saving ? 'Saving...' : 'Save admin'}")
    expect(css).toContain('.btn-primary:disabled')
    expect(css).toContain('cursor: not-allowed')
  })
})
