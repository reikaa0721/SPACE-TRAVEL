// Orbital state uses kilometres, seconds and kilograms. Landing telemetry uses metres.
export const HOME = { name: '阿斯特拉', radius: 6371, mu: 398600 };
export const MOON = { name: '塞勒涅', radius: 1050, mu: 4700, orbit: 26500, encounter: 3850 };
export const INITIAL_RADIUS = 8220;
export const INITIAL_ANGLE = -0.62;
export const TRANSFER_BURN = 1.865;
export const TRANSFER_ANGLE = 0;
export const MOON_PHASE = 0.149;
export const HOME_SPEED = Math.sqrt(HOME.mu / INITIAL_RADIUS);
export const GRAVITY = 9.80665;
const moonRate = Math.sqrt(HOME.mu / MOON.orbit ** 3);

export const parts = {
  engine: [
    { name: '脉冲 MK-I', detail: '均衡 · 480 s', mass: 1800, thrust: 715, isp: 480 },
    { name: '深空离子', detail: '高效 · 550 s', mass: 1400, thrust: 535, isp: 550 },
    { name: '重力先锋', detail: '高推力 · 440 s', mass: 2450, thrust: 980, isp: 440 },
  ],
  tank: [
    { name: '标准储箱', detail: '推进剂 39 t', mass: 1750, fuel: 39000 },
    { name: '轻量储箱', detail: '推进剂 26 t', mass: 1100, fuel: 26000 },
    { name: '远航储箱', detail: '推进剂 44 t', mass: 2500, fuel: 44000 },
  ],
  gear: [
    { name: '缓冲起落架', detail: '触地上限 8 m/s', mass: 850, tolerance: 8 },
    { name: '轻量起落架', detail: '触地上限 5 m/s', mass: 380, tolerance: 5 },
    { name: '重型起落架', detail: '触地上限 13 m/s', mass: 1600, tolerance: 13 },
  ],
};

export const defaultDesign = { engine: 0, tank: 0, gear: 0 };
export const norm = (x, y) => Math.hypot(x, y);

export function buildShip(design) {
  const engine = parts.engine[design.engine];
  const tank = parts.tank[design.tank];
  const gear = parts.gear[design.gear];
  return {
    dry: 2850 + engine.mass + tank.mass + gear.mass,
    fuel: tank.fuel,
    thrust: engine.thrust * 1000,
    isp: engine.isp,
    tolerance: gear.tolerance,
  };
}

export function deltaV(ship, fuel = ship.fuel) {
  return ship.isp * GRAVITY * Math.log1p(fuel / ship.dry) / 1000;
}

export function moonAt(t) {
  const angle = MOON_PHASE + moonRate * t;
  const x = MOON.orbit * Math.cos(angle);
  const y = MOON.orbit * Math.sin(angle);
  return { x, y, vx: -moonRate * y, vy: moonRate * x };
}

export function newFlight(ship) {
  const c = Math.cos(INITIAL_ANGLE);
  const s = Math.sin(INITIAL_ANGLE);
  return { x: INITIAL_RADIUS * c, y: INITIAL_RADIUS * s, vx: -HOME_SPEED * s, vy: HOME_SPEED * c, t: 0, fuel: ship.fuel };
}

export function relative(state, body) {
  const parent = body === MOON ? moonAt(state.t) : { x: 0, y: 0, vx: 0, vy: 0 };
  const x = state.x - parent.x;
  const y = state.y - parent.y;
  const vx = state.vx - parent.vx;
  const vy = state.vy - parent.vy;
  const r = norm(x, y);
  return { ...parent, rx: x, ry: y, rvx: vx, rvy: vy, r, radial: (x * vx + y * vy) / r, tangent: (x * vy - y * vx) / r };
}

function acceleration(x, y, t) {
  const moon = moonAt(t);
  const mx = moon.x - x;
  const my = moon.y - y;
  const a = HOME.mu / Math.max(norm(x, y), HOME.radius) ** 3;
  const b = MOON.mu / Math.max(norm(mx, my), MOON.radius) ** 3;
  const indirect = MOON.mu / MOON.orbit ** 3;
  return [-a * x + b * mx - indirect * moon.x, -a * y + b * my - indirect * moon.y];
}

export function advance(state, dt) {
  const [ax, ay] = acceleration(state.x, state.y, state.t);
  state.x += (state.vx + ax * dt / 2) * dt;
  state.y += (state.vy + ay * dt / 2) * dt;
  state.t += dt;
  const [bx, by] = acceleration(state.x, state.y, state.t);
  state.vx += (ax + bx) * dt / 2;
  state.vy += (ay + by) * dt / 2;
}

export function fire(state, ship, dx, dy) {
  const dv = norm(dx, dy);
  if (dv > deltaV(ship, state.fuel) + 1e-8) return false;
  state.fuel = Math.max(0, (ship.dry + state.fuel) * Math.exp(-dv * 1000 / (ship.isp * GRAVITY)) - ship.dry);
  state.vx += dx;
  state.vy += dy;
  return true;
}

