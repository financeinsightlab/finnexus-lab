import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const BENCHMARK_COLUMNS=['benchmark_period','metric_name','subject_id','subject_type','metric_unit','desirable_direction','metric_value'] as const;
const validText=(v:string)=>{if(!v||v.length>100)throw new InputError('Metric name and anonymized subject ID must be supplied.');return v;};
const mean=(a:number,b:number)=>(a+b)/2;
export function suppliedBenchmarks(csv:string){
 const [h,...raw]=parseCSV(csv);if(new Set(h).size!==h.length||BENCHMARK_COLUMNS.some(k=>!h.includes(k)))throw new InputError('Use the benchmark template; required fields missing.');
 if(!raw.length)throw new InputError('Supply self and peer observations.');
 type Group={period:string;metric:string;unit:string;direction:string;rows:{id:string;kind:string;value:number}[]};
 const all=new Map<string,Group>(),seen=new Set<string>();
 for(const row of raw){if(row.length!==h.length)throw new InputError('Benchmark row column count mismatch.');const r=Object.fromEntries(BENCHMARK_COLUMNS.map(c=>[c,row[h.indexOf(c)]])),period=r.benchmark_period,metric=validText(r.metric_name),id=validText(r.subject_id),kind=r.subject_type,unit=r.metric_unit,direction=r.desirable_direction;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!['SELF','PEER'].includes(kind)||!['INR','PERCENT','COUNT','RATIO'].includes(unit)||!['HIGHER','LOWER'].includes(direction))throw new InputError('Supply supported period, subject type, unit and direction.');
  const k=JSON.stringify([period,metric]),dup=JSON.stringify([period,metric,id]);if(seen.has(dup))throw new InputError('Duplicate subject for benchmark period and metric.');seen.add(dup);
  const g=all.get(k)??{period,metric,unit,direction,rows:[]};if(g.unit!==unit||g.direction!==direction)throw new InputError('Benchmark units and desirable direction must match within metric and period.');
  let value:number;if(unit==='INR')value=parseMoney(r.metric_value,'Benchmark amount',true)/100;else {if(!/^-?\d{1,10}(?:\.\d{1,4})?$/.test(r.metric_value))throw new InputError('Use explicit numeric metric value.');value=Number(r.metric_value);if(unit==='COUNT'&&(!Number.isInteger(value)||value<0))throw new InputError('Count must be a nonnegative whole number.');}
  g.rows.push({id,kind,value});all.set(k,g);
 }
 const groups=[...all.values()].map(g=>{
  const self=g.rows.filter(r=>r.kind==='SELF'),peers=g.rows.filter(r=>r.kind==='PEER').map(r=>r.value).sort((a,b)=>a-b);
  if(self.length!==1)throw new InputError('Exactly one SELF value required for every benchmark metric/period.');
  if(peers.length<3)throw new InputError('At least three supplied anonymized peer observations required for each benchmark metric/period.');
  const i=Math.floor(peers.length/2),median=peers.length%2?peers[i]:mean(peers[i-1],peers[i]),own=self[0].value;
  const ahead=peers.filter(p=>g.direction==='HIGHER'?p<own:p>own).length,ties=peers.filter(p=>p===own).length,rank=(ahead+ties/2)/peers.length*100;
  return {period:g.period,metric:g.metric,unit:g.unit,direction:g.direction,own,peers:peers.length,median,min:peers[0],max:peers.at(-1)!,difference:own-median,percentile:rank};
 });
 return {groups,review:groups.filter(g=>g.direction==='HIGHER'?g.own<g.median:g.own>g.median).length};
}
