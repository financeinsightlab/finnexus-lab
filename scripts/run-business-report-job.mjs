import {pathToFileURL} from 'node:url';
const REPORT_URL='https://kunwaranalytics.in/api/cron/business-reports';
export async function runBusinessReportJob({enabled,secret,fetchImpl=fetch}){
 if(enabled!=='true')return {state:'disabled'};
 if(typeof secret!=='string'||!secret.trim())throw Error('Report maintenance credential missing.');
 const res=await fetchImpl(REPORT_URL,{method:'GET',headers:{Authorization:'Bearer '+secret,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(90000)});
 if(!res.ok)throw Error('Report worker returned HTTP '+res.status+'.');
 if(!(res.headers.get('content-type')??'').toLowerCase().includes('application/json'))throw Error('Unexpected report worker response.');
 const body=await res.json();
 if(body?.enabled!==true)throw Error('Website automation switch is disabled.');
 const keys=['checked','created','skipped','errors'];
 if(keys.some(k=>!Number.isInteger(body[k])||body[k]<0||body[k]>3)||body.checked!==body.created+body.skipped+body.errors)throw Error('Unexpected report worker counters.');
 const {checked,created,skipped,errors}=body;
 return {state:errors?'partial':'complete',checked,created,skipped,errors};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 runBusinessReportJob({enabled:process.env.BUSINESS_REPORT_SCHEDULER_ENABLED,secret:process.env.CRON_SECRET}).then(result=>{
  console.log(JSON.stringify(result));if(result.state==='partial')process.exitCode=1;
 }).catch(()=>{console.error('Private report worker did not complete; check configuration and authorized logs.');process.exitCode=1;});
}
