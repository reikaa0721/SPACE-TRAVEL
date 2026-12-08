import './style.css';
import { icon } from './icons.js';
import { renderer } from './visual.js';
import {
  HOME, MOON, TRANSFER_BURN, TRANSFER_ANGLE, parts, defaultDesign, buildShip, deltaV,
  newFlight, advance, maneuver, fire, lunarBurn, relative, apsides, trace, beginLanding, landStep, norm,
} from './physics.js';

const $ = id => document.getElementById(id);
const storeKey = 'space-travel.v1';
function readSave() {
  try { return JSON.parse(localStorage.getItem(storeKey)) || {}; }
  catch { return {}; }
}
const saved = readSave();
let design = Object.fromEntries(Object.keys(parts).map(key =>
  [key, parts[key][saved.design?.[key]] ? saved.design[key] : defaultDesign[key]]));
let best = Number.isFinite(saved.best) ? saved.best : null;
let soundEnabled = saved.sound === true;
function save() {
  try { localStorage.setItem(storeKey, JSON.stringify({ design, best, sound: soundEnabled })); }
  catch { /* Flight also runs when browser storage is unavailable. */ }
}

const app = $('app');
app.innerHTML = `
<header class="masthead">
  <div class="header-inner">
    <div class="brand"><span class="brand-mark">${icon('logo', 25)}</span><span><strong>星际航行</strong><small>SPACE TRAVEL</small></span></div>
    <nav class="nav" aria-label="主菜单">
      <button class="nav-active" id="nav-flight">${icon('orbit')}<span>轨道控制</span></button>
      <button data-dialog="hangar">${icon('rocket')}<span>飞船工坊</span></button>
      <button data-dialog="log">${icon('file')}<span>任务日志</span></button>
    </nav>
    <div class="header-tools">
      <button class="icon-button" id="sound" aria-label="开启音效" title="音效">${icon('mute')}</button>
      <button class="icon-button" data-dialog="help" aria-label="飞行手册" title="飞行手册">${icon('help')}</button>
    </div>
  </div>
</header>
<main class="dashboard">
  <section class="page-heading" aria-labelledby="title">
    <div>
      <div class="eyebrow"><span></span> FLIGHT CONTROL <b>/</b> ASTRA SYSTEM</div>
      <h1 id="title">轨道控制台</h1>
      <p>规划航线，借力飞掠，登陆塞勒涅。</p>
    </div>
    <div class="clock-card">${icon('clock',17)}<span><small>任务时间</small><strong id="clock">T+ 00:00:00</strong></span></div>
  </section>
  <div class="layout">
    <section class="main-column" aria-label="航行控制">
      <div class="map panel">
        <div class="map-header"><div>${icon('orbit',17)}<strong id="map-title">轨道地图</strong><span class="header-divider"></span><span class="map-mode" id="map-mode">阿斯特拉参考系</span></div><span class="live"><i></i><span id="live-label">遥测在线</span></span></div>
        <div class="viewport">
          <canvas id="universe" aria-label="实时航迹与天体位置"></canvas>
          <div class="viewport-id"><b id="sector">ASTRA SYSTEM</b><span id="projection">轨道平面 · 惯性投影</span></div>
          <div class="map-tools" aria-label="地图视图">
            <button class="icon-button" id="zoom-in" aria-label="放大" title="放大">${icon('plus',16)}</button>
            <button class="icon-button" id="zoom-out" aria-label="缩小" title="缩小">${icon('minus',16)}</button>
            <button class="icon-button" id="focus" aria-label="切换参考视图" title="切换参考视图">${icon('focus',16)}</button>
            <button class="icon-button" id="overlay" aria-pressed="true" aria-label="显示航迹" title="显示航迹">${icon('layers',16)}</button>
          </div>
          <div class="map-key" id="map-key"><span><i></i>当前轨道</span><span><i></i>天体轨道</span><span><i></i>航天器</span></div>
          <div class="scale"><span id="map-scale">3,000 km</span><i></i></div>
        </div>
        <div class="timebar">
          <span class="time-label">${icon('clock',16)} 时间倍率</span>
          <div class="warp-buttons" id="warp" aria-label="时间倍率"></div>
          <button class="icon-button play" id="pause" title="暂停或继续" aria-label="继续">${icon('play',15)}</button>
        </div>
      </div>
      <section class="telemetry" aria-label="飞船遥测">
        <article class="panel stat"><div><span class="stat-icon">${icon('altitude',17)}</span> <span id="alt-label">轨道高度</span></div><div><strong id="alt">1,849</strong> <span class="unit" id="alt-unit">km</span></div></article>
        <article class="panel stat"><div><span class="stat-icon">${icon('gauge',17)}</span> <span id="speed-label">航行速度</span></div><div><strong id="speed">6.96</strong> <span class="unit" id="speed-unit">km/s</span></div></article>
        <article class="panel stat"><div><span class="stat-icon">${icon('fuel',17)}</span> 推进剂</div><div><strong id="fuel">100</strong> <span class="unit">%</span></div><div class="fuel-bar"><i id="fuel-fill"></i></div></article>
      </section>
    </section>
    <aside class="sidebar" aria-label="任务面板">
      <section class="panel mission">
        <div class="panel-kicker"><span class="task-icon">${icon('spark',15)}</span> 当前任务 <span class="mission-index">M–01</span></div>
        <h2>塞勒涅远征</h2>
        <p>从阿斯特拉出发，利用塞勒涅的引力完成飞掠，在其表面安全着陆。</p>
        <ol id="steps" class="steps"></ol>
      </section>
      <section class="panel action" id="action"></section>
      <section class="panel event">
        <div class="event-heading">${icon('activity',16)} <h2>飞行记录</h2><button data-dialog="log" class="text-button" aria-label="查看全部飞行记录">${icon('arrow',15)}</button></div>
        <ul id="recent" aria-live="polite"></ul>
      </section>
    </aside>
  </div>
  <footer><span><i></i> 系统就绪 <b>·</b> 游隼号飞行控制</span><button class="text-button" data-dialog="help">飞行手册 <kbd>?</kbd></button></footer>
</main>
<dialog id="dialog" aria-labelledby="dialog-title"><div class="dialog-card">
  <div class="dialog-heading"><h2 id="dialog-title"></h2><button class="icon-button" id="close-dialog" aria-label="关闭">${icon('close')}</button></div>
  <div id="dialog-content"></div>
</div></dialog>
`;

