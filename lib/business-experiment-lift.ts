import { InputError, parseCSV } from './business-intelligence'
export const EXPERIMENT_COLUMNS=['experiment_id','experiment_arm','window_start','window_end','assignment_unit','randomization_declared','assigned_units','converted_units'] as const
const iso=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s
const count=(raw:string)=>{if(!/^\d{1,10}$/.test(raw))throw new InputError('Experiment counts must be nonnegative whole numbers.');const n=Number(raw);if(n>1_000_000_000)throw new InputError('Experiment count exceeds one billion.');return n}
type Arm={id:string;arm:'control'|'treatment';start:string;end:string;unit:string;randomized:boolean;assigned:number;converted:number}

export function experimentLift(csv:string,periodStart:string,snapshotDate:string){
 if(!iso(periodStart)||!iso(snapshotDate)||periodStart>snapshotDate)throw new InputError('Use valid report dates.')
 const [h,...raw]=parseCSV(csv)
 if(new Set(h).size!==h.length||EXPERIMENT_COLUMNS.some(c=>!h.includes(c)))throw new InputError('Use the experiment arm summary template.')
 const groups=new Map<string,Map<string,Arm>>()
 for(const row of raw){
   if(row.length!==h.length)throw new InputError('An experiment row does not match the header.')
   const [id,arm,start,end,unit,random,assignedRaw,convertedRaw]=EXPERIMENT_COLUMNS.map(c=>(row[h.indexOf(c)]??'').trim())
   if(!id||id.length>80||!unit||unit.length>40||(arm!=='control'&&arm!=='treatment')||!iso(start)||!iso(end)||start>end||(random!=='yes'&&random!=='no'))throw new InputError('Each experiment needs an ID, control or treatment arm, valid dates, assignment unit, and yes/no randomization declaration.')
   const assigned=count(assignedRaw),converted=count(convertedRaw)
   if(assigned<1||converted>assigned)throw new InputError('Assigned units must be positive; converted units cannot exceed assigned units.')
   const arms=groups.get(id)??new Map<string,Arm>()
   if(arms.has(arm))throw new InputError('Duplicate experiment arm: '+id)
   arms.set(arm,{id,arm,start,end,unit,randomized:random==='yes',assigned,converted});groups.set(id,arms)
 }
 if(!groups.size)throw new InputError('Provide at least one experiment.')
 let withheld=0
 const results=[...groups.entries()].flatMap(([id,arms])=>{
   const c=arms.get('control'),t=arms.get('treatment')
   if(!c||!t)throw new InputError('Each experiment needs one control and one treatment arm: '+id)
   if(c.start!==t.start||c.end!==t.end||c.unit!==t.unit||c.randomized!==t.randomized)throw new InputError('Both experiment arms must use identical dates, assignment unit and randomization declaration: '+id)
   if(c.start<periodStart||c.end>snapshotDate){withheld++;return []}
   const controlRate=c.converted/c.assigned,treatmentRate=t.converted/t.assigned,difference=treatmentRate-controlRate
   const adequate=[c.converted,c.assigned-c.converted,t.converted,t.assigned-t.converted].every(n=>n>=10)
   // Unpooled normal approximation, only with adequate binary outcomes in both declared randomized arms.
   const se=Math.sqrt(controlRate*(1-controlRate)/c.assigned+treatmentRate*(1-treatmentRate)/t.assigned)
   const interval=c.randomized&&adequate?[Math.max(-1,difference-1.96*se)*100,Math.min(1,difference+1.96*se)*100] as const:null
   const status=!c.randomized?'Descriptive only; not randomized':!adequate?'Declared randomized; sparse outcomes':interval![0]>0?'Declared randomized; positive interval':interval![1]<0?'Declared randomized; negative interval':'Declared randomized; interval includes zero'
   return [{id,start:c.start,end:c.end,unit:c.unit,randomized:c.randomized,controlAssigned:c.assigned,controlConverted:c.converted,treatmentAssigned:t.assigned,treatmentConverted:t.converted,controlPct:controlRate*100,treatmentPct:treatmentRate*100,deltaPp:difference*100,relativePct:controlRate>0?difference/controlRate*100:null,scaledDifference:c.randomized?difference*t.assigned:null,interval,status}]
 })
 return {results,withheld,randomized:results.filter(x=>x.randomized).length,intervals:results.filter(x=>x.interval!==null).length}
}
