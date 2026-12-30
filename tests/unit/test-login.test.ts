import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

describe('test login gate', () => {
  it('hides the route unless canUseTestLogin passes', () => {
    const route = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/test/login/route.ts'), 'utf8')
    expect(route).toContain('canUseTestLogin()')
    expect(route).toContain("status: 404")
    expect(route).toContain('INTEGRATION_STAFF_EMAIL')
    expect(route).toContain('INTEGRATION_CLIENT_EMAIL')
    expect(route).not.toContain('TWILIO')
  })
})
