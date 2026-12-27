import { renderCourse } from '@/scripts/powerbi-html.mjs'
import fs from 'fs'
import path from 'path'
import { NextRequest, NextResponse } from 'next/server'

const COURSES_DIR = path.join(process.cwd(), 'PowerBI-Zero-to-Expert')

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> }
) {
  const { path: pathSegments } = await context.params

  // Serve the main HTML course application if no subpath requested
  if (!pathSegments || pathSegments.length === 0) {
    // Fallback if a local next dev or next build omitted the static export.
    const htmlContent = renderCourse(COURSES_DIR)
    if (!htmlContent) return new NextResponse('Course application not found', { status: 404 })
    return new NextResponse(htmlContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=3600',
      },
    })
  }

  // Serve static assets (e.g. english_audio/*.mp3, datasets/*.csv, markdown files, etc.)
  const relativePath = pathSegments.join('/')
  const filePath = path.join(COURSES_DIR, relativePath)

  // Security check against directory traversal
  const resolvedPath = path.resolve(filePath)
  if (!resolvedPath.startsWith(path.resolve(COURSES_DIR) + path.sep)) {
    return new NextResponse('Access Denied', { status: 403 })
  }

  if (!fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
    return new NextResponse('File Not Found', { status: 404 })
  }

  const ext = path.extname(resolvedPath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'

  const fileBuffer = fs.readFileSync(resolvedPath)

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600',
    },
  })
}
