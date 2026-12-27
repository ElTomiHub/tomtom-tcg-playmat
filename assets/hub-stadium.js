// Draws the stadium behind the menus and the table of the playmat.
// Each picture is painted once per size and mood, then used as a plain background image.
(() => {
  'use strict';
  const MOODS = {
    night:{seat:'#2c3f69', seatA:.75, crowd:['#7f95c9','#d8b45a','#c36a78','#6fb3c4'], crowdA:.42, aisle:'#0b1326', rim:'#1c2a49', rimLine:'#3a4e7c', led:'#050912', line:'rgba(214,226,255,.2)', sky:['#060a15','#0e1830','#24386b'], stand:'#0f1930', floor:['#2b4079','#0d1529'], deck:'#101a32'},
    day:{seat:'#a9b8d0', seatA:.7, crowd:['#40548a','#d99a2b','#c4505c','#3f97ad'], crowdA:.6, aisle:'#c3cede', rim:'#ffffff', rimLine:'#c4cfdf', led:'#16203a', line:'rgba(34,52,96,.2)', sky:['#a9c4e6','#d3e2f3','#f6efe6'], stand:'#d3dce9', floor:['#ffffff','#cdd8e8'], deck:'#e6ecf5'}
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

  // The playmat: two team colours with a pitch between them, in soft tones. `mid` is the pitch, `aside` puts the teams left and right.
  // `mid.under` is how far the pitch reaches under the Benches in the middle.
  // `bars` are the two light strips that show whose turn it is, as separate pictures.
  const TABLE = {
    night:{yami:['#6f4e5c','#8c6673'], you:['#5d7aa8','#465f8a'], pitch:['#333b52','#282f43'], frame:'#8490ac', edge:'#4d5874', line:'rgba(226,234,252,.17)', sign:'rgba(236,241,255,.045)', facet:.07, bar:'#f6d488'},
    day:{yami:['#eebcc1','#f6d3d5'], you:['#c6daf6','#aac6ec'], pitch:['#fcfdff','#edf1f8'], frame:'#ffffff', edge:'#c5d0e1', line:'rgba(34,52,96,.17)', sign:'rgba(34,64,120,.06)', facet:.035, bar:'#efb233'}
  };
  const table = (w, h, mid, {phone = false, aside = false} = {}) => {
    const M = TABLE[document.documentElement.dataset.mood] || TABLE.night, {x, y, w:mw, h:mh} = mid, cx = x + mw / 2, cy = y + mh / 2;
    const over = aside ? 0 : phone ? 7 : 18, bend = aside ? 0 : phone ? 8 : 12, k = phone ? .7 : 1, left = x - over, right = x + mw + over, reach = ((mid.under || 0) + bend) / .75;
    // The two long edges, from left to right (or back): nearly straight at the ends, then up under the Bench
    const edge = (low, d, back) => { const from = back ? right + d : left - d, to = back ? left - d : right + d, base = low ? y + mh - bend + d : y + bend - d, top = low ? base + reach : base - reach, turn = (to - from) * .22; return [`${f(from)} ${f(base)}`, `C${f(from + turn)} ${f(top)} ${f(to - turn)} ${f(top)} ${f(to)} ${f(base)}`]; };
    // d widens the shape for its frame
    const shape = d => { if (aside) return `M${f(x - d)} ${f(y - d)}h${f(mw + 2 * d)}v${f(mh + 2 * d)}h${f(-mw - 2 * d)}Z`; const high = edge(false, d), low = edge(true, d, true); return `M${high.join('')}L${low.join('')}Z`; };
    const slope = (id, [from, to]) => `<linearGradient id="${id}" x1="0" y1="0" x2="${aside ? 1 : 0}" y2="${aside ? 0 : 1}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
    const out = [`<defs>${slope('a', M.yami)}${slope('b', M.you)}<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${M.pitch[1]}"/><stop offset=".5" stop-color="${M.pitch[0]}"/><stop offset="1" stop-color="${M.pitch[1]}"/></linearGradient><pattern id="m" width="${120 * k}" height="${104 * k}" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)"><g fill="none" stroke="${M.sign}" stroke-width="2" transform="scale(${k})"><path transform="translate(4 6) scale(.62)" d="M36 4 14 38h15l-9 26 30-38H34l9-22z"/><path d="M74 38c-2-16 8-26 28-26 0 20-10 30-26 28ZM74 40l16-16M30 66c10 12 12 18 12 23a12 12 0 0 1-24 0c0-5 2-11 12-23ZM88 62l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/></g></pattern></defs>`];
    out.push(aside ? `<rect width="${f(cx)}" height="${h}" fill="url(#a)"/><rect x="${f(cx)}" width="${f(w - cx)}" height="${h}" fill="url(#b)"/>` : `<rect width="${w}" height="${f(cy)}" fill="url(#a)"/><rect y="${f(cy)}" width="${w}" height="${f(h - cy)}" fill="url(#b)"/><g fill="#000" fill-opacity="${M.facet}"><path d="M0 0H${f(w * .24)}L${f(w * .06)} ${f(cy)}H0ZM${w} 0H${f(w * .76)}L${f(w * .94)} ${f(cy)}H${w}ZM0 ${h}H${f(w * .24)}L${f(w * .06)} ${f(cy)}H0ZM${w} ${h}H${f(w * .76)}L${f(w * .94)} ${f(cy)}H${w}Z"/></g>`);
    const frame = aside ? 2 : phone ? 3 : 6, r = Math.min(mh * .44, mw * .2);
    out.push(`<path d="${shape(frame + (phone ? 1.5 : 3))}" fill="${M.edge}"/><path d="${shape(frame)}" fill="${M.frame}"/><path d="${shape(0)}" fill="url(#c)"/><path d="${shape(0)}" fill="url(#m)"/>`);
    out.push(`<g fill="none" stroke="${M.line}" stroke-width="${phone ? 1.5 : 2}"><path d="${aside ? `M${f(cx)} ${f(y)}V${f(cy - r)}M${f(cx)} ${f(cy + r)}V${f(y + mh)}` : `M${f(x - over)} ${f(cy)}H${f(cx - r)}M${f(cx + r)} ${f(cy)}H${f(x + mw + over)}`}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * .9)}" stroke-width="1"/></g>`);
    const thick = phone ? 4.5 : 7, d = frame / 2;
    const bar = low => { const path = aside ? `M${f(low ? x + mw + d : x - d)} ${f(y + 6)}v${f(mh - 12)}` : `M${edge(low, d).join('')}`; return uri(w, h, `<path d="${path}" fill="none" stroke="${M.bar}" stroke-width="${thick}" stroke-linecap="round"/>`); };
    return {base:uri(w, h, out.join('')), bars:{codex:bar(false), you:bar(true)}};
  };
  window.hubStadium = {stands, table};
})();
