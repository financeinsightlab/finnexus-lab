import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getStructuredLearningCourse, getStructuredLearningCourseDefinition } from '@/lib/learning-course-catalog';
import CourseDetails from '@/components/learning/CourseDetails';
import JsonLd, { breadcrumbSchema } from '@/components/seo/JsonLd';
import { BookOpen, Clock3, Trophy } from 'lucide-react';

// Public file-backed catalog only. Account state loads separately after sign-in.
export const dynamic = 'force-static';
export const revalidate = false;

type Props = { params: Promise<{ courseSlug: string }> };

function coursePresentation(course: NonNullable<ReturnType<typeof getStructuredLearningCourse>>) {
  const analyst = 'level' in course;
  return {
    section: analyst ? 'Analyst Complete' : 'Skill Academy',
    category: analyst ? 'Analyst Complete' : course.category,
    level: analyst ? course.level : undefined,
    estimatedMinutes: course.lessons.reduce((total, lesson) => total + (lesson.minutes ?? 0), 0),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseSlug } = await params;
  const course = getStructuredLearningCourse(courseSlug);
  if (!course) return { title: 'Course not found | Kunwar Analytics', robots: { index: false, follow: true } };
  const presentation = coursePresentation(course);
  const description = `${course.title}: ${course.lessons.length} lessons in ${presentation.section}. ${course.description}`.slice(0, 158);
  return {
    title: `${course.title} | ${presentation.section}`,
    description,
    alternates: { canonical: `https://kunwaranalytics.in/study/course/${course.slug}` },
    openGraph: { title: course.title, description, url: `https://kunwaranalytics.in/study/course/${course.slug}`, type: 'article' },
  };
}

export default async function StructuredCoursePage({ params }: Props) {
  const { courseSlug } = await params;
  const course = getStructuredLearningCourse(courseSlug);
  if (!course) notFound();
  const definition = getStructuredLearningCourseDefinition(courseSlug);
  if (!definition) notFound();
  const presentation = coursePresentation(course);

  const breadcrumbs = breadcrumbSchema([
    { name: 'Home', url: 'https://kunwaranalytics.in' },
    { name: 'Study Material', url: 'https://kunwaranalytics.in/study' },
    { name: 'Skill Academy & Analyst Levels', url: 'https://kunwaranalytics.in/study/course' },
    { name: course.title, url: `https://kunwaranalytics.in/study/course/${course.slug}` },
  ]);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.description,
    provider: { '@type': 'Organization', name: 'Kunwar Analytics', url: 'https://kunwaranalytics.in' },
    url: `https://kunwaranalytics.in/study/course/${course.slug}`,
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', courseWorkload: `PT${presentation.estimatedMinutes}M` },
  };
  const resources = 'resources' in course ? course.resources : [];

  return (
    <div className="min-h-screen bg-gray-50 text-foreground dark:bg-[#0B0D13]">
      <JsonLd data={[jsonLd, breadcrumbs]} />
      <header className="relative overflow-hidden border-b border-white/5 bg-brand-navy py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <Link prefetch={false} href="/study" className="hover:text-teal-300">Study Material</Link><span>/</span>
            <Link prefetch={false} href="/study/course" className="hover:text-teal-300">Skill Academy &amp; Analyst Levels</Link><span>/</span>
            <span aria-current="page" className="text-white">{course.title}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-3xl" aria-hidden="true">{course.icon}</span>
            <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-bold text-teal-200">{presentation.section}</span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">{presentation.category}</span>
            {presentation.level !== undefined && <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">Level {presentation.level} of 14</span>}
          </div>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">{course.title}</h1>
          <p className="mt-4 max-w-3xl text-lg leading-7 text-slate-300">{course.description}</p>
          <div className="mt-6 flex flex-wrap gap-4 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-teal-300" />{course.lessons.length} lessons</span>
            <span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4 text-teal-300" />About {Math.ceil(presentation.estimatedMinutes / 60)} hours</span>
            <span className="inline-flex items-center gap-2"><Trophy className="h-4 w-4 text-teal-300" />Course-specific final test</span>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#course-lessons" className="inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-teal-900">Start this course</a>
            <a href="#final-test" className="inline-flex min-h-11 items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/5">Final test &amp; certificate</a>
          </div>
        </div>
      </header>

      {course.slug === 'academy-capital-budgeting' && (
        <div className="mx-auto mt-6 max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link href="/tools/financial-modelling" prefetch={false} className="block rounded-xl bg-teal-100 px-5 py-4 text-teal-950 font-semibold hover:bg-teal-200">
            Apply the lesson in the project cash flow model →
          </Link>
        </div>
      )}

      {course.slug === 'academy-power-bi' && (
        <div className="mx-auto mt-6 max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link href="/study/courses" prefetch={false} target="_blank" rel="noopener" className="font-semibold text-primary underline underline-offset-4">Practice in the interactive Power BI lab with audio lessons (opens in a new tab)</Link>
        </div>
      )}
      <CourseDetails
        course={{ slug: course.slug, lessons: course.lessons.map(({ slug, title, summary, minutes }) => ({ slug, title, summary, minutes })) }}
        presentation={{ section: presentation.section }}
        resources={resources}
      />
    </div>
  );
}
