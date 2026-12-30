import { describe, expect, it } from 'vitest'
import { skeletonKindForPath } from '../../src/lib/route-skeleton'

describe('skeletonKindForPath', () => {
  it('maps public, client, and Studio routes to shaped skeletons', () => {
    expect(skeletonKindForPath('/')).toBe('home')
    expect(skeletonKindForPath('/lookbook')).toBe('lookbook')
    expect(skeletonKindForPath('/lookbook/12')).toBe('detail')
    expect(skeletonKindForPath('/sets/12')).toBe('detail')
    expect(skeletonKindForPath('/receipt/token')).toBe('receipt')
    expect(skeletonKindForPath('/my-nails')).toBe('my-nails')
    expect(skeletonKindForPath('/login')).toBe('login')
    expect(skeletonKindForPath('/about')).toBe('about')
    expect(skeletonKindForPath('/refer/ab23cd34')).toBe('refer')
    expect(skeletonKindForPath('/legal')).toBe('legal')
    expect(skeletonKindForPath('/studio')).toBe('studio-home')
    expect(skeletonKindForPath('/studio/sets')).toBe('studio-sets')
    expect(skeletonKindForPath('/studio/sets/new')).toBe('studio-set-editor')
    expect(skeletonKindForPath('/studio/sets/12')).toBe('studio-set-editor')
    expect(skeletonKindForPath('/studio/clients')).toBe('studio-clients')
    expect(skeletonKindForPath('/studio/clients/4')).toBe('studio-client-history')
    expect(skeletonKindForPath('/studio/clients/4/preview')).toBe('my-nails')
    expect(skeletonKindForPath('/studio/activity')).toBe('studio-activity')
    expect(skeletonKindForPath('/studio/appointments')).toBe('studio-appointments')
    expect(skeletonKindForPath('/studio/admins')).toBe('studio-admins')
    expect(skeletonKindForPath('/studio/sms')).toBe('studio-sms')
  })
})
