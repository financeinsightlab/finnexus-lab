import {describe,expect,it} from 'vitest'
import {experimentLift,EXPERIMENT_COLUMNS} from './business-experiment-lift'
import {calculateConnected} from './business-data-workbench'
import {snapshotInput} from './business-report-history'
const header=EXPERIMENT_COLUMNS.join(',')
const pair=(id:string,random:string,c:number,t:number,n=1000)=>[id+',control,2026-12-01,2026-12-14,customer,'+random+','+n+','+c,id+',treatment,2026-12-01,2026-12-14,customer,'+random+','+n+','+t].join('\n')
const data=header+'\n'+pair('A','yes',100,150)+'\n'+pair('B','no',100,150)+'\n'+pair('C','yes',0,5)
describe('prepared experiment conversion comparison',()=>{
 it('calculates rates, absolute and relative lift with approximate intervals only for adequately populated declared randomized pairs',()=>{
  const r=experimentLift(data,'2026-12-01','2026-12-29');expect(r).toMatchObject({randomized:2,intervals:1,withheld:0})
  const [a,b,c]=r.results;expect(a.controlPct).toBe(10);expect(a.treatmentPct).toBe(15);expect(a.deltaPp).toBeCloseTo(5);expect(a.relativePct).toBeCloseTo(50);expect(a.scaledDifference).toBeCloseTo(50);expect(a.interval![0]).toBeGreaterThan(0)
  expect(b.interval).toBeNull();expect(b.scaledDifference).toBeNull();expect(c.interval).toBeNull();expect(c.relativePct).toBeNull()
 })
 it('rejects inconsistent, missing or duplicate arms and withholds incomplete report windows',()=>{
  expect(()=>experimentLift(header+'\n'+pair('A','yes',100,150).split('\n')[0],'2026-12-01','2026-12-29')).toThrow('one control')
  expect(()=>experimentLift(header+'\n'+pair('A','yes',100,1100),'2026-12-01','2026-12-29')).toThrow('cannot exceed')
  expect(()=>experimentLift(header+'\n'+pair('A','yes',100,150).replace('treatment,2026-12-01','treatment,2026-12-02'),'2026-12-01','2026-12-29')).toThrow('identical dates')
  expect(()=>experimentLift(data+'\n'+pair('A','yes',100,150),'2026-12-01','2026-12-29')).toThrow('Duplicate')
  expect(experimentLift(data,'2026-12-02','2026-12-29')).toMatchObject({results:[],withheld:3})
 })
 it('exposes an actual calculated workbench report and permits its aggregate summary',()=>{
  const r=calculateConnected({experiment_arms:data},'2026-12-01','2026-12-29');expect(r.errors).toEqual([])
  const report=r.reports.find(x=>x.id==='experiment-lift-review')!;expect(report.rows[0]).toContain(5)
  expect(snapshotInput.safeParse({label:'Experiment review',periodStart:'2026-12-01',snapshotDate:'2026-12-29',reports:[{id:report.id,title:report.title,metrics:report.metrics}]}).success).toBe(true)
 })
})
