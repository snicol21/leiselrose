import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/lookbook',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('../../src/components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import { AppointmentsManager } from '../../src/components/AppointmentsManager'
import { ClientsManager } from '../../src/components/ClientsManager'
import { LookbookBrowser } from '../../src/components/LookbookBrowser'
import { StudioSetsBrowser } from '../../src/components/StudioSetsBrowser'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const GLOBALS = read('src/app/(frontend)/globals.css')
const CLIENTS = read('src/components/ClientsManager.tsx')
const SETS = read('src/components/StudioSetsBrowser.tsx')
const APPOINTMENTS = read('src/components/AppointmentsManager.tsx')
const ADMINS = read('src/components/AdminsManager.tsx')
const STUDIO_HOME = read('src/app/(frontend)/studio/(index)/page.tsx')
const CLIENT_HISTORY = read('src/app/(frontend)/studio/clients/[id]/(history)/page.tsx')
const LOG_SET_FORM = read('src/components/LogSetForm.tsx')
const EDIT_SET_FORM = read('src/components/EditSetForm.tsx')
const STICKY_SAVE_BAR = read('src/components/StickySaveBar.tsx')
const LOOKBOOK = read('src/components/LookbookBrowser.tsx')
const SEARCH_FIELD = read('src/components/SearchField.tsx')
const SMS_PAGE = read('src/app/(frontend)/studio/sms/page.tsx')
const ACTIVITY = read('src/components/StudioActivityBrowser.tsx')
const ACTIVITY_FEED = read('src/components/StudioActivityFeed.tsx')
const SPOTLIGHT = read('src/components/HomepageSpotlightCard.tsx')
const PRIVACY = read('src/app/(frontend)/privacy/page.tsx')
const SMS_POLICY = read('src/app/(frontend)/sms-policy/page.tsx')
const TERMS = read('src/app/(frontend)/terms/page.tsx')
const HEADER = read('src/components/SiteHeaderClient.tsx')
const FOOTER = read('src/components/SiteFooterClient.tsx')

