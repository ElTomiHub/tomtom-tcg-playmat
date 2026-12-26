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

  /* ---- Crowd: original pixel trainers and creatures, all looking at the Active Pokémon ---- */
  const OUTLINE = '#182238';
  const heads = [
    ['....ooooo.....','...ohhhhhoo...','..ohhhhhhhho..','..ohhhhhHHHHo.','..okkssssooo..','..oksssesseo..','..oksssesseo..','...osssssso...','....oooooo....'],
    ['...oooooo.....','..okkkkkkoo...','.okkkkkkkkko..','.okkkkkssksoo.','.okkkssssssso.','.okkkssesseo..','.okkosseSseo..','.oko.ossssso..','..o...ooooo...'],
    ['..o.oo.oo.....','.okokkokkoo...','..okkkkkkkko..','.okkkkkkkkso..','..okkssssssso.','..okssesseso..','..oksssessseo.','...osssssso...','....oooooo....']];
  const body = ['...occcccco...','..osccCCccso..','..oocccCccoo..','...occcccco...'];
  const bodyUp = ['...occcccco...','...occCCcco...','...occcCcco...','...occcccco...'];
  const beasts = [
    ['...oo....oo...','...owo..owo...','...occoocco...','..occcccccco..','.occcccccccco.','.occccecceco..','.occcceccecco.','.occccccccwco.','.occccwwwwcco.','.oCcccwwwwcco.','.oCCccwwwwco..','..oCCcccccco..','...oooooooo...'],
    ['..ooo.........','.occcooooo....','.occccccccoo..','.oCcoccccccco.','.oCcoccecceco.','.oCcoccecceco.','..ooccccccwwo.','...occcccwwo..','..occccwwwco..','..oCcccwwwcco.','..oCCccwwwco..','...oCCcccco...','....ooooooo...'],
    ['.....ooo......','....owwwo.....','...oowwwooo...','..occcccccco..','.occcccccccco.','.occcceccceco.','.occcceccceco.','.owcccccccco..','.owwccccccco..','..owccccccco..','..oCCccccco...','...oCCccco....','....ooooo.....']];
  const arms = ['.oo........oo.','osso......osso','.oso......oso.','.oso......oso.','..oso....oso..'];
  const shirts = [['#4f94c9','#38709f'],['#e0b04e','#b3852f'],['#c86a63','#9b4a48'],['#5fa87c','#437d5b'],['#8a7cc0','#665a97']];
  const furs = [['#6fb8b0','#4b8c88'],['#b79ad4','#8c70ab'],['#e39a76','#b87152']], skins = ['#f2cda4','#d3a074','#94633f'], hairs = ['#3a3140','#6b4430','#c4934c','#54688c'];
  const paint = (map, top, colors) => map.map((row, y) => [...row].map((key, x) => colors[key] ? `<rect x="${x}" y="${y + top}" width="1.02" height="1.02" fill="${colors[key]}"/>` : '').join('')).join('');
  const sprite = content => `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 15 15" shape-rendering="crispEdges">' + content + '</svg>')}")`;
  const fans = Array.from({length:24}, (_, i) => {
    if (i % 4 === 3) {
      const n = (i - 3) / 4, fur = furs[(n * 2 + (n > 2 ? 1 : 0)) % 3], colors = {c:fur[0],C:fur[1],w:'#f1e8d2',e:OUTLINE,o:OUTLINE}, drawing = paint(beasts[n % 3], 1, colors);
      return [sprite(drawing), sprite(paint(arms, 4, {s:fur[0],o:OUTLINE}) + drawing)];
    }
    const shirt = shirts[i % 5], hat = shirts[(i * 3 + 1) % 5], skin = skins[(i * 2) % 3], colors = {c:shirt[0],C:shirt[1],h:hat[0],H:hat[1],k:hairs[(i * 3) % 4],s:skin,S:skin,e:OUTLINE,o:OUTLINE}, head = paint(heads[i % 3], 1, colors);
    return [sprite(paint(body, 10, colors) + head), sprite(paint(arms, 6, {s:skin,o:OUTLINE}) + paint(bodyUp, 10, colors) + head)];
  });
  const crowd = document.querySelector('#battleCenter .arena-crowd');
  crowd?.querySelectorAll(':scope > div').forEach(stand => { while (stand.children.length < 130) stand.append(document.createElement('span')); });
  crowd?.querySelectorAll('span').forEach((fan, i) => {
    const [calm, up] = fans[(i * 7 + (i >> 3) * 5) % fans.length];
    fan.style.setProperty('--fan', calm); fan.style.setProperty('--fan-up', up);
  });
  let cheerTimer;
  wrap('cheerArenaCrowd', finalCheer => {
    if (!crowd) return;
    crowd.dataset.cheer = ''; clearTimeout(cheerTimer);
    cheerTimer = setTimeout(() => delete crowd.dataset.cheer, finalCheer ? 3200 : 1600);
  });

  /* ---- LED board announces each attack ---- */
  const shout = make('div', {id:'arenaShout', hidden:true}); el('arenaRibbon').append(shout);
  let shoutTimer, lastShout;
  wrap('showNextPlaymatEffect', () => {
    const effect = activePlaymatEffect;
    if (effect?.kind !== 'attack' || effect === lastShout) return;
    lastShout = effect; shout.textContent = effect.attack + '!'; shout.hidden = false;
    clearTimeout(shoutTimer); shoutTimer = setTimeout(() => { shout.hidden = true; }, 2400);
  });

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
  const details = make('button', {id:'cardMenuDetailsBtn', className:'btn small', type:'button'}, 'See card');
  details.addEventListener('click', () => { const card = findSelected(); closeCardActionMenu(); openMatchCardZoom(card); }); el('closeCardActionMenu').before(details);
  layout.addEventListener('click', event => { if (event.target === layout && layout.dataset.mobilePanel) setMobileMatchPanel(null, true); });

  /* ---- Clicked card opens large, with its attacks and Abilities as buttons ---- */
  const cardMenu = el('cardActionMenu');
  const focusArt = make('div', {id:'cardFocusArt'}), focusPanel = make('div', {id:'cardFocusPanel'}), focusInfo = make('div', {id:'cardFocusInfo'}), focusRules = make('div', {id:'cardFocusRules'});
  focusPanel.append(focusInfo, ...cardMenu.children, focusRules, el('attackPreview'));
  cardMenu.append(focusArt, focusPanel);
  const scrim = make('div', {id:'cardFocusScrim'}); cardMenu.before(scrim);
  const TYPE_ICON = {Fire:['#e8623f','fire'], Water:['#3fa4ea','water'], Grass:['#52b46a','grass'], Lightning:['#f2c53d','lightning'], Psychic:['#ab6fe0','psychic'], Fighting:['#d1814a','fighting'],
    Darkness:['#4f8798','darkness'], Metal:['#94aabd','metal'], Dragon:['#d0a544','dragon'], Colorless:['#dfe5ec','colorless'], Fairy:['#e07fb5','fairy']};
  const costIcons = cost => cost.map(type => { const [color, name] = TYPE_ICON[type] || TYPE_ICON.Colorless; return `<i class="cost" style="--type:${color}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#lobby-${name}"/></svg></i>`; }).join('');
  // Printed text writes Energy as {L}; show the symbol instead.
  const LETTER = {G:'Grass', R:'Fire', W:'Water', L:'Lightning', P:'Psychic', F:'Fighting', D:'Darkness', M:'Metal', N:'Dragon', C:'Colorless', Y:'Fairy'};
  const withSymbols = html => html.replace(/\{([GRWLPFDMNCY])\}/g, (match, letter) => `<span class="energy-word">${costIcons([LETTER[letter]])}<span>${LETTER[letter]}</span></span>`);
  const cardArt = card => { const source = imageFor(card, 'high') || imageFor(card); return source ? `<img src="${escapeHtml(source)}" alt="${escapeHtml(card.name)}">` : `<span>${escapeHtml(card.name)}</span>`; };
  // Name, remaining HP, conditions and matchup, shared by the action view and the read-only view.
  const cardInfo = card => {
    const meta = card.meta || {}, total = meta.category === 'Pokemon' ? Number(effectivePokemonHp(card)) : 0;
    const left = Math.max(0, total - Number(card.damage || 0)), share = total ? left / total : 0;
    const traits = value => (value || []).map(entry => typeof entry === 'string' ? entry : [entry.type, entry.value].filter(Boolean).join(' ')).join(', ');
    const facts = [traits(meta.weaknesses) && 'Weakness ' + traits(meta.weaknesses), traits(meta.resistances) && 'Resistance ' + traits(meta.resistances), total && 'Retreat ' + (Number(meta.retreat) || 0)].filter(Boolean);
    const energy = new Map(); for (const item of card.energy || []) energy.set(item.name, (energy.get(item.name) || 0) + 1);
    const lines = [...energy].map(([name, count]) => count + ' ' + name).concat((card.conditions || []).map(item => item.type[0].toUpperCase() + item.type.slice(1)));
    return `<h2>${escapeHtml(card.name)}</h2>` + (total ? `<div class="ui-hp"><strong>${left} HP</strong><span>of ${total}</span><span class="ui-hp-track" aria-hidden="true"><i style="--hp:${share * 100}%;--hp-color:${share > .5 ? '#86dfa0' : share > .25 ? '#f5c75c' : '#ff9a8a'}"></i></span></div>` : '') +
      (lines.length ? `<p class="held">${escapeHtml(lines.join(' · '))}</p>` : '') + (facts.length ? `<p>${escapeHtml(facts.join(' · '))}</p>` : '');
  };
  const needsTarget = card => ['energy','evolve'].includes(handDragKind(card)) || String(card.meta?.trainerType || '').toLowerCase().includes('tool');
  let scrimTimer;
  const showScrim = open => {
    clearTimeout(scrimTimer); scrim.classList.toggle('open', open);
    // Stay in place for a moment after closing, so the tap that closes the card does not also press what is under it.
    if (open) scrim.hidden = false; else scrimTimer = setTimeout(() => { scrim.hidden = true; }, 350);
  };
  scrim.hidden = true;
  const dressCard = () => {
    const card = findSelected(), open = !cardMenu.hidden && !!card, big = open && !(selected.zone === 'hand' && needsTarget(card));
    const changed = cardMenu.classList.contains('big') !== big;
    cardMenu.classList.toggle('big', big);
    if (scrim.classList.contains('open') !== big) showScrim(big);
    if (!big) return;
    if (focusArt.dataset.card !== card.id) { focusArt.dataset.card = card.id; focusArt.innerHTML = cardArt(card); }
    const info = cardInfo(card); if (focusInfo.dataset.html !== info) { focusInfo.dataset.html = info; focusInfo.innerHTML = info; }
    const meta = {...card.meta, attacks:el('attackPanel').hidden ? card.meta?.attacks : []};
    const text = meta.effect || meta.abilities?.length || meta.attacks?.length || meta.rules?.length ? withSymbols(inspectorRulesMarkup(meta, String(card.language || meta.language || '').toLowerCase())) : '';
    if (focusRules.dataset.html !== text) { focusRules.dataset.html = text; focusRules.innerHTML = text; }
    if (changed) focusPanel.scrollTop = 0;
  };
  // The page offers "Play card" for Trainers on phones only; the large view needs it everywhere.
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
  // The empty space beside the picture counts as outside.
  cardMenu.addEventListener('pointerdown', event => { if (event.target === cardMenu) closeCardActionMenu(); });
  wrap('closeCardActionMenu', dressCard);
  wrap('renderPlaymatAttackControls', (side, pokemon) => {
    const options = playmatAttackOptions(side, pokemon);
    for (const button of el('attackOptions').children) {
      const option = options.find(item => String(item.index) === button.dataset.attackIndex);
      if (!option || button.querySelector('.cost,.effect')) continue;
      const line = button.querySelector('small'), cost = option.attack.cost || [];
      line.setAttribute('aria-label', cost.join(', ') || 'No Energy cost');
      line.innerHTML = (cost.length ? costIcons(cost) : 'Free') + (option.sourceName ? ' From ' + escapeHtml(option.sourceName) : '');
      if (typeof option.attack.effect === 'string' && option.attack.effect.trim()) { const effect = make('span', {className:'effect'}); effect.innerHTML = withSymbols(escapeHtml(option.attack.effect)); button.append(effect); }
    }
  });
  // Cards with nothing to play (Yami's cards, or yours on Yami's turn) open the same large view to read.
  const zoom = el('matchCardZoom');
  wrap('openMatchCardZoom', card => { if (card) { const rules = el('matchCardZoomBody').querySelector('.inspector-rules'); rules.innerHTML = withSymbols(rules.innerHTML); const info = make('div', {className:'zoom-info'}); info.innerHTML = cardInfo(card); rules.prepend(info); } });
  let pressedOutside = false;
  const outside = event => { const box = zoom.getBoundingClientRect(); return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom; };
  const blank = event => event.target === el('matchCardZoomBody') || event.target === zoom || outside(event);
  zoom.addEventListener('pointerdown', event => { pressedOutside = blank(event); });
  zoom.addEventListener('click', event => { if (pressedOutside && blank(event)) zoom.close(); pressedOutside = false; });
  const readSelected = () => {
    if (layout.dataset.mobilePanel === 'inspector') setMobileMatchPanel(null);
    const card = findSelected();
    if (card && !zoom.open && (mobileMatchLayout() || layout.dataset.inspector === 'hidden')) openMatchCardZoom(card);
  };
  const chooseCard = window.selectCardForActions;
  window.selectCardForActions = function (next, keyboard) {
    const again = cardActionKey(next) === openCardActionKey;
    chooseCard.call(this, next, keyboard);
    if (!again && cardMenu.hidden && !activeBoardChoice && !activeCardChoice) readSelected();
  };
  wrap('inspectAttachedTool', readSelected);
  el('codexRow').addEventListener('click', event => { if (event.target.closest('[data-revealed-hand-card]') && selected?.zone === 'revealed-hand') readSelected(); });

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

  // On phones, a hand card that needs a target keeps its pop-up low so the board stays visible.
  wrap('positionCardActionMenu', () => {
    const menu = el('cardActionMenu');
    if (menu.hidden || !mobileMatchLayout() || selected?.zone !== 'hand' || !needsTarget(findSelected())) return;
    menu.style.setProperty('--card-menu-top', window.innerHeight - menu.offsetHeight - 8 + 'px');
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
