'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');
const src = readFileSync(require.resolve('../extension/haptics.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture(options = {}) {
  let now = 0, resets = 0, serial = 0;
  const timers = new Map(), requests = [];
  const context = {
    document: {hidden: false}, performance: {now: () => now},
    setTimeout(fn, ms) { timers.set(++serial, {fn, at: now + ms}); return serial; },
    clearTimeout(id) { timers.delete(id); }
  };
  function advance(ms) {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.at <= now) { timers.delete(id); timer.fn(); }
    }
  }
  runInNewContext(src, context);
  const h = context.ChartPadHaptics.create();
  const motor = {
    effects: ['dual-rumble', 'trigger-rumble'],
    playEffect(effect, params) {
      requests.push({effect, ...params});
      return options.play ? options.play(requests.length, params) : Promise.resolve('complete');
    },
    reset() { ++resets; return options.reset?.(); }
  };
  const pad = {connected: true, vibrationActuator: motor};
  return {h, pad, motor, timers, requests, advance, resets: () => resets, doc: context.document};
}

test('passive capability checks, no output on invalid input, separate rejection reasons', async () => {
  const {h, pad, motor, requests} = fixture();
  assert.equal(h.status(), 'unknown');
  assert.equal(h.detail().result, 'idle');
  assert.equal(h.probe(null), 'unknown');
  assert.equal(h.probe({}), 'unsupported');
  assert.equal(h.detail().error, 'no-actuator');
  assert.equal(h.probe({get vibrationActuator() { throw new DOMException('denied', 'SecurityError'); }}), 'blocked');
  assert.equal(h.detail().error, 'SecurityError');
  for (const effects of [[], ['trigger-rumble']]) {
    motor.effects = effects;
    assert.equal(await h.pulse(pad, 'test'), false);
    assert.equal(h.status(), 'unsupported');
    assert.equal(h.detail().error, 'no-dual-rumble');
  }
  delete motor.effects;
  assert.equal(h.probe(pad), 'available');
  for (const kind of [null, '__proto__', 'constructor', 'unexpected']) {
    assert.equal(await h.pulse(pad, kind), false);
  }
  for (const power of [null, -1, 0, NaN, Infinity, '1']) {
    assert.equal(await h.pulse(pad, 'test', power), false);
  }
  assert.equal(requests.length, 0);
  assert.equal(await h.pulse(pad, 'test'), true);
});

test('ordinary feedback remains light and rate-limited, without background timers', async () => {
  const {h, pad, requests, timers, advance} = fixture();
  for (const kind of ['tick', 'zoom', 'snap', 'mark', 'play', 'pause']) {
    assert.equal(await h.pulse(pad, kind, 9), true);
    const p = requests.at(-1);
    assert.equal(p.effect, 'dual-rumble');
    assert.equal(p.startDelay, 0);
    assert.ok(p.duration >= 40 && p.duration <= 65);
    assert.ok(p.strongMagnitude <= .48 && p.weakMagnitude <= .54);
    advance(99);
    assert.equal(await h.pulse(pad, kind), false);
    advance(200);
  }
  assert.equal(timers.size, 0);
  assert.equal(requests.length, 6);
  for (let i = 0; i < 1000; ++i) { h.pulse(pad, 'tick'); advance(1); }
  assert.equal(requests.length, 13); // Seven 40ms ticks at most, spaced by 160ms.
});

test('manual test supersedes a light tap, has two distinct parts, respects cap and cooldown', async () => {
  const {h, pad, requests, advance, timers} = fixture();
  await h.pulse(pad, 'tick');
  const done = h.pulse(pad, 'test', 50);
  assert.equal(h.detail().result, 'pending');
  assert.equal(await h.pulse(pad, 'zoom'), false);
  assert.equal(await done, true);
  assert.equal(timers.size, 0);
  const d = h.detail();
  assert.equal(d.result, 'complete');
  assert.equal(d.completed, 2);
  assert.equal(d.total, 2);
  assert.equal(d.kind, 'test');
  assert.equal(d.status, 'working');
  assert.equal(d.effects.join(','), 'dual-rumble,trigger-rumble');
  d.effects.length = 0;
  assert.equal(h.detail().effects.length, 2);
  const parts = requests.slice(1);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].startDelay, 0);
  assert.ok(parts[1].startDelay >= 65);
  assert.ok(parts.reduce((sum,p) => sum + p.startDelay + p.duration, 0) <= 450);
  for (const p of parts) {
    assert.equal(p.effect, 'dual-rumble');
    assert.ok(p.duration > 100);
    assert.ok(Math.max(p.strongMagnitude, p.weakMagnitude) <= .8);
    assert.ok(Math.min(p.strongMagnitude, p.weakMagnitude) >= .50);
    assert.ok(!('leftTrigger' in p || 'rightTrigger' in p));
  }
  advance(1199);
  assert.equal(h.detail().cooldownMs, 1);
  assert.equal(await h.pulse(pad, 'test'), false);
  advance(1);
  assert.equal(await h.pulse(pad, 'test', .5), true);
  assert.equal(requests.at(-1).weakMagnitude, parts[1].weakMagnitude / 2);
});

