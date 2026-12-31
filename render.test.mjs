import {test} from 'node:test';
import assert from 'node:assert/strict';
const target=()=>({innerHTML:'',textContent:'',checked:false,listeners:{},addEventListener(k,fn){this.listeners[k]=fn}});
test('render callback updates the shared holdout, cards, rows, and selected state',async()=>{
 const nodes=Object.fromEntries(['#score','#cases','#period','#only-disagree','#paired'].map(s=>[s,target()]));
 const buttons=[5,7].map(end=>({dataset:{end:String(end)},attrs:{},listeners:{},
  setAttribute(k,v){this.attrs[k]=v},
  addEventListener(k,fn){this.listeners[k]=fn}
 }));
 globalThis.document={querySelector:s=>nodes[s],querySelectorAll:s=>s==='button[data-end]'?buttons:[]};
 try{
  await import('./ui.mjs');
  assert.match(nodes['#score'].innerHTML,/6 \/ 6/);
  assert.match(nodes['#score'].innerHTML,/2 \/ 6/);
  assert.match(nodes['#score'].innerHTML,/3 \/ 6/);
  assert.equal((nodes['#cases'].innerHTML.match(/<tr>/g)||[]).length,6);
  assert.match(nodes['#period'].textContent,/testing Jul–Dec/);
  assert.equal(buttons[0].attrs['aria-pressed'],'true');
  buttons[1].listeners.click();
  assert.match(nodes['#score'].innerHTML,/4 \/ 4/);
  assert.match(nodes['#score'].innerHTML,/1 \/ 4/);
  assert.match(nodes['#score'].innerHTML,/2 \/ 4/);
  assert.equal((nodes['#cases'].innerHTML.match(/<tr>/g)||[]).length,4);
  assert.match(nodes['#period'].textContent,/testing Sep–Dec/);
  assert.equal(buttons[1].attrs['aria-pressed'],'true');
  assert.equal(buttons[0].attrs['aria-pressed'],'false');
  buttons[0].listeners.click();
  assert.equal((nodes['#cases'].innerHTML.match(/<tr>/g)||[]).length,6);
 }finally{delete globalThis.document;}
});

test('deployed inline script stays in parity with the tested render module',async()=>{
 // Exercise synthetic buttons for every legal split, not only the two exposed in the UI.
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const scripts=[...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1,'expected exactly one deployed inline module');
 const fixture=()=>{
  const nodes=Object.fromEntries(['#score','#cases','#period','#only-disagree','#paired'].map(s=>[s,target()]));
  const scroll={...target(),scrollWidth:510,clientWidth:300,scrollLeft:0,listeners:{},
   addEventListener(k,fn){this.listeners[k]=fn}};
  nodes['.scroll']=scroll;
  const buttons=Array.from({length:10},(_,i)=>({dataset:{end:String(i+1)},attrs:{},listeners:{},
   setAttribute(k,v){this.attrs[k]=v},
   addEventListener(k,fn){this.listeners[k]=fn}
  }));
  const document={querySelector:s=>nodes[s],querySelectorAll:s=>s==='button[data-end]'?buttons:[]};
  const snapshot=()=>({cards:nodes['#score'].innerHTML,rows:nodes['#cases'].innerHTML,
   period:nodes['#period'].textContent,paired:nodes['#paired'].textContent,pressed:buttons.map(b=>b.attrs['aria-pressed'])});
  return {document,buttons,scroll,snapshot,filter:nodes['#only-disagree']};
 };
 const modular=fixture(),deployed=fixture();
 globalThis.document=modular.document;
 try{await import('./ui.mjs?deployed-parity');}finally{delete globalThis.document;}
 runInNewContext(scripts[0][1],{document:deployed.document},{filename:'index.html:inline'});
 assert.deepEqual(deployed.snapshot(),modular.snapshot(),'default June cutoff');
 for(let end=1;end<=10;end++){
  modular.buttons[end-1].listeners.click();
  deployed.buttons[end-1].listeners.click();
  const actual=deployed.snapshot();
  assert.deepEqual(actual,modular.snapshot(),'cutoff '+end);
  assert.equal((actual.rows.match(/<tr>/g)||[]).length,11-end);
  assert.equal(actual.pressed[end-1],'true');
  assert.equal(actual.pressed.filter(v=>v==='true').length,1);
  for(const f of [modular,deployed]){f.filter.checked=true;f.filter.listeners.change();}
  assert.deepEqual(deployed.snapshot(),modular.snapshot(),'filtered cutoff '+end);
  assert.equal(deployed.snapshot().cards,actual.cards,'filter cannot alter scores');
  for(const f of [modular,deployed]){f.filter.checked=false;f.filter.listeners.change();}
  assert.deepEqual(deployed.snapshot(),actual,'unfilter restores evidence');
 }
 // The deployed page adds keyboard scrolling; its behavior is tested directly.
 const scroll=deployed.scroll;
 const key=(name,extra={})=>{
  let prevented=0;
  scroll.listeners.keydown({target:scroll,key:name,preventDefault(){prevented++},...extra});
  return prevented;
 };
 assert.equal(key('ArrowLeft'),0,'allow native behavior at left edge');
 assert.equal(key('ArrowRight',{ctrlKey:true}),0,'preserve modified keyboard shortcuts');
 assert.equal(key('ArrowRight',{target:{}}),0,'ignore events from child elements');
 assert.equal(scroll.scrollLeft,0);
 assert.equal(key('ArrowRight'),1);
 assert.equal(scroll.scrollLeft,48);
 scroll.scrollLeft=200;
 assert.equal(key('ArrowRight'),1);
 assert.equal(scroll.scrollLeft,210,'clamp to maximum extent');
 assert.equal(key('ArrowRight'),0,'allow native behavior at right edge');
});

 test('paired disagreement is independently enumerated; filter persists across cutoffs', async()=>{
 const nodes=Object.fromEntries(['#score','#cases','#period','#only-disagree','#paired'].map(s=>[s,target()]));
 const buttons=[5,7].map(end=>({dataset:{end:String(end)},attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.listeners[k]=fn}}));
 globalThis.document={querySelector:s=>nodes[s],querySelectorAll:s=>buttons};
 try{await import('./ui.mjs?paired-test');
 const rows=()=>[...nodes['#cases'].innerHTML.matchAll(/<th scope="row">([^<]+)/g)].map(m=>m[1]);
 const filter=nodes['#only-disagree'];
 assert.deepEqual(rows(),['Jul','Aug','Sep','Oct','Nov','Dec']);
 assert.match(nodes['#paired'].textContent,/3 months: Honest model alone correct 1; Always guess Down alone correct 2/);
 const juneCards=nodes['#score'].innerHTML;filter.checked=true;filter.listeners.change();
 assert.deepEqual(rows(),['Jul','Aug','Dec']);assert.equal(nodes['#score'].innerHTML,juneCards);
 buttons[1].listeners.click();assert.deepEqual(rows(),['Dec']);
 assert.match(nodes['#paired'].textContent,/1 month: Honest model alone correct 0; Always guess Down alone correct 1/);
 assert.match(nodes['#score'].innerHTML,/1 \/ 4/);
 filter.checked=false;filter.listeners.change();assert.deepEqual(rows(),['Sep','Oct','Nov','Dec']);
 buttons[0].listeners.click();assert.deepEqual(rows(),['Jul','Aug','Sep','Oct','Nov','Dec']);
 }finally{delete globalThis.document;}
 });
