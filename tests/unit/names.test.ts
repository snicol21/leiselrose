import { describe, expect, it } from 'vitest'
import {
  composeFullName,
  getFirstName,
  getFullName,
  greetingFirstName,
  nameFormDefaults,
  parsePersonNameInput,
  splitDisplayName,
  syncUserNameFields,
} from '../../src/lib/names'

describe('name helpers', () => {
  it('splits Elle Jae Long into a two-word first name and a last name', () => {
    expect(splitDisplayName('Elle Jae Long')).toEqual({ firstName: 'Elle Jae', lastName: 'Long' })
  })

  it('keeps single-word names as the first name', () => {
    expect(splitDisplayName('Lina')).toEqual({ firstName: 'Lina', lastName: null })
    expect(splitDisplayName('Xiomara')).toEqual({ firstName: 'Xiomara', lastName: null })
  })

  it('uses stored firstName for greetings instead of splitting on the first space', () => {
    const elle = { firstName: 'Elle Jae', lastName: 'Long', displayName: 'Elle Jae Long' }
    expect(getFirstName(elle)).toBe('Elle Jae')
    expect(getFullName(elle)).toBe('Elle Jae Long')
    expect(greetingFirstName(elle)).toBe('Elle Jae')
  })

  it('falls back to the first word of displayName when firstName is empty', () => {
    expect(getFirstName({ displayName: 'Avery Lane' })).toBe('Avery')
    expect(getFullName({ displayName: 'Avery Lane' })).toBe('Avery Lane')
    expect(greetingFirstName({})).toBe('friend')
  })

  it('syncs displayName from first and last name and derives legacy rows', () => {
    expect(composeFullName('Elle Jae', 'Long')).toBe('Elle Jae Long')
    expect(syncUserNameFields({ firstName: 'Elle Jae', lastName: 'Long' })).toEqual({
      firstName: 'Elle Jae',
      lastName: 'Long',
      displayName: 'Elle Jae Long',
    })
    expect(syncUserNameFields({ displayName: 'Elle Jae Long' })).toEqual({
      displayName: 'Elle Jae Long',
      firstName: 'Elle Jae',
      lastName: 'Long',
    })
    expect(syncUserNameFields({ displayName: 'Lina' })).toEqual({
      displayName: 'Lina',
      firstName: 'Lina',
      lastName: null,
    })
  })

  it('requires a first name in API parsing and fills edit defaults', () => {
    expect(parsePersonNameInput({ firstName: 'Elle Jae', lastName: 'Long' })).toEqual({
      firstName: 'Elle Jae',
      lastName: 'Long',
      displayName: 'Elle Jae Long',
    })
    expect(parsePersonNameInput({ lastName: 'Long' })).toEqual({ error: 'First name is required.' })
    expect(nameFormDefaults({ displayName: 'Elle Jae Long' })).toEqual({
      firstName: 'Elle Jae',
      lastName: 'Long',
    })
  })
})