const draw = renderer($('universe'));
const orbitRates = [1, 100, 500, 2000];
const landRates = [1, 4, 12, 24];
const stageNames = ['轨道转移', '引力弹弓', '塞勒涅登陆'];
const stageDescriptions = ['从阿斯特拉低轨道出发', '测量飞掠前后的速度变化', '减速捕获并安全触地'];
let ship, state, lander, stage, stageBeforeFailure, start, checkpoints, logs, focus, zoom, overlay;
let paused, rate, timeBudget, transferStart, encounter, gain, burn, trail, path, lastPath, failure;
let draftDv = TRANSFER_BURN;
let draftAngle = TRANSFER_ANGLE;
let controls;
let audioContext;
const navFlight = $('nav-flight');

function ping(kind = 'tick') {
  if (!soundEnabled) return;
  try {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    audioContext ??= new Context();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const t = audioContext.currentTime;
    const notes = { tick: [440], burn: [195, 300, 392], bad: [225, 150], done: [392, 523, 659, 784] }[kind];
    notes.forEach((hz, index) => {
      const osc = audioContext.createOscillator();
      const volume = audioContext.createGain();
      const at = t + index * .12;
      osc.type = kind === 'burn' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, at);
      volume.gain.setValueAtTime(.001, at);
      volume.gain.exponentialRampToValueAtTime(.095, at + .04);
      volume.gain.exponentialRampToValueAtTime(.001, at + .32);
      osc.connect(volume).connect(audioContext.destination);
      osc.start(at);
      osc.stop(at + .33);
    });
  } catch { /* Audio is an optional feedback channel. */ }
}