describe('UI consistency rules', () => {
  it('keeps shared primary, secondary, and danger button classes in globals', () => {
    expect(GLOBALS).toContain('.btn-primary')
    expect(GLOBALS).toContain('.btn-secondary')
    expect(GLOBALS).toContain('.btn-ghost')
    expect(GLOBALS).toContain('.btn-danger')
    expect(GLOBALS).toContain('.studio-list-toolbar')
    expect(GLOBALS).toContain('.studio-create-cta')
    expect(GLOBALS).toContain('.search-field-icon')
    expect(GLOBALS).toContain('.search-field .search-field-input')
    expect(GLOBALS).toContain('padding-left: 38px')
    expect(GLOBALS.indexOf('.search-field .search-field-input')).toBeGreaterThan(
      GLOBALS.indexOf('padding: 10px 14px'),
    )
  })

  it('uses + Add wording and primary create CTAs on studio list pages', () => {
    expect(CLIENTS).toContain("'+ Add client'")
    expect(CLIENTS).toContain('btn-primary')
    expect(CLIENTS).toContain('studio-create-cta')
    expect(CLIENTS).toContain("{saving ? 'Saving...' : 'Save client'}")
    expect(SETS).toContain('+ Add set')
    expect(SETS).toContain('btn btn-primary studio-create-cta')
    expect(APPOINTMENTS).toContain("'+ Add appointment'")
    expect(APPOINTMENTS).toContain("{saving ? 'Saving...' : 'Save appointment'}")
    expect(APPOINTMENTS).not.toContain('Schedule appointment')
    expect(ADMINS).toContain("'+ Add admin'")
    expect(ADMINS).toContain("{saving ? 'Saving...' : 'Save admin'}")
    expect(STUDIO_HOME).toContain('+ Add set')
    expect(CLIENT_HISTORY).toContain('+ Add set')
    expect(LOG_SET_FORM).toContain("'Save set'")
    expect(LOG_SET_FORM).toContain('saveLabel="Save set"')
    expect(EDIT_SET_FORM).toContain("{pending ? 'Saving...' : 'Save changes'}")
    expect(EDIT_SET_FORM).not.toContain('saveLabel=')
    expect(STICKY_SAVE_BAR).toContain("saveLabel = 'Save changes'")
    expect(CLIENTS).not.toContain('Log ')
    expect(SETS).not.toContain('Log set')
    expect(APPOINTMENTS).not.toContain('Log ')
  })

  it('keeps supporting actions secondary so each view has one filled primary', () => {
    expect(LOOKBOOK).toContain('Clear filters')
    expect(LOOKBOOK).toMatch(/className="btn btn-secondary"[\s\S]*Clear filters/)
    expect(LOOKBOOK).not.toMatch(/className="btn btn-primary"[\s\S]*Clear filters/)
    expect(CLIENTS).toContain('btn btn-secondary client-card-invite')
    expect(CLIENTS).not.toContain('btn btn-primary client-card-invite')
    expect(CLIENTS).toContain("'Enable & send welcome invite'")
    expect(CLIENTS).toContain("'Resend invite'")

    const clientsHtml = renderToStaticMarkup(
      createElement(ClientsManager, {
        clients: [
          {
            id: 11,
            displayName: 'Ada Lovelace',
            firstName: 'Ada',
            lastName: 'Lovelace',
            phone: '+15555550111',
            email: 'ada@example.com',
            welcomeSentAt: null,
          },
          {
            id: 12,
            displayName: 'Grace Hopper',
            firstName: 'Grace',
            lastName: 'Hopper',
            phone: '+15555550112',
            email: 'grace@example.com',
            welcomeSentAt: '2026-12-20T12:00:00.000Z',
          },
        ],
        loaded: true,
      }),
    )
    expect(clientsHtml).toContain('+ Add client')
    expect(clientsHtml).toContain('class="btn studio-create-cta disclosure-toggle btn-primary"')
    expect(clientsHtml).toContain('Enable &amp; send welcome invite')
    expect(clientsHtml).toContain('Resend invite')
    expect(clientsHtml).toContain('class="btn btn-secondary client-card-invite"')
    expect(clientsHtml).not.toContain('class="btn btn-primary client-card-invite"')
    expect(clientsHtml.match(/btn-primary/g)?.length).toBe(1)
  })

  it('places create CTAs under search and shares the search field treatment', () => {
    const clientsHtml = renderToStaticMarkup(
      createElement(ClientsManager, { clients: [], loaded: true }),
    )
    expect(clientsHtml.indexOf('id="client-search"')).toBeGreaterThan(-1)
    expect(clientsHtml.indexOf('Hide add client')).toBeGreaterThan(clientsHtml.indexOf('id="client-search"'))
    expect(clientsHtml).toContain('search-field-icon')
    expect(clientsHtml).toContain('placeholder="Search name, phone, or email..."')

    const setsHtml = renderToStaticMarkup(
      createElement(StudioSetsBrowser, { sets: [], loaded: true }),
    )
    expect(setsHtml.indexOf('>+ Add set</a>')).toBeGreaterThan(setsHtml.indexOf('id="set-search"'))
    expect(setsHtml).toContain('class="btn btn-primary studio-create-cta"')
    expect(setsHtml).toContain('search-field-icon')

    const appointmentsHtml = renderToStaticMarkup(
      createElement(AppointmentsManager, {
        clients: [],
        appointments: [],
        sets: [],
        loaded: true,
      }),
    )
    expect(appointmentsHtml.indexOf('id="appointment-search"')).toBeGreaterThan(-1)
    expect(appointmentsHtml.indexOf('Hide add appointment')).toBeGreaterThan(
      appointmentsHtml.indexOf('id="appointment-search"'),
    )
    expect(appointmentsHtml).toContain('search-field-icon')
    expect(appointmentsHtml).toContain('placeholder="Search client, style, or notes..."')

    const lookbookHtml = renderToStaticMarkup(
      createElement(LookbookBrowser, { sets: [], colorTags: [], loaded: true }),
    )
    expect(lookbookHtml).toContain('id="lookbook-search"')
    expect(lookbookHtml).toContain('search-field-icon')
    expect(lookbookHtml).toContain('placeholder="Search almond, chrome, cherry..."')

    expect(SEARCH_FIELD).toContain('search-field-icon')
    expect(LOOKBOOK).toContain('SearchField')
    expect(LOOKBOOK).toContain('useUrlSearchInput')
    expect(LOOKBOOK).toContain("Leisel&apos;s pick")
    expect(LOOKBOOK).not.toContain("Leisel&apos;s Pick")
    expect(SMS_PAGE).toContain('StudioSmsToolbar')
    expect(read('src/components/StudioSmsToolbar.tsx')).toContain('StudioSmsSearch')
    expect(read('src/components/StudioSmsSearch.tsx')).toContain('useUrlSearchInput')
    expect(read('src/components/AppointmentSetLinker.tsx')).toContain('SearchField')
    expect(read('src/components/ColorPickerSheet.tsx')).toContain('SearchField')
    expect(read('src/components/TagPickerSheet.tsx')).toContain('SearchField')
    expect(read('src/components/LoginForm.tsx')).toContain('Sending...')
    expect(read('src/components/LoginForm.tsx')).not.toContain('Sending…')
    expect(read('src/components/RoleSettings.tsx')).toContain('Updating...')
    expect(read('src/components/RoleSettings.tsx')).not.toContain('Updating…')
  })

  it('keeps sentence case on headings, tabs, and legal pills', () => {
    expect(ACTIVITY).toContain('Studio activity')
    expect(ACTIVITY).not.toContain('Studio Activity')
    expect(ACTIVITY_FEED).toContain('Recent studio activity')
    expect(ACTIVITY_FEED).not.toContain('Recent Studio Activity')
    expect(SPOTLIGHT).toContain('Homepage spotlight')
    expect(SPOTLIGHT).not.toContain('Homepage Spotlight')
    expect(CLIENT_HISTORY).toContain('Visit and nail history')
    expect(CLIENT_HISTORY).not.toContain('Visit & Nail History')
    expect(PRIVACY).toContain('Privacy policy')
    expect(SMS_POLICY).toContain('SMS policy')
    expect(TERMS).toContain('Terms and photo permission')
    expect(PRIVACY).not.toContain('Privacy Policy')
    expect(SMS_POLICY).not.toContain('SMS Policy')
    expect(HEADER).toContain('My nails')
    expect(HEADER).not.toContain('My Nails')
    expect(FOOTER).toContain('My nails')
    expect(FOOTER).toContain('All sets')
    expect(FOOTER).toContain('Client sign in')
    expect(FOOTER).not.toContain('All Sets')
    expect(FOOTER).not.toContain('Client Sign In')
  })

  it('keeps destructive confirms off the primary filled style', () => {
    expect(APPOINTMENTS).toContain('btn btn-danger')
    expect(APPOINTMENTS).toContain('Cancel appointment')
    expect(read('src/components/AppointmentSetLinker.tsx')).toContain('btn btn-danger')
    expect(read('src/components/EditSetForm.tsx')).toContain('btn btn-danger')
    expect(ACTIVITY).toContain('btn btn-ghost activity-load-more')
    expect(ACTIVITY).not.toContain('btn btn-primary activity-load-more')
  })

  it('styles native checkboxes and radios from one shared globals rule', () => {
    expect(GLOBALS).toContain("input[type='checkbox']")
    expect(GLOBALS).toContain("input[type='radio']")
    expect(GLOBALS).toContain('appearance: none')
    expect(GLOBALS).toContain('-webkit-appearance: none')
    expect(GLOBALS).toContain('width: 22px')
    expect(GLOBALS).toContain('border-radius: 6px')
    expect(GLOBALS).toContain('border: 1.5px solid rgba(255, 255, 255, 0.35)')
    expect(GLOBALS).toContain('background-color: #0b0a0c')
    expect(GLOBALS).toContain("input[type='checkbox']:checked")
    expect(GLOBALS).toContain('background-color: #f4b2a1')
    expect(GLOBALS).toContain("input[type='checkbox']:focus-visible")
    expect(GLOBALS).toContain("input[type='checkbox']:disabled")
    expect(GLOBALS).toContain("input[type='radio']:checked")
    expect(GLOBALS).toContain('border-radius: 50%')
    expect(GLOBALS.indexOf("input[type='checkbox'],")).toBeGreaterThan(
      GLOBALS.indexOf('padding: 10px 14px'),
    )
    expect(GLOBALS).toContain('label { min-height: var(--tap); display: inline-flex; align-items: center; gap: 10px; }')
  })
})
