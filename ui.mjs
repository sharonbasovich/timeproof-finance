import { SAMPLE, audit } from './engine.mjs';
const score=document.querySelector('#score'), cases=document.querySelector('#cases'), period=document.querySelector('#period');
const label=n=>n===1?'Up':'Down';
const opts=[...document.querySelectorAll('button[data-end]')];
// the always-guess answer can turn from Down to Up with the cutoff, so its name follows it
const guessNames=[...document.querySelectorAll('.guess-name')];
const onlyDisagree=document.querySelector('#only-disagree'), paired=document.querySelector('#paired');
let activeEnd=5, rows=SAMPLE;
onlyDisagree.addEventListener('change',()=>draw(activeEnd));
function draw(end) {
 activeEnd=end;
 const a=audit(rows,end);
 const disagreements=a.pairs.filter(r=>r.timely!==r.baseline);
 const timelyOnly=disagreements.filter(r=>r.timely===r.outcome).length;
 const guess='Always guess '+label(a.vote);
 const shown=onlyDisagree.checked?disagreements:a.pairs;
 paired.textContent='Showing '+shown.length+' of '+a.n+' test months. Honest model and '+guess+' disagree in '+disagreements.length+' month'+(disagreements.length===1?'':'s')+': Honest model alone correct '+timelyOnly+'; '+guess+' alone correct '+(disagreements.length-timelyOnly)+'. Score cards still use every test month.';
 const card=(title,note,count,fl='')=>'<div class="card '+fl+'"><div class="badge">'+title+'</div><div class="number">'+count+' / '+a.n+'</div><div>'+note+'</div></div>';
 score.innerHTML=card('Leaking model','Invalid: outcome copied from the future',a.tally.leaked,'flag')+card('Honest model','Only the start score',a.tally.timely)+card(guess,'The baseline: same guess every month',a.tally.baseline);
 period.textContent='Training Jan–'+a.train.at(-1).month+'; testing '+a.pairs[0].month+'–'+a.pairs.at(-1).month+'. All three cards use the same test months.';
 cases.innerHTML=shown.map(r=>'<tr><th scope="row">'+r.month+'</th><td>'+r.signal+'</td><td>'+label(r.outcome)+'</td><td>'+label(r.timely)+(r.timely===r.outcome?' · hit':' · miss')+'</td><td>'+label(r.baseline)+(r.baseline===r.outcome?' · hit':' · miss')+'</td><td>'+label(r.leaked)+' · leaked</td></tr>').join('');
 guessNames.forEach(e=>{e.textContent=guess;});
 opts.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.end)===end)));
}
opts.forEach(b=>b.addEventListener('click',()=>draw(Number(b.dataset.end))));
// show.js sends the rows again whenever someone changes how a month ended
document.addEventListener?.('timeproof:rows',e=>{rows=e.detail;draw(activeEnd);});
draw(5);
