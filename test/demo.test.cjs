'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {pages} = require('../tools/build.cjs');

test('both offline pages build deterministically with inline scripts', () => {
  const output = pages();
  assert.deepEqual(pages(), output);
  for (const [name, count] of [['ChartPad-Test.html', 4], ['ChartPad-Demo.html', 2]]) {
    const html = output[name];
    assert.match(html, /<html lang="en">/);
    assert.doesNotMatch(html, /\p{Script=Han}/u);
    assert.match(html, /default-src 'none'/);
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=|<link\b[^>]*\brel=["']stylesheet/i);
    assert.equal(html.match(/<script>/g)?.length, count);
    assert.match(html, /globalThis\.ChartPadInput\s*=/);
  }
  assert.match(output['ChartPad-Test.html'], /globalThis\.ChartPadTouch\s*=/);
  assert.match(output['ChartPad-Test.html'], /globalThis\.ChartPadHaptics\s*=/);
});