function elapsed() { return state.t + (lander?.t || 0); }
function timeLabel(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60].map(s => String(s).padStart(2, '0')).join(':');
}
function format(value, decimals = 0) {
  return Number.isFinite(value) ? value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : '∞';
}
function log(message, kind = '') {
  logs.unshift({ message, at: elapsed(), kind });
  $('recent').innerHTML = renderLogs(logs.slice(0, 2));
}
function renderLogs(entries) {
  return entries.map(({ message, at, kind }) => '<li><i class="' + kind + '"></i><span>' + message + '</span><time>' + timeLabel(at).slice(0,5) + '</time></li>').join('');
}
function reset() {
  ship = buildShip(design);
  state = newFlight(ship);
  lander = null;
  stage = 'ready';
  start = state.t;
  stageBeforeFailure = '';
  checkpoints = {};
  transferStart = 0;
  logs = [];
  focus = 'home';
  zoom = 1;
  overlay = true;
  paused = true;
  rate = 1;
  timeBudget = 0;
  trail = [];
  path = [];
  lastPath = -Infinity;
  encounter = null;
  gain = null;
  burn = null;
  draftDv = TRANSFER_BURN;
  draftAngle = TRANSFER_ANGLE;
  controls = { auto: true, tilt: 0, throttle: 0 };
  log('游隼号已进入待命轨道', 'success');
  refresh();
}
function stageIndex() {
  const phase = stage === 'failed' ? stageBeforeFailure : stage;
  if (['ready','transfer'].includes(phase)) return 0;
  if (phase === 'flyby') return 1;
  return 2;
}
function primaryButton(id, text, glyph = 'arrow') {
  return '<button class="primary" id="' + id + '"><span>' + text + '</span>' + icon(glyph,17) + '</button>';
}
function actionView() {
  if (stage === 'ready') {
    const orbit = apsides(state, HOME);
    return '<div class="action-title">' + icon('orbit',16) + '<h2>机动规划</h2><span class="pill">待执行</span></div>' +
      '<div class="measure"><span>预定速度增量</span><strong>' + format(draftDv,3) + ' <small>km/s</small></strong></div>' +
      '<div class="measure"><span>当前近拱点</span><strong>' + format(orbit.peri) + ' <small>km</small></strong></div>' +
      primaryButton('do-burn', '执行转移点火') + '<button class="below-button" id="edit-burn">调整机动参数</button>';
  }
  if (stage === 'transfer' || stage === 'flyby') {
    return '<div class="action-title">' + icon('orbit',16) + '<h2>' + (stage === 'flyby' ? '飞掠观测' : '转移航行') + '</h2><span class="pill">进行中</span></div>' +
      '<div class="measure"><span>距塞勒涅表面</span><strong id="distance">—</strong></div>' +
      '<div class="measure"><span>' + (stage === 'flyby' ? '最低飞掠高度' : '预测最低高度') + '</span><strong id="closest">—</strong></div>' +
      '<p class="action-note">' + (stage === 'flyby' ? '飞船正在受塞勒涅引力偏转。离开遭遇区后，计算在阿斯特拉参考系下的速度变化。' : '沿紫色预测航线飞行。进入塞勒涅遭遇区时，航行系统将自动降低时间倍率。') + '</p>';
  }
  if (stage === 'capture' || stage === 'deorbit') {
    const capturing = stage === 'capture';
    return '<div class="action-title">' + icon('orbit',16) + '<h2>' + (capturing ? '制动捕获' : '离轨下降') + '</h2><span class="pill">等待点火</span></div>' +
      '<div class="measure"><span>飞掠速度增益</span><strong>' + format(gain,3) + ' <small>km/s</small></strong></div>' +
      '<div class="measure"><span>点火开销</span><strong>' + format(norm(...burn),3) + ' <small>km/s</small></strong></div>' +
      primaryButton('next-burn', capturing ? '执行捕获点火' : '执行离轨点火');
  }
  if (stage === 'approach') {
    return '<div class="action-title">' + icon('landing',16) + '<h2>下降航段</h2><span class="pill">进行中</span></div>' +
      '<div class="measure"><span>离地高度</span><strong id="distance">—</strong></div><p class="action-note">预计在距表面 30 km 时暂停，切换至着陆界面。</p>';
  }
  if (stage === 'landing') {
    return '<div class="action-title">' + icon('landing',16) + '<h2>动力着陆</h2><span class="pill">塞勒涅</span></div>' +
      '<div class="measure"><span>水平速度</span><strong id="horizontal">—</strong></div><div class="measure"><span>垂直速度</span><strong id="vertical">—</strong></div>' +
      '<div class="landing-mode"><button id="auto" aria-pressed="true">辅助</button><button id="manual" aria-pressed="false">手动</button></div>' +
      '<div id="manual-controls" hidden><label>侧倾 <output id="tilt-number">0°</output><input aria-label="飞船侧倾" id="tilt" type="range" min="-88" max="88" value="0"></label>' +
      '<label>节流 <output id="throttle-number">0%</output><input aria-label="引擎节流" id="throttle" type="range" min="0" max="100" value="0"></label></div>' +
      primaryButton('descend', '启动辅助着陆', 'play') + '<p class="action-note">安全触地要求双轴速度 ≤ ' + ship.tolerance + ' m/s，侧倾小于 18°。</p>';
  }
  if (stage === 'landed') {
    return '<div class="action-title">' + icon('check',17) + '<h2>任务完成</h2><span class="pill">安全着陆</span></div>' +
      '<div class="measure"><span>触地速度</span><strong>' + format(norm(lander.vx,lander.vy),2) + ' <small>m/s</small></strong></div>' +
      '<div class="measure"><span>剩余推进剂</span><strong>' + format(lander.fuel/1000,2) + ' <small>t</small></strong></div>' +
      primaryButton('reset', '开始下一次远征', 'rotate');
  }
  return '<div class="action-title">' + icon('activity',16) + '<h2>任务中断</h2><span class="pill danger">飞行故障</span></div><p class="action-note">' + failure + '</p>' +
    (checkpoints.landing ? primaryButton('retry-landing', '重试动力着陆', 'rotate') : '') +
    (checkpoints.departure ? primaryButton('retry-transfer', '返回转移机动', 'rotate') : '') +
    '<button class="below-button" id="reset">重新开始任务</button>';
}
function refresh() {
  const index = stageIndex();
  $('steps').innerHTML = stageNames.map((name,i) => {
    const done = i < index || stage === 'landed';
    const current = i === index && !done;
    return '<li class="' + (done ? 'done' : current ? 'current' : '') + '"' + (current ? ' aria-current="step"' : '') + '><span class="step-count">' +
      (done ? icon('check',14) : '0' + (i + 1)) + '</span><div><strong>' + name + '</strong><small>' + stageDescriptions[i] + '</small></div></li>';
  }).join('');
  $('action').innerHTML = actionView();
  $('map-title').textContent = lander ? '表面着陆视图' : '轨道地图';
  $('sector').textContent = lander ? 'SELENE SURFACE' : 'ASTRA SYSTEM';
  $('projection').textContent = lander ? '局部竖直剖面' : '轨道平面 · 惯性投影';
  $('map-key').hidden = Boolean(lander);
  $('map-key').firstElementChild.innerHTML = '<i></i>' + (stage === 'ready' ? '当前轨道' : '预测轨迹');
  updateCam();
  updateWarp();
  $('sound').innerHTML = icon(soundEnabled ? 'sound' : 'mute');
  $('sound').setAttribute('aria-label',soundEnabled ? '关闭音效' : '开启音效');
  telemetry();
}
function updateCam() {
  $('map-mode').textContent = lander ? '塞勒涅地表参考系' : { home: '阿斯特拉参考系', moon: '塞勒涅跟踪视图', system: '系统全景' }[focus];
  $('focus').disabled = Boolean(lander);
  $('zoom-in').disabled = Boolean(lander);
  $('zoom-out').disabled = Boolean(lander);
  $('overlay').disabled = Boolean(lander);
  $('overlay').setAttribute('aria-pressed', String(overlay));
}
function updateWarp() {
  const locked = ['capture','deorbit','landed','failed'].includes(stage);
  $('warp').innerHTML = (lander ? landRates : orbitRates).map(n => '<button data-rate="' + n + '" aria-pressed="' + (rate === n) + '"' + (locked ? ' disabled' : '') + '>' +
    n + '×</button>').join('');
  $('pause').innerHTML = icon(paused ? 'play' : 'pause', 15);
  $('pause').setAttribute('aria-label',paused ? '继续' : '暂停');
  $('pause').disabled = locked;
  $('live-label').textContent = stage === 'landed' ? '安全触地' : stage === 'failed' ? '任务中断' : '遥测在线';
}
function setMetric(id, value, unit, decimals = 0) {
  const elm = $(id);
  if (elm) elm.innerHTML = format(value, decimals) + ' <small>' + unit + '</small>';
}
function telemetry() {
  const trackedMoon = ['flyby','capture','deorbit','approach'].includes(stage);
  const origin = trackedMoon ? MOON : HOME;
  const rel = relative(state,origin);
  const sat = relative(state,MOON);
  const altitude = lander ? lander.y : Math.max(0,rel.r - origin.radius);
  const speed = lander ? norm(lander.vx,lander.vy) : norm(rel.rvx,rel.rvy);
  const fuel = (lander?.fuel ?? state.fuel) / ship.fuel * 100;
  $('clock').textContent = 'T+ ' + timeLabel(elapsed());
  $('alt-label').textContent = lander ? '离地高度' : trackedMoon ? '距塞勒涅表面' : '轨道高度';
  $('speed-label').textContent = trackedMoon || lander ? '对地速度' : '航行速度';
  $('alt').textContent = format(altitude);
  $('alt-unit').textContent = lander ? 'm' : 'km';
  $('speed').textContent = format(speed,lander ? 1 : 2);
  $('speed-unit').textContent = lander ? 'm/s' : 'km/s';
  $('fuel').textContent = format(fuel);
  $('fuel-fill').style.width = fuel + '%';
  setMetric('distance',sat.r - MOON.radius,'km');
  setMetric('closest',(encounter?.min ?? path.closest ?? sat.r) - MOON.radius,'km');
  if (lander) {
    setMetric('horizontal',lander.vx,'m/s',1);
    setMetric('vertical',lander.vy,'m/s',1);
  }
  if ($('descend')) {
    $('descend').firstElementChild.textContent = paused ? (controls.auto ? '启动辅助着陆' : '开始手动着陆') : '暂停着陆';
  }
}
function switchStage(next, message, kind) {
  stage = next;
  start = state.t;
  timeBudget = 0;
  lastPath = -Infinity;
  if (message) log(message,kind);
  refresh();
}
function fail(message) {
  stageBeforeFailure = stage;
  failure = message;
  paused = true;
  ping('bad');
  switchStage('failed',message,'error');
}
function departure() {
  checkpoints.departure = { ...state };
  if (!fire(state,ship,...maneuver(state,draftDv,draftAngle))) {
    fail('推进剂不足，无法完成转移点火。');
    return;
  }
  focus = 'system';
  zoom = 1;
  rate = 2000;
  paused = false;
  transferStart = state.t;
  ping('burn');
  switchStage('transfer','转移点火完成');
}
function nextBurn() {
  if (!fire(state,ship,...burn)) {
    fail('剩余 Δv 不足，无法执行计划点火。可在工坊更换构型后重试。');
    return;
  }
  ping('burn');
  if (stage === 'capture') {
    burn = lunarBurn(state,'deorbit');
    switchStage('deorbit','捕获完成，已求解离轨机动','success');
  } else {
    paused = false;
    rate = 500;
    switchStage('approach','离轨点火完成');
  }
}
function retryTransfer() {
  state = { ...checkpoints.departure };
  start = state.t;
  lander = null;
  checkpoints = {};
  encounter = null;
  gain = null;
  paused = true;
  rate = 1;
  focus = 'home';
  zoom = 1;
  trail = [];
  path = [];
  switchStage('ready','已返回转移前检查点');
}
function startLanding() {
  lander = beginLanding(state);
  checkpoints.landing = { ...lander };
  paused = true;
  rate = 24;
  switchStage('landing','进入动力着陆区');
}
function retryLanding() {
  lander = { ...checkpoints.landing };
  controls = { auto: true, tilt: 0, throttle: 0 };
  paused = true;
  rate = 24;
  switchStage('landing','已返回着陆检查点');
}
function runOrbit(step) {
  advance(state,step);
  const sat = relative(state,MOON);
  const homeDistance = norm(state.x,state.y);
  if (homeDistance <= HOME.radius || sat.r <= MOON.radius) {
    fail('航线与天体表面相交，飞船撞毁。');
  } else if (stage === 'transfer' && sat.r <= MOON.encounter && sat.radial < 0) {
    encounter = { speed: norm(state.vx,state.vy), min: sat.r };
    rate = Math.min(rate,500);
    focus = 'moon';
    switchStage('flyby','进入引力遭遇区');
  } else if (stage === 'flyby') {
    encounter.min = Math.min(encounter.min,sat.r);
    if (sat.r > MOON.encounter && sat.radial > 0) {
      gain = norm(state.vx,state.vy) - encounter.speed;
      if (gain < .05) {
        fail('飞掠未达到增速目标。可调整点火时机、角度或速度增量后重试。');
        return;
      }
      paused = true;
      zoom = .88;
      burn = lunarBurn(state,'capture');
      ping('tick');
      switchStage('capture','引力弹弓完成 · +' + format(gain,3) + ' km/s','success');
    }
  } else if (stage === 'approach' && sat.r <= MOON.radius + 30 && sat.radial < 0) {
    startLanding();
  } else if (stage === 'transfer' && (state.t-transferStart > 33000 || homeDistance > 80000)) {
    fail('飞船已错过本次遭遇窗口。建议从待命轨道使用推荐的转移参数。');
  } else if (stage === 'approach' && (sat.radial > 0 && state.t-start > 1800 || state.t-start > 19000)) {
    fail('下降航线错过了着陆入口。');
  }
}
function runLanding(step) {
  landStep(lander,ship,step,controls);
  if (lander.terminal) {
    paused = true;
    if (lander.terminal === 'landed') {
      best = Math.max(best ?? 0,lander.fuel);
      save();
      ping('done');
      switchStage('landed','游隼号已在塞勒涅安全着陆','success');
    } else {
      fail(lander.fuel <= 0 ? '推进剂耗尽，着陆器硬着陆。可更换高比冲引擎或更大的储箱。' : '触地速度或侧倾超出起落架限制。');
    }
  } else if (lander.y > 65000 || lander.t > 3600) {
    fail('着陆器偏离了接近区。');
  }
}
function setPause() {
  if ($('pause').disabled) return;
  paused = !paused;
  timeBudget = 0;
  if (!paused && stage === 'landing') ping('burn');
  updateWarp();
  telemetry();
}
function updatePath() {
  if (stage === 'ready') return;
  if (state.t - lastPath < 360 || lander) return;
  const captured = ['capture','deorbit','approach'].includes(stage);
  path = trace(state,captured ? 6300 : 24000,captured ? 12 : 25);
  lastPath = state.t;
}
let previous = performance.now();
let lastReadout = 0;
let lastTrail = -Infinity;
function frame(now) {
  const dt = Math.min(.12,(now-previous) / 1000);
  previous = now;
  if (!paused && !$('dialog').open) {
    timeBudget += dt * rate;
    while (timeBudget > 0 && !paused) {
      const step = lander ? .1 : stage === 'approach' ? 2 : 4;
      if (timeBudget < step && rate > 1) break;
      const thisStep = Math.min(step,timeBudget);
      timeBudget -= thisStep;
      if (lander) runLanding(thisStep);
      else runOrbit(thisStep);
    }
    if (state.t < lastTrail) lastTrail = -Infinity;
    if (state.t - lastTrail > 65) {
      trail.push([state.x,state.y]);
      if (trail.length > 470) trail.shift();
      lastTrail = state.t;
    }
  }
  updatePath();
  const mapScale = draw({ state, lander, stage, path: path.points, trail, zoom, focus, overlay });
  if (now-lastReadout > 100) {
    telemetry();
    $('map-scale').textContent = format(mapScale) + (lander ? ' m' : ' km');
    lastReadout = now;
  }
  requestAnimationFrame(frame);
}

