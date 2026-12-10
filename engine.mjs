export const SAMPLE = Object.freeze([
 ['Jan',3,1],['Feb',0,0],['Mar',2,0],['Apr',1,1],['May',4,1],['Jun',1,0],
 ['Jul',1,1],['Aug',2,0],['Sep',-2,1],['Oct',-3,0],['Nov',0,1],['Dec',1,0],
].map(([month, signal, outcome], i)=>Object.freeze({month, i, signal, outcome})));
const signed = val => Number(val > 0);
export function audit(rows, trainThrough=5) {
 if (!Number.isInteger(trainThrough) || trainThrough < 1 || trainThrough >= rows.length-1) throw new RangeError('Provide at least two training months and one test month.');
 if (rows.some((r,i)=>r.i!==i || !Number.isFinite(r.signal) || ![0,1].includes(r.outcome))) throw new TypeError('Expected ordered monthly scores and binary outcomes.');
 const train=rows.slice(0,trainThrough+1);
 const vote=Number(train.reduce((s,r)=>s+r.outcome,0)*2 > train.length);
 const pairs=rows.slice(trainThrough+1).map(r=>({...r, baseline:vote, timely:signed(r.signal), leaked:r.outcome}));
 const count=key=>pairs.filter(r=>r[key]===r.outcome).length;
 const tally=Object.fromEntries(['baseline','timely','leaked'].map(key=>[key,count(key)]));
 return {train, pairs, tally, n:pairs.length, vote};
}
