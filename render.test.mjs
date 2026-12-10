import {test} from 'node:test';
import assert from 'node:assert/strict';
const target=()=>({innerHTML:'',textContent:''});
test('render callback updates the shared holdout, cards, rows, and selected state',async()=>{
 const nodes=Object.fromEntries(['#score','#cases','#period'].map(s=>[s,target()]));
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