const dialog = $('dialog');
let dialogMode;
let dialogDesign;
let previewBurn;
function openDialog(mode) {
  dialogMode = mode;
  const title = { hangar: '飞船工坊', log: '任务日志', help: '飞行手册', burn: '调整机动参数' };
  $('dialog-title').textContent = title[mode];
  const content = $('dialog-content');
  if (mode === 'help') {
    content.innerHTML = `<div class="manual">
      <p>游隼号已进入阿斯特拉低轨道。目标是在塞勒涅引力场中增速，并安全返回它的表面。</p>
      <ol><li><b>设计飞船。</b> 在工坊选择引擎、储箱与起落架。比冲越高，每千克推进剂提供的速度增量越大。</li>
      <li><b>转移与飞掠。</b> 待命点的推荐机动可完成增速飞掠。修改 Δv 或方向会改变交会。时间倍率可随时调整，紫色虚线显示预测航线。</li>
      <li><b>捕获与下降。</b> 完成飞掠后，依次执行捕获和离轨点火。进入 30 km 着陆区后，可启用辅助着陆或自己控制侧倾与推力。</li>
      <li><b>手动着陆。</b> 引擎沿飞船轴线产生推力。先朝水平速度的反方向侧倾，消除水平滑移，再将飞船扶正并控制下降速度。</li></ol>
      <div class="shortcuts"><span><kbd>空格</kbd> 暂停或继续</span><span><kbd>A</kbd> <kbd>D</kbd> 侧倾</span><span><kbd>W</kbd> <kbd>S</kbd> 节流</span><span><kbd>?</kbd> 飞行手册</span></div></div>`;
  } else if (mode === 'log') {
    content.innerHTML = '<p class="dialog-intro">' + (best === null ? '完成远征后将记录最佳的剩余推进剂。' : '最佳着陆燃料余量 · ' + format(best / 1000,2) + ' t') +
      '</p><ul class="full-log">' + renderLogs(logs) + '</ul>';
  } else if (mode === 'hangar') {
    dialogDesign = { ...design };
    const names = { engine: '主引擎', tank: '推进剂储箱', gear: '起落架' };
    content.innerHTML = '<p class="dialog-intro">游隼号 <b>/</b> 更换部件会组装一艘新船，并从待命轨道开始任务。</p><div class="part-grid">' +
      Object.entries(parts).map(([key,options]) => '<fieldset><legend>' + names[key] + '</legend>' +
        options.map((part,i) => '<label class="part"><input name="' + key + '" type="radio" value="' + i + '"' + (i === dialogDesign[key] ? ' checked' : '') +
          '><span><b>' + part.name + '</b><small>' + part.detail + '</small></span></label>').join('') + '</fieldset>').join('') +
      '</div><div class="design-summary" id="design-summary"></div>' + primaryButton('apply-design','应用构型并开始新任务','check');
    showDesign();
  } else {
    previewBurn = { dv: draftDv, angle: draftAngle };
    content.innerHTML = '<p class="dialog-intro">方向 0° 为顺行。预测使用当前飞船状态与天体位置。</p><div class="adjust-grid">' +
      '<label>速度增量 <output id="dv-value"></output><input id="dv" aria-label="速度增量" type="range" min="0.01" max="3.8" step="0.001" value="' + draftDv + '"></label>' +
      '<label>点火方向 <output id="angle-value"></output><input id="angle" aria-label="点火方向" type="range" min="-180" max="180" step="1" value="' + draftAngle + '"></label>' +
      '</div><div class="measure"><span>预测最低飞掠高度</span><strong id="plot-closest"></strong></div><p class="action-note" id="plot-note"></p>' +
      primaryButton('apply-burn','保存机动参数','check') + '<button class="below-button" id="recommend">恢复推荐参数</button>';
    showBurn();
  }
  if (!dialog.open) dialog.showModal();
}
function showDesign() {
  const draft = buildShip(dialogDesign);
  $('design-summary').innerHTML = '<div><small>满载质量</small><b>' + format((draft.dry + draft.fuel) / 1000,2) + ' t</b></div>' +
    '<div><small>理论 Δv</small><b>' + format(deltaV(draft),2) + ' km/s</b></div>' +
    '<div><small>满载推重比（塞勒涅）</small><b>' + format(draft.thrust / (draft.dry+draft.fuel) / (MOON.mu*1000/MOON.radius**2),2) + '</b></div>';
}
function showBurn() {
  $('dv-value').textContent = format(previewBurn.dv,3) + ' km/s';
  $('angle-value').textContent = previewBurn.angle + '°';
  const ghost = { ...state };
  const enoughFuel = fire(ghost,ship,...maneuver(ghost,previewBurn.dv,previewBurn.angle));
  const prediction = enoughFuel ? trace(ghost,33000,12) : null;
  setMetric('plot-closest',prediction ? Math.max(0,prediction.closest-MOON.radius) : NaN,'km');
  $('plot-note').textContent = !enoughFuel ? '当前推进剂不足。'
    : prediction.closest < MOON.radius ? '预测航线与塞勒涅表面相交。'
    : prediction.closest <= MOON.encounter ? '预测将进入塞勒涅引力遭遇区。飞掠效果取决于入射方向。'
    : '预测未进入塞勒涅引力遭遇区。';
}
function setLandingMode(auto) {
  controls.auto = auto;
  $('auto').setAttribute('aria-pressed',String(auto));
  $('manual').setAttribute('aria-pressed',String(!auto));
  $('manual-controls').hidden = auto;
  if (!auto) {
    controls.tilt = Math.sign(lander.vx) * -72 * Math.PI/180;
    controls.throttle = 0;
    $('tilt').value = String(Math.round(controls.tilt *180/Math.PI));
    $('throttle').value = '0';
    $('tilt-number').textContent = $('tilt').value + '°';
    $('throttle-number').textContent = '0%';
    rate = 1;
  } else {
    rate = 24;
  }
  paused = true;
  timeBudget = 0;
  updateWarp();
  telemetry();
}

