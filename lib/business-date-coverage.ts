import {parseCSV,InputError} from './business-intelligence';
const DAY=86400000;
function isoDay(value:string):number|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const time=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value?time:null;
}
export function reviewDateCoverage(csv:string,column:string,asOf:string,expectedLag:number){
 const cutoff=isoDay(asOf);if(cutoff===null||!Number.isInteger(expectedLag)||expectedLag<0||expectedLag>366)throw new InputError('Use a valid report date and a freshness tolerance of 0 to 366 days.');
 const [header,...rows]=parseCSV(csv),index=header.indexOf(column);
 if(index<0||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw new InputError('Select a unique historical transaction-date column in a valid source.');
 let blanks=0,invalid=0,afterCutoff=0,covered=0,first:number|null=null,last:number|null=null;
 const flagged:{record:number;reason:'Invalid date'|'Later than report date'}[]=[];
 for(const [i,row] of rows.entries()){
  const value=row[index].trim();if(!value){blanks++;continue}
  const time=isoDay(value);if(time===null){invalid++;if(flagged.length<25)flagged.push({record:i+1,reason:'Invalid date'});continue}
  if(time>cutoff){afterCutoff++;if(flagged.length<25)flagged.push({record:i+1,reason:'Later than report date'});continue}
  covered++;first=first===null?time:Math.min(first,time);last=last===null?time:Math.max(last,time);
 }
 const latestAgeDays=last===null?null:(cutoff-last)/DAY;
 const status=latestAgeDays===null?'No valid records on or before report date':latestAgeDays>expectedLag?'Latest observed date exceeds selected tolerance':'Latest observed date falls within selected tolerance';
 return {records:rows.length,covered,blanks,invalid,afterCutoff,firstDate:first===null?null:new Date(first).toISOString().slice(0,10),lastDate:last===null?null:new Date(last).toISOString().slice(0,10),latestAgeDays,status,flagged};
}
