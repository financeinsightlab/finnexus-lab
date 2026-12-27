import { describe, expect, it } from 'vitest'
import { homeDisplay, trackerSlug } from './homepage-display'

const stat = { section: 'HERO_STATS', title: '24+', subtitle: 'Reports', enabled: true, link: null, icon: null }
const tracker = { ...stat, section: 'TRACKERS', title: 'Fintech', subtitle: 'Published figure', link: '/tracker/fintech' }

describe('public homepage settings', () => {
  it('distinguishes absent configuration from deliberately hidden cards', () => {
    expect(homeDisplay([], []).heroStats).toBeUndefined()
    expect(homeDisplay([], []).trackers).toBeUndefined()
    const hidden = homeDisplay([{ ...stat, enabled: false }, { ...tracker, enabled: false }], [])
    expect(hidden.heroStats).toEqual([])
    expect(hidden.trackers).toEqual([])
  })
  it('honours section switches even when individual items are enabled', () => {
    const result = homeDisplay([stat, tracker], [stat, tracker, { section: 'PODCAST' }])
    expect(result.heroStats).toEqual([])
    expect(result.trackers).toEqual([])
    expect(result.disabled.has('PODCAST')).toBe(true)
  })
  it('keeps saved order, skips disabled cards and passes only public labels to the hero', () => {
    const rows = [stat, { ...stat, enabled: false, title: 'hidden' }, { ...stat, title: 'Other' }, tracker]
    const before = JSON.stringify(rows)
    const result = homeDisplay(rows, [])
    expect(result.heroStats).toEqual([{ title: '24+', subtitle: 'Reports' }, { title: 'Other', subtitle: 'Reports' }])
    expect(result.trackers).toMatchObject([{ href: '/tracker/fintech', metric: 'Published figure', value: null }])
    expect(JSON.stringify(rows)).toBe(before)
  })
  it('keeps tracker links local and avoids requesting missing video files', () => {
    expect(trackerSlug('https://kunwaranalytics.in/tracker/quick-commerce/')).toBe('quick-commerce')
    for (const link of ['//example.org/tracker/fintech', 'javascript:void(0)', '/admin', '/tracker/invalid', null]) {
      expect(trackerSlug(link)).toBeNull()
      expect(homeDisplay([{ ...tracker, link }], []).trackers?.[0]?.href).toBe('/tracker')
    }
  })
})
