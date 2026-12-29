import type {Metadata} from 'next';
import Link from 'next/link';
import { BookOpen, GraduationCap, BarChart3, ClipboardCheck, Award, Compass } from 'lucide-react';
import { auth } from '@/auth';
import { listEnrollments,getCourseProgressForUser } from '@/lib/learning-store';
import { resolveLearningCourse,learningCourseHref } from '@/lib/learning-courses';
import { WorkspaceJourney,type WorkspaceStage } from '@/components/dashboard/WorkspaceJourney';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Finance & Business Analytics Learning Dashboard',description:'Your ordered finance and business analytics learning workspace: courses, practical models, placement preparation and credentials.',alternates:{canonical:'/learning-dashboard'}};
const stages:WorkspaceStage[]=[
 {label:'Build the foundation',icon:BookOpen,description:'Understand the language of finance and business before advancing to models.',links:[{label:'Study material library',href:'/study',description:'Concept notes, formulas and revision'},{label:'Finance glossary',href:'/finance-terms'},{label:'Learning podcast',href:'/podcast'}]},
 {label:'Follow a structured curriculum',icon:GraduationCap,description:'Choose a programme and follow its lessons in order.',links:[{label:'PGDM curriculum',href:'/pgdm'},{label:'All courses',href:'/study/course'},{label:'Analyst Complete',href:'/study/analyst-complete'},{label:'Analyst levels',href:'/study/analyst-levels'},{label:'Skill Academy',href:'/study/skill-academy'}]},
 {label:'Practice with tools and real calculations',icon:BarChart3,description:'Apply what you learn using inputs, models and fictional practice data.',links:[{label:'Financial modelling tools',href:'/tools/financial-modelling'},{label:'Calculator library',href:'/tools'},{label:'Connected Data Workbench',href:'/business-solutions/data-workbench',description:'Explore the fictional workbook or your own data'},{label:'Data Lab and projects',href:'/data-lab'}]},
 {label:'Prepare for placements',icon:ClipboardCheck,description:'Build career readiness through structured practice, not a fabricated score.',links:[{label:'Placement Day War Room',href:'/placement-day-war-room'},{label:'60-day placement plan',href:'/study/placement-prep'},{label:'Interview War Room',href:'/interview-war-room'}]},
 {label:'Track progress and credentials',icon:Award,description:'Review genuine completion records and applicable assessment requirements.',links:[{label:'My account dashboard',href:'/dashboard'},{label:'Certificate pathways',href:'/certificates'},{label:'Account and access',href:'/account'}]},
 {label:'Go deeper into research',icon:Compass,description:'Connect classroom concepts to actual research and industry workflows.',links:[{label:'Research library',href:'/research'},{label:'Market and sector trackers',href:'/tracker'},{label:'Case studies',href:'/case-studies'},{label:'Company intelligence',href:'/company'}]}
];
export default async function LearningDashboard(){
 const session=await auth().catch(()=>null);
 const userId=session?.user?.id;
 const enrollments=userId?await listEnrollments(userId).catch(()=>null):null;
 const progress=await Promise.all((enrollments??[]).slice(0,6).map(async e=>{
  try{const course=await resolveLearningCourse(e.courseSlug);if(!course)return null;const state=await getCourseProgressForUser(userId!,course);return {course,state,href:learningCourseHref(course.slug)};}catch{return null;}
 }));
 const valid=progress.filter((x):x is NonNullable<typeof x>=>x!==null);
 return <WorkspaceJourney path="/learning-dashboard" title="Learn finance and business analytics." eyebrow="Learning dashboard" description="Start from foundations, build practical finance and analytics skills, prepare for interviews, and track your actual learning progress. No unrelated business menus in your workflow." action={{label:valid.length?'Continue my learning':'Explore courses',href:valid[0]?.href??'/study/course'}} secondary={{label:'Business dashboard',href:'/business-solutions/dashboard'}} stages={stages}>
 <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-labelledby="learning-progress-heading"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="learning-progress-heading" className="text-lg font-bold text-content-primary">Your learning progress</h2><p className="mt-1 text-sm text-content-muted">{!userId?'Sign in to see your own records.':enrollments===null?'Progress is temporarily unavailable.':!valid.length?(enrollments.length?'Course progress could not be loaded right now.':'No enrolled courses yet. Pick a course below to start.'):'Progress is based on your recorded lesson completions.'}</p></div><Link href={userId?'/dashboard':'/auth/signin'} className="text-sm font-semibold text-brand hover:underline">{userId?'Full account dashboard':'Sign in to track progress'}</Link></div>
 {valid.length>0&&<ul className="mt-4 grid gap-3 md:grid-cols-2">{valid.map(({course,state,href})=><li key={course.slug} className="rounded-xl border border-border-subtle p-3"><Link href={href} className="text-sm font-semibold text-content-primary hover:text-brand">{course.title}</Link><p className="mt-2 text-xs text-content-secondary">{state.completedLessons} / {state.totalLessons} lessons · {state.percent}%</p><progress className="mt-2 h-2 w-full accent-[hsl(var(--brand))]" value={state.percent} max={100} aria-label={course.title+' progress'}/></li>)}</ul>}
 </section>
 </WorkspaceJourney>
}