export function maneuver(state, dv, angle) {
  const heading = Math.atan2(state.vy, state.vx) + angle * Math.PI / 180;
  return [dv * Math.cos(heading), dv * Math.sin(heading)];
}

export function lunarBurn(state, type) {
  const { rx, ry, r, vx, vy, tangent } = relative(state, MOON);
  const circular = Math.sqrt(MOON.mu / r);
  const direction = Math.sign(tangent || 1);
  const aim = speed => [vx - ry * speed * direction / r - state.vx, vy + rx * speed * direction / r - state.vy];
  if (type === 'capture') return aim(circular);

  // Tune the retrograde burn against the same moving, two-body gravity as flight.
  // The osculating Kepler ellipse alone misses the surface here due to tides.
  let low = 0;
  let high = circular;
  for (let i = 0; i < 17; i++) {
    const mid = (low + high) / 2;
    const [dx, dy] = aim(mid);
    const trial = { ...state, vx: state.vx + dx, vy: state.vy + dy };
    let minimum = r;
    for (let t = 8; t <= 18000; t += 8) {
      advance(trial, 8);
      const d = relative(trial, MOON);
      minimum = Math.min(minimum, d.r);
      if (minimum < MOON.radius || (t > 320 && d.radial > 0)) break;
    }
    if (minimum > MOON.radius + 7) high = mid;
    else low = mid;
  }
  return aim((low + high) / 2);
}

export function apsides(state, body) {
  const { r, rvx, rvy, tangent } = relative(state, body);
  const energy = (rvx ** 2 + rvy ** 2) / 2 - body.mu / r;
  const h = r * tangent;
  const e = Math.sqrt(Math.max(0, 1 + 2 * energy * h ** 2 / body.mu ** 2));
  const p = h ** 2 / body.mu;
  return { peri: p / (1 + e) - body.radius, apo: e < 1 ? p / (1 - e) - body.radius : Infinity };
}

export function trace(state, seconds, dt = 24) {
  const ghost = { ...state };
  const points = [[ghost.x, ghost.y]];
  let closest = relative(ghost, MOON).r;
  for (let t = 0; t < seconds; t += dt) {
    advance(ghost, dt);
    points.push([ghost.x, ghost.y]);
    const distance = relative(ghost, MOON).r;
    closest = Math.min(closest, distance);
    if (norm(ghost.x, ghost.y) < HOME.radius || distance < MOON.radius) break;
  }
  return { points, closest };
}

export function beginLanding(state) {
  const rel = relative(state, MOON);
  return { x: 0, y: (rel.r - MOON.radius) * 1000, vx: rel.tangent * 1000, vy: rel.radial * 1000, t: 0, fuel: state.fuel, tilt: 0, throttle: 0, terminal: null };
}

export function landStep(lander, ship, dt, controls) {
  const { y, vx, vy, fuel } = lander;
  const radius = MOON.radius * 1000 + Math.max(0, y);
  const radialLoad = MOON.mu * 1e9 / radius ** 2 - vx ** 2 / radius;
  const tangentialLoad = vx * vy / radius;
  const thrust = ship.thrust / (ship.dry + fuel);
  let { tilt, throttle } = controls;
  if (controls.auto) {
    const targetVy = Math.abs(vx) > 75 ? -Math.min(62, 3 + y / 950) : -Math.max(2, Math.min(75, y / 8));
    const ay = Math.max(0, Math.min(thrust, radialLoad + (targetVy - vy) * 0.65));
    const lateralLimit = Math.sqrt(Math.max(0, thrust ** 2 - ay ** 2)) * 0.92;
    const ax = Math.max(-lateralLimit, Math.min(lateralLimit, tangentialLoad - vx * 0.6));
    tilt = Math.atan2(ax, ay);
    throttle = Math.min(1, norm(ax, ay) / thrust);
  }
  const burnRate = throttle * ship.thrust / (ship.isp * GRAVITY);
  const burned = Math.min(fuel, burnRate * dt);
  const acceleration = burnRate > 0 ? thrust * throttle * burned / (burnRate * dt) : 0;
  const ax = Math.sin(tilt) * acceleration - tangentialLoad;
  const ay = Math.cos(tilt) * acceleration - radialLoad;
  lander.x += (vx + ax * dt / 2) * MOON.radius * 1000 / radius * dt;
  lander.y += (vy + ay * dt / 2) * dt;
  lander.vx += ax * dt;
  lander.vy += ay * dt;
  lander.fuel -= burned;
  lander.t += dt;
  lander.throttle = burned > 0 ? throttle : 0;
  lander.tilt = tilt;
  if (lander.y <= 0) {
    lander.y = 0;
    lander.terminal = Math.abs(lander.vy) <= ship.tolerance && Math.abs(lander.vx) <= ship.tolerance &&
      Math.abs(tilt) < Math.PI / 10 ? 'landed' : 'crashed';
  }
}
