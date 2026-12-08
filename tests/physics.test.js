import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShip, defaultDesign, newFlight, deltaV, fire, maneuver, TRANSFER_BURN, TRANSFER_ANGLE,
  relative, advance, lunarBurn, beginLanding, landStep, trace, norm, apsides, MOON, HOME,
} from '../src/physics.js';

function fly(ship) {
  const state = newFlight(ship);
  assert.ok(fire(state,ship,...maneuver(state,TRANSFER_BURN,TRANSFER_ANGLE)));
  let inbound;
  let exit;
  let closest = Infinity;
  for (let i = 0; i < 8250; i++) {
    advance(state,4);
    const { r } = relative(state,MOON);
    closest = Math.min(closest,r);
    assert.ok(r > MOON.radius && norm(state.x,state.y) > HOME.radius);
    if (r <= MOON.encounter) inbound ??= norm(state.vx,state.vy);
    if (inbound && r > MOON.encounter) {
      exit = norm(state.vx,state.vy);
      break;
    }
  }
  assert.ok(closest < MOON.encounter);
  assert.ok(exit-inbound > .9 && exit-inbound < 1.25,'Flyby should gain speed in the Astra frame');
  assert.ok(fire(state,ship,...lunarBurn(state,'capture')));
  const { peri, apo } = apsides(state,MOON);
  assert.ok(Math.abs(peri-apo) < .1 && apo > 0,'Capture makes a bounded osculating orbit');
  assert.ok(fire(state,ship,...lunarBurn(state,'deorbit')));
  for (let i = 0; i < 9500; i++) {
    advance(state,2);
    if (relative(state,MOON).r <= MOON.radius+30) return beginLanding(state);
  }
  assert.fail('Arrival did not enter the powered descent window');
}

test('stage propellant follows the rocket equation and failed burns are atomic', () => {
  const ship = buildShip(defaultDesign);
  const flight = newFlight(ship);
  const initial = { ...flight };
  assert.equal(fire(flight,ship,0,deltaV(ship)+.2),false);
  assert.deepEqual(flight,initial);
  assert.ok(fire(flight,ship,0,1));
  assert.ok(Math.abs(deltaV(ship,flight.fuel)+1-deltaV(ship)) < 1e-10);
  assert.ok(buildShip({ ...defaultDesign, tank: 2 }).fuel > ship.fuel);
  assert.ok(buildShip({ ...defaultDesign, gear: 2 }).tolerance > ship.tolerance);
});

test('trajectory preview is non-destructive and responds to maneuver changes', () => {
  const ship = buildShip(defaultDesign);
  const flight = newFlight(ship);
  const before = { ...flight };
  const nominal = trace(flight,20000);
  assert.deepEqual(flight,before);
  fire(flight,ship,...maneuver(flight,TRANSFER_BURN,0));
  const planned = trace(flight,20000);
  assert.ok(planned.closest < MOON.encounter);
  assert.ok(nominal.closest > 10000);
});

test('default ship completes transfer, slingshot, capture, and powered touchdown', () => {
  const ship = buildShip(defaultDesign);
  const lander = fly(ship);
  assert.ok(lander.y > 28000 && lander.vy < 0 && Math.abs(lander.vx) > 1000);
  for (let i = 0; i < 15000 && !lander.terminal; i++) landStep(lander,ship,.1,{ auto: true });
  assert.equal(lander.terminal,'landed');
  assert.ok(lander.fuel > 100);
  assert.ok(Math.abs(lander.vy) < ship.tolerance);
});

test('vehicle thrust controls both velocity components and coasting misses the landing', () => {
  const ship = buildShip(defaultDesign);
  const entry = fly(ship);
  const powered = { ...entry };
  landStep(powered,ship,.1,{ auto: false, tilt: Math.PI/4, throttle: 1 });
  assert.ok(powered.vx > entry.vx);
  assert.ok(powered.vy > entry.vy);
  assert.ok(powered.fuel < entry.fuel);
  for (let i = 0; i < 15000 && entry.y <= 65000 && !entry.terminal; i++) {
    landStep(entry,ship,.1,{ auto: false, tilt: 0, throttle: 0 });
  }
  assert.equal(entry.terminal,null);
  assert.ok(entry.y > 65000,'Unpowered vessel exits the landing zone on its approach ellipse');
});

test('manual flight can achieve touchdown using permitted tilt and throttle controls', () => {
  const ship = buildShip(defaultDesign);
  const lander = fly(ship);
  for (let i = 0; i < 12000 && !lander.terminal; i++) {
    const thrust = ship.thrust / (ship.dry + lander.fuel);
    const verticalTarget = -Math.max(3.2,Math.min(76,lander.y / 8));
    const radialLoad = 4.26 - lander.vx ** 2 / (MOON.radius * 1000 + lander.y);
    const up = Math.max(thrust * .05, Math.min(thrust, radialLoad + (verticalTarget-lander.vy)*.65));
    const sideLimit = Math.sqrt(thrust ** 2 - up ** 2) * .89;
    const side = Math.max(-sideLimit, Math.min(sideLimit, -lander.vx * .45));
    const tilt = Math.round(Math.atan2(side,up) * 180 / Math.PI) * Math.PI / 180;
    const throttle = Math.round(100 * norm(side,up) / thrust) / 100;
    landStep(lander,ship,.1,{ auto: false, tilt, throttle });
  }
  assert.equal(lander.terminal,'landed');
});
