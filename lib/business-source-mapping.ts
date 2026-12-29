import { InputError,parseCSV } from './business-intelligence';
import { normalizeHeaders, SCHEMAS,type DatasetSchema } from './business-data-workbench';
export type MappingRule={source:string;target:string};
/** Rename headers simultaneously; never alter cell values or infer semantics. */
export function applySourceMapping(csv:string,rules:MappingRule[]){
 const data=normalizeHeaders(csv),[head,...rows]=parseCSV(data.csv);
 if(!rules.length)throw new InputError('Choose at least one mapping.');
 const dict=new Map<string,string>();
 for(const r of rules){if(!head.includes(r.source)||!r.target||dict.has(r.source))throw new InputError('Mapping source must be a unique existing column.');dict.set(r.source,r.target);}
 const target=head.map(k=>dict.get(k)??k);if(new Set(target).size!==target.length)throw new InputError('Mapped column headings must be unique. Resolve collisions first.');
 const cell=(x:string)=>'"'+x.replace(/"/g,'""')+'"';return [target,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
}
const aliases:Record<string,string[]>={
 tb_period:['trial_balance_period'],ledger_name:['ledger','ledger_account_name'],ledger_group:['group_name','ledger_parent_group'],closing_debit_inr:['closing_debit','closing_balance_debit'],closing_credit_inr:['closing_credit','closing_balance_credit'],
 invoice_id:['invoice_number','invoice_no','invoice_reference'],invoice_date:['invoice_issue_date','billing_date'],due_date:['payment_due_date','invoice_due_date','bill_due_date'],
 paid_to_date:['amount_paid','paid_amount','total_paid'],amount:['invoice_amount','bill_amount','transaction_amount'],
 customer:['customer_name','client_name'],project:['project_name','job_name'],direct_cost:['direct_expense','delivery_cost','project_cost'],
 expense_id:['expense_number','expense_reference'],category:['expense_category','account_category'],date:['transaction_date','expense_date','payment_date'],
 order_id:['order_number','order_no','order_reference'],order_date:['purchase_date','sales_order_date'],channel:['sales_channel','marketplace'],sku:['product_sku','item_sku'],
 gross_sales:['gross_order_sales','gross_revenue'],discounts:['order_discount','discount_amount'],refunds:['refund_amount','returns_amount'],marketplace_fees:['platform_fee','marketplace_fee'],
 shipping_cost:['shipping_expense','fulfilment_cost'],ad_cost:['advertising_cost','ad_spend'],net_cogs:['net_cost_of_goods_sold','net_product_cost'],
 expected_settlement:['expected_payout'],received_settlement:['actual_payout','received_payout'],
 bill_id:['bill_number','bill_no'],vendor:['supplier_name','vendor_name'],customer_id:['customer_code','client_id'],net_sales:['net_order_sales'],contribution:['contribution_profit'],acquisition_cost:['customer_acquisition_cost'],
 transaction_id:['transaction_number','transaction_reference'],direction:['cash_direction'],period:['accounting_period','reporting_period'],month:['budget_month'],
 department:['department_name','cost_center'],kind:['budget_kind','line_type'],budget:['budget_amount'],actual:['actual_amount'],
 stock_units:['stock_quantity','inventory_units'],unit_cost:['cost_per_unit'],units_sold:['sales_units'],period_days:['days_in_period'],lead_days:['supplier_lead_days'],safety_stock:['safety_stock_units'],
 current_assets:['total_current_assets'],current_liabilities:['total_current_liabilities'],total_assets:['assets_total'],total_liabilities:['liabilities_total'],equity:['total_equity'],inventory:['inventory_value']
};
export function suggestHeaderMappings(columns:readonly string[],required:readonly string[]){
 const existing=new Set(columns),results:MappingRule[]=[];
 for(const target of required){if(existing.has(target))continue;const candidates=columns.filter(c=>(aliases[target]??[]).includes(c));if(candidates.length===1)results.push({source:candidates[0],target});}
 return results.filter(x=>results.filter(y=>y.source===x.source).length===1);
}
export type MappingProfile={name:string;schema:DatasetSchema;rules:MappingRule[]};
export function parseMappingProfiles(raw:string|null):MappingProfile[]{if(!raw)return [];try{const value=JSON.parse(raw);if(!Array.isArray(value))return [];return value.filter(p=>p&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=80&&SCHEMAS.some(s=>s.id===p.schema)&&Array.isArray(p.rules)&&p.rules.length>0&&p.rules.length<=64&&p.rules.every((r:MappingRule)=>r&&typeof r.source==='string'&&typeof r.target==='string'&&r.source.length<=120&&r.target.length<=120)).slice(0,12);}catch{return [];}}
