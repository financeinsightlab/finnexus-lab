import {describe,it,expect} from 'vitest';
import {inventoryDemandScenario} from './inventory-demand-scenario';
const example={sku:'A',channel:'Store',stock:40,cost:250,sold:150,period:30,lead:10,safety:10};
describe('inventory demand scenario',()=>{
 it('uses supplied velocity, demand stress and delivery delay to calculate quantities and cash',()=>{const x=inventoryDemandScenario([example],{demandChangePct:'20',reviewDays:'7',leadDelayDays:'2'});expect(x.rows[0]).toMatchObject({daily:6,lead:12,shortageBeforeArrival:32,reorder:82,order:84,spend:21000,stockoutRisk:true});expect(x.risk).toBe(1);expect(x.totalCost).toBe(21000);});
 it('separates slow movement from a measured inventory age or a fitted forecast',()=>{const x=inventoryDemandScenario([{...example,sold:0}],{demandChangePct:'0',reviewDays:'7',leadDelayDays:'0'});expect(x.rows[0]).toMatchObject({daily:0,cover:null,stagnant:true,order:0,stockoutRisk:false});});
 it('rejects out-of-range assumptions',()=>{expect(()=>inventoryDemandScenario([example],{demandChangePct:'301',reviewDays:'7',leadDelayDays:'0'})).toThrow();expect(()=>inventoryDemandScenario([example],{demandChangePct:'20',reviewDays:'7.5',leadDelayDays:'0'})).toThrow();expect(()=>inventoryDemandScenario([{...example,period:0}],{demandChangePct:'0',reviewDays:'7',leadDelayDays:'0'})).toThrow();});
});