app.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const { id, dataset } = button;
  if (dataset.dialog) { openDialog(dataset.dialog); return; }
  if (dataset.rate) {
    rate = Number(dataset.rate);
    timeBudget = 0;
    updateWarp();
    return;
  }
  switch (id) {
    case 'nav-flight': if (dialog.open) dialog.close(); break;
    case 'sound': soundEnabled = !soundEnabled; save(); ping(); $('sound').innerHTML = icon(soundEnabled ? 'sound' : 'mute'); $('sound').setAttribute('aria-label',soundEnabled ? '关闭音效' : '开启音效'); break;
    case 'close-dialog': dialog.close(); break;
    case 'zoom-in': zoom = Math.min(3,zoom * 1.25); break;
    case 'zoom-out': zoom = Math.max(.40,zoom / 1.25); break;
    case 'focus': focus = ({home:'system',system:'moon',moon:'home'})[focus]; zoom = 1; updateCam(); break;
    case 'overlay': overlay = !overlay; updateCam(); break;
    case 'pause': case 'descend': setPause(); break;
    case 'edit-burn': openDialog('burn'); break;
    case 'do-burn': departure(); break;
    case 'next-burn': nextBurn(); break;
    case 'auto': setLandingMode(true); break;
    case 'manual': setLandingMode(false); break;
    case 'retry-transfer': retryTransfer(); break;
    case 'retry-landing': retryLanding(); break;
    case 'reset': reset(); break;
    case 'recommend': $('dv').value = TRANSFER_BURN; $('angle').value = TRANSFER_ANGLE; previewBurn = { dv: TRANSFER_BURN, angle: TRANSFER_ANGLE }; showBurn(); break;
    case 'apply-burn': draftDv = previewBurn.dv; draftAngle = previewBurn.angle; dialog.close(); refresh(); break;
    case 'apply-design': design = { ...dialogDesign }; save(); dialog.close(); reset(); break;
  }
});
app.addEventListener('input', event => {
  const input = event.target;
  if (dialog.open && dialogMode === 'hangar' && input.name in parts) {
    dialogDesign[input.name] = Number(input.value);
    showDesign();
  }
  if (dialog.open && dialogMode === 'burn' && ['dv','angle'].includes(input.id)) {
    previewBurn[input.id] = Number(input.value);
    showBurn();
  }
  if (input.id === 'tilt') {
    controls.tilt = Number(input.value) * Math.PI/180;
    $('tilt-number').textContent = input.value + '°';
  }
  if (input.id === 'throttle') {
    controls.throttle = Number(input.value)/100;
    $('throttle-number').textContent = input.value + '%';
  }
});
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
window.addEventListener('keydown', event => {
  if (event.key === '?' && !dialog.open) { openDialog('help'); return; }
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space' && !['BUTTON','INPUT'].includes(event.target.tagName) && !event.repeat) {
    event.preventDefault();
    setPause();
  }
  if (stage !== 'landing' || controls.auto) return;
  const adjustment = { KeyA: ['tilt',-4], KeyD: ['tilt',4], KeyW: ['throttle',5], KeyS: ['throttle',-5] }[event.code];
  if (!adjustment) return;
  event.preventDefault();
  const input = $(adjustment[0]);
  input.value = Math.min(Number(input.max),Math.max(Number(input.min),Number(input.value)+adjustment[1]));
  input.dispatchEvent(new Event('input',{ bubbles:true }));
});
navFlight.setAttribute('aria-current','page');
reset();
requestAnimationFrame(frame);