test('preemption, failed second part, rejected API and Chrome string results are distinguishable', async () => {
  for (const [play, result, error, completed] of [
    [() => 'preempted', 'preempted', '', 0],
    [i => i === 1 ? 'complete' : 'preempted', 'preempted', '', 1],
    [async i => { if (i === 1) return 'complete'; throw new DOMException('hidden','InvalidStateError'); }, 'blocked', 'InvalidStateError', 1],
    [() => 'not-supported', 'unsupported', 'not-supported', 0],
    [() => { throw new DOMException('not supported','NotSupportedError'); }, 'unsupported', 'NotSupportedError', 0],
    [() => Promise.reject(), 'blocked', 'rejected', 0]
  ]) {
    const {h, pad, requests, timers} = fixture({play});
    assert.equal(await h.pulse(pad, 'test'), false);
    assert.equal(h.detail().result, result);
    assert.equal(h.detail().error, error);
    assert.equal(h.detail().completed, completed);
    assert.equal(requests.length, completed + 1);
    assert.equal(timers.size, 0);
  }
});

test('late first receipt or unresolved request cannot extend the test past 450ms', async () => {
  for (const ms of [220, 450]) {
    let finish;
    const {h, pad, requests, advance, resets, timers} = fixture({
      play: () => new Promise(resolve => { finish = resolve; })
    });
    const done = h.pulse(pad, 'test');
    advance(ms);
    if (ms < 450) finish('complete');
    assert.equal(await done, false);
    finish('complete');
    await settle();
    assert.equal(h.detail().result, 'timeout');
    assert.equal(h.status(), 'blocked');
    assert.equal(resets(), 1);
    assert.equal(requests.length, 1);
    assert.equal(timers.size, 0);
  }
});

test('stop, hide, disconnect or device replacement suppress a late second pulse', async () => {
  for (const action of ['stop','hide','disconnect','replace']) {
    let finish;
    const {h, pad, doc, requests, timers, resets} = fixture({
      play: () => new Promise(resolve => { finish = resolve; }),
      reset: () => Promise.reject(Error('detached'))
    });
    const done = h.pulse(pad, 'test');
    if (action === 'stop') { h.stop(); h.stop(); }
    if (action === 'replace') h.probe(fixture().pad);
    if (action === 'hide') doc.hidden = true;
    if (action === 'disconnect') pad.connected = false;
    finish('complete');
    assert.equal(await done, false);
    assert.equal(requests.length, 1);
    assert.equal(resets(), 1);
    assert.equal(timers.size, 0);
    assert.equal(h.detail().result, action === 'replace' ? 'idle' : 'stopped');
  }
});

test('manual test retries after a blocked call, second pulse cancellation settles immediately', async () => {
  const {h, pad, requests, timers, resets, advance} = fixture({
    play: i => { if (i === 1) throw Error('denied'); return i === 2 ? 'complete' : new Promise(() => {}); },
    reset: () => { throw Error('detached'); }
  });
  assert.equal(await h.pulse(pad, 'tick'), false);
  assert.equal(h.status(), 'blocked');
  advance(1000);
  assert.equal(await h.pulse(pad, 'snap'), false);
  const done = h.pulse(pad, 'test');
  await settle();
  assert.equal(requests.length, 3);
  assert.equal(h.detail().completed, 1);
  h.stop();
  assert.equal(await done, false);
  assert.equal(timers.size, 0);
  assert.equal(resets(), 1);
  assert.equal(h.detail().result, 'stopped');
});
