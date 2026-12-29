import {parseCSV,InputError} from './business-intelligence';
const quantile=(sorted:number[],p:number)=>{const i=(sorted.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);};
export function numericOutlierReview(csv:string,column:string){
 const [header,...rows]=parseCSV(csv),index=header.indexOf(column);
 if(index<0||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw new InputError('Select a unique column in a valid source table.');
 let blanks=0,invalid=0;const observations:{record:number,value:number}[]=[];
 for(const [i,row] of rows.entries()){const raw=row[index].trim();if(!raw){blanks++;continue;}if(!/^-?\d{1,12}(?:\.\d{1,6})?$/.test(raw)){invalid++;continue;}const value=Number(raw);if(!Number.isFinite(value)){invalid++;continue;}observations.push({record:i+1,value});}
 const base={observations:observations.length,blanks,invalid,flags:[] as {record:number,value:number}[],totalFlags:0};
 if(invalid)return {...base,status:'Not screened: mixed or unsupported numeric values',fences:null};
 if(observations.length<8)return {...base,status:'Not screened: at least eight numeric observations required',fences:null};
 const sorted=observations.map(x=>x.value).sort((a,b)=>a-b),q1=quantile(sorted,.25),q3=quantile(sorted,.75),iqr=q3-q1;
 if(iqr===0)return {...base,status:'Not screened: zero interquartile range; manual review recommended',fences:null};
 const lower=q1-1.5*iqr,upper=q3+1.5*iqr,flagged=observations.filter(x=>x.value<lower||x.value>upper);
 return {...base,status:'Screened',fences:{lower,upper,q1,q3},totalFlags:flagged.length,flags:flagged.slice(0,25)};
}