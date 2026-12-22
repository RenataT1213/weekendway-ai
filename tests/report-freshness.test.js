const test=require('node:test');const assert=require('node:assert/strict');
const {isFresh,shouldRefresh}=require('../scripts/check-report');
const now=new Date('2026-12-22T10:00:00Z');
const good={status:'ok',generatedAt:'2026-12-21T23:10:00Z',deals:[]};
test('Warsaw local day, not UTC date, determines freshness',()=>{
  assert.equal(isFresh(good,now),true);
  assert.equal(isFresh({...good,generatedAt:'2026-12-21T22:59:00Z'},now),false);
  assert.equal(isFresh({...good,status:'error'},now),false);
  assert.equal(isFresh({...good,status:'partial'},now),false);
  assert.equal(isFresh({...good,status:'partial',deals:[{}]},now),true);
});
test('scheduled fallback skips fresh report while manual run always refreshes',async()=>{
  const fresh=async()=>({ok:true,json:async()=>good});
  assert.equal(await shouldRefresh('schedule','Test/Example',fresh,now),false);
  assert.equal(await shouldRefresh('workflow_dispatch','Test/Example',()=>{throw Error('must not fetch')},now),true);
  assert.equal(await shouldRefresh('schedule','Test/Example',async()=>({ok:false}),now),true);
});

test('scheduled attempts before 08:17 Warsaw skip; summer and winter start on time',async()=>{
  const noReport=async()=>({ok:false});
  assert.equal(await shouldRefresh('schedule','Test/Example',()=>{throw Error('must not fetch')},new Date('2026-12-22T06:17:00Z')),false);
  assert.equal(await shouldRefresh('schedule','Test/Example',noReport,new Date('2026-12-22T07:17:00Z')),true);
  assert.equal(await shouldRefresh('schedule','Test/Example',noReport,new Date('2027-07-22T06:17:00Z')),true);
});
