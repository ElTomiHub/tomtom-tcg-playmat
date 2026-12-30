// Interface layer for the Hub redesign. It only rearranges and restyles the existing page;
// game rules, saved data and Yami stay in index.html. Online duels keep the original layout.
(() => {
  const root = document.documentElement;
  if (!root.hasAttribute('data-hub-ui')) return;
  const el = id => document.getElementById(id);
  const layout = el('matchLayout');
  const make = (tag, props, text) => { const node = Object.assign(document.createElement(tag), props); if (text) node.textContent = text; return node; };
  const wrap = (name, after) => { const base = window[name]; window[name] = function (...args) { const result = base.apply(this, args); after(...args); return result; }; };

  /* Tablets held upright use the phone panels and tap-to-target controls too. */
  window.portraitMatchLayout = () => window.matchMedia('(max-width: 1009px)').matches && !landscapeMatchLayout();

  /* ---- LED board announces each attack ---- */
  const shout = make('div', {id:'arenaShout', hidden:true}); el('arenaRibbon').append(shout);
  let shoutTimer, lastShout;
  wrap('showNextPlaymatEffect', () => {
    const effect = activePlaymatEffect;
    if (effect?.kind !== 'attack' || effect === lastShout) return;
    lastShout = effect; shout.textContent = effect.attack + '!'; shout.hidden = false;
    clearTimeout(shoutTimer); shoutTimer = setTimeout(() => { shout.hidden = true; }, 2400);
  });

  // The mat itself never shakes; hits are shown by the cards and the LED board.
  el('battleCenter').animate = null;

  /* ---- Match heading and menu ---- */
  const heading = document.querySelector('#playmatPanel .match-heading'), toolbar = el('matchBoardToolbar');
  const menuButton = make('button', {id:'matchMenuBtn', className:'btn', type:'button'});
  menuButton.setAttribute('aria-label', 'Match menu'); menuButton.setAttribute('aria-controls', 'matchBoardToolbar'); menuButton.setAttribute('aria-expanded', 'false');
  menuButton.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';
  const inspectorButton = make('button', {id:'showInspectorBtn', className:'btn', type:'button', hidden:true}, 'Show card panel');
  heading.prepend(menuButton); heading.append(el('matchLogBtn'));
  document.querySelector('#matchLogBtn .desktop-log-label').textContent = 'Log';
  const setMenu = open => { layout.dataset.matchMenu = open ? 'open' : ''; menuButton.setAttribute('aria-expanded', String(open)); if (open) closeCardActionMenu(); };
  menuButton.addEventListener('click', () => setMenu(layout.dataset.matchMenu !== 'open'));
  document.addEventListener('pointerdown', event => { if (layout.dataset.matchMenu === 'open' && !toolbar.contains(event.target) && !menuButton.contains(event.target)) setMenu(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && layout.dataset.matchMenu === 'open') { event.stopImmediatePropagation(); setMenu(false); menuButton.focus(); } }, true);
  const leave = make('button', {id:'leaveMatchViewBtn', className:'btn small', type:'button'}, 'Main menu');
  leave.addEventListener('click', () => setView('menu')); toolbar.querySelector('.match-end-controls').append(leave);
  toolbar.querySelector('.match-end-controls').append(inspectorButton);
  toolbar.querySelector('.match-end-controls').addEventListener('click', () => setMenu(false));

  /* ---- Inspector: hide on desktop, artwork zooms, details always beside it ---- */
  const INSPECTOR_KEY = 'tomtomHub.inspectorShown.v2';
  const hideInspector = make('button', {className:'btn small', id:'hideInspectorBtn', type:'button'}, 'Hide');
  hideInspector.setAttribute('aria-label', 'Hide card inspector');
  document.querySelector('#cardInspectorPanel .side-heading-tools').append(hideInspector);
  const showInspector = visible => {
    layout.dataset.inspector = visible ? '' : 'hidden'; inspectorButton.hidden = visible;
    try { localStorage.setItem(INSPECTOR_KEY, visible ? '1' : ''); } catch { /* A private window keeps the choice for this visit. */ }
  };
  hideInspector.addEventListener('click', () => { showInspector(false); menuButton.focus(); });
  inspectorButton.addEventListener('click', () => { showInspector(true); hideInspector.focus(); });
  // Clicking a card opens it large, so the side panel is optional and starts hidden.
  let shownBefore = ''; try { shownBefore = localStorage.getItem(INSPECTOR_KEY); } catch { /* Default to hidden. */ }
  showInspector(!!shownBefore);
  el('cardInspector').addEventListener('click', event => {
    if (!event.target.closest('.inspector-artwork')) return;
    event.stopPropagation(); event.preventDefault(); openMatchCardZoom(findSelected());
  }, true);
  wrap('renderInspector', card => {
    const face = el('cardInspector').querySelector('.inspector-details-face');
    if (!face) return;
    face.inert = false; face.removeAttribute('aria-hidden');
    el('cardInspector').querySelector('.inspector-artwork').setAttribute('aria-label', 'Zoom ' + card.name);
    let bar = face.querySelector('.ui-hp');
    const total = card.meta?.category === 'Pokemon' ? Number(effectivePokemonHp(card)) : 0;
    if (!total) { bar?.remove(); return; }
    if (!bar) { bar = make('div', {className:'ui-hp'}); face.prepend(bar); }
    const left = Math.max(0, total - Number(card.damage || 0)), share = left / total;
    const markup = `<strong>${left} HP</strong><span>of ${total}</span><span class="ui-hp-track" aria-hidden="true"><i style="--hp:${share * 100}%;--hp-color:${share > .5 ? '#86dfa0' : share > .25 ? '#f5c75c' : '#ff9a8a'}"></i></span>`;
    if (bar.dataset.hp !== left + '/' + total) { bar.dataset.hp = left + '/' + total; bar.innerHTML = markup; }
  });

  /* ---- Pop-up details, sheets and tap-to-target ---- */
  layout.addEventListener('click', event => { if (event.target === layout && layout.dataset.mobilePanel) setMobileMatchPanel(null, true); });

  /* ---- A clicked card grows from its place on the mat ----
     The top is the printed picture; below it, live rows from the game engine replace the printed text,
     so the same code serves every card. #cardActionMenu keeps the page's own buttons; #cardPeek is the
     same card without actions (Yami's cards, history, or your cards when nothing can be done). */
  const cardMenu = el('cardActionMenu');
  const TYPE_ICON = {Fire:['#e8623f','fire'], Water:['#3fa4ea','water'], Grass:['#52b46a','grass'], Lightning:['#f2c53d','lightning'], Psychic:['#ab6fe0','psychic'], Fighting:['#d1814a','fighting'],
    Darkness:['#4f8798','darkness'], Metal:['#94aabd','metal'], Dragon:['#d0a544','dragon'], Colorless:['#dfe5ec','colorless'], Fairy:['#e07fb5','fairy']};
  const costIcons = cost => cost.map(type => { const [color, name] = TYPE_ICON[type] || TYPE_ICON.Colorless; return `<i class="cost" style="--type:${color}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#lobby-${name}"/></svg></i>`; }).join('');
  // Printed text writes Energy as {L} or [L]; show the symbol instead.
  const LETTER = {G:'Grass', R:'Fire', W:'Water', L:'Lightning', P:'Psychic', F:'Fighting', D:'Darkness', M:'Metal', N:'Dragon', C:'Colorless', Y:'Fairy'};
  const withSymbols = html => html.replace(/[{\[]([GRWLPFDMNCY])[}\]]/g, (match, letter) => `<span class="energy-word">${costIcons([LETTER[letter]])}<span>${LETTER[letter]}</span></span>`);
  const prose = text => withSymbols(escapeHtml(String(text || '')));
  // The Cards page shows the same symbols.
  const record = el('libraryCardDetail');
  new MutationObserver(() => { const copy = record.querySelector('.library-detail-copy'); if (copy && /[{\[][GRWLPFDMNCY][}\]]/.test(copy.textContent)) copy.innerHTML = withSymbols(copy.innerHTML); }).observe(record, {childList:true, subtree:true});
  const frameColor = card => (TYPE_ICON[card.meta?.types?.[0]] || ['#c9b98a'])[0];
  // Weakness and Resistance on the illustration. One lights up when the opposing Active Pokémon has that type.
  const facing = side => player(oppositeSide(side))?.active;
  const hits = (list, pokemon) => (list || []).find(item => (pokemon?.meta?.types || []).includes(item.type));
  const signs = (card, side) => {
    const meta = card.meta || {}; if (meta.category !== 'Pokemon') return '';
    const front = side && facing(side);
    const line = (label, list, kind) => { const lit = hits(list, front), words = lit ? `. ${front.name} is ${lit.type}` : ''; return (list || []).length ? `<span data-kind="${kind}"${lit ? ' data-lit' : ''} aria-label="${escapeHtml(label + ' ' + list.map(item => item.type + ' ' + (item.value || '')).join(', ') + words)}"><small>${label}</small>${list.map(item => costIcons([item.type]) + `<b>${escapeHtml(String(item.value || '').replace(/^[-–]/, '−').replace(/^x/i, '×'))}</b>`).join('')}</span>` : `<span class="none"><small>${label}</small><b>none</b></span>`; };
    return `<span class="card-signs">${line('Weak', meta.weaknesses, 'weak')}${line('Resist', meta.resistances, 'resist')}</span>`;
  };
  // No name on a selected card: it is printed on the picture. It is only written when there is no picture.
  const picture = (card, side) => { const source = imageFor(card, 'high') || imageFor(card); return (source ? `<img src="${escapeHtml(source)}" alt="${escapeHtml(card.name)}">` : `<b>${escapeHtml(card.name)}</b>`) + signs(card, side); };
  const onBoard = (card, side) => [player(side)?.active, ...(player(side)?.bench || [])].includes(card);

  // What an attack would do right now, in one line, from the engine's own preview.
  const consequence = (side, pokemon, attack) => {
    let preview; try { preview = attackPreviewFor(side, pokemon, attack); } catch { return null; }
    if (!preview?.supported) return {text:preview?.reason || '', outcomes:[]};
    const outcomes = (preview.outcomes || []).filter(item => Number(item.damage) || item.selfDamage || item.knockout);
    if (!outcomes.length) return {text:'', outcomes:[]};
    const after = item => item.knockout ? item.targetName + ' is Knocked Out' : item.targetName + ' left with ' + item.remaining + ' HP';
    const targets = new Set(outcomes.map(item => item.targetName)), amounts = outcomes.map(item => Number(item.damage));
    const own = Number(outcomes[0].selfDamage) ? '. ' + outcomes[0].selfDamage + ' to itself' : '';
    let text;
    if (outcomes.length === 1) text = outcomes[0].damage + ' damage: ' + after(outcomes[0]) + own;
    else if (outcomes.length === 2 && outcomes.every(item => item.coinCount === 1)) text = [...outcomes].sort((x, y) => y.heads - x.heads).map(item => (item.heads ? 'Heads ' : 'Tails ') + item.damage + (item.knockout ? ' (Knock Out)' : '')).join(', ');
    else if (targets.size > 1 && new Set(amounts).size === 1) text = amounts[0] + ' damage to a Pokémon you choose';
    else text = Math.min(...amounts) + ' to ' + Math.max(...amounts) + ' damage' + (preview.unbounded ? ' or more' : '') + (outcomes.some(item => item.knockout) ? ', can Knock Out' : '');
    return {text, outcomes};
  };
  const status = (card, side) => {
    const total = card.meta?.category === 'Pokemon' ? Number(effectivePokemonHp(card)) : 0;
    if (!total || !onBoard(card, side)) return '';
    const left = Math.max(0, total - Number(card.damage || 0)), share = left / total;
    const energy = (card.energy || []).map(item => { const type = Object.keys(TYPE_ICON).find(name => item.name.includes(name)); return costIcons([type || 'Colorless']); }).join('');
    const conditions = (card.conditions || []).map(item => item.type[0].toUpperCase() + item.type.slice(1)).join(', ');
    return `<div class="now"><span class="now-hp"><b>${left}</b>/${total} HP</span><span class="track" aria-hidden="true"><i style="width:${share * 100}%;background:${share > .5 ? '#3f9e62' : share > .25 ? '#d99a1c' : '#cf4a3a'}"></i></span>${energy ? `<span class="now-energy" aria-label="${card.energy.length} Energy attached">${energy}</span>` : ''}${conditions ? `<em>${escapeHtml(conditions)}</em>` : ''}</div>`;
  };
  const passiveAttack = (card, side, attack) => {
    const result = game?.phase === 'play' && player(side)?.active === card ? consequence(side, card, attack) : null;
    return `<div class="move"><strong>${escapeHtml(attack.name)}</strong><span class="move-damage">${escapeHtml(String(attack.damage || ''))}</span><span class="move-cost">${costIcons(attack.cost || [])}</span>${attack.effect ? `<span class="effect">${prose(attack.effect)}</span>` : ''}${result?.outcomes.length ? `<span class="result">${escapeHtml(result.text)}</span>` : ''}</div>`;
  };
  // Everything below the picture that is not a button.
  const cardText = (card, side, withAttacks) => {
    const meta = card.meta || {};
    if (meta.category !== 'Pokemon') return meta.effect ? `<p class="effect">${prose(meta.effect)}</p>` : (meta.rules || []).map(rule => `<p class="effect">${prose(rule)}</p>`).join('');
    return (meta.abilities || []).map(item => `<div class="move ability"><strong><small>Ability</small> ${escapeHtml(item.name)}</strong><span class="effect">${prose(item.effect)}</span></div>`).join('') +
      (withAttacks ? (meta.attacks || []).map(attack => passiveAttack(card, side, attack)).join('') : '');
  };

  const face = make('button', {type:'button', id:'cardFocusArt', className:'play-card-art'}), panel = make('div', {id:'cardFocusPanel', className:'play-card-body'});
  const now = make('div', {id:'cardFocusInfo'}), text = make('div', {id:'cardFocusRules'}), tip = make('p', {id:'cardFocusTip'}, 'Or click a glowing Pokémon.');
  panel.append(now, text, ...cardMenu.children, tip, el('attackPreview'));
  cardMenu.append(face, panel); cardMenu.classList.add('play-card');
  const peek = make('section', {id:'cardPeek', className:'play-card', hidden:true}); peek.setAttribute('aria-label', 'Card'); cardMenu.after(peek);
  // A real close button, since the card covers much of a phone screen.
  const closer = () => { const button = make('button', {type:'button', className:'play-card-close', textContent:'×'}); button.setAttribute('aria-label', 'Close'); return button; };
  const closeMenu = closer(); cardMenu.append(closeMenu); closeMenu.addEventListener('click', event => { event.stopPropagation(); closeCardActionMenu(); });
  const hit = make('div', {id:'hitPreview', hidden:true}); hit.setAttribute('aria-hidden', 'true'); cardMenu.after(hit);
  const fill = (node, html) => { if (node.dataset.html !== html) { node.dataset.html = html; node.innerHTML = html; } };

  // Grow over the clicked card, choosing the spot that leaves both Active Pokémon and any legal targets in view.
  let pressed = null;
  window.addEventListener('pointerdown', event => { pressed = event.target.closest?.('[data-card],[data-hand-card],button') || null; }, true);
  const place = (node, anchor, targets = []) => {
    const from = anchor?.isConnected ? anchor.getBoundingClientRect() : {left:innerWidth / 2, right:innerWidth / 2, top:innerHeight / 2, bottom:innerHeight / 2, width:0, height:0};
    const width = node.offsetWidth, height = node.offsetHeight, edge = 8;
    const keep = [...document.querySelectorAll('.battle-active .slot-card')].filter(card => card !== anchor).map(card => [card.getBoundingClientRect(), 3]).concat(targets.map(card => [card.getBoundingClientRect(), 6]));
    const end = el('endTurnBtn'); if (end?.getClientRects().length) keep.push([end.getBoundingClientRect(), 1]);
    const middleX = from.left + from.width / 2, middleY = from.top + from.height / 2;
    let best = null;
    for (const x of [middleX - width / 2, from.left, from.right - width, from.right + edge, from.left - width - edge]) for (const y of [middleY - height / 2, from.bottom - height, from.top, from.top - height - edge]) {
      const left = Math.max(edge, Math.min(x, innerWidth - width - edge)), top = Math.max(edge, Math.min(y, innerHeight - height - edge));
      let cost = Math.hypot(left + width / 2 - middleX, top + height / 2 - middleY) * 45;
      for (const [box, weight] of keep) cost += weight * Math.max(0, Math.min(left + width, box.right) - Math.max(left, box.left)) * Math.max(0, Math.min(top + height, box.bottom) - Math.max(top, box.top));
      if (!best || cost < best.cost) best = {left, top, cost};
    }
    node.style.setProperty('--x', best.left + 'px'); node.style.setProperty('--y', best.top + 'px');
    node.style.setProperty('--from-x', middleX - best.left + 'px'); node.style.setProperty('--from-y', middleY - best.top + 'px');
    node.style.setProperty('--from-scale', Math.max(.25, Math.min(.9, from.width / width || .4)));
  };
  const grow = node => { node.classList.remove('grow'); void node.offsetWidth; node.classList.add('grow'); };
  const targetsFor = card => { const preview = selected?.zone === 'hand' && card ? handTargetPreview(card, selected.side) : null; const ids = new Set((preview?.targets || []).map(item => item.id)); return ids.size ? boardCardElements(preview.side).filter(node => ids.has(node.dataset.card)) : []; };
  const needsTarget = card => ['energy','evolve'].includes(handDragKind(card)) || String(card.meta?.trainerType || '').toLowerCase().includes('tool');

  let shownKey = '';
  const dressCard = () => {
    const card = findSelected();
    if (cardMenu.hidden || !card) { shownKey = ''; hit.hidden = true; return; }
    closePeek();
    const key = openCardActionKey, targets = targetsFor(card);
    cardMenu.classList.toggle('compact', selected.zone === 'hand' && needsTarget(card));
    cardMenu.classList.toggle('from-hand', selected.zone === 'hand');
    cardMenu.style.setProperty('--frame', frameColor(card));
    fill(face, picture(card, selected.side)); face.setAttribute('aria-label', 'See the full card: ' + card.name);
    fill(now, status(card, selected.side)); fill(text, cardText(card, selected.side, el('attackPanel').hidden));
    tip.hidden = !targets.length || !needsTarget(card);
    place(cardMenu, cardActionAnchor(), targets);
    if (key !== shownKey) { shownKey = key; panel.scrollTop = 0; grow(cardMenu); }
  };
  // The page offers "Play card" for Trainers on phones only; the expanded card needs it everywhere.
  const tapLayout = window.mobileMatchLayout, showCardMenu = window.renderCardActionMenu;
  let offerPlay = false;
  window.mobileMatchLayout = () => offerPlay || tapLayout();
  window.renderCardActionMenu = function () {
    offerPlay = true;
    try { showCardMenu.call(this); } finally { offerPlay = false; }
    dressCard();
  };
  // The same phone-only check guards the button itself.
  cardMenu.addEventListener('click', event => { if (event.target.closest('#mobilePlayTrainerBtn')) offerPlay = true; }, true);
  cardMenu.addEventListener('click', () => { offerPlay = false; });
  wrap('closeCardActionMenu', dressCard);
  wrap('positionCardActionMenu', () => { if (!cardMenu.hidden && findSelected()) place(cardMenu, cardActionAnchor(), targetsFor(findSelected())); });
  face.addEventListener('click', () => { const card = findSelected(); closeCardActionMenu(); openMatchCardZoom(card); });

  // Attack buttons: cost symbols, printed effect, and the result against the current board.
  let attackFacts = new Map();
  wrap('renderPlaymatAttackControls', (side, pokemon) => {
    attackFacts = new Map();
    const options = playmatAttackOptions(side, pokemon);
    for (const button of el('attackOptions').children) {
      const option = options.find(item => String(item.index) === button.dataset.attackIndex); if (!option) continue;
      const {attack, sourceName} = option, blocked = button.getAttribute('aria-disabled') === 'true', result = consequence(side, pokemon, attack);
      attackFacts.set(button.dataset.attackIndex, result);
      if (!button.querySelector('.move-cost')) {
        const line = button.querySelector('small'), cost = attack.cost || [];
        line.className = 'move-cost'; line.setAttribute('aria-label', cost.join(', ') || 'No Energy cost');
        line.innerHTML = (cost.length ? costIcons(cost) : 'Free') + (sourceName ? ' From ' + escapeHtml(sourceName) : '');
        if (typeof attack.effect === 'string' && attack.effect.trim()) { const effect = make('span', {className:'effect'}); effect.innerHTML = prose(attack.effect); button.append(effect); }
        button.append(make('span', {className:'result'}));
      }
      const reason = blocked ? actionUnavailableReason('attack', {side, pokemon, attack}) : '';
      const line = button.querySelector('.result'), words = reason || result?.text || '';
      // Super effective or resisted, against the Pokémon in front.
      const front = facing(side), typed = result?.outcomes?.some(item => item.targetName === front?.name), weak = typed && hits(front.meta?.weaknesses, pokemon), resisted = typed && !weak && hits(front.meta?.resistances, pokemon);
      const html = (weak || resisted) && !reason ? `<em data-kind="${weak ? 'weak' : 'resist'}">${weak ? 'Super effective' : 'Resisted'}</em> ${escapeHtml(words)}` : escapeHtml(words);
      if (line.dataset.html !== html) { line.dataset.html = html; line.innerHTML = html; }
      line.hidden = !words; line.classList.toggle('blocked', !!reason);
    }
  });
  // Pointing at an attack marks the opposing Active Pokémon with what would happen to it.
  const mark = button => {
    const result = button && button.getAttribute('aria-disabled') !== 'true' && attackFacts.get(button.dataset.attackIndex);
    const active = result && player(oppositeSide(selected?.side || 'you'))?.active, on = active && result.outcomes.filter(item => item.targetName === active.name);
    const node = on?.length && boardCardElements(oppositeSide(selected.side)).find(item => item.dataset.card === active.id);
    hit.hidden = !node; if (!node) return;
    const amounts = on.map(item => Number(item.damage)), low = Math.min(...amounts), high = Math.max(...amounts), box = node.getBoundingClientRect();
    hit.innerHTML = `<b>−${low === high ? high : low + ' to ' + high}</b>${on.every(item => item.knockout) ? '<span>Knock Out</span>' : on.length === 1 ? `<span>${on[0].remaining} HP left</span>` : ''}`;
    hit.style.left = box.left + box.width / 2 + 'px'; hit.style.top = box.top + box.height / 2 + 'px';
  };
  for (const type of ['pointerover','focusin']) el('attackOptions').addEventListener(type, event => mark(event.target.closest('.attack-option')));
  el('attackOptions').addEventListener('pointerleave', () => mark(null));
  el('attackOptions').addEventListener('focusout', () => mark(null));

  // The same card without actions. Yami waits while one of these is open during his turn.
  let peeking = null, closedKey = '', closedAt = 0;
  const drawPeek = () => {
    const {card, side, anchor} = peeking;
    peek.style.setProperty('--frame', frameColor(card));
    fill(peek, `<button type="button" class="play-card-art" aria-label="See the full card: ${escapeHtml(card.name)}">${picture(card, side)}</button><div class="play-card-body">${status(card, side)}${cardText(card, side, true)}</div><button type="button" class="play-card-close" aria-label="Close">×</button>`);
    place(peek, anchor);
  };
  const openPeek = (card, anchor) => {
    if (!card) return;
    peeking = {card, side:selected?.side || 'you', key:cardActionKey(selected), anchor};
    peek.hidden = false; peek.classList.toggle('from-hand', selected?.zone === 'hand'); drawPeek(); grow(peek); pauseYamiForInspector();
  };
  function closePeek() { if (!peeking) return; closedKey = peeking.key; closedAt = performance.now(); peeking = null; peek.hidden = true; if (!el('matchCardZoom').open) resumeYamiAfterInspection(); }
  document.addEventListener('pointerdown', event => { if (peeking && !peek.contains(event.target)) closePeek(); }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && peeking && !document.querySelector('dialog[open]')) { event.stopImmediatePropagation(); closePeek(); } }, true);
  window.addEventListener('resize', () => { if (peeking) drawPeek(); });
  peek.addEventListener('click', event => { if (event.target.closest('.play-card-close')) { closePeek(); return; } if (event.target.closest('.play-card-art') && peeking) { const {card} = peeking; openMatchCardZoom(card); closePeek(); } });
  wrap('render', () => { if (peeking) { if (peeking.anchor && !peeking.anchor.isConnected) peeking.anchor = cardActionAnchor() || null; drawPeek(); } });
  wrap('setView', () => closePeek());

  const zoom = el('matchCardZoom');
  wrap('openMatchCardZoom', card => { if (card) { const rules = el('matchCardZoomBody').querySelector('.inspector-rules'); rules.innerHTML = withSymbols(rules.innerHTML); } });
  let pressedOutside = false;
  const outside = event => { const box = zoom.getBoundingClientRect(); return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom; };
  const blank = event => event.target === el('matchCardZoomBody') || event.target === zoom || outside(event);
  zoom.addEventListener('pointerdown', event => { pressedOutside = blank(event); });
  zoom.addEventListener('click', event => { if (pressedOutside && blank(event)) zoom.close(); pressedOutside = false; });
  const readSelected = () => {
    if (layout.dataset.mobilePanel === 'inspector') setMobileMatchPanel(null);
    openPeek(findSelected(), cardActionAnchor() || pressed);
  };
  const chooseCard = window.selectCardForActions;
  window.selectCardForActions = function (next, keyboard) {
    const key = cardActionKey(next), again = key === openCardActionKey;
    if (key === closedKey && performance.now() - closedAt < 600) { closedKey = ''; return; }
    chooseCard.call(this, next, keyboard);
    if (!again && cardMenu.hidden && !activeBoardChoice && !activeCardChoice) readSelected();
  };
  wrap('inspectAttachedTool', readSelected);
  el('codexRow').addEventListener('click', event => { if (event.target.closest('[data-revealed-hand-card]') && selected?.zone === 'revealed-hand') readSelected(); });

  /* ---- End of a match on phones: the counters keep their place and open the revealed cards ---- */
  const reveal = make('dialog', {id:'revealSheet'}); reveal.setAttribute('aria-label', 'Revealed cards'); document.body.append(reveal);
  const revealList = (title, cards) => `<h2>${escapeHtml(title)}</h2><div class="reveal-cards">${cards.map(card => { const source = imageFor(card); return `<button type="button" data-reveal="${escapeHtml(card.id)}" aria-label="See ${escapeHtml(card.name)}">${source ? `<img src="${escapeHtml(source)}" alt="">` : escapeHtml(card.name)}</button>`; }).join('') || '<p>None left.</p>'}</div>`;
  let revealed = [];
  el('matchField').addEventListener('click', event => {
    const counter = tapLayout() && event.target.closest('.side-prizes,.mobile-yami-hand:not(.own-hand)');
    if (!counter || onlineDuelRoom || game?.phase !== 'finished' || game.matchCancelled || matchFinishPresentationBusy()) return;
    event.stopPropagation();
    const side = counter.closest('[data-board-side],#codexRow,#youRow')?.id === 'youRow' ? 'you' : 'codex', hand = side === 'codex' ? player(side).hand : [];
    revealed = [...hand, ...player(side).prizes].filter(Boolean);
    reveal.innerHTML = '<button type="button" class="btn small" data-reveal-close>Close</button>' + (side === 'codex' ? revealList('Yami’s hand', hand) : '') + revealList(side === 'codex' ? 'Yami’s Prizes' : 'Your Prizes', player(side).prizes.filter(Boolean));
    reveal.showModal();
  }, true);
  reveal.addEventListener('click', event => {
    const card = event.target.closest('[data-reveal]');
    if (card) openMatchCardZoom(revealed.find(item => item.id === card.dataset.reveal));
    else if (event.target === reveal || event.target.closest('[data-reveal-close]')) reveal.close();
  });

  /* ---- Move log: the card name is the link ---- */
  wrap('renderLog', () => {
    for (const button of document.querySelectorAll('.log-item .log-inspect')) {
      const name = button.textContent.replace(/^Inspect /, ''), line = button.parentElement;
      const link = make('button', {type:'button', className:'log-card'}, name); link.dataset.historyIndex = button.dataset.historyIndex;
      link.setAttribute('aria-label', 'See ' + name);
      const text = [...line.childNodes].find(node => node.nodeType === 3 && node.data.includes(name));
      line.querySelector('br')?.remove();
      if (text) { const rest = text.splitText(text.data.indexOf(name)); rest.data = rest.data.slice(name.length); rest.before(link); button.remove(); }
      else button.replaceWith(' ', link);
    }
    for (const group of document.querySelectorAll('.log-turn:not([data-side])')) dressTurn(group);
  });
  // Each move gets the picture of its card, or a small sign for what happened. The player is in the title of the turn, so not repeated.
  const LOG_SIGNS = {ko:'<path d="M12 2.5l2.6 5.6 6-1.2-3 5.4 4 4.6-6.1.5L12 22l-3.5-4.6-6.1-.5 4-4.6-3-5.4 6 1.2z"/>', prize:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.5 3.5 5M17 6h3c0 3-1 4.5-3.5 5M12 14v4M8 20h8"/>',
    attack:'<path d="M5 19L19 5M14 5h5v5M5 14l5 5"/>', energy:'<path d="M13 3L6 13h5l-1 8 8-11h-5z"/>', evolve:'<path d="M12 20V5M6 11l6-6 6 6"/>', draw:'<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M12 9v6M9 12h6"/>', switch:'<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
    heal:'<path d="M12 6v12M6 12h12"/>', coin:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/>', end:'<path d="M7 5v14M7 6h10l-2 3.5 2 3.5H7"/>', other:'<circle cx="12" cy="12" r="2.5"/>'};
  const logKind = (text, outcome) => outcome?.knockout || /Knocked Out/.test(text) ? 'ko' : outcome?.prizes || /took .*Prize/.test(text) ? 'prize' : /evolv/i.test(text) ? 'evolve' : /ended (its|their|the) turn/.test(text) ? 'end' : /\bheal/i.test(text) ? 'heal' : /\bdamage\b/.test(text) ? 'attack'
    : /\b(heads|tails|flip)/.test(text) ? 'coin' : /Energy attached|attached .*Energy/.test(text) ? 'energy' : /promoted|switched|retreat|Active Spot/i.test(text) ? 'switch' : /\bdr[ae]w/.test(text) ? 'draw' : 'other';
  function dressTurn(group) {
    const key = Number(group.dataset.logTurnGroup), side = key > 0 ? key % 2 ? game.firstPlayer : oppositeSide(game.firstPlayer) : 'none', name = player(side)?.name;
    group.dataset.side = side || 'none';
    const result = group.querySelector('.log-turn-outcome'); if (result) result.textContent = result.textContent.replace(/^· /, '');
    for (const item of group.querySelectorAll('.log-item')) {
      const entry = game.log[Number(item.dataset.entry)], line = item.querySelector(':scope > span'), first = line?.firstChild;
      if (!entry || !line) continue;
      const kind = item.dataset.kind = logKind(entry.message, entry.outcome), card = entry.reference?.card, source = card && imageFor(card);
      let sign;
      if (source) { sign = make('button', {type:'button', className:'log-sign log-card', tabIndex:-1}); sign.dataset.historyIndex = item.dataset.entry; sign.setAttribute('aria-hidden', 'true'); const art = make('img', {alt:'', loading:'lazy', decoding:'async'}); art.src = source; sign.append(art); }
      else { sign = make('i', {className:'log-sign'}); sign.setAttribute('aria-hidden', 'true'); sign.innerHTML = `<svg viewBox="0 0 24 24">${LOG_SIGNS[kind]}</svg>`; }
      item.prepend(sign);
      if (first?.nodeType !== 3) continue;
      if (name && first.data.startsWith(name + ' ')) first.data = first.data.slice(name.length).replace(/^ (· )?/, '');
      const what = /^([^:.]{3,26}): /.exec(first.data);
      if (what) { first.data = first.data.slice(what[0].length); line.prepend(make('small', {}, what[1])); }
      else first.data = first.data.replace(/^./, letter => letter.toUpperCase());
    }
  }
  el('matchActivityPanel').addEventListener('click', event => { if (event.target.closest('.log-card') && selected?.zone === 'history') readSelected(); });

  // The page closes the pop-up on pointerdown, so remember whether a hand card was waiting for a target.
  let handArmed = false;
  window.addEventListener('pointerdown', () => { handArmed = !!openCardActionKey && selected?.zone === 'hand'; }, true);
  const chooseBoard = window.selectBoard;
  window.selectBoard = function (side, zone, id, keyboard) {
    if (!coinPresentationPending && !visualTransitionBusy() && !activeBoardChoice && selected?.zone === 'hand' && findSelected() && (handArmed || openCardActionKey)) {
      handArmed = false;
      const target = boardCardElements(side).find(node => node.dataset.card === id && node.dataset.zone === zone);
      if (target && useMobileHandTarget(target)) return;
    }
    return chooseBoard.call(this, side, zone, id, keyboard);
  };
  // Keep legal targets glowing while a hand card is selected, not only while the pointer rests on it.
  const keepTargets = () => { const anchor = selected?.zone === 'hand' && openCardActionKey && cardActionAnchor(); if (anchor) showHandTargetPreview({target:anchor}); };
  wrap('selectHand', keepTargets);
  for (const type of ['pointerout','mouseout','focusout']) el('handCards').addEventListener(type, () => queueMicrotask(keepTargets));
  wrap('closeCardActionMenu', () => { if (!draggedHandCard) clearHandTargetPreview(); });

  /* ---- The table under the mat ----
     Everything here has a fixed place. Drawing happens on resize or a mood change, never during play. */
  const matPanel = el('playmatPanel'), field = el('matchField'), centre = el('battleCenter');
  const stadium = make('div', {id:'matStadium'}); stadium.setAttribute('aria-hidden', 'true'); for (const side of ['codex','you']) { const bar = make('i', {className:'turn-bar'}); bar.dataset.side = side; stadium.append(bar); } matPanel.prepend(stadium);
  // Yami's hand count, just under his cards. Toma's is just above his own.
  const yamiCount = make('div', {id:'yamiHandCount'}); yamiCount.innerHTML = 'Yami’s hand <small></small>';
  /* The log: the moves, then Yami's settings */
  const activity = el('matchActivityPanel'), keyMoves = make('button', {type:'button', id:'keyMovesBtn', className:'btn small'}, 'Key moves'); keyMoves.setAttribute('aria-pressed', 'false');
  keyMoves.title = 'Show only attacks, evolutions, Knock Outs and Prizes';
  keyMoves.addEventListener('click', () => { const on = keyMoves.getAttribute('aria-pressed') !== 'true'; keyMoves.setAttribute('aria-pressed', on); el('moveLog').toggleAttribute('data-key', on); el('moveLog').scrollTop = 0; });
  activity.querySelector('.side-heading-tools').prepend(keyMoves);
  activity.append(activity.querySelector('.chat-card'));

  /* ---- The end of a match: the result opens on the mat ---- */
  const result = make('section', {id:'matchResult', hidden:true}), summaryCard = el('matchSummaryCard'), summaryActions = summaryCard.querySelector('.summary-card-actions');
  result.setAttribute('role', 'dialog'); result.setAttribute('aria-labelledby', 'matchSummaryTitle'); result.append(summaryCard); matPanel.append(result);
  const finalScore = make('div', {id:'resultScore'}); finalScore.setAttribute('aria-label', 'Prizes taken'); el('matchSummaryMeta').before(finalScore);
  const seeMat = make('button', {type:'button', id:'seePlaymatBtn', className:'btn main'}, 'See the playmat'), toMenu = make('button', {type:'button', id:'resultMenuBtn', className:'btn main'}, 'Main menu');
  const showResult = make('button', {type:'button', id:'showResultBtn', className:'btn primary', hidden:true}, 'Show result'); document.querySelector('.end-turn-group').append(showResult);
  for (const id of ['revengeMatchBtn','matchCampaignBtn']) el(id).classList.add('primary', 'main'); el('viewMatchSummaryBtn').classList.remove('primary'); el('viewMatchSummaryBtn').textContent = 'Full summary';
  summaryActions.prepend(el('revengeMatchBtn'), el('matchCampaignBtn'), seeMat, toMenu, make('i', {className:'break'}));
  let resultMatch = null, resultOpen = false;
  const placeResult = () => { const ready = !summaryCard.hidden; result.hidden = !ready || !resultOpen; showResult.hidden = !ready; };
  seeMat.addEventListener('click', () => { resultOpen = false; placeResult(); showResult.focus({preventScroll:true}); });
  showResult.addEventListener('click', () => { resultOpen = true; placeResult(); seeMat.focus({preventScroll:true}); });
  toMenu.addEventListener('click', () => leave.click());
  result.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); seeMat.click(); } });
  wrap('renderMatchSummaryCard', () => {
    if (game?.phase !== 'finished') resultMatch = null;
    if (!summaryCard.hidden) {
      const title = game.matchCancelled ? 'Match cancelled' : game.winner === 'you' ? 'Victory!' : game.winner === 'codex' ? 'Yami wins' : 'Draw', taken = side => Math.max(0, 6 - player(side).prizes.length);
      const score = [['you','Toma'],['codex','Yami']].map(([side, name]) => `<span data-side="${side}">${name} took <b>${taken(side)}</b> ${taken(side) === 1 ? 'Prize' : 'Prizes'}</span>`).join('');
      if (el('matchSummaryTitle').textContent !== title) el('matchSummaryTitle').textContent = title;
      if (finalScore.dataset.score !== score) { finalScore.dataset.score = score; finalScore.innerHTML = score; }
      const id = game.matchHistory?.id ?? 'match';
      if (resultMatch !== id) { resultMatch = id; resultOpen = true; closeCardActionMenu(); if (layout.dataset.mobilePanel) setMobileMatchPanel(null); }
    }
    placeResult();
  });
  // Right of the pitch: Yami's Prizes, End turn, Toma's Prizes.
  const pitchSide = make('div', {id:'pitchSide'}), scores = {};
  for (const [side, name] of [['codex','Yami'], ['you','Toma']]) { const box = scores[side] = make('div', {className:'prize-score'}); box.innerHTML = `<small>${name} prizes</small><b></b>`; box.dataset.side = side; box.setAttribute('role', 'status'); }
  const pitchAction = make('div', {id:'pitchAction'}), lamps = make('div', {id:'turnLamps'}); lamps.setAttribute('role', 'status');
  lamps.innerHTML = [['energy','Energy'], ['supporter','Supporter'], ['retreat','Retreat']].map(([key, label]) => `<span data-lamp="${key}"><i></i>${label}</span>`).join('');
  const landmark = side => { const node = make('div', {className:'landmark'}); node.dataset.side = side; node.setAttribute('aria-hidden', 'true'); node.innerHTML = '<svg class="sculpture" viewBox="0 0 24 24"><use/></svg><span></span>'; return node; };
  const marks = {you:landmark('you'), codex:landmark('codex')};
  pitchSide.append(scores.codex, pitchAction, scores.you); field.append(yamiCount, pitchSide, marks.codex, marks.you);
  /* A Trainer stays on the mat while its effect resolves, then goes to the discard pile. It only shows what the engine does. */
  const stages = {you:null, codex:null}, stageHome = {};
  for (const side of ['codex','you']) { stageHome[side] = make('div', {className:'played-spot'}); stageHome[side].dataset.side = side; centre.append(stageHome[side]); }
  const quiet = () => prefersReducedPlaymatMotion();
  const travel = (node, point, away) => {
    if (quiet() || !point) return null;
    const box = node.getBoundingClientRect(), far = `translate(${point.x - box.left - box.width / 2}px,${point.y - box.top - box.height / 2}px) scale(.45)`;
    return node.animate(away ? [{transform:'none', opacity:1}, {transform:far, opacity:.35}] : [{transform:far, opacity:.35}, {transform:'none', opacity:1}], {duration:away ? 380 : 320, easing:'cubic-bezier(.3,.7,.3,1)', fill:away ? 'forwards' : 'none'});
  };
  const markHand = () => { const id = stages.you?.card.id; for (const node of el('handCards').querySelectorAll('[data-hand-card]')) node.toggleAttribute('data-on-mat', node.dataset.handCard === id); };
  const showStage = (side, card, from) => {
    if (stages[side]?.card.id === card.id) return;
    leaveStage(side);
    const node = make('div', {className:'played-card'}), image = imageFor(card, 'high') || imageFor(card);
    node.append(image ? Object.assign(new Image(), {src:image, alt:''}) : make('b', {}, card.name), make('span', {}, card.name));
    node.setAttribute('role', 'img'); node.setAttribute('aria-label', `${side === 'you' ? 'You' : 'Yami'} played ${card.name}`);
    stageHome[side].append(node); stages[side] = {card, node}; field.dataset.played = side; travel(node, from); if (side === 'you') markHand();
  };
  const leaveStage = (side, to = null) => {
    const stage = stages[side]; if (!stage) return; stages[side] = null; if (!stages.you && !stages.codex) delete field.dataset.played;
    if (side === 'you') markHand();
    const going = to && travel(stage.node, to, true); if (going) going.finished.then(() => stage.node.remove(), () => stage.node.remove()); else stage.node.remove();
  };
  const waiting = id => [activePlaymatEffect, ...playmatEffectQueue, ...playmatEffectBatches.flat()].some(effect => effect?.cardId === id && effect.fromZone === 'last-played');
  const settleStage = side => { const stage = stages[side]; if (!stage || waiting(stage.card.id)) return; leaveStage(side, cardMovementPoint(side, player(side)?.discard.some(card => card.id === stage.card.id) ? 'discard' : 'hand')); };
  // Yami's card is left of the Active Pokémon, Toma's is right. While his card is there, the panel for choosing cards opens on the left.
  const placeChoice = window.positionPlaymatChoice;
  window.positionPlaymatChoice = function (panel, ...rest) {
    const result = placeChoice.call(this, panel, ...rest), pitch = centre.getBoundingClientRect();
    panel.style.left = stages.you && roomy.matches && panel.classList.contains('card-choice-panel') ? Math.round(pitch.left + 8) + 'px' : '';
    return result;
  };
  const playedWrap = window.recordPlayedCard;
  window.recordPlayedCard = function (side, card, action, ...rest) {
    // Your own card goes to the mat at once, because its effect may ask you to choose first.
    if (side === 'you' && /^(Item|Supporter) played$/.test(action) && game?.phase === 'play' && card) showStage(side, card, cardMovementPoint(side, 'hand', card));
    return playedWrap.call(this, side, card, action, ...rest);
  };
  const playTrainer = window.playTrainerSelected;
  window.playTrainerSelected = async function (...args) { try { return await playTrainer.apply(this, args); } finally { settleStage('you'); } };
  // The card leaves for the discard pile last, after the draws and shuffles it caused.
  const commitMoves = window.queueCommittedCardMovements;
  window.queueCommittedCardMovements = function (previous, batch) {
    commitMoves.call(this, previous, batch);
    if (!batch) return;
    const last = batch.findIndex(effect => effect.fromZone === 'last-played'); if (last >= 0) batch.push(...batch.splice(last, 1));
    if (stages.you) { const first = batch.findIndex(effect => effect.cardId === stages.you.card.id && effect.destination === 'last-played'); if (first >= 0) batch.splice(first, 1); }
  };
  let staged = null;
  wrap('showNextPlaymatEffect', () => {
    const effect = activePlaymatEffect; if (effect === staged) return; staged = effect;
    if (!effect) { if (!window.effectResolutionPending) for (const side of ['you','codex']) leaveStage(side, stages[side] && cardMovementPoint(side, 'discard')); return; }
    if ([effect.destination, effect.fromZone].includes('last-played') && !effect.playedCue?.boardSwitch) for (const node of el('playmatEffects').querySelectorAll('.fx-moving-card,.fx-played-cue')) node.remove();
    if (effect.destination === 'last-played' && effect.cardId) showStage(effect.side, {id:effect.cardId, name:effect.name, ...(player(effect.side)?.discard.find(card => card.id === effect.cardId) || {})}, effect.from);
    else if (effect.fromZone === 'last-played' && stages[effect.side]?.card.id === effect.cardId) leaveStage(effect.side, effect.point);
  });
  wrap('clearPlaymatEffects', () => { if (!window.effectResolutionPending) for (const side of ['you','codex']) leaveStage(side); });
  wrap('setView', () => { for (const side of ['you','codex']) leaveStage(side); });
  // End turn sits beside the pitch, and the turn's free actions beside the turn itself, when there is room.
  const roomy = window.matchMedia('(min-width:1200px) and (min-height:571px)'), buttons = document.querySelector('.action-buttons'), turnControls = [el('openingMulliganBtn'), el('finishSetupBtn'), document.querySelector('.end-turn-group')];
  const wide = window.matchMedia('(min-width:1421px) and (min-height:571px)'), header = document.querySelector('#playmatPanel .arena-header');
  const placeTurnControls = () => { (roomy.matches ? pitchAction : buttons).append(...turnControls); (wide.matches ? header : matPanel).append(lamps); if (wide.matches) matPanel.append(el('handTitle')); else document.querySelector('.hand-head').prepend(el('handTitle')); };
  for (const query of [roomy, wide]) query.addEventListener('change', placeTurnControls); placeTurnControls();
  let tableKey = '';
  const drawTable = () => {
    if (layout.classList.contains('app-hidden')) return;
    const outer = stadium.getBoundingClientRect(), pitch = centre.getBoundingClientRect(), top = el('codexRow').getBoundingClientRect(), w = Math.round(outer.width), h = Math.round(outer.height);
    if (!w || !pitch.width) return;
    const aside = top.right <= pitch.left + 2, mid = {x:pitch.left - outer.left, y:pitch.top - outer.top, w:pitch.width, h:pitch.height, under:aside ? 0 : w < 1000 ? 4 : top.height * .8};
    const key = [w, h, ...Object.values(mid).map(Math.round), aside, root.dataset.mood].join(); if (key === tableKey) return; tableKey = key;
    const picture = hubStadium.table(w, h, mid, {phone:w < 1000, aside});
    stadium.style.backgroundImage = picture.base;
    for (const bar of stadium.children) bar.style.backgroundImage = picture.bars[bar.dataset.side];
  };
  let tableTimer; const askTable = () => { clearTimeout(tableTimer); tableTimer = setTimeout(drawTable, 60); };
  new ResizeObserver(askTable).observe(matPanel); addEventListener('hubmood', drawTable);
  const set = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };
  wrap('render', () => {
    if (!game) return;
    for (const side of ['you','codex']) {
      const p = player(side), deck = registeredDecks.find(item => item.id === game.deckIds?.[side]), look = deck && window.hubDeckLook?.(deck), color = look?.color || '#64798e', row = el(side + 'Row');
      if (row.style.getPropertyValue('--team') !== color) { row.style.setProperty('--team', color); marks[side].style.setProperty('--team', color); centre.style.setProperty('--team-' + side, color); marks[side].dataset.symbol = look?.symbol || 'colorless'; marks[side].querySelector('use').setAttribute('href', '#lobby-' + marks[side].dataset.symbol); }
      set(scores[side].lastChild, (p.prizes || []).filter(Boolean).length);
    }
    const names = ['you','codex'].map(side => registeredDecks.find(item => item.id === game.deckIds?.[side])?.name).filter(Boolean).join(' vs ').replace(/\[\w\] ?/g, ''); if (el('playmatTurnStatus').dataset.idle !== names) el('playmatTurnStatus').dataset.idle = names;
    const hand = player('codex').hand.length; set(yamiCount.querySelector('small'), hand + (hand === 1 ? ' card' : ' cards'));
    const me = player('you'), mine = game.phase === 'play' && game.turn === 'you', free = {energy:mine && !me.energyAttachedThisTurn, supporter:mine && !me.supporterPlayedThisTurn, retreat:mine && !me.retreatedThisTurn};
    for (const lamp of lamps.children) { const on = String(!!free[lamp.dataset.lamp]); if (lamp.dataset.on !== on) { lamp.dataset.on = on; lamp.setAttribute('aria-label', lamp.textContent + (on === 'true' ? ' still available' : ' not available')); } }
    markHand();
    centre.dataset.turn = stadium.dataset.turn = game.phase === 'play' ? game.turn : '';
    askTable();
  });
  /* The table lights up for attacks, Knock Outs and the end of the match; the symbol of the attacking deck comes alive. */
  const timers = new Map(), calm = () => !playmatEffectsEnabled || prefersReducedPlaymatMotion();
  const play = (node, name, ms) => { if (calm()) return; clearTimeout(timers.get(node)); delete node.dataset[name]; void node.offsetWidth; node.dataset[name] = ''; timers.set(node, setTimeout(() => delete node.dataset[name], ms)); };
  wrap('cheerArenaCrowd', finalCheer => play(stadium, 'cheer', finalCheer ? 3600 : 2000));
  let lastMove, lastTurn;
  // Both greet the start of a turn, then rest: nothing runs while the mat is still.
  wrap('render', () => { const turn = game?.phase === 'play' ? game.turnNumber + game.turn : ''; if (turn === lastTurn) return; lastTurn = turn; if (turn) { play(marks[game.turn], 'act', 1500); play(stadium, 'cheer', 1000); } });
  wrap('showNextPlaymatEffect', () => {
    const effect = activePlaymatEffect; if (!effect || effect === lastMove) return; lastMove = effect;
    if (!['attack','ability'].includes(effect.kind) || !marks[effect.side]) return;
    play(marks[effect.side], 'act', 1500);
    if (effect.kind === 'attack' && !('cheer' in stadium.dataset)) play(stadium, 'cheer', 1000);
  });

  /* ---- View changes ---- */
  const settings = el('playmatSettings'), settingsHome = document.querySelector('.top-actions');
  const syncView = view => {
    root.dataset.hubView = view; setMenu(false);
    if (view === 'match') toolbar.append(settings); else settingsHome.prepend(settings);
  };
  wrap('setView', () => syncView(layout.classList.contains('app-hidden') ? 'other' : 'match'));
  syncView(layout.classList.contains('app-hidden') ? 'other' : 'match');
  applyPanelLayout(); if (game) render();
})();
