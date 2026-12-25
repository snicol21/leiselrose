import { describe, expect, it } from 'vitest'
import { demoteConfirmMessage, promoteConfirmMessage } from '../../src/lib/role-confirm'

describe('studio role confirmation copy', () => {
  it('asks before promoting a client or demoting an admin', () => {
    expect(promoteConfirmMessage('Avery Lane')).toBe(
      'Are you sure you want to make Avery Lane a studio admin?',
    )
    expect(demoteConfirmMessage('Spencer')).toBe('Demote Spencer to a regular client?')
  })
})
