export const REPORT_PACK_PRESETS=[
 {id:'finance-close',title:'Finance close review',sections:[{id:'cash',label:'Cash & profit'},{id:'cash-ledger',label:'Actual cash ledger'},{id:'budget',label:'Budget variance'},{id:'open-receivable',label:'Receivables'},{id:'open-payable',label:'Payables'},{id:'trial-balance-review',label:'Trial balance'}]},
 {id:'board',title:'Management / board pack',sections:[{id:'cash-period-compare',label:'Period comparison'},{id:'statement',label:'Financial statement'},{id:'liquidity',label:'Liquidity'},{id:'rolling-plan',label:'Rolling plan'},{id:'peer-benchmark',label:'Peer benchmark'},{id:'forecast-diagnostics',label:'Forecast diagnostics'}]},
 {id:'commerce',title:'Commerce performance',sections:[{id:'orders',label:'Order economics'},{id:'settlement-reconciliation',label:'Settlement reconciliation'},{id:'inventory',label:'Inventory'},{id:'customers',label:'Customer analytics'},{id:'marketing-attribution',label:'Marketing attribution'},{id:'returns-claims',label:'Returns & claims'}]},
] as const;
export type PackPresetId=typeof REPORT_PACK_PRESETS[number]['id'];
export function selectReportPackPreset(preset:PackPresetId,available:readonly string[]){
 const definition=REPORT_PACK_PRESETS.find(p=>p.id===preset);if(!definition)throw Error('Unknown report pack preset.');
 const sections=definition.sections;const matched=sections.filter(s=>available.includes(s.id)).map(s=>s.id);return{matched,missing:sections.filter(s=>!available.includes(s.id)),excluded:available.filter(id=>!matched.some(m=>m===id))};
}