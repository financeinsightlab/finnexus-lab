import { createHash } from 'node:crypto'
import path from 'node:path'
import { NextResponse } from 'next/server'

/** Only for bundled, public course resources; never use for personalized responses. */
export function publicCourseResponse(
  request: Request,
  body: string | Buffer<ArrayBuffer>,
  contentType: string,
  cacheControl: string,
): NextResponse {
  // Weak validators remain valid if an intermediary compresses the representation.
  const tag = `"${createHash('sha256').update(body).digest('hex')}"`
  const headers = { 'Content-Type': contentType, 'Cache-Control': cacheControl, ETag: `W/${tag}` }
  const candidates = request.headers.get('if-none-match')?.trim()
  const unchanged = candidates === '*' || candidates?.match(/(?:W\/)?"[^\"]*"/g)?.some(value => value.replace(/^W\//, '') === tag)
  return new NextResponse(unchanged ? null : body, { status: unchanged ? 304 : 200, headers })
}

export function isWithinCourseDirectory(directory: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(directory), path.resolve(candidate))
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}
