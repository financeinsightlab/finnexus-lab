'use client';
import {useState, type ReactNode} from 'react';
import Link from 'next/link';
import {LockKeyhole} from 'lucide-react';
/** Paid official exports. Analysis itself remains viewable and stays in the browser. */
export default function ExportButton({onExport,children,className}:{onExport:()=>void|Promise<void>;children:ReactNode;className:string}){
  const [status,setStatus]=useState<'idle'|'checking'|'locked'|'error'>('idle');
  async function run(){
    if(status==='checking')return;
    setStatus('checking');
    try{
      const r=await fetch('/api/business-solutions/export-access',{cache:'no-store',credentials:'same-origin'});
      const result=await r.json() as {allowed?:boolean};
      if(!r.ok){setStatus('error');return;}
      if(!result.allowed){setStatus('locked');return;}
      await onExport();setStatus('idle');
    }catch{setStatus('error');}
  }
  return <span className="inline-flex max-w-full flex-col items-start gap-1"><button type="button" className={className} onClick={run} disabled={status==='checking'}><LockKeyhole size={14}/>{status==='checking'?'Checking access…':children}<span className="rounded-full bg-brand-muted px-2 py-0.5 text-[10px] text-brand">Pro</span></button>{status==='locked'&&<span role="status" className="text-xs text-content-muted">Free viewing remains available. <Link href="/pricing" className="font-semibold text-brand underline">See Pro access</Link></span>}{status==='error'&&<span role="status" className="text-xs text-content-muted">Access verification unavailable. Try again later.</span>}</span>;
}
