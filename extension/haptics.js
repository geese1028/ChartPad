/* Optional standard Gamepad feedback. Probing never initiates a vibration. */
(() => {
  'use strict';

  // Each part is [duration, strong, weak, optional startDelay]. Only an
  // explicit test asks for two distinct pulses (135 + 80 + 155 = 370 ms).
  const patterns = {
    tick:  [[40, .30, .51]],
    zoom:  [[45, .26, .50]],
    snap:  [[55, .34, .52]],
    mark:  [[65, .48, .54]],
    play:  [[44, .26, .48]],
    pause: [[58, .40, .25]],
    test:  [[135, .72, .50], [155, .52, .76, 80]]
  };
  const effect = 'dual-rumble';
  const testLimit = 450, testCooldown = 1200;
  const clock = () => performance.now();

  function create() {
    let motor = null, advertised = [], state = 'unknown', issued = false;
    let generation = 0, nextAt = 0, testAt = 0, cancelTest = null;
    let receipt = {kind: '', result: 'idle', completed: 0, total: 0, error: ''};

    function detail() {
      // "complete" is an API response. No sensor reports what the user felt.
      return {status: state, effects: [...advertised], effect: motor ? effect : '',
        ...receipt, cooldownMs: Math.max(0, Math.ceil(testAt - clock()))};
    }

    function stop() {
      ++generation;
      if (receipt.result === 'pending') receipt.result = 'stopped';
      cancelTest?.();
      cancelTest = null;
      if (!issued) return;
      issued = false;
      try { Promise.resolve(motor?.reset?.()).catch(() => {}); }
      catch { /* An unavailable or detached gamepad can reject reset. */ }
    }

    function probe(pad) {
      let next = null, effects = [], result = 'unknown', error = '';
      try {
        if (pad && pad.connected !== false) {
          const a = pad.vibrationActuator;
          if (a && a === motor) return state;
          const list = a?.effects;
          effects = list == null ? [] : Array.from(list);
          result = 'unsupported';
          if (typeof a?.playEffect !== 'function') error = 'no-actuator';
          else if (list != null && !effects.includes(effect)) error = 'no-dual-rumble';
          else { next = a; result = 'available'; }
        }
      } catch (e) { result = 'blocked'; error = e?.name || 'unavailable'; }
      if (motor) stop();
      motor = next;
      advertised = effects;
      state = result;
      receipt = {kind: '', completed: 0, total: 0, error, result: error ? result : 'idle'};
      return state;
    }

    function failure(error) {
      const unsupported = error === 'NotSupportedError' || error === 'not-supported';
      state = unsupported ? 'unsupported' : 'blocked';
      receipt.result = state;
      receipt.error = error;
      return false;
    }

    async function pulse(pad, kind, power = 1) {
      const status = probe(pad);
      const testing = kind === 'test';
      if (!motor || status === 'unsupported' || (status === 'blocked' && !testing) ||
          typeof kind !== 'string' || !Object.hasOwn(patterns, kind) ||
          !Number.isFinite(power) || power <= 0) return false;

      const now = clock();
      // Never queue input. A manual test can supersede a tiny navigation pulse.
      if (now < (testing ? testAt : nextAt) || cancelTest) return false;
      const parts = patterns[kind], level = Math.min(1, power);
      nextAt = now + (testing ? testLimit : Math.max(100, 4 * parts[0][0]));
      if (testing) testAt = now + testCooldown;
      const token = ++generation;
      receipt = {kind, result: 'pending', completed: 0, total: parts.length, error: ''};
      let timer, cancelled;
      if (testing) {
        cancelled = new Promise(resolve => { cancelTest = () => resolve('stopped'); });
        timer = setTimeout(expire, testLimit);
      }
      function expire() {
        if (token !== generation) return;
        state = 'blocked';
        receipt.result = 'timeout';
        stop();
      }
      try {
        for (const [duration, strong, weak, startDelay = 0] of parts) {
          if (pad.connected === false || globalThis.document?.hidden) {
            stop();
            return false;
          }
          // If the first receipt arrived late, never enqueue a late second pulse.
          if (testing && clock() - now + startDelay + duration > testLimit) {
            expire();
            return false;
          }
          issued = true;
          const request = motor.playEffect(effect, {
            duration, startDelay, strongMagnitude: strong * level, weakMagnitude: weak * level
          });
          const result = await (testing ? Promise.race([request, cancelled]) : request);
          if (token !== generation) return false;
          if (result === 'preempted') {
            receipt.result = 'preempted';
            return false;
          }
          if (result !== 'complete') return failure(result || 'unexpected-result');
          ++receipt.completed;
        }
        state = 'working';
        receipt.result = 'complete';
        return true;
      } catch (error) {
        if (token === generation) failure(error?.name || 'rejected');
        return false;
      } finally {
        if (testing) {
          clearTimeout(timer);
          if (token === generation) cancelTest = null;
        }
      }
    }

    return {probe, pulse, stop, status: () => state, detail};
  }

  globalThis.ChartPadHaptics = Object.freeze({create});
})();
