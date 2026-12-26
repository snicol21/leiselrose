import { describe, expect, it } from 'vitest'
import { STARTUP_SCHEMA_STATEMENTS } from '../../src/lib/schema'

describe('startup schema compatibility', () => {
  it('leaves unused close-up strip columns in place on existing databases', () => {
    const joined = STARTUP_SCHEMA_STATEMENTS.join('\n')
    expect(joined).not.toMatch(/DROP COLUMN[^;]*detail_strip/i)
    expect(joined).not.toMatch(/DROP TYPE[^;]*detail_strip/i)
    expect(joined).not.toMatch(/DROP INDEX[^;]*detail_strip/i)
  })
})
