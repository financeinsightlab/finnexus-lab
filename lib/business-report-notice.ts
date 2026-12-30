import {z} from 'zod';
import {datasetRole} from './business-dataset-policy';
export const REPORT_EMAIL_CONSENT='private-report-ready-email-v1';
const email=z.string().email().max(254);
export function verifiedReportRecipient(user:{email:string|null;emailVerified:Date|null}|null){
 const parsed=email.safeParse(user?.email);return user?.emailVerified&&parsed.success?parsed.data:null;
}
export function canSendReportNotice(input:{recipient:string;scheduleRecipient:string|null;consent:string|null;enabled:boolean;role:string|undefined;user:{email:string|null;emailVerified:Date|null}|null}){
 return input.enabled&&input.consent===REPORT_EMAIL_CONSENT&&datasetRole(input.role,true)&&input.recipient===input.scheduleRecipient&&input.recipient===verifiedReportRecipient(input.user);
}
export function genericReportEmail(recipient:string){if(!email.safeParse(recipient).success)throw Error('Invalid recipient');
 return {from:'Kunwar Analytics Reports <reports@notify.kunwaranalytics.in>',to:[recipient],subject:'Your private report is ready',text:'A new private report is available. Sign in to your Kunwar Analytics account and open your private report history to review it. No financial or company details are included in this email. Manage or pause email notices in report schedules.\nhttps://kunwaranalytics.in/business-solutions/data-workbench'};
}
export async function sendGenericReportEmail(input:{recipient:string;snapshotId:string;apiKey:string;fetchImpl?:typeof fetch}){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(input.snapshotId)||!input.apiKey.trim())throw Error('Invalid delivery configuration');
 const response=await (input.fetchImpl??fetch)('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+input.apiKey,'Content-Type':'application/json','Idempotency-Key':'report-ready/'+input.snapshotId},body:JSON.stringify(genericReportEmail(input.recipient)),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)return {accepted:false,retryable:response.status===429||response.status>=500};
 const data:unknown=await response.json();
 return {accepted:typeof data==='object'&&data!==null&&'id'in data&&typeof data.id==='string'&&data.id.length>0,retryable:true};
}
