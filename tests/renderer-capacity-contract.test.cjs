'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const capacity=require('../integration-proposals/workspace-1/decoration-capacity.js');
test('W4 proposed shared count guard rejects over-budget designs before normalization without truncating or mutating inputs',()=>{
 for(const count of [1,10,20,21,50,100,200]) {
  const design={decorations:Array.from({length:count},(_,i)=>({id:'piece-'+i}))},before=JSON.stringify(design);
  const result=capacity.inspectDesign(design);assert.equal(result.ok,count<=20);
  if(count>20)assert.throws(()=>capacity.assertDesign(design),{code:'DECORATION_CAPACITY_EXCEEDED'});
  else assert.equal(capacity.assertDesign(design).count,count);
  assert.equal(JSON.stringify(design),before);
 }
 assert.equal(capacity.policy.productionCeiling,20);assert.equal(capacity.policy.approvedIncrease,null);
 assert.ok(Object.isFrozen(capacity.policy));
});
test('W4 proposed shared count guard accepts legacy omitted decorations and rejects malformed or non-finite counts',()=>{
 assert.equal(capacity.inspectDesign({shape:'round'}).ok,true);assert.equal(capacity.inspectDesign({decorations:[]}).ok,true);
 for(const value of [null,undefined,[],1,'20',{decorations:{length:20}},{decorations:null}])assert.equal(capacity.inspectDesign(value).ok,false);
 for(const value of [NaN,Infinity,-1,1.5,'20',Number.MAX_SAFE_INTEGER+1])assert.equal(capacity.inspectCount(value).ok,false);
});
