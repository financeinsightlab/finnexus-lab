import { NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/auth-guards';
import { prisma } from '@/lib/prisma';
import { getStructuredLearningCourseDefinition } from '@/lib/learning-course-catalog';
import { computeCourseProgress } from '@/lib/learning-progress';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

export async function GET(_request: Request, { params }: { params: Promise<{ courseSlug: string }> }) {
  const auth = await authorizeApi();
  if (!auth.ok) return auth.response;
  const { courseSlug } = await params;
  const course = getStructuredLearningCourseDefinition(courseSlug);
  if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404, headers });
  const userId = auth.user.id;
  try {
    const [rows, certificate] = await Promise.all([
      prisma.lessonProgress.findMany({
        where: { userId, courseSlug, lessonSlug: { in: course.lessons.map(lesson => lesson.slug) } },
        select: { lessonSlug: true, completed: true, secondsSpent: true },
      }),
      prisma.courseCertificate.findFirst({
        where: { userId, courseSlug, status: 'ACTIVE' }, select: { status: true },
      }),
    ]);
    return NextResponse.json({
      progress: computeCourseProgress(course, rows),
      completed: rows.filter(row => row.completed).map(row => row.lessonSlug),
      certificate: Boolean(certificate),
    }, { headers });
  } catch {
    return NextResponse.json({ error: 'Progress unavailable' }, { status: 503, headers });
  }
}
