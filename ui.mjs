import { SAMPLE, audit } from './engine.mjs';
const score=document.querySelector('#score'), cases=document.querySelector('#cases'), period=document.querySelector('#period');
const label=n=>n===1?'Up':'Down';
const opts=[...document.querySelectorAll('button[data-end]')];
function draw(end) {
 const a=audit(SAMPLE,end);
 const card=(title,note,count,fl='')=>'<div class="card '+fl+'"><div class="badge">'+title+'</div><div class="number">'+count+' / '+a.n+'</div><div>'+note+'</div></div>';
 score.innerHTML=card('Leak · invalid','Outcome copied from the future',a.tally.leaked,'flag')+card('Timely rule','Only the start score',a.tally.timely)+card('Baseline','Always '+label(a.vote),a.tally.baseline);
 period.textContent='Training Jan–'+a.train.at(-1).month+'; testing '+a.pairs[0].month+'–'+a.pairs.at(-1).month+'. All three cards use the same test months.';
 cases.innerHTML=a.pairs.map(r=>'<tr><th scope="row">'+r.month+'</th><td>'+r.signal+'</td><td>'+label(r.outcome)+'</td><td>'+label(r.timely)+(r.timely===r.outcome?' · hit':' · miss')+'</td><td>'+label(r.leaked)+' · leaked</td></tr>').join('');
 opts.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.end)===end)));
}
opts.forEach(b=>b.addEventListener('click',()=>draw(Number(b.dataset.end))));
draw(5);
