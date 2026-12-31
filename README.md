# Timeproof
An interactive audit of look-ahead leakage in a fictional monthly finance classifier.

## Run
From this directory, run `python3 -m http.server 8000`, then open
`http://localhost:8000/`. There is no build step, and the page makes no request to
another site and needs no credentials.
Run the model regression tests with
`node --test engine.test.mjs render.test.mjs whatif.test.mjs accessibility.test.mjs`.

## What you see
Six gold bars, one per test month, are held up by light leaking back from the
future through a wall of time. Cut the leak (button, tap, Enter or Space) and the
bars the honest model can't earn turn to lead and fall: 6/6 becomes 2/6, under the
3/6 line for "always guess Down". Two labels in the scene say which blocks are
"the model's guesses" and which are "what really happened". `show.js` draws all of it from `audit()` in
`engine.mjs`. Without WebGL it falls back to a flat version, and with reduced
motion it shows the finished state, still.

## Change the future
A model that only uses what it knew at the time can't react to how a month ends.
So the page lets you change the ending and watch:

- Tap any month to flip how it ended. With the leak open, light carries the new
  ending back and that bar flips its guess too, so the score stays perfect. With
  the leak cut, the honest model's guesses don't move. Only the scores do.
- **Shuffle the future** flips several at once.
- Slide the cutoff to any month from February to November.
- **Put it back** restores the sample data.

`whatif.mjs` only edits the made-up endings; `audit()` still does every
calculation. `whatif.test.mjs` checks the claim at every cutoff and for all 64
possible futures after June. The table and score cards follow your edits.

## Reproduce
The entire source dataset is the twelve synthetic records in `engine.mjs`. The
**honest model**, fixed before evaluation, says Up when a synthetic start-of-month
score is positive. **Always guess Down** is the baseline: it repeats the majority
label in the training months (ties resolve to Down), so at some cutoffs it becomes
"always guess Up". The **leaking model** is deliberately invalid: it copies the
held-out month's end label, which wouldn't be available at the decision time.
Evaluate all three on the same held-out months. In `engine.mjs` they're the
`timely`, `baseline` and `leaked` columns.

| Training | Testing | Honest model | Always guess Down | Leaking model |
| --- | --- | ---: | ---: | ---: |
| Jan–Jun | Jul–Dec | 2/6 | 3/6 | 6/6 |
| Jan–Aug | Sep–Dec | 1/4 | 2/4 | 4/4 |

The disagreement filter shows months where the honest model and "always guess
Down" differ. The paired tally identifies which one alone was correct on
those months; the headline card denominators stay fixed to all held-out months.

This example illustrates a failure mode, not an estimated real-world effect.
Labels and signals were hand-authored and no returns, confidence intervals,
market datasets, paid services, or investment recommendations are represented.
The leaking model is expressly a worst-case positive control, not a valid model.
Before estimating a real effect, verify feature timestamps and publication lags,
pre-register the temporal split, and rerun against an untouched time period.

Original synthetic data and implementation. `vendor/` holds the only third-party
files: a minified bundle of the parts of three.js 0.188.0 used here (MIT) and the
Archivo typeface (SIL Open Font License 1.1), each with its licence.

## AI disclosure
Terry Wang contributed the 3D site redesign and future-editing interaction,
implemented with Claude. The original synthetic dataset and audit calculations
are unchanged.
