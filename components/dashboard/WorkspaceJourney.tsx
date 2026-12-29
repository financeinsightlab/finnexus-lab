import Link from 'next/link';
import { ArrowRight, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import JsonLd, { breadcrumbSchema } from '@/components/seo/JsonLd';
export type WorkspaceStage = { label:string; description:string; icon:LucideIcon; links:{label:string;href:string;description?:string}[] };
export function WorkspaceJourney({title,eyebrow,description,action,secondary,stages,children,path}:{ path:string;title:string;eyebrow:string;description:string;action:{label:string;href:string};secondary:{label:string;href:string};stages:WorkspaceStage[];children?:ReactNode }){
 return <main className="mx-auto w-full max-w-[1440px] px-4 pb-12 sm:px-8 xl:px-12">
    <JsonLd data={[{'@context':'https://schema.org','@type':'WebPage',name:eyebrow,description,url:`https://kunwaranalytics.in${path}`,isPartOf:{'@type':'WebSite',name:'Kunwar Analytics',url:'https://kunwaranalytics.in'}},breadcrumbSchema([{name:'Home',url:'https://kunwaranalytics.in/'},{name:eyebrow,url:`https://kunwaranalytics.in${path}`}])]} />
    <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-content-muted"><Link href="/" className="hover:text-brand">Home</Link><ChevronRight size={14} aria-hidden/><span className="font-semibold text-content-primary">{eyebrow}</span></nav>
    <section aria-labelledby="workspace-title" className="relative overflow-hidden rounded-3xl border border-brand/25 bg-surface px-6 py-7 sm:p-10">
     <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/10 blur-3xl" aria-hidden/>
     <div className="relative max-w-3xl"><p className="mb-3 text-xs font-bold uppercase tracking-[.18em] text-brand">{eyebrow}</p><h1 id="workspace-title" className="text-3xl font-bold tracking-tight text-content-primary sm:text-4xl lg:text-5xl">{title}</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-content-secondary sm:text-base">{description}</p>
      <div className="mt-6 flex flex-wrap gap-3"><Link href={action.href} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{action.label}<ArrowRight size={16} aria-hidden/></Link><Link href={secondary.href} className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm font-semibold text-content-primary hover:bg-accent">{secondary.label}</Link></div>
     </div>
    </section>
    {children}
    <section className="mt-9" aria-labelledby="stages-title"><h2 id="stages-title" className="text-xl font-bold text-content-primary sm:text-2xl">Your workflow</h2><p className="mt-1 text-sm text-content-muted">Choose a stage or open the exact resource you need.</p>
     <ol className="mt-5 grid gap-4 lg:grid-cols-2">{stages.map((stage,index)=><li key={stage.label} className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
       <div className="flex items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-muted text-brand"><stage.icon size={22} aria-hidden/></div><div><p className="text-xs font-semibold uppercase tracking-widest text-content-muted">Stage {String(index+1).padStart(2,'0')}</p><h3 className="text-lg font-bold text-content-primary">{stage.label}</h3></div></div>
       <p className="mt-3 text-sm leading-relaxed text-content-secondary">{stage.description}</p><ul className="mt-4 divide-y divide-border-subtle">{stage.links.map(link=><li key={link.href}><Link href={link.href} prefetch={false} className="group flex min-h-12 items-center justify-between gap-3 py-2.5"><span><span className="block text-sm font-semibold text-content-primary group-hover:text-brand">{link.label}</span>{link.description&&<span className="mt-0.5 block text-xs text-content-muted">{link.description}</span>}</span><ArrowRight size={15} className="shrink-0 text-brand" aria-hidden/></Link></li>)}</ul>
     </li>)}</ol>
    </section>
    <section className="mt-6 rounded-xl border border-border-subtle bg-surface-muted p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-content-primary">Need help finding a resource?</h2><p className="mt-1 text-sm text-content-secondary">Ask Kunwar can help you navigate the platform and explain available tools.</p></div><Link href="/ask" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">Ask Kunwar <ArrowRight size={15} aria-hidden/></Link></div></section>
   </main>
}
