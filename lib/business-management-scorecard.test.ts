import {describe,it,expect} from 'vitest';import {scorecardCandidates,evaluateScorecard,type ScorecardRule} from './business-management-scorecard';import type {WorkbookResult} from './business-data-workbench';
const reports:WorkbookResult[]=[{id:'cash',title:'Cash',metrics:[['Revenue','₹1,500.00'],['Overdue','₹450.00'],['Operating margin','20%']],columns:[],rows:[],note:'Supplied data'}];
const rules:ScorecardRule[]=[{reportId:'cash',metric:'Revenue',unit:'INR',direction:'min',target:1000},{reportId:'cash',metric:'Overdue',unit:'INR',direction:'max',target:300},{reportId:'cash',metric:'Operating margin',unit:'%',direction:'min',target:20}];
describe('management scorecard',()=>{
 it('evaluates direction-aware independent targets with source evidence',()=>{const r=evaluateScorecard(reports,rules);expect(r).toMatchObject({met:2,review:1,unavailable:0});expect(r.rows.map(x=>x.gap)).toEqual([500,-150,0]);});
 it('does not guess missing or incompatible unit values',()=>{expect(evaluateScorecard([{...reports[0],metrics:[['Revenue','1500']]}],rules)).toMatchObject({met:0,review:0,unavailable:3});});
 it('only offers finite numeric calculated metrics and withholds invalid thresholds',()=>{expect(scorecardCandidates([{...reports[0],metrics:[['Missing','N/A'],['Cash','₹0.00']]}])).toHaveLength(1);expect(evaluateScorecard(reports,[{...rules[0],target:Infinity}]).unavailable).toBe(1);});
});
