import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {authorizeApi} from '@/lib/auth-guards';
import {prisma} from '@/lib/prisma';
import {isTrustedBrowserOrigin} from '@/lib/business-request-origin';
import {DATASET_CONSENT_VERSION,DATASET_FILE_LIMIT,DATASET_WORKSPACE_BYTES,DATASET_WORKSPACE_COUNT,canStoreDataset,datasetId,datasetRole,datasetUpdateInput,datasetUploadInput} from '@/lib/business-dataset-policy';
import {DatasetInputError,boundedDatasetJSON,datasetKey,decodeDatasetFile,decryptDataset,encryptDataset} from '@/lib/business-dataset-vault';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const metadata={id:true,seriesId:true,version:true,label:true,fileName:true,byteCount:true,periodStart:true,periodEnd:true,createdAt:true,archivedAt:true} as const;
const profileFields={industry:true,natureOfWork:true,currency:true} as const;
const defaults={industry:'',natureOfWork:'',currency:'INR'};
const denied=()=>json({error:'Workspace access required.'},403);
const missing=()=>json({error:'Dataset not found.'},404);
const unavailable=()=>json({error:'Private dataset storage is unavailable. Local analysis and saved report summaries still work.'},503);
async function allowed(tx:Prisma.TransactionClient,userId:string,orgId:string,write=false){
 return datasetRole((await tx.membership.findUnique({where:{userId_orgId:{userId,orgId}},select:{role:true}}))?.role,write);
}
function failure(e:unknown){
 if(e instanceof DatasetInputError)return json({error:e.message},e.status);
 if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return json({error:'Concurrent update; reload and retry.'},409);
 return json({error:'Private dataset request failed. No file contents have been logged.'},503);
}
export async function GET(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 const query=new URL(req.url).searchParams,orgId=query.get('org'),id=query.get('id'),userId=auth.user.id;
 if((orgId!==null&&!datasetId.safeParse(orgId).success)||(id!==null&&(!orgId||!datasetId.safeParse(id).success)))return json({error:'Invalid workspace or dataset.'},400);
 try{
  const workspaces=await prisma.membership.findMany({where:{userId,role:{in:['OWNER','ADMIN','MEMBER']}},select:{role:true,org:{select:{id:true,name:true}}},orderBy:{createdAt:'asc'},take:50});
  const teams=workspaces.map(m=>({id:m.org.id,name:m.org.name,canWrite:datasetRole(m.role,true)}));
  const key=datasetKey();
  if(!orgId)return json({workspaces:teams,configured:!!key});
  // Membership is checked inside the same transaction as all tenant data access.
  const result=await prisma.$transaction(async tx=>{
   if(!await allowed(tx,userId,orgId))return {kind:'denied'} as const;
   if(id){
    const row=await tx.businessDataset.findFirst({where:{id,orgId,archivedAt:null}});
    if(!row)return {kind:'missing'} as const;
    if(!key)return {kind:'unavailable'} as const;
    return {kind:'file',bytes:decryptDataset(row.ciphertext,row.nonce,row.tag,key,row),fileName:row.fileName} as const;
   }
   const [profile,entries,usage,canWrite]=await Promise.all([
    tx.businessDataProfile.findUnique({where:{orgId},select:profileFields}),
    tx.businessDataset.findMany({where:{orgId},select:metadata,orderBy:[{createdAt:'desc'},{id:'desc'}],take:DATASET_WORKSPACE_COUNT}),
    tx.businessDataset.aggregate({where:{orgId},_count:{_all:true},_sum:{byteCount:true}}),
    allowed(tx,userId,orgId,true)
   ]);
   return {kind:'list',profile:profile??defaults,entries,usage:{count:usage._count._all,bytes:usage._sum.byteCount??0,maxCount:DATASET_WORKSPACE_COUNT,maxBytes:DATASET_WORKSPACE_BYTES,maxFileBytes:DATASET_FILE_LIMIT},canWrite} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  if(result.kind==='denied')return denied(); if(result.kind==='missing')return missing(); if(result.kind==='unavailable')return unavailable();
  if(result.kind==='file')return new Response(new Uint8Array(result.bytes),{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(result.fileName),'Content-Length':String(result.bytes.length)}});
  const {profile,entries,usage,canWrite}=result;
  return json({workspaces:teams,configured:!!key,profile,entries,usage,canWrite});
 }catch(e){return failure(e);}
}
export async function POST(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 const key=datasetKey();if(!key)return unavailable();
 try{
  const parsed=datasetUploadInput.safeParse(await boundedDatasetJSON(req));
  if(!parsed.success)return json({error:'Invalid file metadata, dates, explicit save consent, or file size.'},400);
  const input=parsed.data,userId=auth.user.id;
  // Reject non-members before performing file validation or encryption.
  if(!await allowed(prisma,userId,input.orgId,true))return denied();
  const plain=decodeDatasetFile(input.content,input.fileName);
  const saved=await prisma.$transaction(async tx=>{
   if(!await allowed(tx,userId,input.orgId,true))return {kind:'denied'} as const;
   const prior=input.versionOf?await tx.businessDataset.findFirst({where:{id:input.versionOf,orgId:input.orgId},select:{seriesId:true}}):null;
   if(input.versionOf&&!prior)return {kind:'missing'} as const;
   // Serializable predicate reads protect both global and per-workspace limits under concurrent uploads.
   const [tenant,global]=await Promise.all([
    tx.businessDataset.aggregate({where:{orgId:input.orgId},_count:{_all:true},_sum:{byteCount:true}}),
    tx.businessDataset.aggregate({_count:{_all:true},_sum:{byteCount:true}})
   ]);
   if(!canStoreDataset(tenant._count._all,tenant._sum.byteCount??0,global._count._all,global._sum.byteCount??0,plain.byteLength))return {kind:'full'} as const;
   const series=prior?await tx.businessDatasetSeries.update({where:{id:prior.seriesId,orgId:input.orgId},data:{nextVersion:{increment:1}},select:{id:true,nextVersion:true}}):
     await tx.businessDatasetSeries.create({data:{orgId:input.orgId,nextVersion:2},select:{id:true,nextVersion:true}});
   const binding={id:randomUUID(),orgId:input.orgId,seriesId:series.id,version:series.nextVersion-1,fileName:input.fileName,byteCount:plain.byteLength};
   const encrypted=encryptDataset(plain,key,binding);
   const entry=await tx.businessDataset.create({data:{...binding,...encrypted,createdById:userId,label:input.label,periodStart:input.periodStart,periodEnd:input.periodEnd,consentVersion:DATASET_CONSENT_VERSION},select:metadata});
   return {kind:'saved',entry} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  if(saved.kind==='denied')return denied();if(saved.kind==='missing')return missing();
  if(saved.kind==='full')return json({error:'Storage limit reached. Permanently delete unneeded datasets or continue local analysis; archived files count toward the limit.'},409);
  return json({entry:saved.entry},201);
 }catch(e){return failure(e);}
}
export async function PATCH(req:Request){
 const auth=await authorizeApi();if(!auth.ok)return auth.response;
 if(!isTrustedBrowserOrigin(req))return json({error:'Same-site request required.'},403);
 try{
  const parsed=datasetUpdateInput.safeParse(await boundedDatasetJSON(req,8192));
  if(!parsed.success)return json({error:'Invalid workspace update or deletion confirmation.'},400);
  const input=parsed.data;
  const result=await prisma.$transaction(async tx=>{
   if(!await allowed(tx,auth.user.id,input.orgId,true))return {kind:'denied'} as const;
   if(input.action==='profile'){
    const data={industry:input.industry,natureOfWork:input.natureOfWork,currency:input.currency};
    const profile=await tx.businessDataProfile.upsert({where:{orgId:input.orgId},create:{orgId:input.orgId,...data},update:data,select:profileFields});
    return {kind:'profile',profile} as const;
   }
   const found=await tx.businessDataset.findFirst({where:{id:input.id,orgId:input.orgId},select:{id:true,seriesId:true}});
   if(!found)return {kind:'missing'} as const;
   if(input.action==='delete'){
    await tx.businessDataset.delete({where:{id:found.id,orgId:input.orgId}});
    if(!await tx.businessDataset.count({where:{seriesId:found.seriesId,orgId:input.orgId}})){
     await tx.businessDatasetSeries.delete({where:{id:found.seriesId,orgId:input.orgId}});
    }
    return {kind:'deleted'} as const;
   }
   const entry=await tx.businessDataset.update({where:{id:found.id,orgId:input.orgId},data:{archivedAt:input.action==='archive'?new Date():null},select:metadata});
   return {kind:'updated',entry} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  if(result.kind==='denied')return denied();if(result.kind==='missing')return missing();
  return json(result);
 }catch(e){return failure(e);}
}
