import { describe, expect, it } from 'vitest'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { GET as getAnalystCourse } from '@/app/(dashboard)/study/analyst-course/[[...path]]/route'
import { GET as getPowerBICourse } from '@/app/(dashboard)/study/courses/[[...path]]/route'
import { isWithinCourseDirectory, publicCourseResponse } from '@/lib/public-course-response'

const request = (etag?: string) => new NextRequest('http://localhost/study/analyst-course', { headers: etag ? { 'If-None-Match': etag } : {} })

describe('public course conditional transfers', () => {
  it('returns unchanged content with a validator and no body for matching weak, strong or wildcard validators', async () => {
    const response = publicCourseResponse(request(), 'lesson content', 'text/html', 'public, max-age=0')
    expect(response.status).toBe(200)
    const tag = response.headers.get('etag')!
    expect(tag).toMatch(/^W\/"[0-9a-f]{64}"$/)
    expect(await response.text()).toBe('lesson content')
    for (const match of [tag, tag.slice(2), '*', '"unrelated", '+tag]) {
      const cached = publicCourseResponse(request(match), 'lesson content', 'text/html', 'public, max-age=0')
      expect(cached.status).toBe(304)
      expect(cached.headers.get('etag')).toBe(tag)
      expect(await cached.text()).toBe('')
    }
    expect(publicCourseResponse(request(tag), 'new content', 'text/html', 'public, max-age=0').status).toBe(200)
  })
  it('checks both public-route asset bodies and rejects sibling directory traversal', async () => {
    const course = path.resolve('public', 'analyst-course')
    expect(isWithinCourseDirectory(course, path.join(course, 'asset.js'))).toBe(true)
    expect(isWithinCourseDirectory(course, course)).toBe(false)
    expect(isWithinCourseDirectory(course, course+'-private/asset.js')).toBe(false)
    const blocked = await getAnalystCourse(request(), { params: Promise.resolve({path:['..','analyst-course-private','asset.js']}) })
    expect(blocked.status).toBe(403)
    for (const [handler, asset] of [[getAnalystCourse, 'achievements-engine.js'], [getPowerBICourse, 'DAX_Cheat_Sheet.md']] as const) {
      const params = Promise.resolve({path:[asset]})
      const original = await handler(request(), {params})
      expect(original.status).toBe(200)
      const tag = original.headers.get('etag')!
      expect((await original.arrayBuffer()).byteLength).toBeGreaterThan(100)
      const cached = await handler(request(tag), {params})
      expect(cached.status).toBe(304)
      expect((await cached.arrayBuffer()).byteLength).toBe(0)
    }
  })
  it('revalidates actual standalone analyst HTML without serving a private response', async () => {
    const params = Promise.resolve({})
    const original = await getAnalystCourse(request(), {params})
    expect(original.status).toBe(200)
    expect(original.headers.get('cache-control')).toContain('public')
    expect(await original.text()).toContain('site-theme-controller')
    const cached = await getAnalystCourse(request(original.headers.get('etag')!), {params})
    expect(cached.status).toBe(304)
    expect(await cached.text()).toBe('')
  })
})
