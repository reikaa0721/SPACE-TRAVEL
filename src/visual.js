import { HOME, MOON, moonAt, norm } from './physics.js';

const primary = new Image();
primary.src = '/astra.webp';
const moon = new Image();
moon.src = '/selene.webp';
let seed = 9913;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const stars = Array.from({ length: 760 }, () => [random(), random(), random(), random()]);
const ridges = Array.from({ length: 105 }, (_, i) => [i / 104, random()]);
const TAU = 2 * Math.PI;
const orbitViewAngle = -0.25;

export function renderer(canvas) {
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas');
  let width, height, dpr;
  const refresh = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (w === width && h === height && ratio === dpr) return;
    width = w;
    height = h;
    dpr = ratio;
    canvas.width = bg.width = Math.round(w * ratio);
    canvas.height = bg.height = Math.round(h * ratio);
    const g = bg.getContext('2d');
    g.scale(ratio, ratio);
    g.fillStyle = '#090a15';
    g.fillRect(0, 0, w, h);
    for (const [x,y,s,a,b] of [[.53,.51,.48,.145,'88,77,191'],[.88,.13,.46,.12,'69,59,145'],[.17,.83,.44,.08,'91,69,175']]) {
      const glow = g.createRadialGradient(w*x,h*y,0,w*x,h*y,Math.max(w,h)*s);
      glow.addColorStop(0,'rgba('+b+','+a+')');
      glow.addColorStop(1,'rgba('+b+',0)');
      g.fillStyle = glow;
      g.fillRect(0,0,w,h);
    }
    for (const [x,y,s,a] of stars) {
      g.fillStyle = 'rgba(181,178,230,' + (.12 + a ** 3 * .57) + ')';
      const r = s > .985 ? 1.6 : .25 + s ** 3 * .7;
      g.beginPath();
      g.arc(x*w,y*h,r,0,TAU);
      g.fill();
      if (s > .992) {
        g.fillStyle = 'rgba(190,178,251,.25)';
        g.fillRect(x*w-r*3,y*h-.4,r*6,.8);
        g.fillRect(x*w-.4,y*h-r*3,.8,r*6);
      }
    }
    g.strokeStyle = 'rgba(160,151,223,.056)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = w / 2 % 56; x < w; x += 56) { g.moveTo(x,0); g.lineTo(x,h); }
    for (let y = h / 2 % 56; y < h; y += 56) { g.moveTo(0,y); g.lineTo(w,y); }
    g.stroke();
  };

  function drawBody(image, x, y, r, atmosphere) {
    if (r < 1 || x + r < 0 || y + r < 0 || x - r > width || y - r > height) return;
    if (atmosphere) {
      const glow = ctx.createRadialGradient(x,y,r*.91,x,y,r*1.21);
      glow.addColorStop(0,'rgba(81,105,255,.28)');
      glow.addColorStop(.30,'rgba(111,124,255,.31)');
      glow.addColorStop(.46,'rgba(99,105,255,.10)');
      glow.addColorStop(1,'rgba(80,83,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x-r*1.23,y-r*1.23,r*2.46,r*2.46);
    }
    ctx.fillStyle = atmosphere ? '#202a58' : '#473640';
    ctx.beginPath();
    ctx.arc(x,y,r-.3,0,TAU);
    ctx.fill();
    if (image.complete && image.naturalWidth) ctx.drawImage(image,x-r*1.035,y-r*1.035,r*2.07,r*2.07);
  }

  function marker(x,y,heading) {
    ctx.save();
    ctx.translate(x,y);
    ctx.strokeStyle = 'rgba(204,181,255,.65)';
    ctx.beginPath();
    ctx.arc(0,0,12,0,TAU);
    ctx.stroke();
    ctx.rotate(heading + Math.PI/2);
    ctx.shadowBlur = 17;
    ctx.shadowColor = '#b187ff';
    ctx.fillStyle = '#e3d5ff';
    ctx.beginPath();
    ctx.moveTo(0,-8);
    ctx.lineTo(5,6);
    ctx.lineTo(0,3);
    ctx.lineTo(-5,6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function tag(x, y, title, id, color, side = 1) {
    ctx.font = '600 12px system-ui, sans-serif';
    const box = Math.max(ctx.measureText(title).width + 20, id.length * 6.1 + 20);
    if (side === 1 && x + 28 + box > width - 12) side = -1;
    const end = x + 27*side;
    const bx = side === 1 ? end : end - box;
    ctx.strokeStyle = color + '82';
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+15*side,y-20);
    ctx.lineTo(end,y-20);
    ctx.stroke();
    ctx.fillStyle = '#111221ed';
    ctx.fillRect(bx,y-34,box,40);
    ctx.strokeStyle = '#41355f';
    ctx.strokeRect(bx+.5,y-33.5,box-1,39);
    ctx.fillStyle = '#ede7f8';
    ctx.fillText(title,bx+10,y-18);
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = color;
    ctx.fillText(id,bx+10,y-4);
  }

  function orbit(frame) {
    const { state, path, trail, focus, zoom, overlay, stage } = frame;
    const sat = moonAt(state.t);
    const target = focus === 'moon' ? sat : { x: 0, y: 0 };
    const system = focus === 'system';
    const base = Math.min(width / (system ? 650 : 600),height/520);
    const scale = base * zoom * (system ? .0103 : focus === 'moon' ? .095 : .025);
    const cx = width*(system ? .40 : .48);
    const cy = height * .545;
    const c = Math.cos(orbitViewAngle);
    const s = Math.sin(orbitViewAngle);
    function project(x,y) {
      x -= target.x;
      y -= target.y;
      return [cx + scale*(x*c-y*s),cy + scale*.77*(x*s+y*c)];
    }
    function ring(x,y,r,color,dash = []) {
      const [px,py] = project(x,y);
      ctx.strokeStyle = color;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.ellipse(px,py,r*scale,r*scale*.77,0,0,TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function line(points,color,weight,dash = []) {
      if (!points?.length) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.setLineDash(dash);
      ctx.beginPath();
      points.forEach(([x,y],i) => {
        const [px,py] = project(x,y);
        if (i) ctx.lineTo(px,py);
        else ctx.moveTo(px,py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }

    if (overlay) {
      if (!system && focus === 'home') {
        for (const r of [10300,13700,17800,21800]) ring(0,0,r,'rgba(164,142,248,.14)');
        ctx.strokeStyle = '#9180d32b';
        ctx.setLineDash([3,5]);
        ctx.beginPath();
        ctx.moveTo(cx-width*.45,cy); ctx.lineTo(cx+width*.45,cy);
        ctx.moveTo(cx,cy-height*.43); ctx.lineTo(cx,cy+height*.43);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (system || focus === 'home') ring(0,0,MOON.orbit,'rgba(116,135,196,.33)',[3,8]);
      ring(sat.x,sat.y,MOON.encounter,'rgba(231,184,122,.32)',[4,6]);
      if (stage === 'ready') ring(0,0,norm(state.x,state.y),'rgba(166,123,255,.80)');
      line(trail,'rgba(145,101,243,.49)',1.8);
      if (stage !== 'ready') line(path,'rgba(183,137,255,.83)',1.25,[5,5]);
    }
    const homePos = project(0,0);
    const moonPos = project(sat.x,sat.y);
    drawBody(primary,...homePos,HOME.radius*scale,true);
    drawBody(moon,...moonPos,MOON.radius*scale,false);
    const [px,py] = project(state.x,state.y);
    const [vx,vy] = project(state.x+state.vx,state.y+state.vy);
    if (overlay && stage === 'ready') {
      const node = project(state.x,state.y);
      const [hx,hy] = project(-state.y*.87,state.x*.87);
      ctx.fillStyle = '#af89ff';
      ctx.beginPath();
      ctx.arc(hx,hy,3,0,TAU);
      ctx.fill();
      ctx.fillStyle = '#ad9dc4';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('AP',hx+7,hy-4);
      ctx.strokeStyle = '#9473ca60';
      ctx.beginPath();
      ctx.moveTo(node[0]-10,node[1]); ctx.lineTo(node[0]+10,node[1]);
      ctx.stroke();
    }
    if (homePos[0] > 45 && homePos[0] < width-45 && homePos[1] > 70 && homePos[1] < height-70) {
      const [x,y] = homePos;
      const r = HOME.radius*scale;
      const labelY = y + r * .51;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#080b1b99';
      ctx.fillRect(x-53,labelY-14,106,42);
      ctx.strokeStyle = '#887cc735';
      ctx.strokeRect(x-53,labelY-14,106,42);
      ctx.fillStyle = '#eee9ff';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('阿斯特拉',x,labelY+3);
      ctx.fillStyle = '#a798ce';
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillText('ASTRA · 主星',x,labelY+18);
      ctx.textAlign = 'left';
    }
    if (moonPos[0] > 28 && moonPos[0] < width-28 && moonPos[1] > 65 && moonPos[1] < height-45) {
      tag(moonPos[0],moonPos[1]+MOON.radius*scale+13,'塞勒涅','SELENE · 矮行星','#e5b581',-1);
    }
    if (px > 5 && px < width-5 && py > 0 && py < height) {
      marker(px,py,Math.atan2(vy-py,vx-px));
      if (py > 82) tag(px,py,'游隼号','PEREGRINE','#bea1ff');
    }
    return Math.round(75 / scale);
  }

  function landing(lander, landed) {
    const horizon = height*.775;
    const altitude = Math.max(0,lander.y);
    const scale = Math.min(1.0, (height * .48) / Math.max(100, altitude));
    const craftY = horizon - altitude*scale - 13;
    const craftX = width*.5;
    const c = ctx.createLinearGradient(0,horizon-80,0,height);
    c.addColorStop(0,'rgba(208,127,114,0)');
    c.addColorStop(.5,'rgba(132,77,92,.45)');
    c.addColorStop(1,'#110e1a');
    ctx.fillStyle = c;
    ctx.fillRect(0,horizon-80,width,height-horizon+80);
    for (const [offset, amplitude, fill] of [[-22,25,'#382635'],[-10,18,'#523748'],[0,5,'#6b4651']]) {
      ctx.beginPath();
      ctx.moveTo(0,height);
      for (const [x,r] of ridges) {
        const wave = Math.sin(x*42+lander.x*.00023) * .4 + Math.sin(x*14+lander.x*.00031) * .6;
        ctx.lineTo(x*width,horizon+offset-wave*amplitude-r*amplitude*.25);
      }
      ctx.lineTo(width,height);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.fillStyle = '#d8a698';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('SELENE / SURFACE',15,horizon+24);
    ctx.strokeStyle = 'rgba(215,187,243,.4)';
    ctx.setLineDash([4,6]);
    ctx.beginPath();
    ctx.moveTo(craftX,craftY+12); ctx.lineTo(craftX,horizon);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(craftX,craftY);
    ctx.rotate(lander.tilt);
    if (lander.throttle > .05 && !landed) {
      const flame = ctx.createLinearGradient(0,10,0,38);
      flame.addColorStop(0,'#fbebff');
      flame.addColorStop(.4,'#b975eb');
      flame.addColorStop(1,'#a454e100');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-5,9); ctx.lineTo(5,9); ctx.lineTo(0,16+lander.throttle*22); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#d9c9fa';
    ctx.strokeStyle = '#d9c9fa';
    ctx.beginPath();
    ctx.moveTo(0,-14); ctx.lineTo(7,-3); ctx.lineTo(6,9); ctx.lineTo(-6,9); ctx.lineTo(-7,-3); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4,4); ctx.lineTo(-11,12); ctx.lineTo(-16,12);
    ctx.moveTo(4,4); ctx.lineTo(11,12); ctx.lineTo(16,12);
    ctx.stroke();
    ctx.fillStyle = '#66509a';
    ctx.fillRect(-3,-5,6,4);
    ctx.restore();
    return Math.round(75 / scale);
  }

  return frame => {
    refresh();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.drawImage(bg,0,0,width,height);
    return frame.lander ? landing(frame.lander,frame.stage === 'landed') : orbit(frame);
  };
}
