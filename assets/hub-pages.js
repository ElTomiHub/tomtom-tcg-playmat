// Hub pages: Play screen, deck picker, and the Decks, Cards, Stats and Campaign layouts.
// Works on top of the existing page controls: every action goes through the original selects and buttons.
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.hubUi !== '2') return;
  const el = id => document.getElementById(id);
  const esc = value => escapeHtml(String(value ?? ''));
  const wrap = (name, after) => {
    const original = window[name];
    if (typeof original !== 'function') return;
    window[name] = function (...args) {
      const result = original.apply(this, args);
      try { after(result, args); } catch (error) { console.error(name, error); }
      return result;
    };
  };
  const make = (tag, props = {}, html = '') => { const node = Object.assign(document.createElement(tag), props); if (html) node.innerHTML = html; return node; };
  const change = (select, value) => { select.value = value; select.dispatchEvent(new Event('change', {bubbles:true})); };
  const plural = (count, one, many = one + 's') => count + ' ' + (count === 1 ? one : many);
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* A remembered filter is optional. */ } }
  };

  /* ---- What a deck looks like ---- */
  const TYPE = {Fire:['#9e3a26','fire'], Water:['#1f5f9e','water'], Grass:['#2c6b41','grass'], Lightning:['#7d6107','lightning'], Psychic:['#6b3f99','psychic'],
    Fighting:['#8a4a22','fighting'], Darkness:['#2f4f63','darkness'], Metal:['#4a5f73','metal'], Dragon:['#7a5a16','dragon'], Colorless:['#4f5d70','colorless'], Fairy:['#92406f','psychic']};
  const CATEGORIES = [['Toma','T','#5cd0f5'], ['A','A','#ffae66'], ['R','R','#cdb0ff'], ['Master','M','#86dfa0'], ['','Other','#c3d3ea']];
  const looks = new Map();
  const deckById = id => registeredDecks.find(deck => deck.id === id);
  const deckLook = deck => {
    const key = [deck.id, deck.coverCardId, (deck.coverImage || '').length, deck.decklist.length, registeredCards.length].join('|');
    if (looks.has(key)) return looks.get(key);
    const cards = parseDeck(deck.decklist).cards.map(registeredCardForPrint).filter(Boolean);
    const cover = cards.find(card => card.id === deck.coverCardId && card.meta?.types?.length) || null;
    const tally = {};
    for (const card of cards) for (const type of card.meta?.types || []) if (type !== 'Colorless') tally[type] = (tally[type] || 0) + 1;
    const type = cover?.meta.types[0] || Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Colorless';
    const [color, symbol] = TYPE[type] || TYPE.Colorless;
    const look = {color, symbol, image:resolveDeckCoverImage(deck), custom:!!deck.coverImage, ready:deckReadiness(deck).canStart};
    looks.set(key, look);
    return look;
  };
  wrap('refreshDeckReadinessUi', () => looks.clear());
  const record = (deck, side) => { const stats = deckStats[deck.id]?.bySide?.[side]; return {w:stats?.wins || 0, l:stats?.losses || 0, d:stats?.draws || 0}; };
  const recordLong = ({w, l, d}) => w + l + d ? plural(w, 'win') + ', ' + plural(l, 'loss', 'losses') + (d ? ', ' + plural(d, 'draw') : '') : 'No games yet';
  const recordShort = ({w, l}) => w + l ? w + 'W ' + l + 'L' : 'New';
  const category = deck => CATEGORIES.find(([key]) => key === (DECK_CATEGORIES.includes(deck.category) ? deck.category : ''));
  const badge = deck => { const [, short, color] = category(deck); return short === 'Other' ? '' : `<b class="hub-cat" style="--cat:${color}">${short}</b>`; };
  const symbol = look => `<svg class="hub-symbol" viewBox="0 0 24 24" aria-hidden="true"><use href="#lobby-${look.symbol}"/></svg>`;
  const art = look => look.image ? `<span class="hub-art${look.custom ? ' custom' : ''}"><img src="${esc(look.image)}" alt="" loading="lazy"></span>` : '';

  /* ---- Header and settings ---- */
  const titles = {menu:'Play', setup:'New match', decks:'Decks', library:'Cards', statistics:'Stats', campaign:'Campaign'};
  const topbar = document.querySelector('.topbar');
  const title = make('h1', {id:'hubTitle'});
  const back = make('button', {id:'hubBack', type:'button', className:'hub-icon-btn', hidden:true}, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
  back.setAttribute('aria-label', 'Back to Play');
  topbar.prepend(back, title);
  back.addEventListener('click', () => setView('menu'));
  el('playmatSettingsLabel').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg><span>Settings</span>';
  const report = make('button', {type:'button', className:'btn small', textContent:'Report a problem'});
  report.addEventListener('click', () => { el('playmatSettings').open = false; openProblemReport(); });
  document.querySelector('.playmat-settings-actions').append(report);
  const build = el('yamiBuildLabel');
  if (build) { const version = document.querySelector('.hub-version'); const line = make('p', {className:'hub-build'}, 'Tomtom TCG Hub '); if (version) line.append(version, ' · '); line.append(build); document.querySelector('.playmat-settings-panel').append(line); }

  const currentPage = () => {
    if (!el('matchLayout').classList.contains('app-hidden')) return 'match';
    if (!el('statisticsPage').classList.contains('app-hidden')) return 'statistics';
    for (const [page, id] of Object.entries(hubPageIds)) if (!el(id).classList.contains('hidden')) return page;
    return 'menu';
  };
  let shownPage = '';
  const syncPage = () => {
    const page = currentPage();
    root.dataset.hubPage = page;
    window.markHubPage?.(page);
    title.textContent = titles[page] || '';
    back.hidden = !['setup','campaign'].includes(page);
    if (page !== shownPage) {
      closeSheets(); window.scrollTo(0, 0);
      if (page === 'setup') side = 'you';
      if (page === 'statistics') { el('statisticsFilterPanel').open = false; el('statisticsNotes').open = false; renderStatStyles(); }
    }
    shownPage = page;
    if (page === 'campaign') renderCampaign();
    if (page === 'menu') renderPlay();
    if (page === 'setup') renderSetup();
  };
  el('hubNav')?.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    const page = link.dataset.hubPage || 'menu', button = {decks:'menuManageDecks', library:'menuManageCards', statistics:'menuStatistics'}[page];
    if (page === 'pokedex') return;
    event.preventDefault();
    if (page === currentPage()) { closeSheets(); window.scrollTo(0, 0); return; }
    if (button) el(button).click(); else setView('menu');
  });

  /* ---- Play ---- */
  const play = make('section', {id:'hubPlay'});
  play.innerHTML = `<div class="hub-hero"><img src="assets/yami-lobby.webp" alt="Yami holding out a card" width="1254" height="1254" decoding="async">
      <div class="hub-hero-copy"><p id="hubLastLabel"></p><h2 id="hubLastMatch"></h2><p id="hubLastResult"></p>
        <div class="hub-hero-actions"><button type="button" class="hub-btn gold" id="hubNewMatch">New match</button><button type="button" class="hub-btn" id="hubRematch">Rematch</button></div></div></div>
    <div class="hub-play-list">
      <button type="button" class="hub-row-card" id="hubCampaign"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4c0 3 1 5 4 5M17 6h3c0 3-1 5-4 5M12 14v4M8 20h8"/></svg><span><strong>Campaign</strong><small id="hubCampaignStatus"></small></span></button>
      <a class="hub-row-card online" href="online-duel.html"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9.500" r="2.500"/><path d="M2 20c0-4 2.500-6 6-6s6 2 6 6M16 15c3.500 0 5.500 1.500 6 5"/></svg><span><strong>Online duel</strong><small>Open a private room and invite a friend.</small></span></a>
      <p class="hub-account">Playing on another device? <a href="online-duel.html?account=create">Create an account</a></p>
    </div>`;
  el('resumeCard').after(play);
  let rematch = null;
  const latestMatch = () => Object.values(deckStats).flatMap(stats => Array.isArray(stats?.history) ? stats.history : [])
    .filter(validSavedMatchSummary).sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))[0];
  const renderPlay = () => {
    const last = latestMatch();
    const you = last && deckById(last.decks.you.id), yami = last && deckById(last.decks.codex.id);
    rematch = you && yami && deckLook(you).ready && deckLook(yami).ready ? {you:you.id, codex:yami.id} : null;
    el('hubLastLabel').textContent = last ? 'Your last match against Yami' : 'Yami is waiting';
    el('hubLastMatch').textContent = last ? (you?.name || last.decks.you.name) + ' vs ' + (yami?.name || last.decks.codex.name) : 'Pick a deck and play';
    el('hubLastResult').textContent = last ? (last.winner === 'you' ? 'You won' : last.winner ? 'Yami won' : 'Draw') + (last.turns ? ' in ' + plural(last.turns, 'turn') : '') : '';
    el('hubRematch').hidden = !rematch;
    el('hubCampaignStatus').textContent = el('menuCampaignStatus').textContent;
    el('hubNewMatch').classList.toggle('gold', el('resumeCard').hidden);
  };
  wrap('updateMenuCounts', () => { if (currentPage() === 'menu') renderPlay(); });
  el('hubNewMatch').addEventListener('click', () => el('menuStartGame').click());
  el('hubCampaign').addEventListener('click', () => el('menuCampaign').click());
  el('hubRematch').addEventListener('click', () => { if (rematch) openStartGame({suggestedMatchup:rematch}); });

  /* ---- Deck picker ---- */
  const contexts = {
    you:{select:'youRegisteredDeck', title:'Your deck', show:['Toma'], side:'you', dock:true},
    codex:{select:'codexRegisteredDeck', title:'Yami’s deck', show:['Toma','A','R','Master',''], side:'codex', dock:true},
    campaign:{select:'campaignDeckSelect', title:'Campaign deck', show:['Toma'], side:'you'},
    stats:{select:'statisticsDeck', title:'Show results for', show:['Toma'], side:'you'}
  };
  for (const [key, context] of Object.entries(contexts)) context.show = store.get('tomtomHub.picker.' + key, context.show);
  let side = 'you', query = '', pickerOpen = false, returnFocus = null;
  const picker = make('section', {id:'deckPicker', hidden:true});
  picker.setAttribute('aria-labelledby', 'deckPickerTitle');
  picker.innerHTML = `<div class="picker-tools"><h2 id="deckPickerTitle"></h2><button type="button" class="hub-btn" id="deckPickerClose">Close</button>
    <div class="hub-chips" id="deckPickerChips" role="group" aria-label="Show categories"></div>
    <input type="search" class="hub-input" id="deckPickerSearch" placeholder="Search decks" aria-label="Search decks" autocomplete="off">
    <button type="button" class="hub-btn" id="deckPickerRandom">Random</button></div><div class="picker-grid" id="deckPickerGrid"></div>`;
  const wide = window.matchMedia('(min-width:860px) and (min-height:571px)');
  const docked = () => wide.matches && currentPage() === 'setup' && contexts[side].dock;
  const setupCard = document.querySelector('.matchup-setup');
  setupCard.querySelector('.matchup-grid').after(picker);

  const shownDecks = () => {
    const context = contexts[side];
    return decksInManagerDisplayOrder().filter(deck => context.show.includes(category(deck)[0]) && deck.name.toLocaleLowerCase().includes(query));
  };
  const available = deck => {
    const option = [...el(contexts[side].select).options].find(item => item.value === deck.id);
    return !!option && !option.disabled;
  };
  const renderPicker = () => {
    const context = contexts[side], chosen = el(context.select).value, decks = shownDecks();
    el('deckPickerTitle').textContent = context.title;
    const counts = new Map();
    for (const deck of registeredDecks) counts.set(category(deck)[0], (counts.get(category(deck)[0]) || 0) + 1);
    el('deckPickerChips').innerHTML = CATEGORIES.filter(([key]) => counts.get(key)).map(([key, short, color]) =>
      `<button type="button" data-picker-category="${key}" aria-pressed="${context.show.includes(key)}" style="--cat:${color}">${short} <span>${counts.get(key)}</span></button>`).join('');
    el('deckPickerGrid').innerHTML = decks.map(deck => {
      const look = deckLook(deck), off = !available(deck), selected = deck.id === chosen;
      return `<button type="button" class="deck-tile" data-picker-deck="${esc(deck.id)}" aria-pressed="${selected}" ${off ? 'disabled' : ''} style="--deck:${look.color}">${art(look)}${symbol(look)}<strong>${esc(deck.name)}</strong><small>${badge(deck)}${off ? 'Card data needed' : selected ? 'Selected' : recordShort(record(deck, context.side))}</small></button>`;
    }).join('') || '<p class="hub-empty">No deck matches. Clear the search or turn on another category.</p>';
    el('deckPickerRandom').disabled = decks.filter(available).length < 1;
  };
  const showPicker = (next, open = true) => {
    side = next; query = ''; el('deckPickerSearch').value = '';
    pickerOpen = open && !docked();
    placePicker(); renderPicker();
    if (pickerOpen) { returnFocus = document.activeElement; el('deckPickerClose').focus({preventScroll:true}); el('deckPickerGrid').scrollTop = 0; el('deckPickerGrid').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'}); }
    if (currentPage() === 'setup') renderSides();
  };
  const placePicker = () => {
    const dock = docked() && !campaignSetup;
    if (dock) pickerOpen = false;
    picker.hidden = !dock && !pickerOpen;
    picker.classList.toggle('overlay', pickerOpen);
    if (pickerOpen) { picker.setAttribute('role', 'dialog'); picker.setAttribute('aria-modal', 'true'); } else { picker.removeAttribute('role'); picker.removeAttribute('aria-modal'); }
    const home = dock || !pickerOpen ? setupCard : document.body;
    if (picker.parentElement !== home) { if (home === setupCard) setupCard.querySelector('.matchup-grid').after(picker); else home.append(picker); }
    syncScrim();
  };
  const closePicker = () => { if (!pickerOpen) return; pickerOpen = false; placePicker(); returnFocus?.isConnected && returnFocus.focus({preventScroll:true}); };
  const pick = id => {
    const select = el(contexts[side].select);
    if (select.value !== id) change(select, id);
    if (pickerOpen) closePicker();
    if (currentPage() === 'setup') renderSetup(); else renderPicker();
  };
  el('deckPickerSearch').addEventListener('input', event => { query = event.target.value.trim().toLocaleLowerCase(); renderPicker(); });
  el('deckPickerClose').addEventListener('click', closePicker);
  el('deckPickerRandom').addEventListener('click', () => {
    let choices = shownDecks().filter(available);
    const current = el(contexts[side].select).value;
    if (side === 'codex') {
      // Yami keeps the balanced-matchup weighting chosen in Match settings.
      const weighted = yamiDeckProbabilities(registeredDecks, el('youRegisteredDeck').value, current, el('randomOpponentMode').value).filter(choice => choices.includes(choice.deck));
      if (weighted.length) { pick(chooseWeightedYamiSetting(null, weighted.map(choice => choice.deck), weighted.map(choice => choice.probability)).id); return; }
    }
    if (choices.length > 1) choices = choices.filter(deck => deck.id !== current);
    if (choices.length) pick(choices[Math.floor(Math.random() * choices.length)].id);
  });
  picker.addEventListener('click', event => {
    const chip = event.target.closest('[data-picker-category]'), tile = event.target.closest('[data-picker-deck]');
    if (chip) {
      const context = contexts[side], key = chip.dataset.pickerCategory;
      context.show = context.show.includes(key) ? context.show.filter(item => item !== key) : [...context.show, key];
      store.set('tomtomHub.picker.' + side, context.show); renderPicker();
      picker.querySelector(`[data-picker-category="${key}"]`)?.focus();
    }
    if (tile) pick(tile.dataset.pickerDeck);
  });

  /* ---- New match ---- */
  const sideButtons = {};
  for (const key of ['you','codex']) {
    const button = sideButtons[key] = make('button', {type:'button', className:'hub-side'});
    document.querySelector(key === 'you' ? '.toma-player' : '.yami-player').prepend(button);
    button.addEventListener('click', () => { if (!campaignSetup) showPicker(key); });
  }
  const h2h = make('p', {id:'hubHeadToHead'});
  const styles = make('div', {className:'hub-segment', id:'hubStyles'});
  styles.setAttribute('role', 'group'); styles.setAttribute('aria-label', 'Yami’s play style');
  const styleRow = make('div', {className:'hub-style-row'});
  styleRow.append(h2h, styles);
  setupCard.querySelector('.matchup-grid').after(styleRow);
  const segment = (node, select, labels = {}) => {
    node.innerHTML = [...select.options].map(option => `<button type="button" data-value="${esc(option.value)}" aria-pressed="${option.value === select.value}">${esc(labels[option.value] || option.textContent)}</button>`).join('');
  };
  const bindSegment = (node, select, after) => node.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    change(select, button.dataset.value); after();
    node.querySelector(`[data-value="${CSS.escape(button.dataset.value)}"]`)?.focus({preventScroll:true});
  });
  const renderSides = () => {
    for (const [key, button] of Object.entries(sideButtons)) {
      const deck = deckById(el(contexts[key].select).value), who = key === 'you' ? 'Toma' : 'Yami';
      const active = docked() && !campaignSetup && side === key;
      const look = deck && deckLook(deck);
      button.style.setProperty('--deck', look?.color || '#1d3a66');
      button.classList.toggle('active', active);
      button.disabled = !!campaignSetup;
      button.innerHTML = `${look ? art(look) + symbol(look) : ''}<span class="who">${who}</span><strong>${esc(deck?.name || 'Choose a deck')}</strong><span class="rec">${deck ? recordLong(record(deck, key)) : ''}</span>${campaignSetup ? '' : `<span class="hint">${active ? 'Choosing below' : 'Change deck'}</span>`}`;
      button.setAttribute('aria-label', `${who}: ${deck?.name || 'no deck'}. Change deck`);
    }
  };
  const renderHeadToHead = () => {
    const you = deckById(el('youRegisteredDeck').value), yami = deckById(el('codexRegisteredDeck').value);
    const seat = you && yami && deckMatchupsFor(you.id)[yami.id]?.bySide?.you;
    const w = seat?.wins || 0, l = seat?.losses || 0, d = seat?.draws || 0;
    h2h.textContent = !you || !yami ? '' : !(w + l + d) ? 'First time these two decks meet.' : `These two decks: ${w === l ? 'tied ' + w + '–' + l : (w > l ? 'you lead ' : 'Yami leads ') + Math.max(w, l) + '–' + Math.min(w, l)}${d ? ', ' + plural(d, 'draw') : ''}.`;
  };
  const renderSetup = () => { renderSides(); renderHeadToHead(); segment(styles, el('yamiStyleSelect')); styleRow.hidden = !!campaignSetup; placePicker(); if (!picker.hidden) renderPicker(); title.textContent = campaignSetup ? el('setupHeading').textContent : 'New match'; };
  bindSegment(styles, el('yamiStyleSelect'), () => segment(styles, el('yamiStyleSelect')));
  let setupQueued = false;
  wrap('renderSetupDeckRecords', () => { if (setupQueued || currentPage() !== 'setup') return; setupQueued = true; queueMicrotask(() => { setupQueued = false; if (currentPage() === 'setup') renderSetup(); }); });
  wrap('openStartGame', syncPage);
  wide.addEventListener('change', () => { if (currentPage() === 'setup') renderSetup(); else placePicker(); });
  el('matchupYamiSettings').querySelector('summary').firstChild.textContent = 'More match settings ';

  /* ---- Decks ---- */
  const scrim = make('button', {type:'button', id:'hubScrim', hidden:true, tabIndex:-1});
  scrim.setAttribute('aria-label', 'Close panel');
  document.body.append(scrim);
  let openDeck = null;
  const syncScrim = () => { const active = (pickerOpen && !root.matches('[data-hub-page="match"]')) || !!openDeck || document.body.classList.contains('hub-card-open'); scrim.hidden = !active; document.body.classList.toggle('hub-locked', active); };
  const closeDeck = () => { if (!openDeck) return; const id = openDeck; openDeck = null; markOpenDeck(); el('deckLibraryGrid').querySelector(`[data-hub-open-deck="${CSS.escape(id)}"]`)?.focus({preventScroll:true}); };
  const closeCard = () => { document.body.classList.remove('hub-card-open'); syncScrim(); };
  function closeSheets() { pickerOpen = false; placePicker(); openDeck = null; markOpenDeck(); closeCard(); }
  scrim.addEventListener('click', () => { closePicker(); closeDeck(); closeCard(); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || document.querySelector('dialog[open],.modal-backdrop:not(.hidden)')) return;
    if (el('playmatSettings').open && currentPage() !== 'match') { el('playmatSettings').open = false; el('playmatSettingsLabel').focus(); }
    else if (pickerOpen) closePicker(); else if (openDeck) closeDeck(); else if (document.body.classList.contains('hub-card-open')) closeCard(); else return;
    event.stopImmediatePropagation(); event.preventDefault();
  }, true);
  document.addEventListener('pointerdown', event => { if (currentPage() !== 'match' && el('playmatSettings').open && !event.target.closest('#playmatSettings')) el('playmatSettings').open = false; }, true);

  function markOpenDeck() {
    for (const article of el('deckLibraryGrid').querySelectorAll('.deck-library-card')) {
      const open = article.dataset.deckId === openDeck;
      article.classList.toggle('open', open);
      if (open) { article.setAttribute('role', 'dialog'); article.setAttribute('aria-label', 'Deck details'); } else { article.removeAttribute('role'); article.removeAttribute('aria-label'); }
    }
    if (openDeck && !el('deckLibraryGrid').querySelector('.deck-library-card.open')) openDeck = null;
    syncScrim();
  }
  const dressDecks = () => {
    for (const article of el('deckLibraryGrid').querySelectorAll('.deck-library-card')) {
      const id = article.querySelector('[data-deck-details]')?.dataset.deckDetails, deck = deckById(id);
      if (!deck) continue;
      const look = deckLook(deck);
      article.dataset.deckId = id; article.style.setProperty('--deck', look.color);
      const head = article.querySelector('.deck-library-card-head');
      const thumb = head.querySelector('.deck-cover-thumb'), name = head.querySelector('.deck-library-title');
      name.querySelector('h3').textContent = deck.name;
      const line = make('span', {className:'hub-deck-line'}, badge(deck) + (look.ready ? recordLong(record(deck, 'you')) : '<em>Card data needed</em>'));
      name.querySelector('h3').after(line);
      const opener = make('button', {type:'button', className:'hub-row-open'}); opener.dataset.hubOpenDeck = id; opener.setAttribute('aria-label', deck.name + ', open deck');
      const close = make('button', {type:'button', className:'hub-btn hub-sheet-close', textContent:'Close'}); close.dataset.hubCloseDeck = '';
      const playButton = article.querySelector('[data-play-deck]'); playButton.dataset.short = 'Play';
      if (!thumb.querySelector('img')) thumb.innerHTML = symbol(look);
      article.prepend(opener); article.append(close);
    }
    for (const button of el('deckLibraryCategory').querySelectorAll('[data-filter-tag]')) {
      const tag = button.dataset.filterTag, info = CATEGORIES.find(([key]) => key === tag);
      const count = registeredDecks.filter(deck => tag === 'all' || (tag === 'untagged' ? !DECK_CATEGORIES.includes(deck.category) : deck.category === tag)).length;
      button.innerHTML = `${tag === 'all' ? 'All' : tag === 'untagged' ? 'Other' : info[1]} <span>${count}</span>`;
      button.setAttribute('aria-label', (tag === 'all' ? 'All decks' : tag === 'untagged' ? 'Decks without a category' : 'Category ' + info[0]) + ', ' + count);
      button.style.setProperty('--cat', tag === 'all' ? '#f3f0e6' : info?.[2] || '#c3d3ea');
      button.hidden = tag === 'untagged' && !count;
    }
    markOpenDeck();
  };
  wrap('renderDeckLibrary', dressDecks);
  // Editing a deck leaves the list, so its details panel closes first.
  wrap('setDeckManagerView', (result, [view]) => { root.dataset.hubDecks = view || 'library'; if (view !== 'library') { openDeck = null; markOpenDeck(); window.scrollTo(0, 0); } });
  el('deckLibraryGrid').addEventListener('click', event => {
    const open = event.target.closest('[data-hub-open-deck]');
    if (open) { openDeck = open.dataset.hubOpenDeck; markOpenDeck(); el('deckLibraryGrid').querySelector('.open .hub-sheet-close')?.focus({preventScroll:true}); }
    if (event.target.closest('[data-hub-close-deck]')) closeDeck();
  });
  el('deckLibrarySearch').placeholder = 'Search decks'; el('createDeckFromLibraryBtn').textContent = 'New deck';
  const drawer = (id, label, nodes, before) => {
    const details = make('details', {id, className:'hub-tools'}, `<summary>${label}</summary><div></div>`);
    details.lastChild.append(...nodes.filter(Boolean)); before(details); return details;
  };
  const deckTop = make('div', {className:'hub-toolbar'});
  deckTop.append(el('deckLibrarySearch'), el('createDeckFromLibraryBtn'));
  el('deckLibraryWorkspace').prepend(deckTop);
  drawer('deckTools', 'Deck tools', [el('refreshDeckCardStatusesBtn'), el('exportMatchFixtureBtn')], node => el('deckLibraryGrid').after(node));

  /* ---- Cards ---- */
  const cardsPage = document.querySelector('.library-dashboard'), cardFilters = el('registeredCardFilters');
  const addCard = [...document.querySelectorAll('.library-heading-actions .btn')].find(button => button.classList.contains('primary'));
  const nameAdd = () => { if (addCard?.textContent.trim() === '+ Register Card') addCard.textContent = 'Add'; };
  wrap('setLibraryMode', nameAdd); nameAdd();
  const cardTop = make('div', {className:'hub-toolbar'});
  const filterToggle = make('button', {type:'button', className:'hub-btn', textContent:'Filters'});
  filterToggle.setAttribute('aria-expanded', 'false'); filterToggle.setAttribute('aria-controls', 'registeredCardFilters');
  filterToggle.addEventListener('click', () => { const open = cardsPage.classList.toggle('filters-open'); filterToggle.setAttribute('aria-expanded', String(open)); });
  el('registeredCardSearch').placeholder = 'Name, set or number';
  cardTop.append(el('registeredCardSearch'), filterToggle, addCard);
  const kinds = make('div', {className:'hub-segment', id:'hubCardKinds'});
  kinds.setAttribute('role', 'group'); kinds.setAttribute('aria-label', 'Card type');
  const typeFilter = el('registeredCardTypeFilter');
  const renderKinds = () => { segment(kinds, typeFilter, {all:'All', Trainer:'Trainers'}); const unknown = kinds.querySelector('[data-value="Unknown"]'); if (unknown) unknown.hidden = typeFilter.value !== 'Unknown'; };
  bindSegment(kinds, typeFilter, renderKinds);
  typeFilter.addEventListener('change', renderKinds);
  wrap('resetLibraryFilters', renderKinds);
  cardsPage.prepend(cardTop, kinds);
  const coverage = make('p', {id:'hubCoverage'});
  drawer('cardTools', 'Card tools', [document.querySelector('.library-heading-actions'), document.querySelector('.library-stats'), document.querySelector('.coverage-panel'), document.querySelector('.library-view-tabs'), document.querySelector('.library-workflow')], node => { kinds.after(coverage, node); });
  el('cardTools').after(el('bulkCardDataProgress'), el('bulkCardCheckProgress'));
  const syncCoverage = () => {
    const total = registeredCards.length, ready = Number(el('libraryImplementedCount').textContent.replace(/\D/g, '')) || 0;
    coverage.textContent = !total ? 'No cards yet.' : ready >= total ? `All ${total} cards work in the game.` : `${ready} of ${total} cards work in the game. The rest are listed under Card tools.`;
  };
  new MutationObserver(syncCoverage).observe(el('libraryImplementedCount'), {childList:true, characterData:true, subtree:true});
  syncCoverage();
  el('cardLibraryResults').addEventListener('click', event => { if (event.target.closest('[data-library-card],[data-registered-card]')) { document.body.classList.add('hub-card-open'); syncScrim(); } });
  el('closeCardDetailBtn').addEventListener('click', closeCard);
  el('closeCardDetailBtn').textContent = 'Close';

  /* ---- Stats ---- */
  const deckButton = (id, context) => {
    const select = el(contexts[context].select), button = make('button', {type:'button', className:'hub-side hub-deck-button', id});
    button.addEventListener('click', () => { if (!select.disabled) showPicker(context); });
    return {button, render(note, hint = 'Change deck') {
      const deck = deckById(select.value), look = deck && deckLook(deck);
      button.style.setProperty('--deck', look?.color || '#1d3a66'); button.disabled = select.disabled;
      button.innerHTML = `${look ? art(look) + symbol(look) : ''}<strong>${esc(deck?.name || 'No deck yet')}</strong><span class="rec">${esc(note || '')}</span>${select.disabled ? '' : `<span class="hint">${hint}</span>`}`;
    }};
  };
  const statsDeck = deckButton('hubStatsDeck', 'stats');
  el('statisticsDeckSummary').parentElement.prepend(statsDeck.button);
  const statStyles = make('div', {className:'hub-segment', id:'hubStatStyles'});
  statStyles.setAttribute('role', 'group'); statStyles.setAttribute('aria-label', 'Yami’s play style');
  const statRow = make('div', {className:'hub-stat-row'});
  statRow.append(statStyles, el('statisticsPerspective'));
  el('statisticsNotes').before(statRow);
  el('statisticsResults').after(el('statisticsNotes'));
  const renderStatStyles = () => segment(statStyles, el('statsStyle'), {'':'All'});
  bindSegment(statStyles, el('statsStyle'), renderStatStyles);
  el('statsStyle').addEventListener('change', renderStatStyles);
  el('statisticsNotes').querySelector('summary').textContent = 'How to read these results';
  // The page's own listeners call its functions directly, so hook the step every refresh goes through.
  const renderStatsDeck = () => {
    const deck = deckById(el('statisticsDeck').value);
    let w = 0, l = 0;
    if (deck) for (const pair of matchupUsageFor(deck.id, decksInManagerDisplayOrder(), statisticsPerspective)) { w += pair.wins; l += pair.losses; }
    statsDeck.render((statisticsPerspective === 'codex' ? 'Played by Yami. ' : '') + recordLong({w, l, d:0}));
  };
  wrap('renderStatisticsSuggestions', renderStatsDeck);
  const fullTable = window.matchupStatisticsMarkup;
  let tableOpen = false;
  window.matchupStatisticsMarkup = function (deckId, options = {}) {
    const {query:text = '', levelFilter = '', styleFilter = '', sort = '', played = false, perspective = 'you'} = options;
    const levels = Object.entries(YAMI_DIFFICULTY_LABELS).filter(([key]) => !levelFilter || key === levelFilter);
    const wanted = Object.entries(YAMI_STYLE_LABELS).filter(([key]) => !styleFilter || key === styleFilter);
    const rows = decksInManagerDisplayOrder().filter(deck => deckDisplayName(deck).toLocaleLowerCase().includes(text)).map(deck => {
      const {wins, losses} = taggedMatchupResults(statisticsMatchup(deckId, deck.id, perspective), levels, wanted, perspective), games = wins + losses;
      return {deck, wins, losses, games, rate:games ? wins / games : -1};
    });
    const met = rows.filter(row => row.games), unmet = rows.filter(row => !row.games);
    met.sort((a, b) => (sort === 'name' ? 0 : sort === 'least' ? a.games - b.games : b[sort || 'games'] - a[sort || 'games']) || a.deck.name.localeCompare(b.deck.name));
    const them = perspective === 'codex' ? 'Toma’s decks' : 'Yami’s decks';
    const bars = met.map(({deck, wins, losses}) => `<li><span class="name">${badge(deck)}${esc(deck.name)}</span><span class="score">${plural(wins, 'win')}, ${plural(losses, 'loss', 'losses')}</span><span class="bar" aria-hidden="true">${wins ? `<i style="flex:${wins}"></i>` : ''}${losses ? `<b style="flex:${losses}"></b>` : ''}</span></li>`).join('');
    const missing = !played && unmet.length ? `<details class="hub-unmet"><summary>${met.length ? '' : 'No results here yet. '}${plural(unmet.length, 'deck')} not faced${levelFilter || styleFilter ? ' with these filters' : ' yet'}</summary><p>${unmet.map(({deck}) => esc(deck.name)).join(', ')}</p></details>` : '';
    return `<h2>Against ${them}</h2>${bars ? `<ul class="hub-bars">${bars}</ul>` : ''}${missing}${!met.length && !missing ? '<p>No matchups match these filters.</p>' : ''}
      <details class="hub-full-table" ${tableOpen ? 'open' : ''}><summary>Full table by style and difficulty</summary>${fullTable.call(this, deckId, options)}</details>`;
  };
  el('statisticsResults').addEventListener('toggle', event => { if (event.target.classList.contains('hub-full-table')) tableOpen = event.target.open; }, true);

  /* ---- Campaign ---- */
  const campaignDeck = deckButton('hubCampaignDeck', 'campaign');
  el('campaignDeckChoice').prepend(campaignDeck.button);
  const renderCampaign = () => {
    const stats = deckStats[el('campaignDeckSelect').value]?.campaign;
    campaignDeck.render(stats?.completed ? plural(stats.completed, 'completed run') + (stats.bestWins ? ', best ' + stats.bestWins + ' of 5' : '') : 'No completed runs');
    const preview = el('campaignDeckPreview'), badges = preview.querySelector('.campaign-deck-paths');
    if (badges && !badges.closest('details')) { const box = make('details', {className:'hub-badges'}, '<summary>See badges</summary>'); badges.before(box); box.append(badges); }
  };
  wrap('openCampaign', syncPage);

  wrap('setView', syncPage);
  renderKinds(); renderStatStyles(); dressDecks(); syncPage();
  // A reload can open a page before this script runs; draw it again with the new layout.
  if (currentPage() === 'statistics') renderMatchupStatistics();
})();
