import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/studio/clients',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('../../src/components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import { ClientsManager } from '../../src/components/ClientsManager'

const ROOT = path.resolve(__dirname, '../..')
const CLIENTS = readFileSync(path.join(ROOT, 'src/components/ClientsManager.tsx'), 'utf8')
const TRACK_C = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio-track-c.css'), 'utf8')

describe('studio client card history', () => {
  it('opens history from the card and keeps More on a separate hit area', () => {
    const html = renderToStaticMarkup(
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
        ],
        loaded: true,
      }),
    )
    expect(html).toContain('class="client-card-hit"')
    expect(html).toContain('href="/studio/clients/11"')
    expect(html).toContain('aria-label="Open history for Ada Lovelace"')
    expect(html).toContain('aria-label="More actions for Ada Lovelace"')
    expect(CLIENTS).toContain('Copy login link')
    expect(CLIENTS).toContain('Preview as client')
    expect(CLIENTS).not.toContain('View history')
    expect(CLIENTS).toContain('event.stopPropagation()')
    expect(CLIENTS).toContain('studioClientHistoryHref')
    expect(TRACK_C).toContain('.client-card-hit {')
    expect(TRACK_C).toContain('min-height: var(--tap);')
    expect(TRACK_C).toContain('.client-card:has(.client-card-hit:active)')
  })
})
