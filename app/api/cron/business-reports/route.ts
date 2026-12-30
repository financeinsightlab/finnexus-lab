import {NextResponse} from 'next/server';
import {requireCron} from '@/lib/auth-guards';
import {runDueBusinessReports} from '@/lib/business-report-schedule-worker';
import {runPendingReportNotices} from '@/lib/business-report-notice-worker';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:Request){
 if(!process.env.CRON_SECRET)return NextResponse.json({error:'Worker authorization is not configured.'},{status:401});
 const denied=requireCron(req);if(denied)return denied;
 if(process.env.BUSINESS_REPORT_AUTOMATION_ENABLED!=='true')return NextResponse.json({enabled:false,message:'Background report automation has not been enabled.'});
 try{const reports=await runDueBusinessReports();const notices=await runPendingReportNotices();return NextResponse.json({enabled:true,...reports,notices});}catch{return NextResponse.json({error:'Report worker unavailable.'},{status:503});}
}
