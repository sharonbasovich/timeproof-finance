import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SAMPLE,audit} from './engine.mjs';
test('initial split and independently enumerated scores',()=>{
 const a=audit(SAMPLE,5);
 assert.deepEqual(a.pairs.map(r=>r.month),['Jul','Aug','Sep','Oct','Nov','Dec']);
 assert.deepEqual(a.tally,{baseline:3,timely:2,leaked:6});
});
test('alternate split drops exactly July/August',()=>{
 const a=audit(SAMPLE,7);
 assert.deepEqual(a.pairs.map(r=>r.month),['Sep','Oct','Nov','Dec']);
 assert.deepEqual(a.tally,{baseline:2,timely:1,leaked:4});
});
test('changing held-out outcomes never changes baseline or timely predictions',()=>{
 const flip=SAMPLE.map(r=>({...r,outcome:r.i>5?1-r.outcome:r.outcome}));
 assert.deepEqual(audit(flip).pairs.map(r=>[r.baseline,r.timely]),audit(SAMPLE).pairs.map(r=>[r.baseline,r.timely]));
 assert.equal(audit(flip).tally.timely,4);
});
test('changing held-out scores does not retrain the baseline',()=>{
 const changed=SAMPLE.map(r=>({...r,signal:r.i>5?Math.abs(r.signal)+1:r.signal}));
 assert.equal(audit(changed).vote,audit(SAMPLE).vote);
 assert.notEqual(audit(changed).tally.timely,audit(SAMPLE).tally.timely);
});
test('rejects absent holdout, misordered rows and malformed scores',()=>{
 assert.throws(()=>audit(SAMPLE,11),RangeError);
 assert.throws(()=>audit([...SAMPLE].reverse()),TypeError);
 assert.throws(()=>audit([{...SAMPLE[0],signal:NaN},...SAMPLE.slice(1)]),TypeError);
});
