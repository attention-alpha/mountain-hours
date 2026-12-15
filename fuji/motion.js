// Integrate the route over a wider stretch at high playback rates. At a
// switchback, short opposing legs cancel without triggering a full head turn.
function trailPose(t, p, pace = 1) {
  const span = pace === 15 ? 41 : pace === 4 ? 14 : 5;
  let x = 0,
    z = 0,
    rise = 0,
    run = 0;
  for (const f of [0.53, 1, 1.5]) {
    const a = t.pos(Math.max(0, p.i - span * f * 0.78)),
      b = t.pos(Math.min(t.end, p.i + span * f * 1.18));
    x += (b.x - a.x) / f;
    z += (a.z - b.z) / f;
    rise += (b.y - a.y) / f;
    run += (b.i - a.i) / f;
  }
  let heading = Math.atan2(x, z);
  if (pace === 15) {
    const diff = trailPose(t, t.pos(Math.min(t.end, p.i + 2)), 1)[0] - heading;
    const angle = Math.atan2(Math.sin(diff), Math.cos(diff));
    heading += Math.sign(angle) * Math.max(0, Math.abs(angle) - 1.1) * .735;
  }
  return [heading, clamp(Math.atan2(rise, run) * 0.62 - 0.072, -0.275, 0.263)];
}
// Settle the gaze before the last step. The former lookout target (1.04)
// made a 150° turn immediately after auto mode released the camera.
const shrineView = [-2.145, -0.052];
function scenicPose(t, p, pace) {
  const pose = trailPose(t, p, pace);
  const remaining = t.end - p.i;
  const lead = pace === 15 ? 24 : pace === 4 ? 10 : 3.5;
  if (remaining >= lead) return pose;
  const [target, pitch] = t.sand ? [1.9, -0.16] : shrineView;
  const u = clamp(1 - remaining / lead, 0, 1);
  const weight = u * u * (3 - 2 * u);
  const diff = target - pose[0];
  return [pose[0] + weight * Math.atan2(Math.sin(diff), Math.cos(diff)), lerp(pose[1], pitch, weight)];
}
function smoothView() {
  let velocity = 0,
    vertical = 0;
  function reset() {
    velocity = vertical = 0;
  }
  function track(yaw, pitch, target, elev, dt, pace = 1) {
    const fast = pace === 15;
    const max = fast ? 0.236 : pace === 4 ? 0.411 : 0.65;
    const accel = fast ? 0.264 : pace === 4 ? 0.73 : 1.04;
    let remaining = Math.min(0.115, dt);
    while (remaining > 0) {
      const s = Math.min(remaining, 1 / 90);
      remaining -= s;
      const gap = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
      // Brake in time for the target. Do not chase fine variations in the DEM.
      // Let small changes in the trail move inside the frame at high speed.
      // Normal speed and manual recentering still converge to the exact target.
      const slack = fast ? .071 : pace === 4 ? .023 : 0;
      const error = Math.sign(gap) * Math.max(0, Math.abs(gap) - slack);
      const desired = clamp(error * (fast ? 1.14 : pace === 4 ? 2.35 : 3.4), -max, max);
      velocity += clamp(desired - velocity, -accel * s, accel * s);
      vertical += clamp(10 * (elev - pitch) - 6.6 * vertical, -0.32, 0.32) * s;
      yaw += velocity * s;
      pitch += clamp(vertical, -0.17, 0.17) * s;
    }
    return [yaw, pitch];
  }
  return { reset, track };
}
function walkingControls() {
  const keys = new Set();
  let id = null,
    forward = 0,
    side = 0;
  const pad = document.getElementById('pad'),
    dot = pad.firstElementChild;
  function stop() {
    keys.clear();
    forward = side = 0;
    id = null;
    dot.style.transform = '';
  }
  function move(e) {
    if (id !== e.pointerId) return;
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const scale = Math.max(32, Math.hypot(dx, dy));
    const trim = (n) => (Math.abs(n) < 0.19 ? 0 : n);
    forward = trim(-dy / scale);
    side = trim(dx / scale);
    dot.style.transform = 'translate(' + side * 29 + 'px,' + -forward * 29 + 'px)';
  }
  pad.onpointerdown = (e) => {
    if (id !== null) return;
    id = e.pointerId;
    pad.setPointerCapture(id);
    move(e);
  };
  pad.onpointermove = move;
  pad.onlostpointercapture = (e) => {
    if (id === e.pointerId) stop();
  };
  return {
    keys,
    stop,
    get side() {
      return clamp(side + Number(keys.has('KeyD')) - Number(keys.has('KeyA')), -1, 1);
    },
    get forward() {
      return forward;
    },
  };
}
