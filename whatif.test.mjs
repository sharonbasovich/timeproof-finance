import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SAMPLE,audit} from './engine.mjs';
import {flip,edited,moved} from './whatif.mjs';
test('changing any ending moves the leaking rule and never the timely rule or baseline, at every cutoff',()=>{
 for(let end=1;end<=10;end++) for(let i=end+1;i<12;i++){
  const before=audit(SAMPLE,end),after=audit(flip(SAMPLE,[i]),end);
  assert.deepEqual(moved(before,after,'leaked'),[i]);
  assert.deepEqual(moved(before,after,'timely'),[]);
  assert.deepEqual(moved(before,after,'baseline'),[]);
  assert.equal(after.tally.leaked,after.n,'the leak always looks perfect');
 }
});
test('every possible future for June: the leak stays 6/6 and the timely answers never move',()=>{
 const base=audit(SAMPLE,5);
 for(let mask=0;mask<64;mask++){
  const months=[6,7,8,9,10,11].filter((_,k)=>mask>>k&1),rows=flip(SAMPLE,months),a=audit(rows,5);
  assert.equal(a.tally.leaked,6);
  assert.deepEqual(moved(base,a,'leaked'),months);
  assert.deepEqual(moved(base,a,'timely'),[]);
  assert.deepEqual(edited(rows,SAMPLE),months);
 }
});
test('editing never touches the sample and undoes exactly',()=>{
 const once=flip(SAMPLE,[7]);
 assert.equal(SAMPLE[7].outcome,0);assert.equal(once[7].outcome,1);
 assert.deepEqual(flip(once,[7]),[...SAMPLE]);assert.deepEqual(edited(flip(once,[7]),SAMPLE),[]);
});
test('edited endings reach the evidence table and cards through the same draw as the page',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const inline=readFileSync(new URL('./index.html',import.meta.url),'utf8').match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 const fixture=()=>{
  const el=()=>({innerHTML:'',textContent:'',checked:false,addEventListener(){}}),nodes={},heard={};
  return {nodes,heard,document:{querySelector:s=>nodes[s]??=el(),querySelectorAll:()=>[],addEventListener(k,fn){heard[k]=fn}}};
 };
 const a=fixture(),b=fixture();
 globalThis.document=a.document;try{await import('./ui.mjs?whatif');}finally{delete globalThis.document;}
 runInNewContext(inline,{document:b.document});
 const look=f=>['#score','#cases','#paired','#period'].map(s=>f.nodes[s].innerHTML+f.nodes[s].textContent);
 const original=look(b);assert.deepEqual(original,look(a));
 for(const f of [a,b])f.heard['timeproof:rows']({detail:flip(SAMPLE,[7])});
 assert.deepEqual(look(b),look(a));
 assert.match(b.nodes['#cases'].innerHTML,/Aug<\/th><td>2<\/td><td>Up<\/td><td>Up · hit<\/td><td>Down · miss<\/td><td>Up · leaked/);
 assert.match(b.nodes['#score'].innerHTML,/6 \/ 6[\s\S]*3 \/ 6[\s\S]*2 \/ 6/);
 for(const f of [a,b])f.heard['timeproof:rows']({detail:SAMPLE});
 assert.deepEqual(look(b),original);
});
