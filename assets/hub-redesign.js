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
  // Printed text writes Energy as {L}; show the symbol instead.
  const LETTER = {G:'Grass', R:'Fire', W:'Water', L:'Lightning', P:'Psychic', F:'Fighting', D:'Darkness', M:'Metal', N:'Dragon', C:'Colorless', Y:'Fairy'};
  const withSymbols = html => html.replace(/\{([GRWLPFDMNCY])\}/g, (match, letter) => `<span class="energy-word">${costIcons([LETTER[letter]])}<span>${LETTER[letter]}</span></span>`);
  const prose = text => withSymbols(escapeHtml(String(text || '')));
  const frameColor = card => (TYPE_ICON[card.meta?.types?.[0]] || ['#c9b98a'])[0];
  // Weakness, Resistance and Retreat, as small signs on the illustration.
  const signs = card => {
    const meta = card.meta || {}; if (meta.category !== 'Pokemon') return '';
    const line = (label, list) => (list || []).length ? `<span aria-label="${label} ${escapeHtml(list.map(item => item.type + ' ' + (item.value || '')).join(', '))}"><small>${label}</small>${list.map(item => costIcons([item.type]) + `<b>${escapeHtml(String(item.value || '').replace(/^[-–]/, '−').replace(/^x/i, '×'))}</b>`).join('')}</span>` : `<span class="none"><small>${label}</small><b>none</b></span>`;
    return `<span class="card-signs">${line('Weak', meta.weaknesses)}${line('Resist', meta.resistances)}</span>`;
  };
  const picture = card => { const source = imageFor(card, 'high') || imageFor(card); return (source ? `<img src="${escapeHtml(source)}" alt="">` : `<b>${escapeHtml(card.name)}</b>`) + signs(card) + '<span class="see-full">Full card</span>'; };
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
    fill(face, picture(card)); face.setAttribute('aria-label', 'See the full card: ' + card.name);
    fill(now, `<h3>${escapeHtml(card.name)}</h3>` + status(card, selected.side)); fill(text, cardText(card, selected.side, el('attackPanel').hidden));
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
      if (line.textContent !== words) line.textContent = words;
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
    fill(peek, `<button type="button" class="play-card-art" aria-label="See the full card: ${escapeHtml(card.name)}">${picture(card)}</button><div class="play-card-body"><h3>${escapeHtml(card.name)}</h3>${status(card, side)}${cardText(card, side, true)}</div><button type="button" class="play-card-close" aria-label="Close">×</button>`);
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
  wrap('openMatchCardZoom', card => { if (card) { const rules = el('matchCardZoomBody').querySelector('.inspector-rules'); rules.innerHTML = `<h2>${escapeHtml(card.name)}</h2>` + withSymbols(rules.innerHTML); } });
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
    const counter = tapLayout() && event.target.closest('.side-prizes,.mobile-yami-hand');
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
  });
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

  /* ---- The stadium around the mat ----
     Everything here has a fixed place. Drawing happens on resize or a mood change, never during play. */
  const matPanel = el('playmatPanel'), field = el('matchField'), centre = el('battleCenter');
  const stadium = make('div', {id:'matStadium'}); stadium.setAttribute('aria-hidden', 'true'); stadium.append(make('i', {className:'fans'}), make('i', {className:'fans'})); matPanel.prepend(stadium);
  const plate = make('div', {id:'yamiPlate'}); plate.innerHTML = '<i class="face yami"></i><span><strong>Yami</strong><small></small></span>'; menuButton.after(plate);
  const score = make('div', {id:'prizeScreen'}); score.setAttribute('role', 'status');
  score.innerHTML = '<small>Yami</small><b data-side="codex"></b><small>Prizes left</small><b data-side="you"></b><small>Toma</small>';
  const pitchAction = make('div', {id:'pitchAction'}), lamps = make('div', {id:'turnLamps'}); lamps.setAttribute('role', 'status');
  lamps.innerHTML = [['energy','Energy'], ['supporter','Supporter'], ['retreat','Retreat']].map(([key, label]) => `<span data-lamp="${key}"><i></i>${label}</span>`).join('');
  const landmark = side => { const node = make('div', {className:'landmark'}); node.dataset.side = side; node.setAttribute('aria-hidden', 'true'); node.innerHTML = '<svg class="sculpture" viewBox="0 0 24 24"><use/></svg><span></span>'; return node; };
  const marks = {you:landmark('you'), codex:landmark('codex')};
  field.append(score, pitchAction, marks.codex, marks.you);
  /* The cards each player used during their latest turn, beside the Active Pokémon. It reads the move log, so Undo and reloading keep it right. */
  const USED = / · (Item played|Supporter played|Stadium played|Played to Bench|Evolution|Tool attached|Energy attached): /, SHOWN = 5;
  const usedPanel = side => { const node = make('section', {className:'used-cards'}); node.dataset.side = side; node.innerHTML = '<h3></h3><div></div><p></p>'; centre.append(node); return node; };
  const used = {codex:usedPanel('codex'), you:usedPanel('you')};
  const drawUsed = side => {
    const plays = (game.log || []).filter(entry => entry.reference?.side === side && entry.reference.card && USED.test(entry.message)), turn = plays[0]?.turn, cards = plays.filter(entry => entry.turn === turn), node = used[side];
    const key = [game.phase === 'setup', turn, cards.length, cards[0]?.message, cards[0]?.reference.card.id].join(); if (node.dataset.key === key) return; node.dataset.key = key;
    const [title, fan, caption] = node.children, who = side === 'you' ? 'You' : 'Yami';
    title.textContent = cards.length ? `${who} · Turn ${turn}` : who;
    caption.textContent = cards.length ? cards[0].message.match(USED)[1] + ': ' + cards[0].reference.card.name + (cards.length > SHOWN ? ` · ${cards.length} cards used` : '') : 'Cards used will show here';
    fan.replaceChildren(...cards.slice(0, SHOWN).reverse().map((entry, i, list) => {
      const card = entry.reference.card, image = imageFor(card), button = make('button', {type:'button', title:card.name}); button.style.setProperty('--n', i); if (i === list.length - 1) button.dataset.last = '';
      button.setAttribute('aria-label', `${entry.message.match(USED)[1]}: ${card.name}. View card`);
      if (image) button.append(Object.assign(new Image(), {src:image, alt:''})); else button.textContent = card.name;
      button.addEventListener('click', event => { event.stopPropagation(); openMatchCardZoom(card); });
      return button;
    }));
  }; el('handCards').closest('.hand-panel').prepend(lamps);
  // End turn is the right-hand screen of the stadium when there is room for it.
  const roomy = window.matchMedia('(min-width:1200px) and (min-height:571px)'), buttons = document.querySelector('.action-buttons'), turnControls = [el('openingMulliganBtn'), el('finishSetupBtn'), document.querySelector('.end-turn-group')];
  const placeTurnControls = () => { (roomy.matches ? pitchAction : buttons).append(...turnControls); };
  roomy.addEventListener('change', placeTurnControls); placeTurnControls();
  let bowlKey = '';
  const drawBowl = () => {
    if (layout.classList.contains('app-hidden')) return;
    const outer = stadium.getBoundingClientRect(), top = el('codexRow').getBoundingClientRect(), low = el('youRow').getBoundingClientRect(), w = Math.round(outer.width), h = Math.round(outer.height);
    if (!w || !top.width) return;
    const phone = w < 1000, pad = phone ? 5 : 10, box = {x:top.left - outer.left - pad, y:top.top - outer.top - pad, w:top.width + pad * 2, h:low.bottom - top.top + pad * 2, r:phone ? 26 : 58};
    const key = [w, h, box.x, box.y, box.w, box.h, root.dataset.mood].map(value => typeof value === 'number' ? Math.round(value) : value).join(); if (key === bowlKey) return; bowlKey = key;
    const picture = hubStadium.bowl(w, h, box, phone ? {gap:10, start:22, groups:1} : {gap:12, start:34});
    stadium.style.backgroundImage = picture.base;
    [...stadium.children].forEach((fans, i) => { fans.style.backgroundImage = picture.crowd[i] || 'none'; });
  };
  let bowlTimer; const askBowl = () => { clearTimeout(bowlTimer); bowlTimer = setTimeout(drawBowl, 60); };
  new ResizeObserver(askBowl).observe(matPanel); addEventListener('hubmood', drawBowl);
  const set = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };
  wrap('render', () => {
    if (!game) return;
    for (const side of ['you','codex']) {
      const p = player(side), deck = registeredDecks.find(item => item.id === game.deckIds?.[side]), look = deck && window.hubDeckLook?.(deck), color = look?.color || '#64798e', row = el(side + 'Row');
      if (row.style.getPropertyValue('--team') !== color) { row.style.setProperty('--team', color); marks[side].style.setProperty('--team', color); centre.style.setProperty('--team-' + side, color); marks[side].dataset.symbol = look?.symbol || 'colorless'; marks[side].querySelector('use').setAttribute('href', '#lobby-' + marks[side].dataset.symbol); }
      set(score.querySelector(`[data-side="${side}"]`), (p.prizes || []).filter(Boolean).length);
    }
    const hand = player('codex').hand.length; set(plate.querySelector('small'), hand + (hand === 1 ? ' card in hand' : ' cards in hand'));
    const me = player('you'), mine = game.phase === 'play' && game.turn === 'you', free = {energy:mine && !me.energyAttachedThisTurn, supporter:mine && !me.supporterPlayedThisTurn, retreat:mine && !me.retreatedThisTurn};
    for (const lamp of lamps.children) { const on = String(!!free[lamp.dataset.lamp]); if (lamp.dataset.on !== on) { lamp.dataset.on = on; lamp.setAttribute('aria-label', lamp.textContent + (on === 'true' ? ' still available' : ' not available')); } }
    for (const side of ['you','codex']) { drawUsed(side); marks[side].toggleAttribute('data-turn', game.phase === 'play' && game.turn === side); }
    centre.dataset.turn = game.phase === 'play' ? game.turn : '';
    askBowl();
  });
  /* The crowd jumps for attacks, Knock Outs and the end of the match; the symbol of the attacking deck comes alive. */
  const timers = new Map(), calm = () => !playmatEffectsEnabled || prefersReducedPlaymatMotion();
  const play = (node, name, ms) => { if (calm()) return; clearTimeout(timers.get(node)); delete node.dataset[name]; void node.offsetWidth; node.dataset[name] = ''; timers.set(node, setTimeout(() => delete node.dataset[name], ms)); };
  wrap('cheerArenaCrowd', finalCheer => play(stadium, 'cheer', finalCheer ? 3600 : 2000));
  let lastMove;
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
