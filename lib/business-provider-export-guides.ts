import type {DatasetSchema} from './business-data-workbench';

export type ProviderExportGuide = {
 provider:string;
 reports:string;
 sourceUrl:string;
 preparation:readonly string[];
 caution:string;
 templates:readonly DatasetSchema[];
};

/** These are human-reviewed normalization guides for existing report engines, not
 * provider-specific raw parsers. Source headers and availability vary by account. */
export const PROVIDER_EXPORT_GUIDES:readonly ProviderExportGuide[]=[
 {
  provider:'Amazon Seller Central',
  reports:'Payments → All Statements; settlement flat-file / Flat File V2 when available',
  sourceUrl:'https://sellercentral.amazon.in/help/hub/reference/external/G200801160?locale=en_IN',
  preparation:[
   'Download a complete settlement period from your authorized seller account. Preserve the original report and source currency. If the provider downloads tab-delimited text, open it as delimited text in Excel, keep identifiers as text, and save a flat TSV/XLSX or CSV copy with a single header row.',
   'For Actual settlement lines, map the independently verified store/channel, unique settlement transaction line ID, optional order identifier, payout/settlement reference, actual settlement-line date (not the projected deposit date), currency and signed line amount to the matching template fields. A payout ID is not a unique transaction line ID.',
   'Keep signed refunds, fees, reserves, taxes and other adjustments exactly as supplied. Exclude statement headers and payout-total summary rows from the transaction lines; retain one copy of every distinct actual line, including non-order adjustments. Reconcile the sum to the original statement before importing.',
   'Use separate Expected settlements (independent order-level expected net amount and due date) and optional Bank payouts (actual bank reference, date, currency and amount). Only match a payout when its reference is confirmed. Use the separate commerce-line template only with actual per-line sales, refunds, discounts and allocated fees/shipping/ads/COGS.',
  ],
  caution:'Native report layouts and exact column names vary. No automatic Amazon parsing or API connection. Do not manufacture missing line IDs, dates, currency, costs or payout references; keep account/store labels distinct.',
  templates:['settlement_transactions','expected_settlement','bank_payout','commerce_lines']
 },
 {
  provider:'Flipkart Seller',
  reports:'Seller’s authorized Sales Report, Settled Transaction Report and Orders Report, where available',
  sourceUrl:'https://seller.flipkart.com/api-docs/reports-api-docs/RMAPIOverview.html',
  preparation:[
   'Use reports already obtained through the authorized seller account; this workflow does not call the partner Reports API. Keep the original period and select detail rows, not monthly summary or GST total rows.',
   'The Settled Transaction Report may contain sale, advertising, TDS, SPF, storage or recall transactions. Normalize each distinct actual line into Actual settlement lines using the verified payout reference, actual settlement date, currency and signed amount. Leave the order identifier blank only when the source really has no order association.',
   'Use independently sourced expected net payments and due dates for Expected settlements; use bank transactions separately. Reconcile the normalized amounts back to the report by currency and payout. Never use gross sales, tax totals or a paid statement total as an expected net payment.',
   'For Commerce line contribution, supply a distinct order/line and SKU, quantity, actual INR gross sales, discount, refund and explicitly allocated nonnegative fees, shipping, ads and COGS. An aggregate payout or order total cannot supply missing line-level costs.',
  ],
  caution:'Provider report names are documented; exact raw headers and your report access are not verified. This is a manual mapped-file fallback, not a live Flipkart integration. The partner Reports API is documented as a paid service; no subscription or API call is required here.',
  templates:['settlement_transactions','expected_settlement','bank_payout','commerce_lines']
 },
 {
  provider:'QuickBooks Online',
  reports:'Accounts receivable aging detail / bill detail; Trial Balance in Excel',
  sourceUrl:'https://quickbooks.intuit.com/learn-support/en-global/help-article/list-management/export-data-reports-lists-quickbooks-online/L1xleDrLp_ROW_en',
  preparation:[
   'Export the applicable QuickBooks report as Excel. For open items use invoice-level or bill-level detail, not the customer aging summary: retain one document ID, counterparty (a suitable authorized reference may be used), document date, due date, and genuine remaining open balance at the chosen report date.',
   'Remove report titles, blank group rows and totals from a working copy. Retain true source currency, and use Prepare accounting open-item export to select the actual fields and date format. Declare one currency only if all rows genuinely share it. Use the same as-of date as the source report.',
   'Only nonnegative open balances with up to two decimals are supported. Reconcile credits, prepayments or other negative adjustments independently; do not flip their signs or silently omit them to force a balance. Do not turn original invoice totals into outstanding amounts.',
   'For the Trial Balance template use only month-end INR closing balances: one account per month, explicit debit or credit and verified zero on the other side; supply account group and DR/CR/UNKNOWN normal side. Do not substitute period movements for closing balances or map a foreign currency to INR.',
  ],
  caution:'QuickBooks export layouts differ by report, locale and customization. Generic manual field mapping only; no native QuickBooks parser, account enrollment or live API access. Verify report totals and completeness independently.',
  templates:['open_receivable','open_payable','trial_balance']
 }
];
