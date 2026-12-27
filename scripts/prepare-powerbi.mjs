import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { renderCourse } from './powerbi-html.mjs'

const course = renderCourse(path.resolve('PowerBI-Zero-to-Expert'))
if (!course) throw new Error('Power BI course export missing')
const output = path.resolve('public/course-media')
fs.mkdirSync(output, { recursive: true })

// Keep the original bytes. Load the recordings only when students play them.
const html = course.replace(/(<audio\b[^>]*?\bpreload="none"[^>]*?\bsrc=")data:audio\/mpeg;base64,([a-zA-Z0-9+/=]+)"/gi,
  (_, prefix, encoded) => {
    const audio = Buffer.from(encoded, 'base64')
    if (audio.toString('base64') !== encoded) throw new Error('Invalid course audio')
    const name = createHash('sha256').update(audio).digest('hex').slice(0, 24) + '.mp3'
    fs.writeFileSync(path.join(output, name), audio)
    return `${prefix}/course-media/${name}"`
  })
fs.writeFileSync(path.join(output, 'power-bi.html'), html.replace('</head>',
  '<link rel="canonical" href="https://kunwaranalytics.in/study/courses"></head>'))
