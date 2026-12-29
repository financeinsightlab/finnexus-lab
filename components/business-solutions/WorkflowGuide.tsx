'use client';
import {SCHEMAS,type DatasetSchema} from '@/lib/business-data-workbench';
type Workflow={title:string;purpose:string;roles:DatasetSchema[];optional?:DatasetSchema[]};
const workflows:Workflow[]=[
 {title:'Prepared multi-line store export',purpose:'Analyze normalized store or marketplace order lines with explicit allocated costs; supports multiple unique lines per order, not a live provider connector.',roles:['commerce_lines']},
 {title:'Matched SKU contribution and ending stock',purpose:'Compare exact channel/SKU financial contribution to period-aligned ending stock value; identify negative contribution and missing sources.',roles:['orders','stock_profit']},
 {title:'Weekly cash plan versus observed movements',purpose:'Compare actual ledger to explicit weekly receipts/payment plans only for declared complete weeks; partial/future data remains non-comparable.',roles:['cash_ledger','week_cash_plan']},
 {title:'Order fulfillment exception queue',purpose:'Review prepared channel/order/SKU open units, past promised dates, imminent shipments and inconsistent source status. No live dispatch or warehouse changes.',roles:['fulfillment']},
 {title:'Collection promise review',purpose:'Compare supplied invoice payment promises and current open balance as of the same snapshot; identify past-date and missing promises without contacting customers.',roles:['invoice','collection_promises']},
 {title:'Finance & collections',purpose:'Track sales, supplied costs, outstanding invoices and operating contribution.',roles:['invoice','expense']},
 {title:'Supplier obligations',purpose:'Review supplier due dates and outstanding amounts.',roles:['payables']},
 {title:'Native-currency open balances',purpose:'Review outstanding balances and aging without mixing currencies. Each snapshot can run independently.',roles:['open_receivable'],optional:['open_payable']},
 {title:'Liquidity and cash history',purpose:'Review classified balance sheets and actual cash transactions. Each ledger can run independently.',roles:['liquidity'],optional:['cash_ledger']},
 {title:'Budget variance',purpose:'Compare actuals with budget and investigate category variances.',roles:['budget']},
 {title:'Driver-based financial scenarios',purpose:'Project P&L and cash under a shared opening position and explicit assumptions.',roles:['plan_opening','plan_drivers']},
 {title:'Returns, RTO and recovery claims',purpose:'Review dated supplied refund and recovery amounts, overdue cases and return shipping cost. No automated claim filing.',roles:['returns_claims']},
 {title:'Intercompany reciprocal reconciliation',purpose:'Review paired group entity balances and source FX for possible elimination; no automatic posting.',roles:['intercompany']},
 {title:'Linked three-statement management plan',purpose:'Add balanced opening PPE/debt/equity and exact monthly debt/equity split to the rolling P&L and cash drivers.',roles:['plan_opening','plan_drivers','plan_balance_opening','plan_financing_split']},
 {title:'Department headcount and payroll planning',purpose:'Project payroll with shared opening headcount, hiring/exits, salary and benefits. Review department and scenario costs.',roles:['headcount_plan']},
 {title:'Walk-forward forecast diagnostics',purpose:'Compare simple historical baselines using past-only observations and held-out error metrics.',roles:['forecast_history']},
 {title:'Receipt-date inventory lot aging',purpose:'Review explicit dated remaining stock lots, age bands and cost value without guessing FIFO.',roles:['inventory_aging']},
 {title:'Supplied peer benchmark comparison',purpose:'Compare anonymized comparable own/peer metrics with median and direction-aware percentile, no fabricated industry averages.',roles:['peer_benchmark']},
 {title:'Planned versus actual order contribution',purpose:'Compare supplied order economics for matching channel, order ID, SKU and date. Review seven distinct contribution effects and source gaps.',roles:['orders','order_cost_plan']},
 {title:'GST source reconciliation',purpose:'Compare prepared expected and reported document amounts by exact period, document ID and type; review component differences without calculating tax rates or filing.',roles:['gst_expected','gst_reported']},
 {title:'Tally / accounting trial balance export review',purpose:'Prepare a flat ledger-wise closing balance file using the template, then compare debit and credit totals and review explicitly declared unusual sides.',roles:['trial_balance']},
 {title:'Marketplace profitability',purpose:'Assess actual order contribution, SKU performance, costs and refund exposure.',roles:['orders']},
 {title:'Three-way payout reconciliation',purpose:'Match expected balances to actual signed settlement lines and optionally bank transfers.',roles:['expected_settlement','settlement_transactions'],optional:['bank_payout']},
 {title:'Touchpoint model comparison',purpose:'Compare first, last, linear and 7-day half-life allocation from explicit UTC events and conversions. No event tracking or causal inference.',roles:['orders','touchpoints']},
 {title:'Campaign attribution',purpose:'Allocate order revenue using supplied campaign weights; compare independent spend.',roles:['orders','attribution','marketing_spend']},
 {title:'Customer intelligence',purpose:'Understand observed repeat purchases and customer value from order records.',roles:['customers']},
 {title:'Inventory intelligence',purpose:'Review stock cover and sales velocity.',roles:['inventory']},
 {title:'Financial statement bridge',purpose:'Review supplied P&L lines and balance checks.',roles:['statement']},
 {title:'Multi-entity consolidation',purpose:'Consolidate entity balances with explicit FX and eliminations.',roles:['consolidation']},
];
export default function WorkflowGuide({selected,onTemplate}:{selected:Partial<Record<DatasetSchema,number>>;onTemplate:(id:DatasetSchema)=>void}){
 const ready=(id:DatasetSchema)=>selected[id]!==undefined;
 const name=(id:DatasetSchema)=>SCHEMAS.find(s=>s.id===id)?.title??id;
 return <details className="mt-4 rounded-xl border border-border-subtle bg-surface p-4"><summary className="cursor-pointer font-semibold">Choose a business workflow &amp; get free templates</summary><p className="mt-2 text-xs text-content-secondary">Start with the question your business needs to answer. Download named input templates before uploading any files. Ready indicates matching selected columns, not verified financial accuracy.</p><div className="mt-4 grid gap-3 lg:grid-cols-2">{workflows.map(w=><article key={w.title} className="min-w-0 rounded-xl bg-surface-muted p-3"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-bold">{w.title}</h3><span className="rounded-full bg-surface px-2 py-1 text-xs font-semibold">{w.roles.every(ready)?'Ready to validate':w.roles.filter(ready).length+' / '+w.roles.length+' roles matched'}</span></div><p className="mt-1 text-xs text-content-secondary">{w.purpose}</p><div className="mt-2 flex flex-wrap gap-2">{[...w.roles,...(w.optional??[])].map(id=><button type="button" key={id} onClick={()=>onTemplate(id)} className="max-w-full rounded-lg border border-border-subtle bg-surface p-2 text-left text-xs font-semibold break-words hover:bg-surface-elevated">{ready(id)?'Matched · ':w.roles.includes(id)?'Required · ':'Optional · '}{name(id)} ↓</button>)}</div></article>)}</div><details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">All individual blank schemas</summary><div className="mt-2 flex flex-wrap gap-2">{SCHEMAS.map(s=><button type="button" key={s.id} onClick={()=>onTemplate(s.id)} className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold">{s.title} ↓</button>)}</div></details></details>
}
