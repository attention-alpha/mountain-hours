// Keep only live visitors. No cached population and no simulated guests.
function summitLobby(notify, enabled = false) {
  const peers = new Map();
  let socket,
    retry = 0,
    tries = 0,
    last = '',
    sent = 0,
    connected = false;
  // Self-hosted builds opt in explicitly. Only ever use the hosting origin.
  const available = enabled && location.protocol === 'https:' && typeof FUJI_DATA === 'undefined';
  function disconnect() {
    if (socket) socket.close(1000);
    socket = null;
    peers.clear();
    connected = false;
    last = '';
    tries = retry = 0;
  }
  function connect() {
    const ws = (socket = new WebSocket('wss://' + location.host + '/summit/fuji'));
    ws.onmessage = (e) => {
      if (socket !== ws) return;
      const data = JSON.parse(e.data);
      if (data.self) {
        connected = true;
        tries = 0;
        for (const p of data.peers) peers.set(p.id, p);
      } else if (data.left) peers.delete(data.left);
      else if (data.id) {
        const prior = peers.get(data.id);
        const stamp = performance.now();
        if (prior && Math.hypot(prior.x - data.x, prior.z - data.z) > 0.08)
          prior.heading = Math.atan2(data.x - prior.x, prior.z - data.z);
        peers.set(data.id, {
          ...prior,
          ...data,
          action: data.action || prior?.action,
          until: data.action ? stamp + 2200 : prior?.until,
        });
        if (data.action === 'wave') notify(tr('山友向你挥手'), 2);
      }
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      connected = false;
      peers.clear();
      socket = null;
      last = '';
      retry = performance.now() + Math.min(60000, 2200 * 2 ** Math.min(tries++, 5));
    };
  }
  function tick(on, p, dt, valid) {
    if (!on) {
      if (socket || retry) disconnect();
      return [];
    }
    const now = performance.now();
    if (available && !socket && now >= retry) connect();
    const label = connected ? peers.size + 1 + tr('人在线') : tr(socket ? '正在连接' : '离线观景');
    if ($('population').textContent !== label) $('population').textContent = label;
    if (connected && socket.readyState === 1 && now - sent >= 280) {
      const sample = { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, sit: p.sit, action: p.action };
      const body = JSON.stringify(sample);
      if (body !== last) {
        socket.send(body);
        sent = now;
        last = body;
      }
      p.action = '';
    } else if (!connected) p.action = '';
    const guests = [];
    const occupied = [p];
    const isOpen = (x, z) => occupied.every((q) => Math.hypot(x - q.x, z - q.z) >= 0.78);
    let arrivals = 0;
    for (const v of peers.values()) {
      // Visitors sharing the exact arrival point would occupy the camera.
      // Fan out just those overlapping figures until someone starts walking.
      const overlap = !isOpen(v.x, v.z);
      let { x, z } = v,
        heading = v.heading;
      if (overlap) {
        const slot = arrivals++;
        const front = v.x < -30 ? -2.43 : v.x < -18 ? -2.36 : v.z > 20 ? -1.57 : 1.04;
        const angle = front + (slot % 2 ? -0.46 : 0.45);
        for (let j = 0; j < 20; j++) {
          const a = angle + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.32;
          const radius = (v.x < -18 ? 3.26 : 4.25) + Math.floor(slot / 3) * 0.91;
          const X = x + Math.sin(a) * radius,
            Z = z - Math.cos(a) * radius;
          if (isOpen(X, Z) && valid(X, Z)) {
            x = X;
            z = Z;
            heading = a + Math.PI;
            break;
          }
        }
      }
      if (!isOpen(x, z)) continue;
      occupied.push({ x, z });
      if (Math.hypot((v.fx ?? x) - x, (v.fz ?? z) - z) > 6) {
        v.fx = x;
        v.fz = z;
      }
      const speed = Math.min(1, Math.hypot((v.fx ?? x) - x, (v.fz ?? z) - z) * 3);
      v.speed = damp(v.speed ?? 0, speed, 8, dt);
      v.stride = (v.stride ?? 0) + v.speed * dt * 6.2;
      v.rest = damp(v.rest ?? Number(v.sit), Number(v.sit), 6, dt);
      v.fx = damp(v.fx ?? x, x, 6, dt);
      v.fz = damp(v.fz ?? z, z, 6, dt);
      if (Math.hypot(v.fx - p.x, v.fz - p.z) < 0.78) continue;
      guests.push({
        x: v.fx,
        z: v.fz,
        id: v.id,
        heading,
        rest: v.rest,
        stride: v.stride,
        speed: v.speed,
        action: v.until > now ? v.action : '',
      });
    }
    return guests;
  }
  addEventListener('pagehide', disconnect);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) disconnect();
  });
  return { tick, disconnect };
}
