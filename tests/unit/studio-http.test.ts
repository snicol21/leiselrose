import { describe, expect, it } from 'vitest'
import {
  readStudioJson,
  readStudioResponse,
  studioHttpErrorMessage,
  studioNetworkErrorMessage,
} from '../../src/lib/studio-http'

describe('studio HTTP error surfacing', () => {
  it('keeps JSON API errors and never hides a 413 behind a generic save failure', async () => {
    const jsonError = await readStudioResponse(
      new Response(JSON.stringify({ error: 'Short videos must be 25 MB or smaller.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
      'Could not save this set.',
    )
    expect(jsonError.ok).toBe(false)
    expect(jsonError.error).toBe('Short videos must be 25 MB or smaller.')

    const tooLarge = await readStudioResponse(
      new Response('Request Entity Too Large', {
        status: 413,
        headers: { 'Content-Type': 'text/plain' },
      }),
      'Could not save this set.',
    )
    expect(tooLarge.payload).toEqual({})
    expect(tooLarge.error).toContain('Could not save this set.')
    expect(tooLarge.error).toContain('HTTP 413')
    expect(tooLarge.error).not.toBe('Could not save this set.')
  })

  it('adds a status hint for gateway timeouts and a connection hint for network failures', () => {
    expect(studioHttpErrorMessage(504, undefined, 'Could not save this set.')).toContain('HTTP 504')
    expect(studioHttpErrorMessage(502, undefined, 'Could not upload photos.')).toContain('HTTP 502')
    expect(studioHttpErrorMessage(401, undefined, 'Could not save this set.')).toContain('Studio access required')
    expect(studioNetworkErrorMessage('Could not save this set.')).toContain('Check your connection')
  })

  it('parses empty or non-JSON bodies without throwing', async () => {
    expect(await readStudioJson(new Response('', { status: 500 }))).toEqual({})
    expect(await readStudioJson(new Response('nope', { status: 502 }))).toEqual({})
  })
})
