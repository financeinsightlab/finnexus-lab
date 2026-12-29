'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import PromotionCard,{type PromotionCardData} from './PromotionCard';
import {resolvePageContext} from '@/lib/promotions/targeting';
import {slotRendersOn} from '@/lib/promotions/catalog';
type Data={path:string;top:PromotionCardData[];bottom:PromotionCardData[]};
export default function UniversalPromotionFrame({children}:{children:ReactNode}){
  const pathname=usePathname(),[data,setData]=useState<Data|null>(null);
  useEffect(()=>{
    if(!pathname)return;
    const context=resolvePageContext(pathname);
    if(!slotRendersOn('PAGE_TOP',context.pageType,context.isHub))return;
    const controller=new AbortController();let live=true;
    fetch('/api/promotions/active?layout=1&path='+encodeURIComponent(context.pathname),{signal:controller.signal})
      .then(r=>r.ok?r.json():null).then((d:{top?:PromotionCardData[];bottom?:PromotionCardData[]}|null)=>{if(live&&d)setData({path:context.pathname,top:d.top??[],bottom:d.bottom??[]});}).catch(()=>{});
    return()=>{live=false;controller.abort();};
  },[pathname]);
  const current=pathname?resolvePageContext(pathname):null;
  const visible=current&&slotRendersOn('PAGE_TOP',current.pageType,current.isHub)&&data?.path===current.pathname?data:null;
  return <>{visible?.top.length? <div className="relative pt-16" aria-label="Sponsored placement above content">{visible.top.map(x=><PromotionCard key={x.id+'|'+visible.path+'|top'} promotion={x} path={visible.path} className="wrap py-4"/>)}</div>:null}{children}{visible?.bottom.length?<div aria-label="Sponsored placement below content">{visible.bottom.map(x=><PromotionCard key={x.id+'|'+visible.path+'|bottom'} promotion={x} path={visible.path} className="wrap py-4"/>)}</div>:null}</>
}
