// What an attack looks like on the playmat. The engine queues the effects; this file only draws them.
// An attack that hits has a beam to each Pokémon that really takes damage. Any other attack shows what it does, where it does it:
// cards rising from the deck, Energy flying to a Pokémon, a glow on the user, waves on the target...
(() => {
  'use strict';
  const engineMarkup = window.playmatEffectMarkup;
  if (typeof engineMarkup !== 'function') return;
  const SIGNS = {
    search:'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>', cards:'<rect x="4" y="6" width="10" height="14" rx="1.5"/><path d="M9 3.500h9a1.5 1.5 0 0 1 1.5 1.500v12"/>',
    heal:'<path d="M12 5v14M5 12h14"/>', shield:'<path d="M12 3l7 2.500v6c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.500v-6z"/>', power:'<path d="M12 20V5M6 11l6-6 6 6"/>', swap:'<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
    status:'<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-1-7.8 7 7 0 1 1-6 9"/>', down:'<path d="M12 4v15M6 13l6 6 6-6"/>', miss:'<path d="M6 6l12 12M18 6L6 18"/>', field:'<path d="M3 17l9-9 9 9M8 17v3M16 17v3"/>',
    asleep:'<path d="M5 6h7l-7 8h7M14 12h5l-5 6h5"/>', burned:'<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2.5-5 .5 2 1.5 2.5 2 2.5.5-3-1-5 1.5-8.500z"/>', poisoned:'<path d="M12 3c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11zM9.5 14h.01M14 16h.01"/>',
    confused:'<path d="M12 12a2 2 0 1 1 2 2 4 4 0 1 1-1-7.8 7 7 0 1 1-6 9"/>', paralyzed:'<path d="M13 3L6 13h5l-1 8 8-11h-5z"/>'
  };
  const sign = name => `<svg class="bfx-sign" viewBox="0 0 24 24">${SIGNS[name] || SIGNS.power}</svg>`;
  const symbol = element => `<svg class="bfx-symbol" viewBox="0 0 24 24"><use href="#lobby-${element}"/></svg>`;
  const CONDITIONS = {asleep:['Asleep','#a9c4f5'], burned:['Burned','#f8b195'], poisoned:['Poisoned','#cbaaf0'], confused:['Confused','#f2b0d4'], paralyzed:['Paralyzed','#f6dc8c']};
  // Pastel colours of the types, for the banner and the light
  const COLOURS = {fire:'#f7ab8f', water:'#94cdf6', lightning:'#f7d980', grass:'#aedd9b', psychic:'#d3b3f3', fighting:'#ecb38d', darkness:'#a9a8dc', metal:'#c1d3df', dragon:'#ecd08d', fairy:'#f6bfdb', colorless:'#dbe2ee'};
  const at = point => `left:${point.x}px;top:${point.y}px;`;

  // [style, words, sign, where]. "where" is a zone of the user ("deck"), of the opponent ("foe-hand"), or a Pokémon ("self", "target").
  function purpose(effect) {
    const text = `${effect.text || ''}`.toLowerCase(), type = `${effect.effectType || ''}`, is = pattern => pattern.test(type);
    if (effect.missed) return ['miss','No effect','miss','self'];
    if (is(/^(inflict_|gust_and_confuse|coin_paralysis)/) || /is now (asleep|burned|confused|paralyzed|poisoned)/.test(text)) return ['waves','Special Condition','status','target'];
    if (/devolve/.test(text)) return ['waves','Devolves','down','target'];
    if (/damage counter/.test(text)) return ['waves','Damage counters','down','target'];
    if (/this attack does \d+ damage to/.test(text)) return ['miss','No damage','miss','self'];
    if (/to evolve/.test(text)) return ['cards','Evolves Pokémon','power','deck'];
    if (/attach/.test(text) && /energy/.test(text)) return ['energy','Attaches Energy','energy',/discard pile/.test(text) ? 'discard' : /your hand/.test(text) && !/deck/.test(text) ? 'hand' : 'deck'];
    if (/search your deck|look at the top/.test(text) || is(/^search_/)) return ['cards',/bench/.test(text) ? 'Calls to the Bench' : 'Searches the deck','search','deck'];
    if (/from your discard pile/.test(text) || is(/^recover_/)) return ['cards','Takes back cards','cards','discard'];
    if (/opponent.{0,20}hand|cards? from their hand/.test(text) || is(/hand_discard|opponent_hand/)) return ['cards','Opponent’s hand','cards','foe-hand'];
    if (/opponent.s deck/.test(text) || is(/^mill_/)) return ['cards','Opponent’s deck','cards','foe-deck'];
    if (/\bdraw\b/.test(text) || is(/draw/)) return ['cards','Draws cards','cards','deck'];
    if (/\bheal\b/.test(text)) return ['glow','Heals','heal','self'];
    if (/switch/.test(text)) return ['glow','Switches','swap',/opponent/.test(text) ? 'target' : 'self'];
    if (/stadium/.test(text)) return ['waves','Stadium','field','stadium'];
    if (/prevent all|less damage|no weakness/.test(text) && !/defending pok.mon.s attacks|attacks used by the defending/.test(text)) return ['glow','Protects itself','shield','self'];
    if (/can.t|less damage|opponent/.test(text)) return ['waves','Hinders the opponent','down','target'];
    return ['glow','Gathers strength','power','self'];
  }
  function place(effect, where) {
    const foe = oppositeSide(effect.side);
    if (where === 'self') return effect.from;
    if (where === 'target') return effect.aim || effect.point;
    if (where === 'stadium') return cardMovementPoint(effect.side, 'stadium');
    return where.startsWith('foe-') ? cardMovementPoint(foe, where.slice(4)) : cardMovementPoint(effect.side, where);
  }
  // The Pokémon this attack damages: their damage is already waiting behind it.
  function hitsOf(effect) {
    const foe = oppositeSide(effect.side), hits = new Map();
    for (const next of playmatEffectQueue) {
      if (next.kind === 'attack') break;
      if (next.kind === 'damage' && next.side === foe && next.point) hits.set(next.cardId, {id:next.cardId, point:next.point, amount:Number(next.amount) + (hits.get(next.cardId)?.amount || 0)});
    }
    return [...hits.values()];
  }
  // The Pokémon that receive Energy from this attack: those cards are waiting behind it too.
  function receivers(effect) {
    const ends = new Map();
    for (const next of playmatEffectQueue) { if (next.kind === 'attack') break; if (next.side === effect.side && next.point && next.energyAttachment) ends.set(`${next.point.x},${next.point.y}`, next.point); }
    return [...ends.values()];
  }
  const sparks = (point, count, radius) => Array.from({length:count}, (_, i) => { const angle = i * 2 * Math.PI / count, far = radius + i % 3 * 13; return `<i class="fx-spark" style="${at(point)}--spark-x:${Math.round(Math.cos(angle) * far)}px;--spark-y:${Math.round(Math.sin(angle) * far)}px;--spark-rotation:${i * 30}deg"></i>`; }).join('');
  function strike(effect, hits, small) {
    const from = effect.from;
    return (from ? `<div class="fx-charge" style="${at(from)}"></div>` : '') + hits.map(({point}, index) => {
      const x = from ? point.x - from.x : 0, y = from ? point.y - from.y : 0, line = `${from ? at(from) : ''}--bolt-length:${Math.hypot(x, y)}px;--bolt-angle:${Math.atan2(y, x)}rad`;
      const beam = !from ? '' : effect.element === 'lightning' ? `<i class="fx-lightning-path" style="${line}"></i>` : `<i class="bfx-beam" style="${line}"><b></b></i>`;
      return `${beam}<div class="fx-impact" style="${at(point)}"></div><div class="fx-hit-flash" style="${at(point)}"></div><i class="fx-type-accent" style="${at(point)}"></i>${sparks(point, index ? 5 : small ? 7 : 12, small ? 38 : 58)}`;
    }).join('');
  }
  function gesture(effect, [style, , mark, where]) {
    const point = place(effect, where), from = effect.from;
    if (!point) return '';
    if (style === 'cards') return `<div class="bfx-ring" style="${at(point)}"></div><div class="bfx-cards" style="${at(point)}">${[-1.5,-.5,.5,1.5].map(i => `<i class="face-down-card" style="--i:${i}"></i>`).join('')}</div><div class="bfx-token" style="${at(point)}">${sign(mark)}</div>`;
    if (style === 'energy') {
      const ends = receivers(effect), to = ends.length ? ends : from ? [from] : [];
      return `<div class="bfx-ring" style="${at(point)}"></div>${to.length ? [0,1,2].map(i => { const end = to[i % to.length]; return `<i class="bfx-orb" style="${at(point)}--i:${i};--travel-x:${end.x - point.x}px;--travel-y:${end.y - point.y}px">${symbol(effect.element)}</i>`; }).join('') + to.map(end => `<div class="bfx-ring late" style="${at(end)}"></div>`).join('') : ''}`;
    }
    if (style === 'waves') return `${[0,1,2].map(i => `<div class="bfx-wave" style="${at(point)}--i:${i}"></div>`).join('')}<div class="bfx-token" style="${at(point)}">${sign(mark)}</div>`;
    if (style === 'miss') return `<div class="bfx-token fade" style="${at(point)}">${sign(mark)}</div>`;
    return `<div class="bfx-ring" style="${at(point)}"></div><div class="bfx-ring late" style="${at(point)}"></div>${[0,1,2,3,4].map(i => `<i class="bfx-rise" style="${at(point)}--i:${i - 2}">${sign(mark)}</i>`).join('')}`;
  }
  function attackMarkup(effect, reduced) {
    let hits = hitsOf(effect);
    // The engine makes the number, the shake and the health of the first Pokémon follow the beam.
    if (hits.length && !effect.targetId) { effect.targetId = hits[0].id; effect.point = hits[0].point; }
    const amounts = hits.map(hit => hit.amount);
    if (!hits.length && effect.point && !effect.missed) hits = [{point:effect.point}];
    const small = window.matchMedia?.('(max-width: 600px)').matches, why = hits.length ? null : purpose(effect);
    const field = document.getElementById('matchField').getBoundingClientRect(), center = document.getElementById('battleCenter').getBoundingClientRect(), row = document.getElementById('youRow').getBoundingClientRect();
    const lane = field.width > 0 ? `left:${field.left}px;top:${field.top}px;width:${field.width}px;height:${field.height}px;` : 'inset:0;';
    const y = center.height > 0 && row.height > 0 && row.top >= center.bottom - 30 ? `top:${(center.bottom + row.top) / 2 - field.top}px;` : '';
    const total = amounts[0], same = amounts.every(amount => amount === total), tag = hits.length > 1 ? `${same ? 'on' : 'across'} ${hits.length} Pokémon` : effect.weak && total > effect.damage ? 'Super effective' : effect.resists && total < effect.damage ? 'Resisted' : 'damage';
    const outcome = amounts.length ? `<div class="bfx-out"${tag === 'Super effective' ? ' data-strong' : ''}><b>${same ? total : amounts.reduce((sum, amount) => sum + amount, 0)}</b><small>${tag}</small></div>`
      : why ? `<div class="bfx-out does">${why[2] === 'energy' ? symbol(effect.element) : sign(why[2])}<small>${why[1]}</small></div>` : '';
    const banner = `<div class="bfx-lane" style="${lane}"><div class="bfx-banner" data-side="${effect.side}" style="${y}" aria-label="${escapeHtml(playmatActionAnnouncement(effect))}">
      <div class="bfx-art">${effect.image ? `<img src="${escapeHtml(effect.image)}" alt="">` : symbol(effect.element)}</div>
      <div class="bfx-name"><small>${symbol(effect.element)}${escapeHtml(effect.name)}</small><strong>${escapeHtml(effect.attack)}</strong></div>${outcome}</div></div>`;
    return `<div class="bfx" style="--fx-color:${COLOURS[effect.element] || COLOURS.colorless}">${reduced ? '' : why ? gesture(effect, why) : strike(effect, hits, small)}${banner}</div>`;
  }
  window.playmatEffectMarkup = function (effect, reduced) {
    if (effect.kind === 'attack') return attackMarkup(effect, reduced);
    if (effect.kind === 'condition' && effect.point) {
      const [name, colour] = CONDITIONS[effect.condition] || [effect.condition, COLOURS.colorless];
      return `<div class="bfx" style="--fx-color:${colour}">${reduced ? '' : [0,1].map(i => `<div class="bfx-wave out" style="${at(effect.point)}--i:${i}"></div>`).join('')}<div class="bfx-chip" style="${at(effect.point)}">${sign(effect.condition)}${escapeHtml(name)}</div></div>`;
    }
    if (effect.kind === 'heal' && effect.point && Number(effect.amount) > 0) return `<div class="bfx" style="--fx-color:#a5dfae">${reduced ? '' : `<div class="bfx-ring" style="${at(effect.point)}"></div>` + [0,1,2,3,4].map(i => `<i class="bfx-rise" style="${at(effect.point)}--i:${i - 2}">${sign('heal')}</i>`).join('')}<div class="bfx-chip" style="${at(effect.point)}">+${Number(effect.amount)}</div></div>`;
    return engineMarkup.call(this, effect, reduced);
  };
  window.playmatEffectMarkup.purpose = purpose;
})();
