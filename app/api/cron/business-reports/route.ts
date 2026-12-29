import {NextResponse} from 'next/server';
import {requireCron} from '@/lib/auth-guards';
import {runDueBusinessReports} from '@/lib/business-report-schedule-worker';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:Request){
 if(!process.env.CRON_SECRET)return NextResponse.json({error:'Worker authorization is not configured.'},{status:401});
 const denied=requireCron(req);if(denied)return denied;
 if(process.env.BUSINESS_REPORT_AUTOMATION_ENABLED!=='true')return NextResponse.json({enabled:false,message:'Background report automation has not been enabled.'});
 try{return NextResponse.json({enabled:true,...await runDueBusinessReports()});}catch{return NextResponse.json({error:'Report worker unavailable.'},{status:503});}
}
