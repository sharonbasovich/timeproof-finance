// What if the future had gone differently? This only edits the made-up endings.
// Every answer and score still comes from audit() in engine.mjs.
export const flip = (rows, months) => rows.map(r => months.includes(r.i) ? Object.freeze({ ...r, outcome: 1 - r.outcome }) : r);
// months whose ending no longer matches the sample
export const edited = (rows, sample) => rows.filter((r, i) => r.outcome !== sample[i].outcome).map(r => r.i);
// test months where a rule gave a different answer once the endings changed (same cutoff)
export const moved = (before, after, rule) => after.pairs.filter((r, k) => r[rule] !== before.pairs[k][rule]).map(r => r.i);
