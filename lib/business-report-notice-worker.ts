import 'server-only';
import {prisma} from '@/lib/prisma';
import {canSendReportNotice,sendGenericReportEmail} from '@/lib/business-report-notice';
export async function runPendingReportNotices(now=new Date()){
 const apiKey=process.env.BUSINESS_REPORT_RESEND_API_KEY;
 if(process.env.BUSINESS_REPORT_EMAIL_ENABLED!=='true'||!apiKey)return {enabled:false,accepted:0,skipped:0,errors:0};
 const cutoff=new Date(now.getTime()-23*3600000),stale=new Date(now.getTime()-5*60000);
 const claimable={OR:[{status:'PENDING'},{status:'SENDING',claimedAt:{lt:stale}}]};
 await prisma.businessReportNotice.updateMany({where:{createdAt:{lt:cutoff},...claimable},data:{status:'EXPIRED'}});
 const rows=await prisma.businessReportNotice.findMany({where:{createdAt:{gte:cutoff},attempts:{lt:3},...claimable},orderBy:{createdAt:'asc'},take:3,select:{id:true}});
 let accepted=0,skipped=0,errors=0;
 for(const row of rows){
  const claim=await prisma.businessReportNotice.updateMany({where:{id:row.id,attempts:{lt:3},...claimable},data:{status:'SENDING',claimedAt:now,attempts:{increment:1}}});
  if(!claim.count){skipped++;continue;}
  const finish=async(status:string)=>{await prisma.businessReportNotice.updateMany({where:{id:row.id,status:'SENDING',claimedAt:now},data:{status,...(status==='ACCEPTED'?{acceptedAt:now}:{})}});};
  try{
   const notice=await prisma.businessReportNotice.findUnique({where:{id:row.id},include:{schedule:{include:{owner:{select:{email:true,emailVerified:true}}}}}});
   if(!notice){skipped++;continue;}
   const s=notice.schedule;
   const role=(await prisma.membership.findUnique({where:{userId_orgId:{userId:s.ownerId,orgId:s.orgId}},select:{role:true}}))?.role;
   if(!canSendReportNotice({recipient:notice.recipient,scheduleRecipient:s.emailRecipient,consent:s.emailConsentVersion,enabled:s.enabled,role,user:s.owner})){await finish('CANCELLED');skipped++;continue;}
   const result=await sendGenericReportEmail({recipient:notice.recipient,snapshotId:notice.snapshotId,apiKey});
   if(result.accepted){await finish('ACCEPTED');accepted++;}
   else{await finish(result.retryable&&notice.attempts<3?'PENDING':'FAILED');errors++;}
  }catch{
   // Unknown provider outcome: retry only using the same snapshot idempotency key.
   await prisma.businessReportNotice.updateMany({where:{id:row.id,status:'SENDING',claimedAt:now,attempts:{lt:3}},data:{status:'PENDING'}});
   await prisma.businessReportNotice.updateMany({where:{id:row.id,status:'SENDING',claimedAt:now,attempts:{gte:3}},data:{status:'FAILED'}});
   errors++;
  }
 }
 return {enabled:true,accepted,skipped,errors};
}
