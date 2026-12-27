// Draws the stadium: from the stands behind the menus, and from above around the playmat.
// Each picture is painted once per size and mood, then used as a plain background image.
(() => {
  'use strict';
  const MOODS = {
    night:{outer:'#070c18', bowl:'#111c34', seat:'#2c3f69', seatA:.75, crowd:['#7f95c9','#d8b45a','#c36a78','#6fb3c4'], crowdA:.42, aisle:'#0b1326', rim:'#1c2a49', rimLine:'#3a4e7c', led:'#050912', line:'rgba(214,226,255,.2)', sky:['#060a15','#0e1830','#24386b'], stand:'#0f1930', floor:['#2b4079','#0d1529'], deck:'#101a32'},
    day:{outer:'#b9c5d8', bowl:'#d3dce9', seat:'#a9b8d0', seatA:.7, crowd:['#40548a','#d99a2b','#c4505c','#3f97ad'], crowdA:.6, aisle:'#c3cede', rim:'#ffffff', rimLine:'#c4cfdf', led:'#16203a', line:'rgba(34,52,96,.2)', sky:['#a9c4e6','#d3e2f3','#f6efe6'], stand:'#d3dce9', floor:['#ffffff','#cdd8e8'], deck:'#e6ecf5'}
  };
  const f = n => +n.toFixed(1);
  const random = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const uri = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;

  // From the stands. `horizon` is the height of the far rim, `center` the middle of the pitch.
  const stands = (w, h, {horizon, center = w / 2, circles = 1, seed = 9, plain = 0}) => {
    const M = MOODS[document.documentElement.dataset.mood] || MOODS.night, r = random(seed), out = [], k = Math.max(w / 1440, .7), base = horizon * 1.06, R = Math.max(w * .62, 330);
    const ring = (ry, rx, cy, extra) => `<ellipse cx="${f(center)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" ${extra}/>`;
    out.push(`<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.sky[0]}"/><stop offset=".6" stop-color="${M.sky[1]}"/><stop offset="1" stop-color="${M.sky[2]}"/></linearGradient><radialGradient id="f" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="${M.floor[0]}"/><stop offset="1" stop-color="${M.floor[1]}"/></radialGradient><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.stand}" stop-opacity=".94"/><stop offset=".55" stop-color="${M.stand}" stop-opacity=".8"/><stop offset="1" stop-color="${M.stand}" stop-opacity="0"/></linearGradient><radialGradient id="p"><stop offset=".35" stop-color="${M.stand}"/><stop offset="1" stop-color="${M.stand}" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/>`);
    for (let i = 30; i >= 0; i--) {
      const q = i / 30, rx = R * (1 + q * .62), ry = horizon * (.2 + q * .42), cy = base - q * horizon * .42, aisle = i > 10 && i < 13 || i === 22;
      out.push(ring(ry + horizon * .03, rx + horizon * .03, cy, `fill="${aisle ? M.aisle : M.stand}"`));
      if (aisle) continue;
      out.push(ring(ry, rx, cy, `fill="none" stroke="${M.seat}" stroke-width="${f((4 + q * 4) * k)}" stroke-dasharray="${f(3 + q * 3)} ${f(2 + q * 2)}" opacity="${M.seatA}"`));
      for (const color of M.crowd) out.push(ring(ry, rx, cy - 1, `fill="none" stroke="${color}" stroke-width="${f((2.4 + q * 2.6) * k)}" stroke-linecap="round" stroke-dasharray="0 ${f(9 + r() * 50)} 0 ${f(6 + r() * 40)} 0 ${f(14 + r() * 60)}" stroke-dashoffset="${f(r() * 200)}" opacity="${M.crowdA}"`));
    }
    out.push(ring(horizon * .225, R * 1.012, base + horizon * .004, `fill="${M.rim}"`), ring(horizon * .212, R * 1.004, base + horizon * .02, `fill="${M.led}"`), ring(horizon * .2, R * .995, base + horizon * .045, `fill="${M.rim}"`));
    out.push(`<path d="M${f(center - R * .98)} ${f(base + horizon * .06)}A${f(R * .98)} ${f(horizon * .19)} 0 0 1 ${f(center + R * .98)} ${f(base + horizon * .06)}L${w + 200} ${h} H-200Z" fill="url(#f)"/>`);
    const y = base + (h - base) * .5;
    out.push(`<g fill="none" stroke="${M.line}">${[.24, .255, .4].map((v, i) => `<ellipse cx="${f(center)}" cy="${f(y)}" rx="${f(w * v * circles)}" ry="${f(w * v * .26 * circles)}" stroke-width="${i === 1 ? 1 : 2}"/>`).join('')}</g><rect width="${w}" height="${w < 600 ? 110 : 150}" fill="url(#h)"/>`);
    // Quiet areas under text
    for (const area of plain || []) out.push(`<ellipse cx="${f(area.x)}" cy="${f(area.y)}" rx="${f(area.rx)}" ry="${f(area.ry)}" fill="url(#p)"/>`);
    return uri(w, h, out.join(''));
  };

  // From above. `box` is the floor of the arena inside the stands. The crowd comes as separate pictures, so it can move.
  const bowl = (w, h, box, {gap = 13, start = 40, seed = 5, groups = 2} = {}) => {
    const M = MOODS[document.documentElement.dataset.mood] || MOODS.night, r = random(seed), out = [], fans = Array.from({length:groups}, () => []);
    const ring = (d, extra) => `<rect x="${f(box.x - d)}" y="${f(box.y - d)}" width="${f(box.w + 2 * d)}" height="${f(box.h + 2 * d)}" rx="${f(box.r + d * .92)}" ${extra}/>`;
    out.push(`<defs><radialGradient id="v" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${M.bowl}"/><stop offset="1" stop-color="${M.outer}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#v)"/>`);
    const reach = Math.max(box.x, box.y, w - box.x - box.w, h - box.y - box.h) * 1.5, rows = Math.min(30, Math.ceil(reach / gap));
    for (let i = 0; i < rows; i++) {
      const d = start + i * gap + (i > 7 ? 10 : 0) + (i > 15 ? 10 : 0), fade = 1 - i / 30 * .4;
      out.push(ring(d, `fill="none" stroke="${M.seat}" stroke-width="${f(gap * .62)}" stroke-dasharray="${f(gap * .5)} ${f(gap * .3)}" opacity="${f(M.seatA * fade)}"`));
      M.crowd.forEach((color, n) => fans[(n + i) % groups].push(ring(d - 1, `fill="none" stroke="${color}" stroke-width="${f(gap * .36)}" stroke-linecap="round" stroke-dasharray="0 ${f(gap * (2 + r() * 7))} 0 ${f(gap * (1 + r() * 5))} 0 ${f(gap * (3 + r() * 9))}" stroke-dashoffset="${f(r() * 300)}" opacity="${f(M.crowdA * fade)}"`)));
    }
    const edge = start - 10;
    out.push(ring(edge, `fill="${M.rim}"`), ring(edge - .5, `fill="none" stroke="${M.rimLine}"`), ring(edge * .78, `fill="${M.led}"`), ring(edge * .2, `fill="${M.rim}"`), ring(0, `fill="${M.deck}"`));
    return {base:uri(w, h, out.join('')), crowd:fans.map(list => uri(w, h, list.join('')))};
  };
  window.hubStadium = {stands, bowl};
})();
