/* This extension page owns the optional device. No raw reports cross a port. */
(() => {
  'use strict';
  const touch = globalThis.ChartPadTouch.create();
  const el = id => document.getElementById(id);
  const connect = el('connect'), disconnect = el('disconnect'), status = el('status');
  const canvas = el('pad'), ctx = canvas.getContext('2d');
  const peers = new Map(); // True when this chart has a contact to release.
  const trail = [];
  let active = false, pending = false, down = false, generation = 0, lastSample = -Infinity, frame = 0;

  function chartSender(sender) {
    if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab) return false;
    try {
      const u = new URL(sender.url);
      return u.protocol === 'https:' && /(^|\.)tradingview\.com$/.test(u.hostname) &&
        u.pathname.startsWith('/chart/') && (!sender.origin || sender.origin === u.origin);
    } catch { return false; }
  }
  function summary() {
    el('charts').textContent = peers.size ? '已接入 ' + peers.size + ' 个图表' : '等待图表连接';
  }
  chrome.runtime.onConnect.addListener(port => {
    if (port.name !== 'chartpad-touch-v1' || !chartSender(port.sender)) {
      port.disconnect();
      return;
    }
    peers.set(port, false);
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      peers.delete(port);
      summary();
    });
    summary();
  });
  function send(points) {
    for (const [port, down] of peers) {
      if (!points.length && !down) continue;
      try {
        port.postMessage({points});
        peers.set(port, !!points.length);
      } catch {
        peers.delete(port);
        summary();
      }
    }
  }

  // Deliver directly on device input. A background tab can stop animating entirely.
  touch.subscribe(raw => {
    if (!active || !Array.isArray(raw)) return;
    const time = performance.now();
    const points = [];
    for (const p of raw.slice(0, 2)) {
      if (!Number.isInteger(p?.id) || p.id < 0 || p.id > 127 ||
          !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
          p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 || points.some(q => q.id === p.id)) {
        points.length = 0;
        break;
      }
      points.push({id: p.id, x: p.x, y: p.y});
    }
    // The all-up edge bypasses the movement throttle and is emitted only once.
    if (points.length) {
      if (time - lastSample < 1000 / 60) return;
      lastSample = time;
    } else if (!down) {
      return;
    }
    down = !!points.length;
    send(points);
    trail.push({time, points});
    prune(time);
  });

  function prune(now) {
    while (trail.length && (trail[0].time < now - 2000 || trail.length > 244)) trail.shift();
  }
  function display(msg) {
    if (status.textContent !== msg) status.textContent = msg;
    if (status.dataset.live !== String(active)) status.dataset.live = String(active);
    const disabled = pending || active || !touch.supported();
    if (connect.disabled !== disabled) connect.disabled = disabled;
    if (disconnect.disabled !== !active) disconnect.disabled = !active;
  }
  const colors = ['#8cead8', '#ffbd74'];
  function render(now) {
    if (!active) return;
    if (touch.connected?.() === false) return stop(touch.status());
    display(touch.status());
    const dirty = trail.length > 0;
    prune(now);
    if (dirty) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      let previous = [];
      for (const sample of trail) {
        const current = [];
        ctx.globalAlpha = Math.max(0, Math.min(1, 1 - (now - sample.time) / 2000));
        for (const p of sample.points) {
          const old = previous.find(q => q.id === p.id);
          const other = previous.find(q => q.id !== p.id && sample.points.some(n => n.id === q.id));
          const color = old?.color ?? (1 - (other?.color ?? current[0]?.color ?? 1));
          const x = 22 + p.x * (canvas.width - 44), y = 22 + p.y * (canvas.height - 44);
          ctx.strokeStyle = colors[color];
          ctx.beginPath();
          ctx.moveTo(old?.x ?? x, old?.y ?? y);
          ctx.lineTo(x, y);
          ctx.stroke();
          current.push({id: p.id, color, x, y});
        }
        previous = current;
      }
      ctx.globalAlpha = 1;
      if (trail.length && now - trail.at(-1).time > 180) previous = [];
      for (const p of previous) {
        ctx.fillStyle = colors[p.color];
        ctx.beginPath();
        ctx.arc(p.x, p.y, 17, 0, 2 * Math.PI);
        ctx.fill();
      }
      const label = previous.length + ' 个触点';
      if (el('count').textContent !== label) el('count').textContent = label;
      if (el('hint').hidden !== !!trail.length) el('hint').hidden = !!trail.length;
    }
    frame = requestAnimationFrame(render);
  }
  function stop(message) {
    generation++;
    pending = active = down = false;
    cancelAnimationFrame(frame);
    send([]);
    touch.close();
    lastSample = -Infinity;
    trail.length = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    el('count').textContent = '0 个触点';
    el('hint').textContent = '连接后，在手柄触摸板上滑动手指';
    el('hint').hidden = false;
    display(message);
  }

  connect.addEventListener('click', async event => {
    if (!event.isTrusted || active || pending || !touch.supported()) return;
    const key = ++generation;
    pending = true;
    display('请在浏览器弹窗中选择手柄');
    let ok;
    try { ok = await touch.request(); }
    catch { if (key === generation) stop('连接失败，请重新选择手柄'); return; }
    if (key !== generation) return;
    pending = false;
    if (!ok) return display(touch.status());
    active = true;
    display(touch.status());
    el('hint').textContent = '请在手柄触摸板上滑动一根或两根手指';
    frame = requestAnimationFrame(render);
  });
  disconnect.addEventListener('click', () => stop('已断开'));
  window.addEventListener('pagehide', () => {
    stop('已断开');
    for (const port of peers.keys()) port.disconnect();
    peers.clear();
    summary();
  });
  display(touch.supported() ? '未连接' : touch.status());
})();
