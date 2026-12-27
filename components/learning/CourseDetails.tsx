'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { ExternalLink, LockKeyhole } from 'lucide-react';
import type { CourseProgress } from '@/lib/learning-progress';
import CourseAssessmentPanel from './CourseAssessmentPanel';

type Props = {
  course: { slug: string; lessons: { slug: string; title: string; summary: string; minutes?: number }[] };
  presentation: { section: string };
  resources: readonly { href: string; title: string; description?: string }[];
};
type Summary = { progress: CourseProgress; completed: string[]; certificate: boolean };

export default function CourseDetails(props: Props) {
  const { data, status } = useSession();
  const userId = data?.user?.id;
  return <Details key={`${userId}/${props.course.slug}`} {...props} status={status} signedIn={Boolean(userId)} />;
}

function Details({ course, presentation, resources, status, signedIn }: Props & { status: string; signedIn: boolean }) {
  const [result, setResult] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/learning/courses/${encodeURIComponent(course.slug)}/summary`, {
          cache: 'no-store', signal: controller.signal,
        });
        if (!response.ok) throw new Error('Progress unavailable');
        const value = await response.json() as Summary;
        if (!controller.signal.aborted) setResult(value);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [signedIn, course.slug]);
  const progress = result?.progress;
  const certificate = result?.certificate;
  const completedSlugs = new Set(result?.completed);
  return (
    <main className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:px-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-8">
        <section id="course-lessons" className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-7" aria-labelledby="course-lessons-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">{presentation.section} curriculum</p>
              <h2 id="course-lessons-heading" className="mt-2 text-2xl font-extrabold text-foreground">Lessons in this course</h2>
            </div>
            <span className="text-sm text-muted-foreground">{course.lessons.length} lessons · tracked separately</span>
          </div>
          {progress && (
            <div className="mt-5 rounded-xl bg-muted/70 p-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-semibold text-foreground">Your progress</p>
                <p className="font-bold text-primary">{progress.completedLessons} of {progress.totalLessons} · {progress.percent}%</p>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-background">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} />
              </div>
            </div>
          )}
          <ol className="mt-5 space-y-3">
            {course.lessons.map((lesson, index) => {
              const completed = completedSlugs.has(lesson.slug);
              return (
                <li key={lesson.slug}>
                  <Link prefetch={false} href={`/study/course/${course.slug}/${lesson.slug}`} className="group flex min-h-20 items-start gap-4 rounded-xl border border-border bg-background p-4 transition-colors hover:border-primary/50 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-primary/10 text-primary'}`} aria-label={completed ? 'Completed' : `Lesson ${index + 1}`}>
                      {completed ? '✓' : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-foreground group-hover:text-primary">{lesson.title}{completed && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Complete</span>}</span>
                      <span className="mt-1 block line-clamp-2 text-sm leading-5 text-muted-foreground">{lesson.summary}</span>
                      <span className="mt-2 block text-xs text-muted-foreground">About {lesson.minutes ?? 20} minutes</span>
                    </span>
                    <span className="shrink-0 pt-1 text-xs font-semibold text-primary">Open →</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        {resources.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-7" aria-labelledby="course-resources-heading">
            <h2 id="course-resources-heading" className="text-xl font-bold text-foreground">Supplementary resources</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Reference materials are available as optional extras and do not count as required lessons.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {resources.map((resource) => (
                <li key={resource.href}>
                  <Link href={resource.href} className="flex h-full items-start gap-3 rounded-xl border border-border bg-background p-4 hover:border-primary/40">
                    <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span><span className="block font-semibold text-foreground">{resource.title}</span><span className="mt-1 block text-sm text-muted-foreground">{resource.description}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <CourseAssessmentPanel courseSlug={course.slug} returnTo={`/study/course/${course.slug}`} />
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
        <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Course progress</h2>
          {failed ? <p role="status">Progress is temporarily unavailable.</p> : progress ? (
            <>
              <p className="mt-3 text-3xl font-extrabold text-primary">{progress.percent}%</p>
              <p className="mt-1 text-sm text-muted-foreground">{progress.completedLessons} / {progress.totalLessons} lessons completed</p>
              {progress.isComplete && <p className="mt-3 rounded-lg bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">All course lessons complete. Pass the final test to earn your certificate.</p>}
            </>
          ) : status === 'unauthenticated' ? (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Sign in to save this course’s progress independently and continue on another device.</p>
          ) : <p role="status">Loading progress…</p>}
          {certificate && <Link href={`/certificates/course/${encodeURIComponent(course.slug)}`} className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">View your course certificate</Link>}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
          <div className="flex items-center gap-2 text-primary"><LockKeyhole className="h-4 w-4" /><h2 className="text-sm font-bold text-foreground">Your work stays yours</h2></div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Lesson records, assessment attempts, and completion certificates are private to your signed-in account.</p>
        </section>
        <Link href="/study/course" className="block rounded-xl border border-border bg-background p-4 text-sm font-semibold text-foreground hover:border-primary/40 hover:text-primary">← Browse all Skill Academy &amp; Analyst courses</Link>
      </aside>
    </main>
  );
}
