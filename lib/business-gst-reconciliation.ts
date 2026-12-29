import {InputError,parseCSV,parseMoney} from './business-intelligence';
export const GST_EXPECTED_COLUMNS=['gst_period','document_id','document_kind','expected_taxable_inr','expected_cgst_inr','expected_sgst_inr','expected_igst_inr'] as const;
export const GST_REPORTED_COLUMNS=['gst_period','document_id','document_kind','reported_taxable_inr','reported_cgst_inr','reported_sgst_inr','reported_igst_inr'] as const;
type Value={taxable:number;cgst:number;sgst:number;igst:number};
type Entry={period:string;id:string;kind:string;values:Value};
const zero=()=>({taxable:0,cgst:0,sgst:0,igst:0});
function load(csv:string,side:'expected'|'reported'){
 const cols=side==='expected'?GST_EXPECTED_COLUMNS:GST_REPORTED_COLUMNS,[h,...raw]=parseCSV(csv);if(new Set(h).size!==h.length||cols.some(c=>!h.includes(c)))throw new InputError('Use the GST reconciliation '+side+' template.');
 const map=new Map<string,Entry>();
 for(const row of raw){if(row.length!==h.length)throw new InputError('GST row column count mismatch.');const r=Object.fromEntries(cols.map(c=>[c,row[h.indexOf(c)]])),period=r.gst_period,id=r.document_id,kind=r.document_kind;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||!id||id.length>160||!['INVOICE','CREDIT_NOTE','DEBIT_NOTE'].includes(kind))throw new InputError('Use YYYY-MM, document ID, and INVOICE/CREDIT_NOTE/DEBIT_NOTE.');
  const k=JSON.stringify([period,id,kind]);if(map.has(k))throw new InputError('Duplicate document in '+side+' source. Resolve duplicate IDs before reconciliation.');
  const values=Object.fromEntries((['taxable','cgst','sgst','igst'] as const).map(component=>[component,parseMoney(r[side+'_'+component+'_inr'],'Supplied '+component,true)])) as Value;
  if(Object.values(values).some(x=>kind==='CREDIT_NOTE'?x>0:x<0))throw new InputError('Use negative source amounts for credit notes and nonnegative for invoices/debit notes.');
  map.set(k,{period,id,kind,values});
 }
 return map;
}
export function reconcileGST(expected:string,reported:string){
 const a=load(expected,'expected'),b=load(reported,'reported'),keys=[...new Set([...a.keys(),...b.keys()])];if(!keys.length)throw new InputError('Supply at least one source document.');
 const rows=keys.map(k=>{const e=a.get(k),r=b.get(k),source=e??r!,ev=e?.values??zero(),rv=r?.values??zero(),difference={taxable:ev.taxable-rv.taxable,cgst:ev.cgst-rv.cgst,sgst:ev.sgst-rv.sgst,igst:ev.igst-rv.igst};const status=!e?'No expected source document':!r?'Not in reported export':Object.values(difference).some(x=>x!==0)?'Amount difference':'Matched';return {period:source.period,id:source.id,kind:source.kind,expected:e?.values??null,reported:r?.values??null,difference,status};});
 const groups=new Map<string,{period:string;matched:number;exceptions:number;missing:number;unmatched:number;difference:Value;absoluteTaxDifference:number}>();
 for(const r of rows){const g=groups.get(r.period)??{period:r.period,matched:0,exceptions:0,missing:0,unmatched:0,difference:zero(),absoluteTaxDifference:0};if(r.status==='Matched')g.matched++;else g.exceptions++;if(!r.reported)g.missing++;if(!r.expected)g.unmatched++;for(const k of ['taxable','cgst','sgst','igst'] as const){g.difference[k]+=r.difference[k];if(!Number.isSafeInteger(g.difference[k]))throw new InputError('GST totals exceed calculation limits.');}g.absoluteTaxDifference+=Math.abs(r.difference.cgst)+Math.abs(r.difference.sgst)+Math.abs(r.difference.igst);if(!Number.isSafeInteger(g.absoluteTaxDifference))throw new InputError('GST discrepancy exceeds calculation limits.');groups.set(r.period,g);}
 return {rows,periods:[...groups.values()].sort((x,y)=>x.period.localeCompare(y.period))};
}
