import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {reportNoteInput,noteScope} from '@/lib/business-report-notes';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const select={id:true,kind:true,body:true,createdAt:true,author:{select:{name:true}}} as const;
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const id=new URL(req.url).searchParams.get('snapshot');if(!id||id.length>80)return json({error:'Invalid report summary.'},400);
 try{
   const record=await prisma.businessReportSnapshot.findFirst({where:noteScope(auth.user.id,id),select:{id:true,notes:{select,orderBy:{createdAt:'asc'},take:100}}});
   if(!record)return json({error:'Report summary not available.'},404);
   return json({notes:record.notes.map(x=>({...x,author:x.author?.name||'Workspace member'}))});
 }catch{return json({error:'Report notes unavailable.'},503);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 if(Number(req.headers.get('content-length')??0)>4096)return json({error:'Payload too large.'},413);
 try{
  const raw=await req.text();if(raw.length>4096)return json({error:'Payload too large.'},413);
  const p=reportNoteInput.safeParse(JSON.parse(raw));if(!p.success)return json({error:'Invalid review note.'},400);
  const {snapshotId,kind,body}=p.data,userId=auth.user.id;
  const result=await prisma.$transaction(async tx=>{
   if(!await tx.businessReportSnapshot.findFirst({where:noteScope(userId,snapshotId),select:{id:true}}))return {missing:true} as const;
   if(await tx.businessReportNote.count({where:{snapshotId}})>=100)return {full:true} as const;
   return {note:await tx.businessReportNote.create({data:{snapshotId,kind,body,authorId:userId},select})} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  if('missing' in result)return json({error:'Report summary not available.'},404);
  if('full' in result)return json({error:'This summary has reached the 100-note limit.'},409);
  return json({note:{...result.note,author:result.note.author?.name||'Workspace member'}},201);
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Please retry after the concurrent update.'},409);return json({error:'Report note could not be saved.'},503);}
}
