import {InputError} from './business-intelligence';
export type ReviewCadence='weekly'|'monthly';
function dateStamp(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw new InputError('Enter a valid first review date.');return s.replaceAll('-','');}
export function reviewCalendar(firstDate:string,cadence:ReviewCadence,uid:string,now=new Date()){
 const first=dateStamp(firstDate);
 if(!['weekly','monthly'].includes(cadence)||!/^[-a-zA-Z0-9]{8,80}$/.test(uid)||!Number.isFinite(now.valueOf()))throw new InputError('Invalid review calendar settings.');
 const day=Number(firstDate.slice(-2));if(cadence==='monthly'&&day>28)throw new InputError('Choose day 1–28 for a monthly review that occurs every month.');
 const next=dateStamp(new Date(Date.parse(firstDate)+86400000).toISOString().slice(0,10));
 const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kunwar Analytics//Business Review//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+uid+'@kunwaranalytics.in','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+first,'DTEND;VALUE=DATE:'+next,'RRULE:FREQ='+(cadence==='weekly'?'WEEKLY':'MONTHLY'),'SUMMARY:Review business reports','DESCRIPTION:Open your private workspace and refresh your source data.','URL:https://kunwaranalytics.in/business-solutions/data-workbench','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
