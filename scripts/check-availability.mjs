// Check a local production build. Never request a production domain or use live credentials.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

const base = 'http://127.0.0.1:3421';
const offline = 'postgresql://unused:unused@127.0.0.1:1/offline';
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1', DATABASE_URL: offline, DIRECT_URL: offline,
  AUTH_URL: base, AUTH_SECRET: 'offline-test-placeholder',
};
for(const key of ['Path','SystemRoot','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','ComSpec','PATHEXT'])if(process.env[key])env[key]=process.env[key];
Object.assign(env,{AUTH_TRUST_HOST:'true',NEXT_PUBLIC_APP_URL:base});
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3421'],
  { env, windowsHide:true, stdio: ['ignore', 'ignore', 'inherit'] });

async function read(path, expected = 200) {
  const res = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  assert.equal(res.status, expected, path + ' unexpected HTTP ' + res.status);
  const bytes = Buffer.from(await res.arrayBuffer());
  console.log(path, res.status, bytes.length, 'bytes', res.headers.get('x-nextjs-cache') || '');
  return { res, bytes, text: bytes.toString() };
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error('Local server exited');
    try {
      const res = await fetch(base + '/robots.txt', { redirect: 'manual', signal: AbortSignal.timeout(2_000) });
      await res.body?.cancel();
      if (res.ok) { ready = true; break; }
    } catch { /* waiting for a listening socket */ }
    await wait(500);
  }
  assert.ok(ready, 'Local server did not start');

  const manifest = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'));
  const routes = Object.values(manifest.routes);
  const short = routes.filter(route => route.initialRevalidateSeconds === 120);
  console.log('Routes on two-minute revalidation:', short.length);
  assert.ok(short.length < 20, 'Site-wide two-minute page regeneration has returned');
  const home = await read('/');
  assert.ok(home.bytes.length < 800_000, 'Homepage HTML exceeds the transfer budget');
  const thumbnail = '/images/sumit-singh-384.webp';
  const portrait = '/images/sumit-singh.webp';
  const ultra = '/images/sumit-singh-4k.webp';
  const original = '/images/sumit-singh-original.webp';
  assert.ok(home.text.includes('href="/about#founder"') && home.text.includes('src="' + thumbnail + '"'));
  assert.ok(!home.text.includes(original) && !home.text.includes(ultra) && !home.text.includes(portrait), 'Avoid full-size photos on the homepage');
  const about = await read('/about');
  assert.ok(about.text.includes('id="founder"') && about.text.includes('src="' + portrait + '"'));
  assert.ok(about.text.includes('href="' + original + '"') && !about.text.includes('src="' + original + '"'));
  assert.ok(about.text.includes('href="' + ultra + '"') && !about.text.includes('src="' + ultra + '"'));
  for (const [path, budget] of [[thumbnail, 50_000], [portrait, 320_000], [original, 1_500_000], [ultra, 1_100_000]]) {
    const asset = await read(path);
    assert.ok(asset.bytes.length <= budget && asset.bytes.equals(readFileSync('public' + path)));
    assert.equal(asset.bytes.toString('ascii', 8, 12), 'WEBP');
  }
  const login = await read('/login', 308);
  assert.equal(new URL(login.res.headers.get('location'), base).pathname, '/auth/signin');

  const sitemap = await read('/sitemap.xml');
  const links = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
  const courses = links.filter(path => /^\/study\/course\/[^/]+$/.test(path));
  const lessons = links.filter(path => /^\/study\/course\/[^/]+\/[^/]+$/.test(path));
  console.log('Sitemap courses:', courses.length, 'lessons:', lessons.length);
  assert.ok(courses.length >= 69 && lessons.length >= 383);
  const labPath = '/tools/financial-modelling';
  assert.ok(home.text.includes('href="' + labPath + '"'), 'Missing homepage entry to modelling');
  assert.ok(links.includes(labPath), 'Missing modelling lab in sitemap');
  const modelling = await read(labPath);
  assert.ok(modelling.text.includes('Project cash flow model') && modelling.text.includes('/tools/wacc-calculator'));
  assert.ok(!home.text.includes('Live Indian &amp; Global Sector Trackers'));
  const excel = '/study/course/academy-excel';
  const lesson = lessons.find(path => path.startsWith(excel + '/'));
  assert.ok(lesson, 'Expected public Excel lessons');
  for (const path of ['/study/course', excel, lesson, '/markets', '/financial-intelligence', '/data-freshness', '/predictions/ledger']) {
    const page = await read(path);
    assert.ok(!page.text.includes('id="__next_error__"'), 'Error page at ' + path);
    if (path === excel) assert.ok(page.text.includes(lesson), 'Missing public lesson link');
  }
  await read(lesson);
  await read('/api/learning/courses/academy-excel/summary', 401);
  const resource = await read('/study/courses/DAX_Cheat_Sheet.md');
  assert.ok(resource.bytes.equals(readFileSync('PowerBI-Zero-to-Expert/DAX_Cheat_Sheet.md')));
  const conditionalPaths = ['/study/courses/DAX_Cheat_Sheet.md', '/study/analyst-course', '/study/analyst-course/achievements-engine.js'];
  for (const path of conditionalPaths) {
    const first = await read(path);
    const tag = first.res.headers.get('etag');
    assert.ok(tag, path + ' missing ETag');
    const repeat = await fetch(base + path, { headers: { 'If-None-Match': tag }, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    assert.equal(repeat.status, 304, path + ' must revalidate without resending content');
    assert.equal((await repeat.arrayBuffer()).byteLength, 0);
    assert.equal(repeat.headers.get('etag'), tag);
    console.log('CONDITIONAL_COURSE_OK', path, first.bytes.length, 'bytes unchanged; repeat body 0 bytes');
  }

  const lab = await read('/study/courses');
  assert.ok(lab.bytes.equals(readFileSync('public/course-media/power-bi.html')), 'Lab must use the static export');
  const tracks = [...lab.text.matchAll(/src="(\/course-media\/[a-f0-9]+\.mp3)"/g)];
  console.log('On-demand recordings:', tracks.length);
  assert.ok(tracks.length > 0 && !lab.text.includes('data:audio/mpeg;base64,'));
  const audio = await read(tracks[0][1]);
  assert.ok(audio.bytes.equals(readFileSync('public' + tracks[0][1])));

  // Only the isolated CI server is contacted. A sitemap entry must render its own
  // canonical URL, including when Next streams a redirect inside a 200 response.
  const paths = [...new Set(links)];
  assert.equal(paths.length, links.length, 'Duplicate sitemap path');
  const problems = [];
  const seoProblems = [];
  const titleOwners = new Map();
  const descriptionOwners = new Map();
  const duplicateMeta = [];
  const repeatedBrand = [];
  for (const path of paths) {
    assert.ok(path.startsWith('/') && !/^\/(?:\/|api(?:\/|$)|admin(?:\/|$)|auth(?:\/|$)|account(?:\/|$)|dashboard(?:\/|$))/.test(path), 'Non-public sitemap path ' + path);
    const local = new URL(path, base);
    assert.equal(local.origin, base);
    const response = await fetch(local, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    const html = await response.text();
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1].replace(/\/$/, ''));
    const expected = 'https://kunwaranalytics.in' + path.replace(/\/$/, '');
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
    const description=html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim();
    const robots=html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i)?.[1]||'';
    const h1=/<h1(?:\s|>)/i.test(html);
    const jsonLd=[...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    const malformed=jsonLd.some(match=>{try{JSON.parse(match[1]);return false}catch{return true}});
    if(!title||!description||!h1||/\bnoindex\b/i.test(robots)||malformed)seoProblems.push({path,title:!!title,description:!!description,h1,indexable:!robots.includes('noindex'),validJsonLd:!malformed});
    if(title&&/\|\s*Kunwar Analytics\s*\|\s*Kunwar Analytics\s*$/i.test(title))repeatedBrand.push(path);
    if(title){if(titleOwners.has(title))duplicateMeta.push({type:'title',path,other:titleOwners.get(title)});else titleOwners.set(title,path);}
    if(description){if(descriptionOwners.has(description))duplicateMeta.push({type:'description',path,other:descriptionOwners.get(description)});else descriptionOwners.set(description,path);}
    if (response.status !== 200 || html.includes('id="__next_error__"') ||
        html.includes('NEXT_REDIRECT;') || html.includes('NEXT_HTTP_ERROR_FALLBACK;404') ||
        canonical.length !== 1 || canonical[0] !== expected) {
      problems.push({ path, status: response.status, canonical });
    }
  }
  console.log('Public sitemap paths checked:', paths.length, 'problems:', problems.length);
  console.log('SEO metadata/H1/indexability issues:',seoProblems.length,JSON.stringify(seoProblems.slice(0,100)));
  console.log('SEO duplicate titles/descriptions:',duplicateMeta.length,JSON.stringify(duplicateMeta.slice(0,100)));
  console.log('SEO repeated brand suffix:',repeatedBrand.length,JSON.stringify(repeatedBrand.slice(0,150)));
  // Every public sitemap page must pass the technical SEO gate.
  assert.deepEqual(seoProblems, [], 'All sitemap pages must have title, description, H1, indexability and valid structured data');
  assert.deepEqual(duplicateMeta, [], 'Sitemap page titles and descriptions must be unique');
  assert.deepEqual(repeatedBrand, [], 'Brand suffix must not duplicate the root metadata template');
  assert.deepEqual(problems.slice(0, 10), [], 'Invalid sitemap pages or canonicals ' + JSON.stringify(problems.slice(0, 10)));
} finally {
  if(server.exitCode===null){if(process.platform==='win32'){try{execFileSync('taskkill.exe',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{server.kill();}}else server.kill();}
}
