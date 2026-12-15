'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
require('../extension/pad.js');

function fixture() {
  const decoder = ChartPadInput.create();
  const pad = {
    mapping: 'standard', connected: true, axes: [0, 0, 0, 0],
    buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))
  };
  function press(index, value = 1) {
    pad.buttons[index] = {value, pressed: value > .5};
  }
  function step(time, ...expected) {
    assert.deepEqual(decoder.step(pad, time), expected);
  }
  return {pad, decoder, press, step};
}

test('analog pan repeats and reverses immediately, D-pad steps only once', () => {
  const {pad, press, step} = fixture();
  step(0);
  pad.axes[0] = .19;
  step(1);
  pad.axes[0] = .6;
  step(10, 'right');
  step(15);
  step(110, 'right');
  pad.axes[0] = -1;
  step(111, 'left');
  step(135, 'left');
  pad.axes[0] = 0;
  step(151);
  press(14);
  step(160, 'left');
  step(1300);
  press(14, 0);
  step(1500);
  press(15);
  step(1600, 'right');
  step(1990);
});

test('pan rate increases with stick travel outside the dead zone', () => {
  const counts = [.14, .3, .6, 1].map(travel => {
    const {decoder, pad} = fixture();
    pad.axes[0] = travel;
    let count = 0;
    for (let frame = 0; frame < 60; frame++) {
      count += decoder.step(pad, frame * 1000 / 60).length;
    }
    return count;
  });
  assert.equal(counts[0], 0);
  assert.ok(counts.slice(1).every((count, i) => count > counts[i]));
});

test('analog triggers lock each other out and disconnect clears repeats', () => {
  const {pad, press, step} = fixture();
  press(6, .09);
  step(15);
  press(6, .5);
  step(75, 'out');
  step(125);
  step(375, 'out');
  press(7);
  step(875);
  press(6, 0);
  step(975, 'in');
  pad.connected = false;
  step(1450);
  pad.connected = true;
  pad.mapping = '';
  step(1550);
  pad.mapping = 'standard';
  press(7, 0);
  step(1650);
});
