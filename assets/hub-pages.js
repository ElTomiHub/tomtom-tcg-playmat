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
  const TYPE = {Fire:['#c8412f','fire'], Water:['#2a72b5','water'], Grass:['#2a855c','grass'], Lightning:['#c98a12','lightning'], Psychic:['#7e4cbb','psychic'],
    Fighting:['#a9562e','fighting'], Darkness:['#35546b','darkness'], Metal:['#64798e','metal'], Dragon:['#94792a','dragon'], Colorless:['#7f8a9b','colorless'], Fairy:['#b0568a','psychic']};
  const CATEGORIES = [['Toma','T','#5cd0f5'], ['WIP','W','#f3b8c9'], ['A','A','#ffae66'], ['R','R','#cdb0ff'], ['Master','M','#86dfa0'], ['','Other','#c3d3ea']];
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
  window.hubDeckLook = deckLook;
  wrap('refreshDeckReadinessUi', () => looks.clear());
  const record = (deck, side) => { const stats = deckStats[deck.id]?.bySide?.[side]; return {w:stats?.wins || 0, l:stats?.losses || 0, d:stats?.draws || 0}; };
  const recordLong = ({w, l, d}) => w + l + d ? plural(w, 'win') + ', ' + plural(l, 'loss', 'losses') + (d ? ', ' + plural(d, 'draw') : '') : 'No games yet';
  const recordShort = ({w, l}) => w + l ? w + 'W ' + l + 'L' : 'New';
  const category = deck => CATEGORIES.find(([key]) => key === (DECK_CATEGORIES.includes(deck.category) ? deck.category : ''));
  const badge = deck => { const [, short, color] = category(deck); return short === 'Other' ? '' : `<b class="hub-cat" style="--cat:${color}">${short}</b>`; };
  // Regulation: a small word on the main card, so it is never taken for a tag letter.
  const FORMAT = {Standard:'STD', Expanded:'EXP'};
  const formatMark = deck => {
    const format = deckFormat(deck); if (!format) return '';
    const wrong = format === 'Standard' && !!automaticDeckFormat(deck.decklist);
    return `<span class="hub-format" data-format="${format}"${wrong ? ' data-wrong' : ''} title="${wrong ? 'Marked Standard, but it has older Pokémon' : format}">${FORMAT[format]}${wrong ? ' !' : ''}</span>`;
  };
  const symbol = look => `<svg class="hub-symbol" viewBox="0 0 24 24" aria-hidden="true"><use href="#lobby-${look.symbol}"/></svg>`;

  // A deck is shown by its main card, standing like a real one.
  const cover = (look, extra = '') => `<span class="hub-cover${look?.custom ? ' custom' : ''}${extra}" style="--deck:${look?.color || '#35546b'}">${look?.image ? `<img src="${esc(look.image)}" alt="" loading="lazy">` : look ? symbol(look) : ''}</span>`;
  // The two strongest other Pokémon of a deck stand beside its main card.
  const companions = deck => {
    const main = resolveDeckCoverImage(deck), seen = new Set(), found = [];
    const own = parseDeck(deck.decklist).cards.map(registeredCardForPrint).filter(card => card?.meta?.category === 'Pokemon');
    for (const card of [...own].sort((a, b) => (Number(b.meta.hp) || 0) - (Number(a.meta.hp) || 0))) {
      const image = imageFor(card);
      if (!image || image === main || card.id === deck.coverCardId || seen.has(card.name)) continue;
      seen.add(card.name); found.push(image);
    }
    return found.slice(0, 2);
  };

  /* ---- The stadium behind Play, New match and Campaign ---- */
  const scene = make('div', {id:'hubScene'}); scene.setAttribute('aria-hidden', 'true'); document.body.prepend(scene);
  const SCENES = {menu:{wide:.6, tall:.36, center:.62, seed:9}, setup:{wide:.33, tall:.25, center:.5, seed:4}, campaign:{wide:.4, tall:.3, center:.5, seed:12}};
  let sceneKey = '';
  const drawScene = () => {
    const spec = SCENES[currentPage()]; scene.hidden = !spec; if (!spec) return;
    const left = parseFloat(getComputedStyle(root).getPropertyValue('--hub-nav-w')) || 0, w = Math.round(innerWidth - left), h = innerHeight, tall = w < h;
    const key = [currentPage(), w, h, root.dataset.mood].join(); if (key === sceneKey) return; sceneKey = key;
    scene.style.backgroundImage = hubStadium.stands(w, h, {horizon:h * (tall ? spec.tall : spec.wide), center:tall ? w / 2 : w * spec.center, circles:tall ? 1.5 : 1, seed:spec.seed, plain:tall ? [] : currentPage() === 'menu' ? [{x:w * .16, y:h * .28, rx:w * .32, ry:h * .38}] : currentPage() === 'setup' ? [{x:w * .15, y:h * .28, rx:w * .24, ry:h * .26}, {x:w * .85, y:h * .28, rx:w * .24, ry:h * .26}] : []});
  };
  let sceneTimer; addEventListener('resize', () => { clearTimeout(sceneTimer); sceneTimer = setTimeout(drawScene, 120); }); addEventListener('hubmood', () => drawScene());

  /* ---- Header and settings ---- */
  const titles = {menu:'Tomtom TCG Hub', setup:'New match', decks:'Decks', library:'Cards', statistics:'Stats', campaign:'Campaign'};
  const topbar = document.querySelector('.topbar');
  const HUB_VERSION = document.querySelector('.hub-version')?.textContent || '';
  const title = make('h1', {id:'hubTitle'});
  const back = make('button', {id:'hubBack', type:'button', className:'hub-icon-btn', hidden:true}, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
  back.setAttribute('aria-label', 'Back to Play');
  topbar.prepend(back, title);
  back.addEventListener('click', () => setView('menu'));
  const moodButton = make('button', {type:'button', className:'hub-icon-btn hub-mood-top'}); moodButton.dataset.moodSwitch = ''; topbar.append(moodButton); window.hubMood?.paint();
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
    if (page === 'menu') title.innerHTML = '<img src="assets/hub-badge.svg" alt="" width="44" height="44"><span><b>Tomtom</b> <span>TCG Hub</span> <small class="hub-title-version">' + esc(HUB_VERSION) + '</small></span>'; else title.textContent = titles[page] || '';
    back.hidden = !['setup','campaign'].includes(page);
    if (page !== shownPage) {
      closeSheets(); window.scrollTo(0, 0);
      if (page === 'setup') side = 'you';
      if (page === 'statistics') { el('statisticsFilterPanel').open = false; el('statisticsNotes').open = false; renderStatStyles(); }
    }
    shownPage = page;
    drawScene();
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
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const play = make('section', {id:'hubPlay'});
  play.innerHTML = `<div class="play-copy"><p class="play-label">Your deck</p><h2 id="hubDeckName"></h2><p id="hubDeckRecord"></p>
      <div class="play-actions"><button type="button" class="hub-btn gold" id="hubNewMatch">New match</button><button type="button" class="hub-btn" id="hubRematch">Rematch</button><a class="hub-btn" id="hubDuel" href="online-duel.html">Duel a friend online</a></div></div>
    <div class="play-stage"><button type="button" class="hub-btn play-turn" id="hubPrevDeck" aria-label="Previous deck">${arrow('M15 5l-7 7 7 7')}</button><div class="play-cards" id="hubDeckCards"></div><button type="button" class="hub-btn play-turn" id="hubNextDeck" aria-label="Next deck">${arrow('M9 5l7 7-7 7')}</button></div>
    <div class="play-screen" id="hubScreen"><span><small id="hubLastLabel"></small><strong id="hubLastMatch"></strong></span><b id="hubLastResult"></b></div>
    <div class="play-tiles">
      <button type="button" class="play-tile" id="hubCampaign"><strong>Campaign</strong><small id="hubCampaignStatus"></small><span class="tile-art" id="hubCampaignArt"></span><span class="tile-foot" id="hubCampaignRun"></span></button>
      <button type="button" class="play-tile" id="hubDecksTile"><strong>Decks</strong><small id="hubDeckCount"></small><span class="tile-art" id="hubDecksArt"></span></button>
      <button type="button" class="play-tile" id="hubCardsTile"><strong>Cards</strong><small id="hubCardCount"></small><span class="tile-art" id="hubCardsArt"></span></button>
      <button type="button" class="play-tile" id="hubStatsTile"><strong>Stats</strong><small id="hubStatsNote"></small><b class="tile-figure" id="hubStatsRate"></b><span class="tile-foot" id="hubStatsForm"></span></button>
    </div>
    <p class="hub-account" id="hubSyncHint" hidden>Playing on another device? <button type="button">Sync your decks and results</button></p>`;
  el('resumeCard').after(play);
  el('hubSyncHint').querySelector('button').addEventListener('click', () => el('backupToolsBtn').click());
  // A deck is proposed for each player, so a match can start without choosing. Rarely played decks and decks that win little come
  // more often; for Yami, decks with their own strategy too. Another one is proposed after each match.
  const lastProposed = {};
  const proposeDeck = (side, avoid = '') => {
    let pool = registeredDecks.filter(deck => deck.id !== avoid && deck.category !== 'WIP' && deckReadiness(deck).canStart);
    if (side === 'you') { const own = pool.filter(deck => category(deck)[0] === 'Toma'); if (own.length) pool = own; }
    if (pool.length > 1) pool = pool.filter(deck => deck.id !== lastProposed[side]);
    if (!pool.length) return '';
    const played = pool.map(deck => { const {w, l, d} = record(deck, side); return {w, games:w + l + d}; }), usual = Math.max(1, played.reduce((sum, item) => sum + item.games, 0) / played.length);
    const weights = pool.map((deck, i) => {
      const {w, games} = played[i], rare = usual / (usual + games), weak = 1 - (w + 2) / (games + 4);
      const parsed = side === 'codex' && parseDeck(deck.decklist, {allocateIds:false}), plan = parsed ? deckStrategyStatus(deck, parsed) ? 3 : 1 : 1;
      return (.1 + rare * rare * 2 + weak * weak * 2) * plan;
    });
    let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
    const deck = pool[weights.findIndex(weight => (roll -= weight) < 0)] || pool.at(-1);
    return lastProposed[side] = deck.id;
  };
  let rematch = null, shownDeck = '', shownAfter;
  const allMatches = () => { const seen = new Set(); return Object.values(deckStats).flatMap(stats => Array.isArray(stats?.history) ? stats.history : []).filter(match => validSavedMatchSummary(match) && !seen.has(match.id.replace(/:(you|codex)$/, '')) && seen.add(match.id.replace(/:(you|codex)$/, ''))).sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt)); };
  const latestMatch = () => allMatches()[0];
  const myDecks = () => { const ready = decksInManagerDisplayOrder().filter(deck => deckLook(deck).ready), mine = ready.filter(deck => deck.category === 'Toma'); return mine.length ? mine : ready; };
  const formTicks = matches => matches.length ? `<span class="hub-form" role="img" aria-label="Last ${matches.length} matches, newest last: ${matches.map(match => match.winner === 'you' ? 'won' : match.winner ? 'lost' : 'draw').join(', ')}">${matches.map(match => `<i data-result="${match.winner === 'you' ? 'win' : match.winner ? 'loss' : 'draw'}"></i>`).join('')}</span>` : '';
  const totals = () => registeredDecks.reduce((sum, deck) => { const {w, l, d} = record(deck, 'you'); return {w:sum.w + w, l:sum.l + l, d:sum.d + d}; }, {w:0, l:0, d:0});
  const fan = decks => decks.map(deck => cover(deckLook(deck))).join('');
  // The proposed deck stays until a new match has been played, or until Toma turns to another one.
  const freshDeck = () => { const match = game?.matchHistory?.id || ''; if (shownAfter === match && myDecks().some(deck => deck.id === shownDeck)) return; const id = proposeDeck('you'); if (id) { shownDeck = id; shownAfter = match; } };
  const renderDeckHero = () => {
    freshDeck();
    const decks = myDecks(), deck = decks.find(item => item.id === shownDeck) || decks[0];
    shownDeck = deck?.id || '';
    el('hubDeckName').textContent = deck?.name || 'No deck yet';
    el('hubDeckRecord').textContent = deck ? recordLong(record(deck, 'you')) : 'Create a deck to start playing.';
    for (const id of ['hubPrevDeck','hubNextDeck']) el(id).disabled = decks.length < 2;
    if (!deck) { el('hubDeckCards').innerHTML = ''; return; }
    const look = deckLook(deck), beside = companions(deck);
    el('hubDeckCards').style.setProperty('--deck', look.color);
    el('hubDeckCards').innerHTML = `<span class="plinth"></span>${beside.map((image, i) => `<span class="hub-cover beside ${i ? 'right' : 'left'}"><img src="${esc(image)}" alt=""></span>`).join('')}${cover(look, ' main')}`;
  };
  const turnDeck = step => { const decks = myDecks(); if (!decks.length) return; const at = decks.findIndex(deck => deck.id === shownDeck); shownDeck = decks[(at + step + decks.length) % decks.length].id; renderDeckHero(); };
  const renderPlay = () => {
    const matches = allMatches(), last = matches[0];
    const you = last && deckById(last.decks.you.id), yami = last && deckById(last.decks.codex.id);
    rematch = you && yami && deckLook(you).ready && deckLook(yami).ready ? {you:you.id, codex:yami.id} : null;
    renderDeckHero();
    el('hubLastLabel').textContent = last ? 'Last match' + (last.turns ? ', ' + plural(last.turns, 'turn') : '') : 'Welcome to the stadium';
    el('hubLastMatch').textContent = last ? (you?.name || last.decks.you.name) + ' vs ' + (yami?.name || last.decks.codex.name) : 'Yami is waiting';
    el('hubLastResult').textContent = last ? (last.winner === 'you' ? 'You won' : last.winner ? 'Yami won' : 'Draw') : '';
    el('hubRematch').hidden = !rematch;
    // Same saved sign-in as assets/library-sync.js.
    el('hubSyncHint').hidden = !!localStorage.getItem('codexPokemonPlaymat.syncSession.v1.' + new URL(playmatSyncConfig.projectUrl).hostname);
    el('hubNewMatch').classList.toggle('gold', el('resumeCard').hidden);
    const run = loadCampaign(), wins = run ? run.results.filter(result => result === 'win').length : 0, open = run && !run.cancelled && run.results.length < 5, next = open && run.rounds[run.results.length];
    el('hubCampaignStatus').textContent = open ? `${deckById(run.deckId)?.name || 'Your deck'}, round ${run.results.length + 1} of 5` : 'Five rounds, one deck';
    el('hubCampaignRun').innerHTML = `<span class="hub-pips" role="img" aria-label="${plural(wins, 'win')} of 5">${[0,1,2,3,4].map(i => `<i data-result="${open ? run.results[i] || '' : ''}"></i>`).join('')}</span>`;
    const rival = next?.face && deckById(next.deckId);
    el('hubCampaignArt').innerHTML = rival ? cover(deckLook(rival)) : '<span class="hub-cover back"></span>';
    el('hubDeckCount').textContent = plural(registeredDecks.length, 'deck');
    el('hubDecksArt').innerHTML = fan(myDecks().filter(deck => deck.id !== shownDeck).slice(0, 3));
    el('hubCardCount').textContent = plural(registeredCards.length, 'card');
    el('hubCardsArt').innerHTML = registeredCards.filter(card => card.meta?.category === 'Pokemon' && imageFor(card)).slice(-3).map(card => `<span class="hub-cover"><img src="${esc(imageFor(card))}" alt="" loading="lazy"></span>`).join('');
    const sum = totals(), games = sum.w + sum.l, form = matches.slice(0, 10).reverse();
    el('hubStatsRate').textContent = games ? Math.round(sum.w / games * 100) + '%' : '';
    el('hubStatsNote').textContent = games ? plural(games + sum.d, 'match', 'matches') + ' against Yami' : 'Play to fill your record';
    el('hubStatsForm').innerHTML = formTicks(form);
  };
  wrap('updateMenuCounts', () => { if (currentPage() === 'menu') renderPlay(); });
  el('hubPrevDeck').addEventListener('click', () => turnDeck(-1)); el('hubNextDeck').addEventListener('click', () => turnDeck(1));
  el('hubNewMatch').addEventListener('click', () => { el('menuStartGame').click(); const select = el('youRegisteredDeck'); if (currentPage() === 'setup' && shownDeck && select.value !== shownDeck && [...select.options].some(option => option.value === shownDeck && !option.disabled)) { change(select, shownDeck); renderSetup(); } });
  el('hubCampaign').addEventListener('click', () => el('menuCampaign').click());
  el('hubDecksTile').addEventListener('click', () => el('menuManageDecks').click());
  el('hubCardsTile').addEventListener('click', () => el('menuManageCards').click());
  el('hubStatsTile').addEventListener('click', () => el('menuStatistics').click());
  el('hubRematch').addEventListener('click', () => { if (rematch) openStartGame({suggestedMatchup:rematch}); });

  /* ---- Deck picker ---- */
  const contexts = {
    you:{select:'youRegisteredDeck', title:'Your deck', show:['Toma','WIP'], side:'you', dock:true},
    codex:{select:'codexRegisteredDeck', title:'Yami’s deck', show:['Toma','WIP','A','R','Master',''], side:'codex', dock:true},
    campaign:{select:'campaignDeckSelect', title:'Campaign deck', show:['Toma'], side:'you'},
    stats:{select:'statisticsDeck', title:'Show results for', show:['Toma','WIP'], side:'you'}
  };
  for (const [key, context] of Object.entries(contexts)) context.show = store.get('tomtomHub.picker.' + key, context.show);
  // The WIP tag came later (30 December 2026): choices saved before it show it once.
  if (!store.get('tomtomHub.picker.wip', false)) { for (const key of ['you','codex','stats']) { const context = contexts[key]; if (!context.show.includes('WIP')) { context.show = [...context.show, 'WIP']; store.set('tomtomHub.picker.' + key, context.show); } } store.set('tomtomHub.picker.wip', true); }
  let pickerFormat = '';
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

  const formatChips = (chosen, attribute, decks) => Object.entries(FORMAT).map(([format, short]) => [format, short, decks.filter(deck => deckFormat(deck) === format).length]).filter(([format, , count]) => count || chosen === format)
    .map(([format, short, count], i) => `<button type="button" class="btn format-chip" ${attribute}="${format}" aria-pressed="${chosen === format}" aria-label="Only ${format} decks, ${count}"${i ? '' : ' data-first'}>${short} <span>${count}</span></button>`).join('');
  const shownDecks = () => {
    const context = contexts[side];
    return decksInManagerDisplayOrder().filter(deck => context.show.includes(category(deck)[0]) && (!pickerFormat || deckFormat(deck) === pickerFormat) && deck.name.toLocaleLowerCase().includes(query));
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
      `<button type="button" data-picker-category="${key}" aria-pressed="${context.show.includes(key)}" style="--cat:${color}">${short} <span>${counts.get(key)}</span></button>`).join('') + formatChips(pickerFormat, 'data-picker-format', registeredDecks);
    el('deckPickerGrid').innerHTML = decks.map(deck => {
      const look = deckLook(deck), off = !available(deck), selected = deck.id === chosen;
      return `<button type="button" class="deck-tile" data-picker-deck="${esc(deck.id)}" aria-pressed="${selected}" ${off ? 'disabled' : ''}>${cover(look)}${formatMark(deck)}<span class="deck-tile-text"><strong>${esc(deck.name)}</strong><small>${off ? 'Card data needed' : recordShort(record(deck, context.side))}</small></span></button>`;
    }).join('') || '<p class="hub-empty">No deck matches. Clear the search or turn on another category.</p>';
    el('deckPickerRandom').disabled = decks.filter(available).length < 1;
  };
  const showPicker = (next, open = true) => {
    side = next; query = ''; pickerFormat = ''; el('deckPickerSearch').value = '';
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
    const format = event.target.closest('[data-picker-format]')?.dataset.pickerFormat;
    if (format) { pickerFormat = pickerFormat === format ? '' : format; renderPicker(); picker.querySelector(`[data-picker-format="${format}"]`)?.focus(); return; }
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
  // A click on the coin starts the match. The record of the two decks stands under it. While the coin turns, its result takes the place of the two buttons.
  const versus = make('p', {id:'hubVersus'}), coinPanel = el('coinPanel'), coinText = el('coinHeadline'); el('coinDisc').after(versus); el('coinDisc').title = 'Flip the coin';
  const syncCoin = () => coinPanel.toggleAttribute('data-flipping', coinText.textContent !== 'Flip to start');
  new MutationObserver(syncCoin).observe(coinText, {childList:true, characterData:true, subtree:true}); syncCoin();
  const styles = make('div', {className:'hub-segment', id:'hubStyles'});
  styles.setAttribute('role', 'group'); styles.setAttribute('aria-label', 'Yami’s play style');
  const styleRow = make('div', {className:'hub-style-row'});
  styleRow.append(styles);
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
      button.classList.toggle('active', active);
      button.disabled = !!campaignSetup;
      button.innerHTML = `${look ? cover(look) : '<span class="hub-cover back"></span>'}<span class="side-text"><strong>${esc(deck?.name || 'Choose a deck')}</strong><span class="rec">${deck ? recordLong(record(deck, key)) : ''}</span>${campaignSetup ? '' : `<span class="hint">${active ? 'Choosing below' : 'Change deck'}</span>`}</span>`;
      button.setAttribute('aria-label', `${who}: ${deck?.name || 'no deck'}. Change deck`);
    }
  };
  const renderHeadToHead = () => {
    const you = deckById(el('youRegisteredDeck').value), yami = deckById(el('codexRegisteredDeck').value);
    const seat = you && yami && deckMatchupsFor(you.id)[yami.id]?.bySide?.you;
    const w = seat?.wins || 0, l = seat?.losses || 0, d = seat?.draws || 0;
    versus.innerHTML = !you || !yami ? '' : !(w + l + d) ? '<small>First meeting</small>' : `<b>${w}–${l}</b><small>${w === l ? 'Tied' : w > l ? 'You lead' : 'Yami leads'}</small>${d ? `<small>${plural(d, 'draw')}</small>` : ''}`;
  };
  const renderSetup = () => { renderSides(); renderHeadToHead(); segment(styles, el('yamiStyleSelect')); styleRow.hidden = !!campaignSetup; placePicker(); if (!picker.hidden) renderPicker(); title.textContent = campaignSetup ? el('setupHeading').textContent : 'New match'; };
  bindSegment(styles, el('yamiStyleSelect'), () => segment(styles, el('yamiStyleSelect')));
  let setupQueued = false;
  wrap('renderSetupDeckRecords', () => { if (setupQueued || currentPage() !== 'setup') return; setupQueued = true; queueMicrotask(() => { setupQueued = false; if (currentPage() === 'setup') renderSetup(); }); });
  const proposeMatch = () => {
    if (currentPage() !== 'setup' || campaignSetup) return;
    // Both selects are set first, then the page is drawn once.
    const choose = (key, id) => { const select = el(contexts[key].select), deck = deckById(id); if (deck && [...select.options].some(option => option.value === id && !option.disabled)) { select.value = id; deckInputs[key].value = deck.decklist; } };
    freshDeck(); choose('you', shownDeck);
    // A deck opened from its own page is selected just after this: Yami then gets another one.
    queueMicrotask(() => { if (currentPage() !== 'setup' || campaignSetup) return; choose('codex', proposeDeck('codex', el('youRegisteredDeck').value)); applyDeckChoice('codex'); });
  };
  wrap('openStartGame', (_, [options]) => { syncPage(); if (!options?.rematch && !options?.suggestedMatchup) proposeMatch(); });
  // These two buttons call the engine's own function, not the wrapped one.
  for (const id of ['menuStartGame','startGameBtn']) el(id).addEventListener('click', proposeMatch);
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
      if (!thumb.querySelector('img')) thumb.innerHTML = symbol(look);
      thumb.insertAdjacentHTML('beforeend', formatMark(deck));
      for (const button of article.querySelectorAll('[data-move-deck]')) button.remove();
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
  const libraryFormats = make('div', {id:'deckLibraryFormat', className:'hub-chips'}); libraryFormats.setAttribute('role', 'group'); libraryFormats.setAttribute('aria-label', 'Filter decks by regulation');
  el('deckLibraryCategory').append(libraryFormats);
  wrap('renderDeckLibrary', () => { libraryFormats.innerHTML = formatChips(el('deckLibraryCategory').dataset.format || '', 'data-library-format', registeredDecks); });
  libraryFormats.addEventListener('click', event => {
    const format = event.target.closest('[data-library-format]')?.dataset.libraryFormat; if (!format) return;
    const bar = el('deckLibraryCategory'); bar.dataset.format = bar.dataset.format === format ? '' : format;
    renderDeckLibrary(); libraryFormats.querySelector(`[data-library-format="${format}"]`)?.focus();
  });
  // Editing a deck leaves the list, so its details panel closes first.
  wrap('setDeckManagerView', (result, [view]) => { root.dataset.hubDecks = view || 'library'; if (view !== 'library') { openDeck = null; markOpenDeck(); window.scrollTo(0, 0); } });
  el('deckLibraryGrid').addEventListener('click', event => {
    const open = event.target.closest('[data-hub-open-deck]');
    if (open) { openDeck = open.dataset.hubOpenDeck; markOpenDeck(); el('deckLibraryGrid').querySelector('.open .hub-sheet-close')?.focus({preventScroll:true}); }
    if (event.target.closest('[data-hub-close-deck]')) closeDeck();
  });
  // Editing opens the visual builder; the pasted list stays one click away.
  el('deckLibraryGrid').addEventListener('click', event => { if (event.target.closest('[data-edit-deck]') && !el('deckPasteWorkspace').classList.contains('app-hidden')) queueMicrotask(() => el('openManualDeckBuilderBtn').click()); });
  el('deckLibrarySearch').placeholder = 'Search decks'; el('createDeckFromLibraryBtn').textContent = 'New deck';
  const drawer = (id, label, nodes, before) => {
    const details = make('details', {id, className:'hub-tools'}, `<summary>${label}</summary><div></div>`);
    details.lastChild.append(...nodes.filter(Boolean)); before(details); return details;
  };
  /* Reordering: a deck is dragged to its place inside its group. A mouse drags at once; a finger holds first, so the page still scrolls. */
  const grid = el('deckLibraryGrid');
  let held = null, drag = null, dragged = false;
  const tilesOf = group => [...group.querySelectorAll(':scope > .deck-library-card')];
  const release = () => { clearTimeout(held?.timer); held = null; };
  const startDrag = () => {
    const {article, x, y} = held, group = article.parentElement; release();
    if (!article.isConnected || tilesOf(group).length < 2) return;
    drag = {article, group, x, y, startX:x, startY:y, left:article.offsetLeft, top:article.offsetTop, scroll:scrollY, before:tilesOf(group)};
    article.classList.add('dragging'); root.toggleAttribute('data-deck-drag', true); navigator.vibrate?.(12);
    drag.frame = requestAnimationFrame(followDrag); placeDrag();
  };
  // The dragged deck follows the pointer; its own place in the grid may have changed since the start.
  const placeDrag = () => { const {article} = drag; article.style.transform = `translate(${drag.x - drag.startX + drag.left - article.offsetLeft}px,${drag.y - drag.startY + drag.top - article.offsetTop + scrollY - drag.scroll}px) scale(1.05)`; };
  const sortDrag = () => {
    const {article, group} = drag, box = group.getBoundingClientRect(), inside = article.offsetParent === group;
    const x = drag.x - box.left + (inside ? 0 : group.offsetLeft), y = drag.y - box.top + (inside ? 0 : group.offsetTop), tiles = tilesOf(group);
    const over = tiles.find(tile => tile !== article && x >= tile.offsetLeft && x <= tile.offsetLeft + tile.offsetWidth && y >= tile.offsetTop && y <= tile.offsetTop + tile.offsetHeight);
    if (!over) { drag.over = null; return; }
    if (over === drag.over) return;
    drag.over = over;
    const from = tiles.indexOf(article), to = tiles.indexOf(over), places = new Map(tiles.map(tile => [tile, [tile.offsetLeft, tile.offsetTop]]));
    // The others step around the dragged deck, which stays in the page: a finger would lose hold of it otherwise.
    if (to > from) for (const tile of tiles.slice(from + 1, to + 1)) article.before(tile); else for (const tile of tiles.slice(to, from).reverse()) article.after(tile);
    for (const [tile, [left, top]] of places) {
      const dx = left - tile.offsetLeft, dy = top - tile.offsetTop;
      if (tile !== article && (dx || dy) && !matchMedia('(prefers-reduced-motion:reduce)').matches) tile.animate([{transform:`translate(${dx}px,${dy}px)`}, {transform:'none'}], {duration:170, easing:'ease-out'});
    }
    // After a step, the deck now under the pointer is not a new target until the pointer leaves it.
    drag.over = tilesOf(group).find(tile => tile !== article && x >= tile.offsetLeft && x <= tile.offsetLeft + tile.offsetWidth && y >= tile.offsetTop && y <= tile.offsetTop + tile.offsetHeight) || null;
  };
  const followDrag = () => {
    if (!drag) return;
    if (!drag.article.isConnected) { endDrag(false); return; }
    const edge = Math.min(90, innerHeight * .11), bottom = innerHeight - (matchMedia('(max-width:859px) and (orientation:portrait)').matches ? 70 : 0);
    const went = drag.y - drag.startY; // Only towards the edge: a deck picked up beside it must not run away.
    const speed = drag.y < edge && went < -16 ? drag.y - edge : drag.y > bottom - edge && went > 16 ? drag.y - bottom + edge : 0;
    if (speed) scrollBy({top:Math.max(-14, Math.min(14, speed / 5)), behavior:'instant'});
    if (drag.moved || speed) { drag.moved = false; sortDrag(); placeDrag(); }
    drag.frame = requestAnimationFrame(followDrag);
  };
  const endDrag = keep => {
    const {article, group, before, frame} = drag, from = article.style.transform; cancelAnimationFrame(frame); drag = null;
    article.classList.remove('dragging'); article.style.transform = ''; root.removeAttribute('data-deck-drag');
    if (!article.isConnected) return;
    if (!keep) { for (const tile of before) group.append(tile); return; }
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) article.animate([{transform:from}, {transform:'none'}], {duration:160, easing:'ease-out'});
    const now = tilesOf(group), at = now.indexOf(article);
    if (at === before.indexOf(article)) return;
    if (!placeLibraryDeck(article.dataset.deckId, now[at + 1] ? {before:now[at + 1].dataset.deckId} : {after:now[at - 1].dataset.deckId})) renderDeckLibrary();
  };
  grid.addEventListener('pointerdown', event => {
    dragged = false;
    const article = event.target.closest('.deck-library-card');
    if (drag || !article || article.classList.contains('open') || event.button || !event.isPrimary || !event.target.closest('.hub-row-open')) return;
    release(); held = {article, x:event.clientX, y:event.clientY, touch:event.pointerType !== 'mouse'};
    if (held.touch) held.timer = setTimeout(startDrag, 320);
  });
  document.addEventListener('pointermove', event => {
    if (drag) { drag.x = event.clientX; drag.y = event.clientY; drag.moved = true; return; }
    if (!held || Math.hypot(event.clientX - held.x, event.clientY - held.y) < (held.touch ? 10 : 6)) return;
    if (held.touch) { release(); return; }
    startDrag(); if (drag) { drag.x = event.clientX; drag.y = event.clientY; drag.moved = true; }
  });
  document.addEventListener('pointerup', () => { release(); if (!drag) return; sortDrag(); dragged = true; setTimeout(() => { dragged = false; }, 60); endDrag(true); });
  document.addEventListener('pointercancel', () => { release(); if (drag) endDrag(false); });
  grid.addEventListener('touchmove', event => { if (drag && event.cancelable) event.preventDefault(); }, {passive:false});
  grid.addEventListener('contextmenu', event => { if (drag || held?.touch) event.preventDefault(); });
  // Letting go of a deck must not open it.
  grid.addEventListener('click', event => { if (dragged) { dragged = false; event.preventDefault(); event.stopImmediatePropagation(); } }, true);
  document.addEventListener('keydown', event => {
    if (drag && event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); endDrag(false); return; }
    const step = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}[event.key], id = event.altKey && step && event.target.closest?.('.hub-row-open')?.dataset.hubOpenDeck;
    if (!id) return;
    event.preventDefault(); moveLibraryDeck(id, step); grid.querySelector(`[data-hub-open-deck="${CSS.escape(id)}"]`)?.focus();
  }, true);
  const orderHint = make('p', {id:'deckOrderHint', textContent:matchMedia('(pointer:coarse)').matches ? 'To change the order, hold a deck and move it.' : 'To change the order, drag a deck to its new place.'});
  grid.before(orderHint);
  const deckTop = make('div', {className:'hub-toolbar'});
  deckTop.append(el('deckLibrarySearch'), el('createDeckFromLibraryBtn'));
  el('deckLibraryWorkspace').prepend(deckTop);
  drawer('deckTools', 'Deck tools', [el('refreshDeckCardStatusesBtn'), el('exportMatchFixtureBtn')], node => el('deckLibraryGrid').after(node));

  /* ---- Deck builder: the deck, its cards, and the library side by side ---- */
  const workspace = el('deckBuildWorkspace'), builderLayout = workspace.querySelector('.deck-builder-layout');
  const summary = make('aside', {id:'hubDeckSummary'}); summary.setAttribute('aria-label', 'Deck');
  summary.innerHTML = '<div class="summary-stage"><span class="plinth"></span><span id="hubDeckFace"></span></div>';
  const balance = make('div', {id:'hubDeckBalance'}); balance.setAttribute('role', 'img');
  const coverTools = make('details', {className:'hub-tools', id:'hubCoverTools'}, '<summary>Change cover</summary><div></div>');
  coverTools.lastChild.append(workspace.querySelector('.deck-cover-control'));
  const deckActions = workspace.querySelector('.deck-builder-actions');
  const formatNote = make('p', {id:'hubFormatNote'}); formatNote.setAttribute('aria-live', 'polite');
  const deckKinds = make('div', {className:'deck-kinds'}); deckKinds.append(el('deckBuilderCategory'), el('deckBuilderFormat'));
  summary.append(el('deckNameInput'), deckKinds, formatNote, el('deckBuilderCount'), balance, el('deckBuilderBreakdown'), el('deckBuilderValidation'), workspace.querySelector('.deck-notes'), coverTools, deckActions);
  builderLayout.prepend(summary); builderLayout.append(workspace.querySelector('.deck-builder-catalog'));
  const odds = make('section', {id:'hubOdds'}); workspace.querySelector('.deck-builder-list').append(odds);
  workspace.querySelector('.deck-builder-list .builder-section-heading').remove();
  workspace.querySelector('.deck-builder-catalog .builder-section-heading strong').textContent = 'Add cards';
  const KINDS = [['Pokemon','Pokémon'], ['Trainer','Trainers'], ['Energy','Energy']];
  const chance = (hits, total) => { let miss = 1; for (let i = 0; i < 7; i++) miss *= Math.max(0, total - hits - i) / Math.max(1, total - i); return Math.round((1 - miss) * 100) + '%'; };
  wrap('renderDeckBuilderContents', () => {
    const list = el('deckBuilderCards'), rows = new Map(KINDS.map(([key]) => [key, []])), number = {Pokemon:0, Trainer:0, Energy:0}; let total = 0, basics = 0, supporters = 0;
    for (const row of list.querySelectorAll('.builder-deck-row')) {
      const id = row.querySelector('[data-add-card]').dataset.addCard, card = registeredCards.find(item => item.id === id), count = deckBuilderCounts.get(id) || 0, kind = deckCategory(card);
      const target = rows.get(kind) || rows.get('Pokemon'); target.push(row); row.title = card.name; total += count; if (kind in number) number[kind] += count;
      if (openingPokemon(card)) basics += count; if (String(card.meta?.trainerType || '').toLowerCase() === 'supporter') supporters += count;
    }
    if (rows.size && total) list.replaceChildren(...KINDS.filter(([key]) => rows.get(key).length).map(([key, label]) => { const group = make('section', {className:'builder-group'}, `<h3>${label} <span>${number[key]}</span></h3>`); const grid = make('div'); grid.append(...rows.get(key)); group.append(grid); return group; }));
    balance.innerHTML = KINDS.map(([key]) => `<i data-kind="${key}" style="flex:${number[key]}"></i>`).join('') + `<i style="flex:${Math.max(0, 60 - total)}"></i>`;
    balance.setAttribute('aria-label', KINDS.map(([key, label]) => label + ' ' + number[key]).join(', '));
    odds.innerHTML = `<h3>Your first 7 cards</h3><div>${[[basics, 'Basic Pokémon'], [number.Energy, 'Energy'], [supporters, 'Supporter']].map(([hits, label]) => `<span><b>${total >= 7 ? chance(hits, total) : '0%'}</b><small>${label}</small></span>`).join('')}</div>`;
  });
  /* Wanted List from a deck: one tap marks a card, a second one changes the copies or takes it off */
  const WANT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>';
  const wantLine = make('p', {id:'hubWantLine'}); wantLine.setAttribute('aria-live', 'polite');
  el('deckBuilderValidation').after(wantLine);
  const wantDialog = make('dialog', {id:'hubWant'}, '<h2></h2><p>On your Wanted List, for a deck.</p><div class="want-copies"><span>Copies wanted</span><button type="button" class="btn" data-step="-1" aria-label="One less">−</button><b aria-live="polite"></b><button type="button" class="btn" data-step="1" aria-label="One more">+</button></div><footer><button type="button" class="btn" data-want="remove">Remove from list</button><button type="button" class="btn primary" data-want="done">Done</button></footer>');
  wantDialog.setAttribute('aria-label', 'Wanted card'); document.querySelector('.app-shell').append(wantDialog);
  const wantCard = card => {
    const image = imageFor(card), kind = deckCategory(card), type = String(card.meta?.trainerType || '');
    let url = ''; try { url = image ? new URL(image, location.href).href : ''; } catch { /* no picture */ }
    return {name:card.name, setCode:card.setCode || '', cardNumber:card.cardNumber || '', image:url.startsWith('https:') ? url : '',
      cardType:kind === 'Pokemon' ? 'Pokémon' : kind === 'Energy' ? 'Energy' : /supporter/i.test(type) ? 'Supporter' : /tool/i.test(type) ? 'Pokémon Tool' : /stadium/i.test(type) ? 'Stadium' : /item/i.test(type) ? 'Item' : 'Trainer'};
  };
  const setWanted = async (card, copies) => {
    try { await window.hubWanted.set(wantCard(card), copies); }
    catch { el('deckManagerStatus').textContent = 'The Wanted List could not be saved on this device.'; }
  };
  const paintWanted = () => {
    let marked = 0, copies = 0;
    for (const row of el('deckBuilderCards').querySelectorAll('.builder-deck-row')) {
      const card = registeredCards.find(item => item.id === row.querySelector('[data-add-card]').dataset.addCard), wish = card && window.hubWanted?.find(card);
      let button = row.querySelector('.want-card');
      if (!button) { button = make('button', {type:'button', className:'want-card'}); button.dataset.wantCard = card?.id || ''; row.append(button); }
      button.innerHTML = WANT + (wish ? `<span>${Number(wish.quantity) || 1}</span>` : '');
      button.setAttribute('aria-pressed', String(!!wish)); button.title = wish ? 'On your Wanted List' : 'Add to your Wanted List';
      button.setAttribute('aria-label', wish ? `${card.name}: ${Number(wish.quantity) || 1} wanted. Change` : `Add ${card?.name} to your Wanted List`);
      if (wish) { marked++; copies += Number(wish.quantity) || 1; }
    }
    wantLine.innerHTML = marked ? `${WANT}<span>${marked} ${marked === 1 ? 'card' : 'cards'} wanted (${copies} ${copies === 1 ? 'copy' : 'copies'})</span> <a href="pokedex.html#wanted">See list</a>` : '';
  };
  wrap('renderDeckBuilderContents', paintWanted);
  window.hubWanted?.addEventListener('change', () => { paintWanted(); if (wantDialog.open) paintWantDialog(); });
  // Regulation of the list being built: what the app can tell by itself, and what does not fit Standard.
  const names = list => list.slice(0, 4).join(', ') + (list.length > 4 ? ` and ${list.length - 4} more` : '');
  const paintFormat = () => {
    const list = builderDecklist(), automatic = automaticDeckFormat(list), select = el('deckBuilderFormat');
    select.options[0].textContent = automatic ? 'Expanded (automatic)' : 'Regulation not set';
    const found = select.value === 'Standard' ? standardProblems(list) : {pokemon:[], older:[]};
    formatNote.innerHTML = (found.pokemon.length ? `<b>Not in Standard:</b> ${esc(names(found.pokemon))}. ` : '') + (found.older.length ? `<b>Older prints to check:</b> ${esc(names(found.older))}.` : '');
  };
  wrap('renderDeckBuilder', paintFormat); el('deckBuilderFormat').addEventListener('change', paintFormat);
  let wantOpen = null;
  const paintWantDialog = () => {
    const wish = wantOpen && window.hubWanted.find(wantOpen);
    if (!wish) { wantDialog.close(); return; }
    wantDialog.querySelector('h2').textContent = wantOpen.name;
    wantDialog.querySelector('p').textContent = `On your Wanted List${wish.category === 'Deck' ? ', for a deck' : wish.category ? ', for ' + wish.category : ''}.`;
    wantDialog.querySelector('b').textContent = Number(wish.quantity) || 1;
    wantDialog.querySelector('[data-step="-1"]').disabled = (Number(wish.quantity) || 1) < 2;
  };
  el('deckBuilderCards').addEventListener('click', event => {
    const button = event.target.closest('.want-card'); if (!button || !window.hubWanted) return;
    const card = registeredCards.find(item => item.id === button.dataset.wantCard); if (!card) return;
    if (window.hubWanted.find(card)) { wantOpen = card; paintWantDialog(); wantDialog.showModal(); }
    else { button.disabled = true; setWanted(card, deckBuilderCounts.get(card.id) || 1).finally(() => { button.disabled = false; }); }
  });
  wantDialog.addEventListener('click', async event => {
    if (event.target === wantDialog || event.target.closest('[data-want="done"]')) { wantDialog.close(); return; }
    const step = Number(event.target.closest('[data-step]')?.dataset.step), wish = wantOpen && window.hubWanted.find(wantOpen); if (!wish) return;
    if (step) await setWanted(wantOpen, Math.max(1, (Number(wish.quantity) || 1) + step));
    else if (event.target.closest('[data-want="remove"]')) { await setWanted(wantOpen, 0); wantDialog.close(); }
  });
  wrap('renderDeckBuilder', () => { el('deckBuilderCount').innerHTML = `<b>${[...deckBuilderCounts.values()].reduce((a, b) => a + b, 0)}</b> of 60 cards`; });
  wrap('renderDeckCoverControl', () => {
    const chosen = registeredCards.find(card => card.id === deckCoverCardId) || automaticDeckCoverCard(), image = deckCoverImage || imageFor(chosen), [color, icon] = TYPE[chosen?.meta?.types?.[0]] || TYPE.Colorless;
    summary.style.setProperty('--deck', color); el('hubDeckFace').innerHTML = cover({color, symbol:icon, image, custom:!!deckCoverImage});
  });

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
  const energies = make('div', {id:'hubEnergies'}); energies.setAttribute('role', 'group'); energies.setAttribute('aria-label', 'Energy type');
  energies.innerHTML = ['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Dragon','Colorless'].map(type => `<button type="button" data-energy="${type}" aria-pressed="false" aria-label="${type}" title="${type}" style="--type:${TYPE[type][0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#lobby-${TYPE[type][1]}"/></svg></button>`).join('');
  const markEnergy = () => { for (const button of energies.children) button.setAttribute('aria-pressed', String(button.dataset.energy === window.hubCardEnergy)); };
  energies.addEventListener('click', event => { const button = event.target.closest('button'); if (!button) return; window.hubCardEnergy = window.hubCardEnergy === button.dataset.energy ? '' : button.dataset.energy; markEnergy(); renderRegisteredCardList(); });
  const plainReset = window.resetLibraryFilters;
  window.resetLibraryFilters = function (...args) { window.hubCardEnergy = ''; markEnergy(); return plainReset.apply(this, args); };
  for (const id of ['clearLibraryFiltersBtn','resetLibraryFiltersBtn']) el(id)?.addEventListener('click', () => { if (window.hubCardEnergy) { window.hubCardEnergy = ''; markEnergy(); renderRegisteredCardList(); } });
  cardsPage.prepend(cardTop, kinds, energies);
  const coverage = make('p', {id:'hubCoverage'});
  drawer('cardTools', 'Card tools', [document.querySelector('.library-heading-actions'), document.querySelector('.library-stats'), document.querySelector('.coverage-panel'), document.querySelector('.library-view-tabs'), document.querySelector('.library-workflow')], node => { energies.after(coverage, node); });
  el('cardTools').after(el('bulkCardDataProgress'), el('bulkCardCheckProgress'));
  const syncCoverage = () => {
    const total = registeredCards.length, ready = Number(el('libraryImplementedCount').textContent.replace(/\D/g, '')) || 0;
    coverage.textContent = !total ? 'No cards yet.' : ready >= total ? `All ${total} cards work in the game.` : `${ready} of ${total} cards work in the game. The rest are listed under Card tools.`;
  };
  new MutationObserver(syncCoverage).observe(el('libraryImplementedCount'), {childList:true, characterData:true, subtree:true});
  syncCoverage();
  el('cardLibraryResults').addEventListener('click', event => { if (event.target.closest('[data-library-card],[data-registered-card]')) { if (sideCard.matches) return; document.body.classList.add('hub-card-open'); syncScrim(); } });
  const sideCard = window.matchMedia('(min-width:1080px) and (min-height:571px)'); sideCard.addEventListener('change', closeCard);
  el('closeCardDetailBtn').addEventListener('click', closeCard);
  el('closeCardDetailBtn').textContent = 'Close';

  /* ---- Stats ---- */
  const deckButton = (id, context) => {
    const select = el(contexts[context].select), button = make('button', {type:'button', className:'hub-side hub-deck-button', id});
    button.addEventListener('click', () => { if (!select.disabled) showPicker(context); });
    return {button, render(note, hint = 'Change deck') {
      const deck = deckById(select.value), look = deck && deckLook(deck);
      button.disabled = select.disabled;
      button.innerHTML = `${look ? cover(look) : ''}<span class="side-text"><strong>${esc(deck?.name || 'No deck yet')}</strong><span class="rec">${esc(note || '')}</span>${select.disabled ? '' : `<span class="hint">${hint}</span>`}</span>`;
    }};
  };
  const statsDeck = deckButton('hubStatsDeck', 'stats');
  el('statisticsDeckSummary').parentElement.prepend(statsDeck.button);
  const board = make('div', {id:'hubStatsBoard'}, '<section id="hubTrainer"></section><section id="hubRanking"><h2>Your decks</h2><div id="hubRankingList"></div></section>');
  const statsPage = el('statisticsPage'), statsMain = make('section', {id:'hubStatsMain'});
  statsMain.append(...[...statsPage.children]); statsPage.append(board, statsMain);
  const share = (w, l) => w + l ? Math.round(w / (w + l) * 100) : 0;
  const rateBar = value => `<span class="hub-rate" aria-hidden="true"><i style="width:${value}%"></i></span>`;
  const renderBoard = () => {
    const seat = statisticsPerspective === 'codex' ? 'codex' : 'you', matches = allMatches(), sum = totals(), form = matches.slice(0, 10).reverse(), favourite = [...registeredDecks].sort((a, b) => { const x = record(a, 'you'), y = record(b, 'you'); return y.w + y.l - x.w - x.l; })[0];
    const decks = decksInManagerDisplayOrder(), styleResults = Object.entries(YAMI_STYLE_LABELS).map(([key, label]) => { let w = 0, l = 0; for (const mine of decks) for (const his of decks) { const result = taggedMatchupResults(statisticsMatchup(mine.id, his.id, 'you'), undefined, [[key, label]], 'you'); w += result.wins; l += result.losses; } return [label, w, l]; });
    el('hubTrainer').innerHTML = `<div class="trainer-card"><span class="trainer-name"><i class="face">T</i>Toma</span>${favourite ? cover(deckLook(favourite)) : ''}<span class="trainer-rate"><b>${sum.w + sum.l ? share(sum.w, sum.l) + '%' : '0'}</b> ${sum.w + sum.l ? 'wins' : 'matches'}</span><small>${plural(sum.w + sum.l + sum.d, 'match', 'matches')} against Yami</small></div>
      ${form.length ? `<div class="hub-panel"><h2>Last ${plural(form.length, 'match', 'matches')}</h2>${formTicks(form)}<small>Tall bars are wins, short bars are losses.</small></div>` : ''}
      ${styleResults.some(([, w, l]) => w + l) ? `<div class="hub-panel"><h2>By Yami’s play style</h2>${styleResults.map(([label, w, l]) => `<p><span>${label}</span><b>${w + l ? share(w, l) + '%' : 'New'}</b></p>${rateBar(share(w, l))}`).join('')}</div>` : ''}`;
    const played = registeredDecks.map(deck => ({deck, ...record(deck, seat)})).filter(row => row.w + row.l).sort((a, b) => b.w + b.l - a.w - a.l), rest = registeredDecks.filter(deck => !played.some(row => row.deck === deck) && (seat === 'codex' || deck.category === 'Toma'));
    el('hubRanking').querySelector('h2').textContent = seat === 'codex' ? 'Yami’s decks' : 'Your decks';
    el('hubRankingList').innerHTML = [...played, ...rest.map(deck => ({deck, w:0, l:0}))].map(({deck, w, l}) => `<button type="button" data-stats-deck="${esc(deck.id)}" aria-pressed="${deck.id === el('statisticsDeck').value}">${cover(deckLook(deck))}<span><span class="line"><strong>${esc(deck.name)}</strong><b>${w + l ? share(w, l) + '%' : ''}</b></span>${rateBar(share(w, l))}<small>${w + l ? plural(w, 'win') + ', ' + plural(l, 'loss', 'losses') : 'No games yet'}</small></span></button>`).join('');
  };
  el('hubRankingList').addEventListener('click', event => { const row = event.target.closest('[data-stats-deck]'); if (!row) return; const top = el('hubRankingList').scrollTop; change(el('statisticsDeck'), row.dataset.statsDeck); el('hubRankingList').scrollTop = top; el('hubRankingList').querySelector(`[data-stats-deck="${CSS.escape(row.dataset.statsDeck)}"]`)?.focus({preventScroll:true}); if (innerWidth < 860) statsMain.scrollIntoView({block:'start', behavior:'smooth'}); });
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
  wrap('renderStatisticsSuggestions', () => { renderStatsDeck(); renderBoard(); });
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

  /* ---- Campaign: five arenas on the way through the stadium ---- */
  const campaignDeck = deckButton('hubCampaignDeck', 'campaign');
  el('campaignDeckChoice').prepend(campaignDeck.button);
  const path = make('ol', {id:'hubRun'}); path.setAttribute('aria-label', 'Rounds of this run');
  document.querySelector('.campaign-columns').before(path);
  const TIERS = [[3,'bronze'],[4,'silver'],[5,'gold']];
  const shields = (id, best) => `<span class="hub-shields">${TIERS.map(([wins, tier]) => `<svg viewBox="0 0 48 56" data-tier="${tier}" data-earned="${best >= wins}" role="img" aria-label="${wins} of 5 wins, ${best >= wins ? 'earned' : 'not earned yet'}"><title>${campaignPaths[id][0]}, ${wins} of 5 wins</title><path d="M24 2 45 9V28C45 41 36 49 24 54 12 49 3 41 3 28V9Z"/><text x="24" y="35" text-anchor="middle">${wins}</text></svg>`).join('')}</span>`;
  const badgeList = make('section', {id:'hubBadges'}); document.querySelector('.campaign-columns').append(badgeList);
  const renderCampaign = () => {
    const deckId = el('campaignDeckSelect').value, stats = deckStats[deckId]?.campaign, run = loadCampaign();
    campaignDeck.render(stats?.completed ? plural(stats.completed, 'completed run') + (stats.bestWins ? ', best ' + stats.bestWins + ' of 5' : '') : 'No completed runs');
    const choosing = !el('campaignDeckSelect').disabled, finished = run && (run.cancelled || run.results.length === 5), shown = run && !run.cancelled && (!choosing || finished) && !campaignChoosingNewRun;
    root.dataset.hubCampaign = choosing ? 'choose' : 'run';
    const words = {win:'Won', loss:'Lost', draw:'Draw'};
    path.innerHTML = [0,1,2,3,4].map(i => {
      const round = shown && run.rounds[i], result = shown && run.results[i], open = !!(result || round?.face), deck = open && deckById(round.deckId), up = shown && !finished && i === run.results.length;
      const face = open ? cover(deck ? deckLook(deck) : null) : '<span class="hub-cover back"></span>';
      return `<li data-result="${result || ''}" ${up ? 'data-up' : ''} ${i === 4 ? 'data-final' : ''} style="--deck:${deck ? deckLook(deck).color : '#c98a12'}"><span class="arena-card"><span class="plinth"></span>${face}${result ? `<b class="arena-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${result === 'win' ? 'M5 12.5l4.5 4.5L19 7' : result === 'loss' ? 'M6 6l12 12M18 6L6 18' : 'M6 12h12'}"/></svg></b>` : ''}</span><span class="arena-name"><strong>${esc(open ? deck?.name || round.deckName || 'Unavailable deck' : i === 4 ? 'Final' : 'Round ' + (i + 1))}</strong><small>${words[result] || (up ? 'Up next' : 'To reveal')}</small></span></li>`;
    }).join('');
    for (const button of el('campaignPaths').querySelectorAll('.campaign-path')) {
      const id = button.dataset.path, best = campaignPathRecord(stats, id)?.bestWins || 0;
      button.querySelector('.hub-shields')?.remove(); button.insertAdjacentHTML('afterbegin', shields(id, best));
    }
    const wins = shown ? run.results.filter(result => result === 'win').length : 0, losses = shown ? run.results.filter(result => result === 'loss').length : 0;
    el('campaignProgress').querySelector('.campaign-score').textContent = shown ? `${campaignPaths[run.path || 'final'][0]}: ${plural(wins, 'win')}, ${plural(losses, 'loss', 'losses')}${wins >= 3 ? '. Badge earned' : ''}` : 'Win 3 of 5 rounds to earn a badge.';
    badgeList.innerHTML = `<h3>Badges with this deck</h3>${Object.entries(campaignPaths).map(([id, [name]]) => { const record = campaignPathRecord(stats, id); return `<div><span><strong>${name}</strong><small>${record?.completed ? plural(record.completed, 'run') + ', ' + plural(record.cleared, 'victory', 'victories') : 'No completed runs'}</small></span>${shields(id, record?.bestWins || 0)}</div>`; }).join('')}`;
  };
  wrap('openCampaign', syncPage);

  wrap('setView', syncPage);
  renderKinds(); renderStatStyles(); dressDecks(); syncPage();
  // A reload can open a page before this script runs; draw it again with the new layout.
  if (currentPage() === 'statistics') renderMatchupStatistics();
})();
