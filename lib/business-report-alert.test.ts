import {describe,it,expect} from 'vitest';
import {evaluateReportAlert,validatedAlertRule} from './business-report-alert';
import {money} from './business-intelligence';
describe('private scheduled KPI threshold alerts',()=>{
 it('matches real display INR and strict threshold',()=>{const r={metric:'Net sales',operator:'below',threshold:'2000'};const reports=[{metrics:[['Net sales',money(160000)]] as [string,string][]}];expect(evaluateReportAlert('orders',r,reports)).toMatchObject({status:'TRIGGERED',unit:'INR',actual:money(160000)});expect(evaluateReportAlert('orders',{...r,threshold:'1600'},reports)?.status).toBe('NOT_TRIGGERED');});
 it('does not confuse missing/mixed-currency values with zero',()=>{const r={metric:'Net sales',operator:'below',threshold:'2000'};expect(evaluateReportAlert('orders',r,[{metrics:[['Net sales','USD 1,600']]}])?.status).toBe('UNAVAILABLE');expect(evaluateReportAlert('orders',r,[])?.status).toBe('UNAVAILABLE');expect(validatedAlertRule('orders',{...r,metric:'Unlisted metric'})).toBeNull();});
 it('evaluates counts and ratios in their explicit units and rejects fractional count thresholds',()=>{expect(evaluateReportAlert('orders',{metric:'Exceptions',operator:'above',threshold:'2'},[{metrics:[['Exceptions','3']]}])?.status).toBe('TRIGGERED');expect(validatedAlertRule('orders',{metric:'Exceptions',operator:'above',threshold:'1.5'})).toBeNull();expect(evaluateReportAlert('liquidity',{metric:'Current ratio',operator:'below',threshold:'1.1'},[{metrics:[['Current ratio','1.2x']]}])?.status).toBe('NOT_TRIGGERED');});
});
