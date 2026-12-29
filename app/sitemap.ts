// FILE: app/sitemap.ts
import { MetadataRoute } from 'next';
import { getAllResearch, getAllInsights, getAllDataLab, getAllCaseStudies, getAllPodcastEpisodes } from '@/lib/content';
import { SUBJECTS } from '@/lib/pgdm/curriculum';
import { TOOLS } from '@/lib/tools-registry';
import { getLearningCatalog, getStructuredLearningCourse } from '@/lib/learning-course-catalog';
import { CERTIFICATES } from '@/lib/certificates';

const BASE = 'https://kunwaranalytics.in';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const safeDate = (value: unknown) => {
    const d = value instanceof Date ? value : new Date(typeof value === 'string' || typeof value === 'number' ? value : '');
    return Number.isFinite(d.getTime()) ? d : undefined;
  };

  // ─── Research & Editorial Content (Unified MDX + CMS) ───
  let research: MetadataRoute.Sitemap = [];
  try {
    const { getResearchSitemapEntries } = await import('@/lib/research-content');
    research = await getResearchSitemapEntries();
  } catch {
    research = getAllResearch().map((post) => ({
      url: `${BASE}/research/${post.slug}`,
      lastModified: safeDate(post.date),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }));
  }

  const insights = getAllInsights().map((post) => ({
    url: `${BASE}/insights/${post.slug}`,
    lastModified: safeDate(post.date),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const dataLab = getAllDataLab().map((project) => ({
    url: `${BASE}/data-lab/${project.slug}`,
    lastModified: safeDate(project.date),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  const caseStudies = getAllCaseStudies().map((study) => ({
    url: `${BASE}/case-studies/${study.slug}`,
    lastModified: safeDate(study.date),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  const podcasts = getAllPodcastEpisodes().map((episode) => ({
    url: `${BASE}/podcast/${episode.slug}`,
    lastModified: safeDate(episode.date),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }));

  // ─── Static utility pages ───
  const utilityPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/speaking`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE}/learning-dashboard`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE}/business-solutions/dashboard`, changeFrequency: 'weekly', priority: 0.8 },
  ];

  // ─── PGDM curriculum (14 subjects · 73 lectures · 14 cheat sheets) ───
  const pgdmPages: MetadataRoute.Sitemap = SUBJECTS.flatMap((subject) => [
    { url: `${BASE}/pgdm/${subject.slug}`, changeFrequency: 'weekly' as const, priority: 0.8 },
    ...subject.lectures.map((l) => ({
      url: `${BASE}/pgdm/${subject.slug}/${l.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    { url: `${BASE}/pgdm/${subject.slug}/cheatsheet`, changeFrequency: 'monthly' as const, priority: 0.6 },
  ]);

  // ─── Interactive tools ───
  const toolPages: MetadataRoute.Sitemap = TOOLS.map((t) => ({
    url: `${BASE}/tools/${t.slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  // ─── Public certificate-pathway catalogue pages ───
  const certificatePages: MetadataRoute.Sitemap = CERTIFICATES.map((c) => ({
    url: `${BASE}/certificates/${c.slug}`,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  // ─── Database-backed public learning and glossary content ───
  let studyMaterials: MetadataRoute.Sitemap = [];
  let financeTerms: MetadataRoute.Sitemap = [];
  let cmsLessons: MetadataRoute.Sitemap = [];
  try {
    // Keep file-backed routes available when the database is not configured.
    const { prisma } = await import('@/lib/prisma');
    const materials = await prisma.studyMaterial.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true, publishedAt: true },
      orderBy: { publishedAt: 'desc' },
    });
    studyMaterials = materials.map((m) => ({
      url: `${BASE}/study/${m.slug}`,
      lastModified: safeDate(m.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));
  } catch {
    // StudyMaterial table may not exist yet — skip silently.
  }
  try {
    const { prisma } = await import('@/lib/prisma');
    const terms = await prisma.financeTerm.findMany({
      where: { published: true, seoVisible: true },
      select: { slug: true, updatedAt: true },
      orderBy: { displayOrder: 'asc' },
      take: 5000,
    });
    financeTerms = terms.map((term) => ({
      url: `${BASE}/finance-terms/${term.slug}`,
      lastModified: safeDate(term.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));
  } catch {
    // The additive glossary migration may not be applied yet.
  }
  try {
    const { prisma } = await import('@/lib/prisma');
    const lessons = await prisma.courseLesson.findMany({
      where: { published: true },
      select: { courseSlug: true, slug: true, updatedAt: true },
      orderBy: [{ courseSlug: 'asc' }, { displayOrder: 'asc' }],
      take: 5000,
    });
    const pgdmCourseSlugs = new Set(SUBJECTS.map((subject) => subject.slug));
    cmsLessons = lessons.map((lesson) => ({
      url: pgdmCourseSlugs.has(lesson.courseSlug)
        ? `${BASE}/pgdm/${lesson.courseSlug}/lesson/${lesson.slug}`
        : `${BASE}/study/${lesson.courseSlug}/lessons/${lesson.slug}`,
      lastModified: safeDate(lesson.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));
  } catch {
    // The additive course-content migration may not be applied yet.
  }

  // ─── Static Pages ───
  // ─── Public author profile pages ──
  let authorPages: MetadataRoute.Sitemap = [];
  try {
    const { prisma } = await import('@/lib/prisma');
    const authors = await prisma.user.findMany({
      where: {
        profile: { is: { isPublic: true } },
      },
      select: { id: true, name: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });
    authorPages = authors.map((author) => ({
      url: `${BASE}/authors/${(author.name ?? '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`,
      lastModified: safeDate(author.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    }));
  } catch {
    // Profile table may not exist yet — skip silently.
  }

  // ── Static Pages ──
  const statics: MetadataRoute.Sitemap = [
    { url: `${BASE}/business-solutions`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${BASE}/business-solutions/cash-profit`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${BASE}/business-solutions/ecommerce-profit`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE}/business-solutions/data-workbench`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${BASE}/business-solutions/planning`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${BASE}/`, changeFrequency: 'weekly' as const, priority: 1.0 },
    { url: `${BASE}/resources`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/research`, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${BASE}/insights`, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${BASE}/pgdm`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${BASE}/study`, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${BASE}/finance-terms`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/study/placement-prep`, changeFrequency: 'weekly' as const, priority: 0.9 },
    { url: `${BASE}/data-lab`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/tracker`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/tools`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${BASE}/predictions`, changeFrequency: 'weekly' as const, priority: 0.7 },
    { url: `${BASE}/predictions/ledger`, changeFrequency: 'daily' as const, priority: 0.8 },
    { url: `${BASE}/ask`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/status`, changeFrequency: 'weekly' as const, priority: 0.4 },
    { url: `${BASE}/podcast`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/case-studies`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${BASE}/services`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${BASE}/pricing`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/enterprise`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/company`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE}/startup-financials`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE}/placement-day-war-room`, changeFrequency: 'weekly' as const, priority: 0.8 },
    { url: `${BASE}/about`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/resume`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/projects`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE}/certificates`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE}/contact`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${BASE}/privacy`, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${BASE}/terms`, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${BASE}/cookies`, changeFrequency: 'yearly' as const, priority: 0.2 },
    { url: `${BASE}/gdpr`, changeFrequency: 'yearly' as const, priority: 0.2 },
    { url: `${BASE}/security`, changeFrequency: 'yearly' as const, priority: 0.2 },
    { url: `${BASE}/ethics`, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${BASE}/radar`, changeFrequency: 'weekly' as const, priority: 0.6 },
    { url: `${BASE}/data-freshness`, changeFrequency: 'daily' as const, priority: 0.5 },
  ];

  // Only public catalog pages belong here. Never include account activity.
  const academy: MetadataRoute.Sitemap = [
    '/study/course', '/study/skill-academy', '/study/analyst-complete', '/study/courses',
    '/study/analyst-levels', '/markets', '/markets/india', '/markets/global', '/financial-intelligence',
    '/markets/stocks', '/markets/sector-heatmap', '/markets/forex', '/markets/commodities',
    '/markets/bonds', '/markets/derivatives', '/markets/economy', '/markets/calendar', '/markets/news',
  ].map(path => ({ url: BASE + path }));
  for (const item of getLearningCatalog()) {
    const course = getStructuredLearningCourse(item.slug);
    if (!course) continue;
    const url = BASE + item.href;
    academy.push({ url }, ...course.lessons.map(lesson => ({ url: `${url}/${lesson.slug}` })));
  }
  const all = [...statics, ...academy, ...utilityPages, ...research, ...insights, ...dataLab, ...caseStudies, ...podcasts, ...studyMaterials, ...financeTerms, ...cmsLessons, ...authorPages, ...pgdmPages, ...toolPages, ...certificatePages];
  return Array.from(new Map(all.filter(entry => {
    const pathname=new URL(entry.url).pathname;
    return !/^\/(admin|auth|account|checkout|dashboard|api)(?:\/|$)/.test(pathname) && !pathname.startsWith('/certificates/issued/') && pathname !== '/authors/';
  }).map(entry => [entry.url, entry])).values());
}
