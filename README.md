# Timeproof
An interactive audit of look-ahead leakage in a fictional monthly finance classifier.

## Run
From this directory, run `python3 -m http.server 8000`, then open
`http://localhost:8000/`. The app has no external dependencies or credentials.
Run the model regression tests with `node --test engine.test.mjs render.test.mjs`.

## Reproduce
The entire source dataset is the twelve synthetic records in `engine.mjs`. The
rule fixed before evaluation is Up when a synthetic start-of-month score is
positive. The baseline uses the majority label in preceding months only (ties
resolve to Down). For contrast, the deliberately invalid rule copies the held-out
month's end label, which wouldn't be available at the decision time. Evaluate
all rules on the same held-out months.

| Training | Testing | Timely | Majority baseline | Invalid oracle |
| --- | --- | ---: | ---: | ---: |
| Jan–Jun | Jul–Dec | 2/6 | 3/6 | 6/6 |
| Jan–Aug | Sep–Dec | 1/4 | 2/4 | 4/4 |

The disagreement filter shows months where the fixed timely rule and majority
baseline differ. The paired tally identifies which one alone was correct on
those months; the headline card denominators stay fixed to all held-out months.

This example illustrates a failure mode, not an estimated real-world effect.
Labels and signals were hand-authored and no returns, confidence intervals,
market datasets, paid services, or investment recommendations are represented.
The leaking rule is expressly a worst-case positive control, not a valid model.
Before estimating a real effect, verify feature timestamps and publication lags,
pre-register the temporal split, and rerun against an untouched time period.

Original synthetic data and implementation; no third-party assets or libraries in
the runtime.
