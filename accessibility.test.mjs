import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];

test('the month buttons have a visible, scrollable keyboard focus panel in WebGL', () => {
  const hidden = style.match(/\.stage:not\(\.is-flat\) #months\{([^}]+)\}/)[1];
  const focusRule = style.match(/\.stage:not\(\.is-flat\) #months:focus-within\{([^}]+)\}/);
  assert.ok(focusRule, 'keyboard focus must reveal the month controls');
  const focused = focusRule[1];
  assert.match(hidden, /clip-path:inset\(50%\)/);
  for (const declaration of ['display:grid','width:auto','height:auto','overflow:auto','clip-path:none','padding:.6rem']) {
    assert.ok(focused.includes(declaration), 'focus panel preserves '+declaration);
  }
  assert.match(focused, /max-height:calc\(100% - 8rem\)/);
  assert.match(style, /\.is-flat #months,\.stage:not\(\.is-flat\) #months:focus-within\{[^}]*left:1\.25rem;right:1\.25rem;grid-template-columns:repeat\(auto-fit,minmax\(5rem,1fr\)\)/);
  assert.match(style, /#months:focus-within\{max-height:calc\(100% - 16rem\)\}/);
});

test('all twelve cutoff positions fit the narrow viewport without horizontal clipping', () => {
  const strip = html.match(/<div class="strip">([\s\S]*?)<\/div>/)[1];
  assert.equal((strip.match(/<button\b/g)||[]).length, 10);
  assert.equal((strip.match(/<i>/g)||[]).length, 2);
  const fit = style.match(/\.strip>\*\{height:2\.4rem;width:min\(([\d.]+)rem,calc\(\(100vw - ([\d.]+)rem\) \/ (\d+)\)\)\}/);
  assert.ok(fit,'mobile cutoff rule must account for all twelve positions');
  const [, cap, margin, count] = fit.map(Number);
  for (const viewport of [320, 360, 390, 480]) {
    const each = Math.min(cap * 16, (viewport - margin * 16) / count);
    assert.ok(each >= 24, 'target width >= 24px at '+viewport);
    assert.ok(each * count <= viewport - margin * 16 + 1e-6, 'strip fits '+viewport);
  }
});
