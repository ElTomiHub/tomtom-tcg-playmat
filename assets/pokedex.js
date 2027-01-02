(async () => {
  'use strict';
  const variants = ['normal','holo','reverse-holo','pokeball-reverse-holo','masterball-reverse-holo','energy-reverse-holo','illustration-rare','special'];
  const storageKey = 'tomtom.pokedex.collection.v1';
  const totalSpecies = 1025;
  const pageSize = 48;
  const generationEnds = [151,251,386,493,649,721,809,905,1025];
  // Form keys and sprite IDs follow the Lovable collection format.
  const forms = [
    [19, 'Alolan', 10091],
    [20, 'Alolan', 10092],
    [26, 'Alolan', 10100],
    [27, 'Alolan', 10101],
    [28, 'Alolan', 10102],
    [37, 'Alolan', 10103],
    [38, 'Alolan', 10104],
    [50, 'Alolan', 10105],
    [51, 'Alolan', 10106],
    [52, 'Alolan', 10107],
    [53, 'Alolan', 10108],
    [74, 'Alolan', 10109],
    [75, 'Alolan', 10110],
    [76, 'Alolan', 10111],
    [88, 'Alolan', 10112],
    [89, 'Alolan', 10113],
    [103, 'Alolan', 10114],
    [105, 'Alolan', 10115],
    [52, 'Galarian', 10161],
    [77, 'Galarian', 10162],
    [78, 'Galarian', 10163],
    [79, 'Galarian', 10164],
    [80, 'Galarian', 10165],
    [83, 'Galarian', 10166],
    [110, 'Galarian', 10167],
    [122, 'Galarian', 10168],
    [144, 'Galarian', 10169],
    [145, 'Galarian', 10170],
    [146, 'Galarian', 10171],
    [199, 'Galarian', 10172],
    [222, 'Galarian', 10173],
    [263, 'Galarian', 10174],
    [264, 'Galarian', 10175],
    [554, 'Galarian', 10176],
    [555, 'Galarian', 10177],
    [562, 'Galarian', 10178],
    [618, 'Galarian', 10179],
    [58, 'Hisuian', 10229],
    [59, 'Hisuian', 10230],
    [100, 'Hisuian', 10231],
    [101, 'Hisuian', 10232],
    [157, 'Hisuian', 10233],
    [211, 'Hisuian', 10234],
    [215, 'Hisuian', 10235],
    [503, 'Hisuian', 10236],
    [549, 'Hisuian', 10237],
    [570, 'Hisuian', 10238],
    [571, 'Hisuian', 10239],
    [628, 'Hisuian', 10240],
    [705, 'Hisuian', 10241],
    [706, 'Hisuian', 10242],
    [713, 'Hisuian', 10243],
    [724, 'Hisuian', 10244],
    [128, 'Paldean Combat', 10250],
    [128, 'Paldean Blaze', 10251],
    [128, 'Paldean Aqua', 10252],
    [194, 'Paldean', 10253],
    [351, 'Sunny', 10013],
    [351, 'Rainy', 10014],
    [351, 'Snowy', 10015],
    [479, 'Heat', 10008],
    [479, 'Wash', 10009],
    [479, 'Frost', 10010],
    [479, 'Fan', 10011],
    [479, 'Mow', 10012],
    [1017, 'Wellspring Mask', 10273],
    [1017, 'Hearthflame Mask', 10274],
    [1017, 'Cornerstone Mask', 10275],
  ];
  const regions = [
    ['Kanto',1,151], ['Johto',152,251], ['Hoenn',252,386], ['Sinnoh',387,493],
    ['Unova',494,649], ['Kalos',650,721], ['Alola',722,809], ['Galar',810,898],
    ['Hisui',899,905], ['Paldea',906,totalSpecies]
  ];
  const regionIcons = {Kanto:'◉', Johto:'❧', Hoenn:'≈', Sinnoh:'▲', Unova:'◆', Kalos:'✧', Alola:'☀', Galar:'♜', Hisui:'❄', Paldea:'✦'};
  function validSpecies(id) { return Number.isInteger(id) && id >= 1 && id <= totalSpecies; }
  function collectedSpecies(cards) {
    return new Set(cards.map(card => typeof card.pokemonId === 'string' && /^\d+$/.test(card.pokemonId.trim()) ?
      Number(card.pokemonId) : card.pokemonId).filter(validSpecies));
  }

  function inRegion(id, region) {
    if (!region) return true;
    const range = regions.find(([name]) => name === region);
    return !!range && id >= range[1] && id <= range[2];
  }
  const formRegions = {Alolan:'Alola', Galarian:'Galar', Hisuian:'Hisui', Paldean:'Paldea'};
  const national = Array.from({length:totalSpecies}, (_,i)=>({id:i+1,key:String(i+1),sprite:i+1}));
  const formEntries = forms.map(([id,label,sprite])=>({
    id,label,sprite,key:id+'-'+label.toLowerCase().replaceAll(' ','-'),region:formRegions[label.split(' ')[0]]
  }));
  const catalog = [...national,...formEntries].sort((a,b)=>a.id-b.id);
  const entriesByKey = new Map(catalog.map(entry=>[entry.key,entry]));
  function catalogEntry(card) {
    const savedKey = String(card.pokemonKey || '').trim();
    const match = /^(\d+)(.*)$/.exec(savedKey);
    const id = Number(card.pokemonId || match?.[1]);
    if (!validSpecies(id)) return {id:card.pokemonId,key:savedKey || String(card.pokemonId),sprite:card.pokemonId};
    const suffix = match?.[2]?.toLowerCase() || '';
    const known = entriesByKey.get(id + suffix);
    if (known) return known;
    // A regional name on a print can describe its origin without naming a separate form.
    const regional = /^-(alolan|galarian|hisuian|paldean)(-|$)/.exec(suffix)?.[1];
    if (regional && !formEntries.some(entry => entry.id === id && entry.key.startsWith(id + '-' + regional)))
      return national[id-1];
    return {id,key:id+suffix,sprite:id};
  }
  function preferredPrintId(preferences, entryKey, copies) {
    const featured = preferences.get('featured:' + entryKey);
    if (copies.some(card => card.id === featured)) return featured;
    if (!copies.length) return undefined;
    for (const [key,cardId] of preferences) {
      if (key.startsWith('featured:') && copies.some(card => card.id === cardId) &&
          catalogEntry({pokemonKey:key.slice('featured:'.length)}).key === entryKey) return cardId;
    }
  }
  const binderNumber = id => id<=386 ? 1 : id<=721 ? 2 : 3;
  function evolutionFamily(key, links = globalThis.POKEDEX_EVOLUTION_LINKS || []) {
    if (!entriesByKey.has(key)) return null;
    const parents = new Map(), children = new Map();
    for (const [from,to] of links) {
      parents.set(to,from);
      if (!children.has(from)) children.set(from,[]);
      children.get(from).push(to);
    }
    let root = key;
    while (parents.has(root)) root = parents.get(root);
    const branch = key => ({entry:entriesByKey.get(key),children:(children.get(key) || []).map(branch)});
    return branch(root);
  }
  function pokemonGroups(key, groups = globalThis.POKEDEX_GROUPS || []) {
    if (!entriesByKey.has(key)) return [];
    const direct = groups.filter(([,members])=>members.includes(key));
    const found = direct.length ? direct : groups.filter(([,members])=>members.includes(String(entriesByKey.get(key).id)));
    return found.map(([name,members])=>({name,entries:members.map(member=>entriesByKey.get(member)).filter(Boolean)}));
  }
  function featuredCard(copies, preferredId) {
    return copies.find(card => card.id === preferredId) ||
      copies.find(card => /^(true|t)$/i.test(card.featured)) ||
      copies.find(card => card.image) || copies[0];
  }

  function chooseFeaturedCard(preferences, entryKey, cardId) {
    const id = 'featured:' + entryKey;
    const current = preferences.find(preference => preference.id === id);
    if (current?.cardId === cardId) return preferences;
    const record = {id,cardId};
    return current ? preferences.map(preference => preference === current ? record : preference) : [...preferences,record];
  }

  function hasOwnedPrint(cards, entryKey) {
    return cards.some(card => catalogEntry(card).key === entryKey);
  }

  function entryInRegion(entry, region) {
    return entry.region && region ? entry.region===region : inRegion(entry.id,region);
  }
  function deckPokemonName(value) {
    return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'')
      .replace(/^[^']*['’]s\s+/,'').replace(/^(mega|radiant|shining)\s+/,'')
      .replace(/\s+(ex|gx|vmax|vstar|v|lv\.x|break|prime)(\s+[xy])?$/,'')
      .replace(/[^a-z0-9]+/g,' ').trim();
  }
  function tomaPokemonNames(bundled, saved, deleted, prints) {
    const decks = new Map(bundled.map(deck=>[deck.id,deck]));
    for (const deck of saved) if (deck?.id && typeof deck.decklist==='string') decks.set(deck.id,deck);
    const registeredPokemon = new Set(prints.filter(card=>card.category==='Pokemon' || card.meta?.category==='Pokemon')
      .map(card=>deckPokemonName(card.name)));
    const included = new Set();
    for (const deck of decks.values()) {
      if (deck.category!=='Toma' || deleted.has(deck.id) || typeof deck.decklist!=='string') continue;
      let section = '';
      for (const line of deck.decklist.split(/\r?\n/)) {
        const header = line.trim().match(/^(pok[eé]mon|trainers?|energy)\s*:/i);
        if (header) { section = header[1].toLowerCase(); continue; }
        if (section && !/^pok/.test(section)) continue;
        const raw = line.trim().match(/^\d+\s*[x×]?\s+(.+)$/i)?.[1] || line.trim().match(/^(.+?)\s*[x×]\s*\d+$/i)?.[1];
        if (!raw) continue;
        const name = deckPokemonName(raw.replace(/\s+(?:[A-Z0-9]{2,5}|PR-SV)\s+[A-Z]*\d+[A-Z0-9-]*(?:\/\d+)?$/i,''));
        if (name && (section || registeredPokemon.has(name))) included.add(name);
      }
    }
    return included;
  }
  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[\u3041-\u3096]/g,letter=>String.fromCharCode(letter.charCodeAt(0)+0x60))
      .normalize('NFC').toLowerCase().trim();
  }
  function splitCollectorNumber(value) {
    const [number,total = ''] = String(value || '').normalize('NFKC').split('/');
    return {number:number.trim(),total:total.trim()};
  }
  function normalizeVariant(value) {
    return /^normal[\s_-]+silver$/i.test(value) ? 'normal' : value;
  }
  function normalizeSavedVariants(data) {
    let next = data;
    for (const type of ['cards','binder']) {
      if (!data[type].some(card => card.variant !== normalizeVariant(card.variant))) continue;
      if (next === data) next = {...data};
      next[type] = data[type].map(card => ({...card, variant:normalizeVariant(card.variant)}));
    }
    return next;
  }

  function safeImage(value) {
    if (typeof value === 'string' && value.length <= 150000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
      return value;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }

  function specialTagKey(tag) { return tag.toLowerCase(); }

  // A card can appear under several tags. All groups retain the original card
  // references and relative order, so counts and edits still use physical copies.
  function specialCategories(cards, order = []) {
    const groups = new Map();
    for (const card of cards) {
      const tags = normalizeSpecialTags(card.tags);
      for (const tag of tags.length ? tags : ['']) {
        const key = tag ? 'tag:'+specialTagKey(tag) : 'untagged';
        const label = !tag ? 'Untagged' : key==='tag:untagged' ? tag+' (tag)' : tag;
        if (!groups.has(key)) groups.set(key,{key,label,tag,cards:[]});
        groups.get(key).cards.push(card);
      }
    }
    const ranks = new Map((Array.isArray(order) ? order : []).map((key,i)=>[key,i]));
    return [...groups.values()].sort((a,b)=>
      (ranks.get(a.key) ?? Infinity) - (ranks.get(b.key) ?? Infinity) ||
      Number(!a.tag)-Number(!b.tag) || a.label.localeCompare(b.label,undefined,{numeric:true}));
  }

  // "ex & Holo": Toma's binder for ex cards and shiny cards whose place in the Pokédex is taken. Its cards are kept with
  // the Special Collection and marked with a shelf, so sync, backups and prices treat them like any other card.
  const onHoloShelf = card => card.shelf === 'holo';
  const storeOf = type => type === 'holo' ? 'binder' : type;
  const typeOfBinderCard = card => onHoloShelf(card) ? 'holo' : 'binder';
  const exName = name => /(?:\s|[^\x00-\x7f]|-)(?:ex|gx|v|vmax|vstar|v-union|break|lv\.?\s?x|prime)$/i.test(String(name || '').trim());
  const trainerOwned = name => /^[^'’]+['’]s\s+\S/.test(String(name || '').trim()) || /^[^の]+の[^の]+/.test(String(name || '').trim());
  // The name of the Pokémon itself: "Team Rocket's Mewtwo ex" gives "Mewtwo".
  function plainPokemonName(name) {
    return String(name || '').trim().replace(/^[^'’]+['’]s\s+/,'').replace(/^[^の]+の(?=[^の])/,'')
      .replace(/[\s-]*(?:ex|gx|vmax|vstar|v-union|v|break|lv\.?\s?x|prime)$/i,'').replace(/^(?:mega|radiant|shining|メガ|かがやく)\s*/i,'')
      .replace(/\s+[xy]$/i,'').trim();
  }
  function holoKind(card, isPokemon = true) {
    if (exName(card.name)) return 'ex & V';
    if (!isPokemon) return 'Trainers & Energy';
    if (trainerOwned(card.name)) return 'Trainer’s Pokémon';
    return card.variant === 'illustration-rare' ? 'Illustration rares' : 'Holo & reverse';
  }
  const isFoil = card => Boolean(card.variant) && card.variant !== 'normal';
  // Shiny Pokédex cards that are not the one in the Pokémon's place, and ex cards kept in the Special Collection.
  function holoSuggestions(collection) {
    const featured = new Map(collection.preferences.filter(row=>row.cardId).map(row=>[row.id,row.cardId])), groups = new Map();
    for (const card of collection.cards) {
      const key = catalogEntry(card).key;
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(card);
    }
    const rows = collection.binder.filter(card=>!onHoloShelf(card) && exName(card.name)).map(card=>({card,from:'binder',stays:null}));
    for (const [key,copies] of groups) {
      const stays = featuredCard(copies,preferredPrintId(featured,key,copies));
      for (const card of copies) if (exName(card.name) || card !== stays && isFoil(card)) rows.push({card,from:'cards',stays:card === stays ? null : stays});
    }
    return rows;
  }
  // Moves cards between binders. A card that changes storage gets a new ID, so an earlier deletion can never catch it.
  function moveToBinder(collection, picks, to, newId, describe = card => card) {
    let next = collection;
    const moved = [];
    for (const {card,from} of picks) {
      const {shelf,...plain} = card, target = storeOf(to), source = storeOf(from);
      const row = {...describe(plain,to),...(to === 'holo' ? {shelf:'holo'} : {})};
      if (target === source) next = {...next,[target]:next[target].map(item=>item.id === card.id ? row : item)};
      else {
        row.id = newId();
        next = deletePokedexCard(next,source,card.id);
        next = {...next,[target]:[...next[target],row]};
      }
      moved.push({card,from,id:row.id});
    }
    return {next,moved};
  }
  function undoMove(collection, moved, to, newId) {
    let next = collection;
    for (const {card,from,id} of moved) {
      const target = storeOf(from), source = storeOf(to);
      if (target === source) { next = {...next,[target]:next[target].map(item=>item.id === id ? card : item)}; continue; }
      const back = {...card,id:newId()};
      next = deletePokedexCard(next,source,id);
      next = {...next,[target]:[...next[target],back],preferences:next.preferences.map(row=>row.cardId === card.id ? {...row,cardId:back.id} : row)};
    }
    return next;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {holoKind,holoSuggestions,moveToBinder,undoMove,plainPokemonName,exName,trainerOwned,inRegion,normalizeSavedVariants,binderNumber,catalogEntry,entryInRegion,tomaPokemonNames,normalizeSearch,featuredCard,chooseFeaturedCard,collectedSpecies,hasOwnedPrint,evolutionFamily,pokemonGroups,preferredPrintId,specialCategories};
    return;
  }

  const variantIcons = {
    normal:'●', holo:'✦', 'reverse-holo':'◈', 'pokeball-reverse-holo':'◉', 'masterball-reverse-holo':'✪',
    'energy-reverse-holo':'ϟ', 'illustration-rare':'▧', special:'★'
  };
  function displayVariant(value) {
    return (value || 'unknown variant').toLowerCase().replace('pokeball','poké-ball')
      .replace('masterball','master-ball').replaceAll('-',' ').replace(/\S+/g,word=>word[0].toUpperCase()+word.slice(1));
  }
  const variantOptionLabel = value => (variantIcons[value] || '◇') + ' ' + displayVariant(value);

  if (document.getElementById('sharedCollection')) {
    await mountSharedCollection({catalog,national,formEntries,collectedSpecies,evolutionFamily,pokemonGroups,variantIcons,displayVariant,catalogEntry,entryName:entry=>[entry.label,globalThis.POKEDEX_SPECIES_NAMES[entry.id-1]?.[0]].filter(Boolean).join(' '),
      featuredCard,preferredPrintId,safeImage,normalizeSearch,regions,entryInRegion,variants,variantOptionLabel,normalizeVariant});
    return;
  }

  const el = id => document.getElementById(id);
  const binderNames = {cards:'your Pokédex',holo:'ex & Holo',binder:'Special Collection'};
  const empty = () => ({cards: [], binder: [], preferences: []});
  const node = (tag, content, className) => {
    const element = document.createElement(tag);
    if (content != null) element.textContent = content;
    if (className) element.className = className;
    return element;
  };
  const button = (label, handler) => {
    const element = node('button',label);
    element.type = 'button';
    element.addEventListener('click',handler);
    return element;
  };
  const names = globalThis.POKEDEX_SPECIES_NAMES || [];
  const collectionButtons = [...document.querySelectorAll('[data-collection]')];
  let collection = 'all';
  let data = empty(), view = globalThis.location?.hash === '#wanted' ? 'wanted' : 'cards', speciesFilter = null, speciesReturn, limit = pageSize, editing, damagedStorage = false;
  // On a wide window the chosen Pokémon stays beside the list instead of replacing it.
  const wideLayout = typeof matchMedia === 'function' && document.documentElement.dataset.mood ? matchMedia('(min-width:1180px)') : null;
  const split = () => Boolean(wideLayout?.matches);
  let paneEntry = null;
  const collectionChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(storageKey) : null;
  const collectionStore = createPokedexBrowserStore({database:globalThis.indexedDB,legacy:localStorage,key:storageKey,
    notify:() => collectionChannel?.postMessage('changed')});
  let collectionRaw, collectionSync;

  // The message after an action. It leaves by itself (later when it offers Undo, never for an error), waits while it is
  // pointed at, and can be closed. It floats in the free space of the header, or at the bottom of the screen.
  let noticeTimer, noticeStay = 0;
  const noticeWait = () => { clearTimeout(noticeTimer); if (noticeStay) noticeTimer = setTimeout(()=>say(''),noticeStay); };
  function placeNotice() {
    const box = el('notice'), tabs = document.querySelector('nav [data-view]')?.closest('nav')?.getBoundingClientRect();
    const share = el('shareLibrary').getBoundingClientRect(), add = el('addCard').getBoundingClientRect(), page = document.documentElement.clientWidth;
    const room = tabs && share.width && Math.abs(share.top-tabs.top) < 40 ? share.left-tabs.right-28 : 0, floating = getComputedStyle(el('addCard').parentElement).position === 'fixed';
    box.dataset.place = room >= 280 ? 'top' : 'bottom';
    box.style.right = room >= 280 ? Math.round(page-share.left+14)+'px' : '';
    box.style.maxWidth = room >= 280 ? Math.round(room)+'px' : '';
    box.style.bottom = room < 280 && floating && add.height ? Math.round(innerHeight-add.top+12)+'px' : '';
  }
  function say(text, {undo = null, error = false} = {}) {
    const box = el('notice');
    clearTimeout(noticeTimer);
    noticeStay = !text || error ? 0 : undo ? 8000 : 4000;
    if (!text) { box.replaceChildren(); return; }
    const close = button('×',()=>say(''));
    close.className = 'close-notice'; close.setAttribute('aria-label','Close this message');
    box.replaceChildren(node('span',text),...(undo ? [button('Undo',undo)] : []),close);
    box.toggleAttribute('data-error',error);
    placeNotice();
    noticeWait();
  }
  for (const type of ['pointerenter','focusin']) el('notice')?.addEventListener(type,()=>clearTimeout(noticeTimer));
  for (const type of ['pointerleave','focusout']) el('notice')?.addEventListener(type,noticeWait);
  globalThis.addEventListener?.('resize',()=>{ if (el('notice')?.childElementCount) placeNotice(); });

  async function refreshCollection() {
    try {
      const current = await collectionStore.read();
      if (current.raw === collectionRaw) return false;
      collectionRaw = current.raw;
      data = normalizeSavedVariants(current.collection);
      if (damagedStorage) say('');
      damagedStorage = false;
      return true;
    } catch {
      damagedStorage = true;
      say('Saved collection could not be read. This page is in read-only mode.',{error:true});
      return false;
    }
  }
  el('addCard').disabled = true;
  await refreshCollection();

  async function save(next) {
    if (damagedStorage) throw new Error('Saved collection could not be read. Changes are disabled.');
    await collectionStore.save(data,next);
    await refreshCollection();
    collectionSync?.changed();
  }

  const priceUI = createPokedexPricesUI({getData:()=>data,save,node,button,title,photo,
    openCard:(card,destination)=>{
      const entry = validSpecies(Number(card.pokemonId)) ? catalogEntry({...card,pokemonId:Number(card.pokemonId)}) :
        editorNames.get(normalizeSearch(card.name));
      if (entry) showSpecies(entry,card.id);
      else openEditor(card,null,{destination});
    }});

  function speciesName(id) { return names[id-1]?.[0] || 'Pokémon #' + id; }
  function entryName(entry) { return [entry.label,speciesName(entry.id)].filter(Boolean).join(' '); }
  function mountNumberField(input,suffix) {
    let total = '';
    function set(value) {
      const parts = splitCollectorNumber(value);
      input.value = parts.number;
      total = parts.total;
      suffix.textContent = total ? '/' + total : '';
      suffix.hidden = !total;
    }
    input.addEventListener('input',() => {
      if (input.value.normalize('NFKC').includes('/')) set(input.value);
    });
    return {set,value:() => input.value.trim() + (total && input.value.trim() ? '/' + total : ''),
      clearTotal:() => set(input.value)};
  }

  function mountReferenceNavigation(setInput,numberInput,collector,onReference=()=>{}) {
    const focusNumber=()=>{setInput.value=setInput.value.trim();numberInput.focus();numberInput.select();};
    const fill=value=>{
      const match=value.normalize('NFKC').trim().match(/^([A-Z0-9.-]+)\s+([A-Z0-9-]+(?:\s*\/\s*[A-Z0-9-]+)?)$/i);
      if(!match)return false;
      setInput.value=match[1];collector.set(match[2].replace(/\s/g,''));onReference();focusNumber();return true;
    };
    setInput.addEventListener('keydown',event=>{
      if(event.isComposing || event.ctrlKey || event.altKey || event.metaKey)return;
      if((event.key===' ' || event.key==='Enter') && setInput.value.trim()){event.preventDefault();focusNumber();}
    });
    setInput.addEventListener('input',event=>{
      if(event.isComposing)return;
      if(fill(setInput.value))return;
      if(/\s$/.test(setInput.value) && setInput.value.trim())focusNumber();
    });
    setInput.addEventListener('paste',event=>{
      const text=event.clipboardData?.getData('text');
      if(text && fill(text))event.preventDefault();
    });
  }

  const pokemonNameEntries = catalog.map(entry => ({...entry,name:entryName(entry),
    aliases:[entryName(entry),...(names[entry.id-1] || []).map(name=>[entry.label,name].filter(Boolean).join(' '))]}));
  function mountNameSuggestions(input,onSelect,enabled = () => true) {
    const wrapper = node('span',null,'pokemon-name-search');
    input.before(wrapper);
    wrapper.append(input);
    const list = node('span',null,'pokemon-name-suggestions');
    list.id = 'pokemon-suggestions-' + input.form.id;
    list.setAttribute('role','listbox');
    list.hidden = true;
    wrapper.append(list);
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls',list.id);
    input.setAttribute('aria-expanded','false');
    let matches = [], active = -1;
    function close() {
      list.hidden = true;
      active = -1;
      matches = [];
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
    }
    function select(entry) {
      input.value = entry.name;
      close();
      onSelect(entry);
    }
    function show() {
      const query = normalizeSearch(input.value);
      if (!enabled() || !query) { close(); return; }
      matches = pokemonNameEntries.filter(entry=>entry.aliases.some(alias=>normalizeSearch(alias).includes(query)))
        .slice(0,8);
      list.replaceChildren();
      active = -1;
      input.removeAttribute('aria-activedescendant');
      for (const [index,entry] of matches.entries()) {
        const option = button(null,()=>select(entry));
        option.id = list.id + '-' + index;
        option.setAttribute('role','option');
        option.setAttribute('aria-selected','false');
        option.tabIndex = -1;
        option.addEventListener('pointerdown',event=>event.preventDefault());
        option.append(photo(pokemonSprites + entry.sprite + '.png',''),
          node('span',entry.name),node('small','#' + String(entry.id).padStart(4,'0')));
        list.append(option);
      }
      list.hidden = matches.length === 0;
      input.setAttribute('aria-expanded',String(!list.hidden));
    }
    input.addEventListener('input',show);
    input.addEventListener('focus',()=>{
      const identified=pokemonNameEntries.some(entry=>entry.aliases.some(alias=>normalizeSearch(alias)===normalizeSearch(input.value)));
      if (!identified) show();
    });
    input.addEventListener('blur',close);
    input.addEventListener('keydown',event=>{
      if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
        event.preventDefault();
        list.hidden = false;
        input.setAttribute('aria-expanded','true');
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        [...list.children].forEach((option,index)=>option.setAttribute('aria-selected',String(index === active)));
        input.setAttribute('aria-activedescendant',list.children[active].id);
        list.children[active].scrollIntoView({block:'nearest'});
      } else if (event.key === 'Enter' && !list.hidden && active >= 0) {
        event.preventDefault();
        select(matches[active]);
      }
    });
    return {close,resolve:value=>pokemonNameEntries.find(entry=>
      entry.aliases.some(alias=>normalizeSearch(alias) === normalizeSearch(value)))};
  }
  function title(card) { return card.name || entryName(catalogEntry(card)); }
  function variantBadge(value) {
    const badge = node('span',null,'variant-badge');
    badge.dataset.variant = value || '';
    const icon = node('span',variantIcons[value] || '◇');
    icon.setAttribute('aria-hidden','true');
    badge.append(icon,node('span',displayVariant(value)));
    return badge;
  }
  function ownedSpecies() { return collectedSpecies(data.cards); }
  function formatProgress(owned, total) { return owned + ' / ' + total; }

  const pokemonSprites = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  function cardPreviewLabel(card) {
    return [title(card),card.set,card.number,displayVariant(card.variant)].filter(Boolean).join(' · ');
  }
  const preview = el('cardPreview'), previewImage = el('cardPreviewImage');
  let previewTimer, previewGesture = null, suppressedPreviewClick = null;
  function dismissCardPreview() {
    clearTimeout(previewTimer);
    preview.hidden = true;
    previewImage.removeAttribute('src');
  }
  function showCardPreview(image,touch) {
    if (!image.isConnected) return;
    preview.dataset.touch = String(touch);
    preview.toggleAttribute('data-foil', image.hasAttribute('data-preview-foil'));
    previewImage.src = image.currentSrc || image.src;
    el('cardPreviewCaption').textContent = image.dataset.previewLabel;
    if (touch) preview.removeAttribute('style');
    else {
      const width = Math.min(300,innerWidth-32,(innerHeight-90)*63/88);
      const height = width*88/63+64;
      const rect = image.getBoundingClientRect();
      const left = rect.right+12+width < innerWidth ? rect.right+12 : rect.left-width-12;
      preview.style.width = width+'px';
      preview.style.left = Math.max(12,Math.min(left,innerWidth-width-12))+'px';
      preview.style.top = Math.max(12,Math.min(rect.top,innerHeight-height-12))+'px';
    }
    preview.hidden = false;
  }
  const previewSource = target => target.closest?.('img[data-preview-label]');
  document.addEventListener('pointerover',event=>{
    if (event.pointerType !== 'mouse' || document.documentElement.hasAttribute('data-sorting')) return;
    const image = previewSource(event.target);
    if (!image) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(()=>showCardPreview(image,false),180);
  });
  document.addEventListener('pointerout',event=>{
    if (event.pointerType === 'mouse' && previewSource(event.target)) dismissCardPreview();
  });
  document.addEventListener('pointerdown',event=>{
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    const image = previewSource(event.target);
    if (!image) return;
    dismissCardPreview();
    const gesture = {image,id:event.pointerId,x:event.clientX,y:event.clientY,shown:false};
    previewGesture = gesture;
    previewTimer = setTimeout(()=>{
      if (previewGesture !== gesture) return;
      showCardPreview(image,true);
      gesture.shown = true;
      // In the Special Collection a hold first lifts the card, to move it; the large picture comes when the finger stays still.
    },view==='binder' ? 750 : 300);
  });
  document.addEventListener('pointermove',event=>{
    const gesture = previewGesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>12) {
      finishPreviewPress(event);
    }
  },{passive:true});
  function finishPreviewPress(event) {
    const gesture = previewGesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (gesture.shown) suppressedPreviewClick = {
      target:gesture.image.closest('.species-open') || gesture.image,until:Date.now()+750
    };
    previewGesture = null;
    dismissCardPreview();
  }
  document.addEventListener('pointerup',finishPreviewPress);
  document.addEventListener('pointercancel',finishPreviewPress);
  document.addEventListener('click',event=>{
    const suppressed = suppressedPreviewClick;
    if (suppressed && Date.now()<suppressed.until && suppressed.target.contains(event.target)) {
      event.preventDefault();
      event.stopPropagation();
      suppressedPreviewClick = null;
    }
  },true);
  const protectedCard = target => target.closest?.('.species-card,.featured-print,.alternate-print,#cardPreview');
  document.addEventListener('contextmenu',event=>{
    if (protectedCard(event.target) && (event.pointerType === 'touch' ||
        window.matchMedia('(any-pointer: coarse)').matches)) event.preventDefault();
  });
  document.addEventListener('selectstart',event=>{if (protectedCard(event.target)) event.preventDefault();});
  document.addEventListener('dragstart',dismissCardPreview);
  document.addEventListener('scroll',dismissCardPreview,{capture:true,passive:true});
  window.addEventListener('resize',dismissCardPreview);
  window.addEventListener('blur',dismissCardPreview);
  document.addEventListener('visibilitychange',dismissCardPreview);
  document.addEventListener('keydown',event=>{if (event.key==='Escape') dismissCardPreview();});
  previewImage.addEventListener('error',dismissCardPreview);
  function photo(url, fallback, previewCard) {
    if (!url) return node('span', fallback, 'fallback');
    const image = node('img');
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.draggable = false;
    if (previewCard) {
      image.dataset.previewLabel = cardPreviewLabel(previewCard);
      const variant = normalizeVariant(previewCard.variant);
      image.toggleAttribute('data-preview-foil', variant === 'holo' || variant === 'reverse-holo' || variant.endsWith('-reverse-holo'));
    }
    image.addEventListener('error', () => image.replaceWith(node('span',fallback,'fallback')), {once:true});
    return image;
  }

  function cardTile(card, {style = '', choose, featured = false} = {}) {
    const article = node('article',null,style ? 'card ' + style : 'card');
    if (featured) article.append(node('span','Featured card','featured-label'));
    article.append(photo(card.image,'Photo unavailable',card), node('h3',title(card)));
    if (card.set || card.number) article.append(node('small',[card.set,card.number].filter(Boolean).join(' · ')));
    article.append(variantBadge(card.variant),priceUI.cardPrice(card));
    if (card.notes && !choose) article.append(node('small',card.notes,'print-notes'));
    const actions = node('div',null,'print-actions');
    if (choose) {
      const feature = button('Set as featured',choose);
      feature.className = 'primary';
      feature.setAttribute('aria-label','Set ' + [title(card),card.set,card.number,displayVariant(card.variant)].filter(Boolean).join(' · ') + ' as featured');
      actions.append(feature);
    }
    const edit = button(null, () => openEditor(card));
    edit.className = 'edit-print';
    edit.title = 'Edit card';
    edit.setAttribute('aria-label',['Edit',title(card),card.set,card.number].filter(Boolean).join(' '));
    edit.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 19.5l1-4.3L16.2 4.5a1.9 1.9 0 0 1 2.7 0l.6.6a1.9 1.9 0 0 1 0 2.7L8.8 18.5z"/><path d="M14.2 6.5l3.3 3.3"/></svg>';
    actions.append(edit);
    article.append(actions);
    return article;
  }

  // The cards already registered for a Pokémon, shown while another one is added.
  function ownedStrip(copies, exact = () => false) {
    const box = node('section',null,'owned-strip');
    if (!copies.length) return box;
    const entry = catalogEntry(copies[0]);
    const featured = featuredCard(copies,preferredPrintId(new Map(data.preferences.filter(row=>row.cardId).map(row=>[row.id,row.cardId])),entry.key,copies));
    box.append(node('h3','Your '+entryName(entry)+' cards ('+copies.length+')'));
    const list = node('ul');
    list.tabIndex = 0; list.setAttribute('aria-label','Your '+entryName(entry)+' cards');
    const ranked = [...copies].sort((a,b)=>Number(exact(b))-Number(exact(a)) || Number(b===featured)-Number(a===featured));
    for (const card of ranked) {
      const item = node('li'), same = exact(card);
      item.toggleAttribute('data-same',same);
      item.append(photo(card.image,'No image'),node('strong',[card.set,card.number].filter(Boolean).join(' · ') || title(card)),variantBadge(card.variant));
      if (same || card===featured) item.append(node('small',same ? 'Same print' : 'Featured'));
      list.append(item);
    }
    box.append(list);
    return box;
  }

  function showSpecies(entry, historyCardId = null) {
    if (split()) {
      dismissCardPreview();
      paneEntry = entry;
      if (view === 'cards') { if (!historyCardId) speciesReturn = null; renderPane(); return; }
      speciesReturn = {view,entryKey:entry.key,historyCardId,search:'',variant:'',limit,scroll:window.scrollY};
      view = 'cards'; render(); el('viewHeading').focus({preventScroll:true}); window.scrollTo(0,0);
      return;
    }
    if (!speciesFilter) speciesReturn = {view,entryKey:entry.key,historyCardId,
      search:el('search').value,variant:el('variantFilter').value,limit,scroll:window.scrollY};
    view = 'cards';
    speciesFilter = entry;
    render();
    el('viewHeading').focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  function renderPane(fallback) {
    const pane = el('speciesPane'), shown = split() && view === 'cards';
    document.body.dataset.split = String(shown);
    document.body.dataset.wide = String(split());
    pane.hidden = !shown;
    if (!shown) { pane.replaceChildren(); return; }
    if (!paneEntry) paneEntry = fallback || national[0];
    const copies = data.cards.filter(card=>catalogEntry(card)?.key === paneEntry.key);
    const chosen = new Map(data.preferences.filter(row=>row.cardId).map(row=>[row.id,row.cardId]));
    const same = pane.dataset.key === paneEntry.key, top = same ? pane.scrollTop : 0;
    pane.dataset.key = paneEntry.key;
    pane.replaceChildren();
    renderSpeciesDetails(paneEntry,copies,preferredPrintId(chosen,paneEntry.key,copies),pane);
    pane.scrollTop = top;
    for (const tile of el('results').querySelectorAll('.species-card[data-key]')) {
      if (tile.dataset.key === paneEntry.key) tile.setAttribute('aria-current','true'); else tile.removeAttribute('aria-current');
    }
  }
  wideLayout?.addEventListener('change',()=>render());

  function renderSpeciesDetails(entry, copies, preferredId, container = el('results')) {
    const name = entryName(entry);
    const back = button(speciesReturn?.view === 'value' ? '← Back to Value' : speciesReturn?.view === 'recent' ? '← Back to History' : '← Back to Pokédex', () => {
      const previous = speciesReturn;
      view = previous?.view || 'cards';
      speciesFilter = null;
      paneEntry = split() ? paneEntry : null;
      speciesReturn = null;
      limit = previous?.limit || pageSize;
      el('search').value = previous?.search || '';
      el('variantFilter').value = previous?.variant || '';
      render();
      window.scrollTo(0,previous?.scroll || 0);
      const origin = entriesByKey.get(previous?.entryKey) || entry;
      [...el('results').querySelectorAll('.species-open')].find(item =>
        item.getAttribute('aria-label') === 'View registered cards for ' + entryName(origin))?.focus({preventScroll:true});
      [...el('results').querySelectorAll('.recent-card')].find(item =>
        item.dataset.cardId === previous?.historyCardId)?.focus({preventScroll:true});
    });
    back.className = 'species-back';
    if (container === el('results')) el('viewHeading').after(back);
    else if (speciesReturn) container.append(back);

    const layout = node('div',null,'species-detail');
    const featured = featuredCard(copies,preferredId);
    const info = node('section',null,'card species-info');
    const overview = node('div',null,'species-overview');
    overview.append(photo(pokemonSprites+entry.sprite+'.png',''));
    const namesRow = node('div',null,'species-localized');
    namesRow.append(node('small',dexLabel(entry.id)));
    for (const [index,lang] of ['en','fr','ja'].entries()) {
      const value = index===0 ? name : names[entry.id-1]?.[index];
      if (!value) continue;
      const label = node(index===0?'strong':'span',value);
      label.lang = lang;
      namesRow.append(label);
    }
    const organization = node('div',null,'species-localized');
    organization.append(node('span',generationLabel(entry.id)),node('span','Binder '+binderNumber(entry.id)),
      node('span',copies.length+' '+(copies.length===1?'card':'cards')+' collected'));
    overview.append(namesRow,organization);
    const overviewTop = node('div',null,'species-info-top');
    overviewTop.append(overview,priceUI.summary(()=>data.cards.filter(card=>catalogEntry(card)?.key===entry.key),'Pokémon value'));
    info.append(overviewTop);
    const totals = new Map();
    for (const card of copies) totals.set(card.variant,(totals.get(card.variant) || 0) + 1);
    const counts = node('ul',null,'variant-counts');
    for (const [variant,count] of totals) {
      const row = node('li');
      row.append(variantBadge(variant),node('small','×'+count));
      counts.append(row);
    }
    info.append(counts);
    if (data.preferences.some(preference => preference.normalOnly && catalogEntry(preference).key === entry.key))
      info.append(node('small','Normal only'));

    const shelf = node('section',null,'species-prints');
    shelf.append(node('h3','Other prints'));
    const grid = node('div',null,'species-print-grid');
    for (const card of copies) {
      if (card === featured) continue;
      grid.append(cardTile(card,{style:'alternate-print',choose:async () => {
        try {
          await save({...data,preferences:chooseFeaturedCard(data.preferences,entry.key,card.id)});
          render();
          (split() ? el('speciesPane') : el('results')).querySelector('.featured-print button')?.focus({preventScroll:true});
          say('Featured card updated.');
        } catch (error) { say('Could not update the featured card. ' + error.message,{error:true}); }
      }}));
    }
    shelf.append(grid);
    if (featured) layout.append(cardTile(featured,{style:'featured-print',featured:true}));
    else {
      const missing = node('section',null,'card species-missing');
      missing.append(photo(pokemonSprites+entry.sprite+'.png',''),node('h3',name),
        node('p','Missing from your Pokédex.','note'));
      layout.append(missing);
    }
    const side = node('div',null,'species-sidebar');
    side.append(info,shelf);
    layout.append(side);
    const elsewhere = data.binder.filter(card=>binderEntry(card)?.key === entry.key);
    if (elsewhere.length) {
      const others = node('section',null,'species-elsewhere'), list = node('ul');
      others.append(node('h3','In your other binders'));
      const seen = new Map();
      for (const card of elsewhere) { const key = typeOfBinderCard(card)+holoKey(card); seen.set(key,{card,count:(seen.get(key)?.count || 0)+1}); }
      for (const {card,count} of seen.values()) {
        const open = button(null,()=>openEditor(card,null,{destination:typeOfBinderCard(card)})), item = node('li');
        open.setAttribute('aria-label','Open '+[title(card),card.set,card.number].filter(Boolean).join(' '));
        open.append(photo(card.image,'No image',card),node('strong',title(card)),node('small',[card.set,card.number].filter(Boolean).join(' · ')),
          node('small',binderNames[typeOfBinderCard(card)]+(count > 1 ? ' ×'+count : ''),'binder-name'));
        item.append(open); list.append(item);
      }
      others.append(list); side.append(others);
    }
    const relations = renderSpeciesRelations(entry);
    if (relations.childElementCount) layout.prepend(relations);
    container.append(layout);
    // Rows are swiped on phones: keep the current Pokémon in sight.
    for (const current of relations.querySelectorAll('[aria-current="page"]')) {
      const row = current.closest('section').lastElementChild;
      if (row.scrollWidth > row.clientWidth) row.scrollLeft += current.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth-current.offsetWidth)/2;
    }
  }

  function renderSpeciesRelations(selectedEntry) {
    const section = node('div',null,'species-relations');
    const owned = new Set(data.cards.map(card=>catalogEntry(card).key));
    function link(entry) {
      const item = button(null,()=>{if (entry.key !== selectedEntry.key) showSpecies(entry);});
      item.className = 'species-relation-link';
      item.dataset.owned = String(owned.has(entry.key));
      item.dataset.pokemonKey = entry.key;
      if (entry.key === selectedEntry.key) item.setAttribute('aria-current','page');
      item.setAttribute('aria-label',entryName(entry)+(owned.has(entry.key) ? ' · Collected' : ' · Missing'));
      item.append(photo(pokemonSprites+entry.sprite+'.png',''),node('span',entryName(entry)));
      return item;
    }
    function tree(family) {
      const branch = node('div',null,'evolution-branch');
      branch.append(link(family.entry));
      if (family.children.length) {
        const arrow = node('span','→','evolution-arrow');
        arrow.setAttribute('aria-hidden','true');
        const children = node('div',null,'evolution-children');
        if (family.children.every(child=>!child.children.length)) children.classList.add('evolution-leaves');
        children.append(...family.children.map(tree));
        branch.append(arrow,children);
      }
      return branch;
    }
    const family = evolutionFamily(selectedEntry.key);
    if (family?.children.length) {
      const evolution = node('section',null,'species-evolutions');
      evolution.append(node('h3','Evolution line'),tree(family));
      section.append(evolution);
    }
    const regional = formEntries.filter(entry=>entry.id===Number(selectedEntry.id) && entry.region);
    if (regional.length) {
      const forms = node('section',null,'species-regional-forms');
      forms.append(node('h3','Regional forms'));
      const list = node('div',null,'regional-form-links');
      list.append(...[national[Number(selectedEntry.id)-1],...regional].map(link));
      forms.append(list);
      section.append(forms);
    }
    for (const group of pokemonGroups(selectedEntry.key)) {
      const box = node('section',null,'species-group');
      const list = node('div',null,'regional-form-links');
      list.append(...group.entries.map(link));
      box.append(node('h3',group.name),list);
      section.append(box);
    }
    return section;
  }

  function speciesTile(entry, copies = [], deckNames = new Set(), cardCount = 0, preferredId) {
    const {id,sprite} = entry;
    const owned = copies.length > 0;
    const name = entryName(entry);
    const article = node('article',null,'card species-card');
    article.dataset.owned = String(owned);
    article.dataset.key = entry.key;
    const sprites = pokemonSprites;
    const artwork = sprites + 'other/official-artwork/' + sprite + '.png';
    const cover = featuredCard(copies,preferredId);
    const image = owned ? cover?.image || artwork : sprites + sprite + '.png';
    const open = button(null, () => {
      showSpecies(entry);
    });
    open.className = 'species-open';
    open.setAttribute('aria-label', 'View registered cards for ' + name);
    const picture = photo(image,'No image',cover?.image ? cover : null);
    if (owned && image !== artwork) picture.addEventListener('error', () => {
      open.querySelector('.fallback')?.replaceWith(photo(artwork,'No image'));
    }, {once:true});
    open.append(picture);
    const mark = (position, symbol, explanation) => {
      const badge = node('span',symbol,'tile-marker '+position);
      badge.title = explanation;
      badge.setAttribute('aria-label',explanation);
      open.append(badge);
    };
    if (cover) mark('variant-marker',variantIcons[cover.variant] || '◇',displayVariant(cover.variant));
    const deckAlias = entry.label?.startsWith('Paldean ') ? 'Paldean '+speciesName(id) : name;
    if (deckNames.has(deckPokemonName(name)) || deckNames.has(deckPokemonName(deckAlias)))
      mark('deck-marker','▤','Used in a Toma deck');
    mark('binder-marker','B'+binderNumber(id),'Binder '+binderNumber(id));
    if (cardCount) mark('count-marker','×'+cardCount,cardCount+' '+(cardCount===1?'card':'cards')+' collected');
    const heading = node('h3',null,'species-name');
    heading.title = name;
    if (owned) heading.append(photo(sprites + sprite + '.png',''));
    heading.append(node('span',name));
    article.append(open,heading,node('small','#' + String(id).padStart(4,'0')));
    if (!owned && !cardCount && !damagedStorage) {
      const quick = button('＋',()=>openCardCapture({entry}));
      quick.className = 'quick-add'; quick.setAttribute('aria-label','Add a '+name+' card');
      article.append(quick);
    }
    return article;
  }

  function renderRegions(owned) {
    const box = el('regionChips'); if (!box) return;
    box.hidden = !document.documentElement.dataset.mood || view !== 'cards' || Boolean(speciesFilter);
    if (box.hidden) return;
    const active = el('regionFilter').value;
    const chips = [['','All',1,totalSpecies],...regions.map(([name,first,last])=>[name,name,first,last])].map(([value,label,first,last])=>{
      const max = last-first+1, count = [...owned].filter(id=>id>=first && id<=last).length;
      const chip = button(null,()=>{
        const next = value && el('regionFilter').value === value ? '' : value;
        el('regionFilter').value = next; el('regionFilter').dispatchEvent(new Event('input'));
        el('regionChips').querySelector('[data-region="'+value+'"]')?.focus({preventScroll:true});
      });
      chip.dataset.region = value; chip.setAttribute('aria-pressed',String(active === value)); chip.setAttribute('aria-label',label+', '+count+' of '+max+' collected');
      const bar = node('i'); bar.style.setProperty('--done',count/max*100+'%');
      chip.append(node('strong',label),node('small',count+'/'+max),bar);
      return chip;
    });
    const scroll = box.scrollLeft; box.replaceChildren(...chips); box.scrollLeft = scroll;
    const counts = {all:'',collected:owned.size,missing:totalSpecies-owned.size};
    for (const item of collectionButtons) item.dataset.count = counts[item.dataset.collection];
  }

  function seeMissing(region) {
    view = 'cards'; speciesFilter = null; speciesReturn = null; collection = 'missing'; limit = pageSize;
    el('search').value = ''; el('variantFilter').value = ''; el('regionFilter').value = region;
    render(); window.scrollTo(0,0); el('viewHeading').focus({preventScroll:true});
  }

  function renderProgress(owned) {
    const percent = node('p',null,'progress-total');
    percent.append(node('strong',(owned.size*100/totalSpecies).toFixed(1)+'%'),node('span',owned.size+' of '+totalSpecies+' species, '+(totalSpecies-owned.size)+' missing'));
    el('results').append(percent);
    const grid = node('div',null,'grid');
    let first = 1;
    generationEnds.forEach((last,index) => {
      const count = [...owned].filter(id => id >= first && id <= last).length;
      const max = last-first+1;
      const card = node('article',null,'card');
      const label = 'Generation ' + (index+1);
      const bar = node('progress');
      bar.max = max; bar.value = count; bar.setAttribute('aria-label',label);
      card.append(node('h3',label), node('p',formatProgress(count,max)), bar);
      const region = regions.find(([,start])=>start>=first && start<=last)?.[0];
      if (region && count<max) card.append(button('See '+(max-count)+' missing',()=>seeMissing(region)));
      grid.append(card);
      first = last + 1;
    });
    el('results').append(grid);
    const binders = node('div',null,'grid binder-grid');
    for (const [index,[start,end]] of [[1,386],[387,721],[722,totalSpecies]].entries()) {
      const max = end-start+1, count = [...owned].filter(id=>id>=start && id<=end).length, card = node('article',null,'card'), bar = node('progress');
      bar.max = max; bar.value = count; bar.setAttribute('aria-label','Binder '+(index+1));
      card.append(node('h3','Binder '+(index+1)),node('small','#'+start+' to #'+end),node('p',formatProgress(count,max)),bar); binders.append(card);
    }
    el('results').append(node('h3','Your binders','binder-title'),binders);
  }

  function readLocalList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }
  const dexLabel = id => '#' + String(id).padStart(4,'0');
  const generationLabel = id => 'Generation ' + ['I','II','III','IV','V','VI','VII','VIII','IX'][generationEnds.findIndex(end=>id<=end)];
  const additionDate = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});

  // The next page loads as the end of the list comes near; the button stays for keyboards.
  let loadMore = null;
  if (typeof IntersectionObserver === 'function' && document.documentElement.dataset.mood)
    new IntersectionObserver(entries=>{ if (entries.some(item=>item.isIntersecting) && !el('more').hidden && window.scrollY > 0) loadMore?.(); },{rootMargin:'700px'}).observe(el('more'));
  // Keep the current cards mounted so loading a page never collapses the scroll area.
  function renderPages(list, rows, tile, {showAll=false,container=el('results'),category} = {}) {
    const more = category ? node('button','Show more') : el('more');
    let count = category ? categoryLimits.get(category) || pageSize : limit;
    const append = () => {
      const end = showAll ? rows.length : Math.min(count,rows.length);
      for (let i = list.childElementCount; i < end; i++) list.append(tile(rows[i],i,rows));
      more.hidden = end === rows.length;
    };
    append();
    container.append(list);
    if (category) {
      more.type = 'button';
      container.append(more);
    }
    if (!category) loadMore = () => { if (count < rows.length && !showAll) { count += pageSize; limit = count; append(); } };
    more.onclick = event => {
      const start = list.childElementCount;
      count += pageSize;
      if (category) categoryLimits.set(category,count);
      else limit = count;
      append();
      if (event.detail === 0) {
        const first = list.children[start];
        (first.querySelector('button') || first).focus({preventScroll:true});
      }
    };
  }

  function renderRecent(matchesCard) {
    const rows = [...data.cards.map(card=>({card,destination:'cards'})),
      ...data.binder.map(card=>({card,destination:typeOfBinderCard(card)}))]
      .map(row=>({...row,time:Date.parse(row.card.createdAt)}))
      .filter(row=>Number.isFinite(row.time) && (!matchesCard || matchesCard(row.card))).sort((a,b)=>b.time-a.time);
    if (matchesCard) el('resultCount').textContent = rows.length+(rows.length===1 ? ' result' : ' results');
    if (!rows.length) { el('results').append(node('p',matchesCard ? 'No results match these filters.' : 'Dated card additions will appear here.','note')); return; }
    renderPages(node('div',null,'recent-list'),rows,({card,destination,time}) => {
      const entry = validSpecies(Number(card.pokemonId)) ? catalogEntry({...card,pokemonId:Number(card.pokemonId)}) :
        editorNames.get(normalizeSearch(card.name));
      const item = button(null,()=>entry ? showSpecies(entry,card.id) : openEditor(card,null,{destination}));
      item.className = 'recent-card';
      item.dataset.cardId = card.id;
      const date = node('time',additionDate.format(time));
      date.dateTime = new Date(time).toISOString();
      const print = node('span',null,'recent-print');
      print.append(node('strong',title(card)));
      if (entry) print.append(node('small',dexLabel(entry.id)+' '+entryName(entry)));
      const metadata = node('span',null,'recent-print');
      metadata.append(node('small',[card.set,card.number].filter(Boolean).join(' · ')),variantBadge(card.variant));
      const location = node('small',destination==='cards' && entry ?
        generationLabel(entry.id)+' · Binder '+binderNumber(entry.id) : destination==='holo' ? 'ex & Holo' : 'Special Collection');
      item.append(date,photo(card.image,'No image'),print,metadata,location);
      return item;
    });
  }

  const holoCards = () => data.binder.filter(onHoloShelf);
  const specialCards = () => data.binder.filter(card=>!onHoloShelf(card));
  // The Pokémon shown on a card outside the Pokédex, by its number when it was saved, otherwise by its name.
  function binderEntry(card) {
    if (validSpecies(Number(card.pokemonId))) return catalogEntry({...card,pokemonId:Number(card.pokemonId)});
    return editorNames.get(normalizeSearch(card.name)) || editorNames.get(normalizeSearch(plainPokemonName(card.name))) || null;
  }
  const kindOf = card => holoKind(card,Boolean(binderEntry(card)));

  const specialOrderId = 'binder:special-order';
  const categoryOrderId = 'binder:special-tag-order';
  const categoryOrder = () => data.preferences.find(row=>row.id===categoryOrderId)?.order;
  let groupedSpecial = true;
  const closedCategories = new Set();
  const categoryLimits = new Map();

  function updateCollapseControl() {
    const groups = el('results').querySelectorAll('.special-category');
    el('toggleCategories').hidden = groups.length<2;
    el('toggleCategories').textContent = [...groups].some(group=>group.open) ? 'Collapse all' : 'Expand all';
  }

  function renderCategories(categories) {
    for (const {key,label,cards,total = cards.length} of categories) {
      const section = node('details',null,'special-category');
      const summary = node('summary');
      summary.append(node('span',label),node('small',total+(total===1?' card':' cards')));
      section.append(summary);
      section.open = !closedCategories.has(key);
      section.addEventListener('toggle',()=>{
        if (!section.isConnected) return;
        if (section.open) closedCategories.delete(key);
        else closedCategories.add(key);
        updateCollapseControl();
      });
      renderPages(node('div',null,'grid special-grid'),cards,specialTile,{container:section,category:key});
      sectionCards.set(section,cards);
      el('results').append(section);
    }
    updateCollapseControl();
  }

  el('toggleCategories').addEventListener('click',()=>{
    const groups = [...el('results').querySelectorAll('.special-category')];
    const expand = !groups.some(group=>group.open);
    for (const group of groups) group.open = expand;
  });
  for (const [id,grouped] of [['groupSpecial',true],['flatSpecial',false]]) {
    el(id).addEventListener('click',()=>{
      groupedSpecial = grouped;
      render();
    });
  }

  const categoryDialog = el('categoryDialog');
  const categoryList = el('categoryList');
  const categoryForm = el('categoryForm');
  let draftCategories, resetOrder = false;
  function showCategoryOrder() {
    categoryList.replaceChildren(...draftCategories.map(({key,label,cards},index)=>{
      const item = node('li'), description = node('div'), grip = node('span',null,'sort-grip');
      grip.setAttribute('aria-hidden','true');
      description.append(node('span',label),node('small',cards.length+(cards.length===1 ? ' card' : ' cards')));
      item.append(node('small',index+1),description,grip);
      item.dataset.key = key; item.tabIndex = 0;
      item.setAttribute('aria-label',label+', '+(index+1)+' of '+draftCategories.length+'. Arrow keys move it.');
      return item;
    }));
  }
  function moveCategory(key,target) {
    const from = draftCategories.findIndex(group=>group.key===key), [group] = draftCategories.splice(from,1);
    draftCategories.splice(target,0,group);
    resetOrder = false;
    const top = categoryList.scrollTop;
    showCategoryOrder();
    categoryList.scrollTop = top;
    el('categoryStatus').textContent = group.label+' moved to '+(target+1)+' of '+draftCategories.length+'.';
  }
  globalThis.makeSortable?.({root:categoryList,item:'li',grip:'.sort-grip',scrolls:true,allowed:()=>!categoryForm.inert,
    onDrop:item=>moveCategory(item.dataset.key,[...categoryList.children].indexOf(item))});
  categoryList.addEventListener('keydown',event=>{
    const step = {ArrowUp:-1,ArrowDown:1}[event.key], item = event.target.closest('li');
    if (!step || !item) return;
    event.preventDefault();
    const target = [...categoryList.children].indexOf(item)+step;
    if (target<0 || target>=draftCategories.length) return;
    moveCategory(item.dataset.key,target);
    categoryList.children[target].focus({preventScroll:true});
    categoryList.children[target].scrollIntoView({block:'nearest'});
  });
  function startCategoryOrder(reset) {
    resetOrder = reset;
    draftCategories = specialCategories(specialCards(),reset ? [] : categoryOrder());
    showCategoryOrder();
    categoryList.scrollTop = 0;
    el('categoryStatus').textContent = reset ? 'Alphabetical order, with untagged cards last.' : '';
  }
  el('orderCategories').addEventListener('click',()=>{
    startCategoryOrder(false);
    categoryDialog.showModal();
  });
  el('alphabetizeCategories').addEventListener('click',()=>startCategoryOrder(true));
  el('cancelCategories').addEventListener('click',()=>categoryDialog.close());
  categoryDialog.addEventListener('cancel',event=>{if (categoryForm.inert) event.preventDefault();});
  categoryForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (categoryForm.inert) return;
    const order = resetOrder ? [] : draftCategories.map(group=>group.key);
    const preferences = data.preferences.filter(row=>row.id!==categoryOrderId);
    categoryForm.inert = true;
    try {
      await save({...data,preferences:[...preferences,{id:categoryOrderId,order}]});
      categoryDialog.close();
      groupedSpecial = true;
      render();
      say('Category order saved.');
    } catch (error) {
      el('categoryStatus').textContent = 'Could not save category order. '+error.message;
    } finally { categoryForm.inert = false; }
  });

  function showTagSuggestions() {
    const field = editorFields.tags;
    const selected = new Set(normalizeSpecialTags(field.value).map(specialTagKey));
    el('tagSuggestions').replaceChildren(...specialCategories(editing?.type==='holo' ? holoCards() : specialCards(),categoryOrder()).filter(group=>group.tag).map(({tag})=>{
      const key = specialTagKey(tag);
      const choose = button(tag,()=>{
        const tags = normalizeSpecialTags(field.value);
        const active = tags.some(value=>specialTagKey(value)===key);
        field.value = (active ? tags.filter(value=>specialTagKey(value)!==key) : [...tags,tag]).join(', ');
        choose.setAttribute('aria-pressed',String(!active));
      });
      choose.setAttribute('aria-pressed',String(selected.has(key)));
      return choose;
    }));
  }

  function normalizeSpecialTags(value) {
    let list = value;
    if (typeof list === 'string' && list.trim().startsWith('[')) {
      try { list = JSON.parse(list); } catch { /* Treat legacy text as a delimited list. */ }
    }
    const tags = Array.isArray(list) ? list : String(list || '').replace(/^\{|\}$/g,'').split(/[,;\n|]/);
    const unique = new Map();
    for (const value of tags) {
      if (typeof value!=='string') continue;
      const tag = value.trim().replace(/^"|"$/g,'').trim();
      if (tag && !unique.has(specialTagKey(tag))) unique.set(specialTagKey(tag),tag);
    }
    return [...unique.values()];
  }

  function orderedSpecialCards() {
    const saved = data.preferences.find(row=>row.id===specialOrderId)?.order;
    const ranks = new Map((Array.isArray(saved) ? saved : []).map((id,index)=>[id,index]));
    return specialCards().sort((a,b)=>(ranks.get(a.id) ?? Infinity)-(ranks.get(b.id) ?? Infinity) || 0);
  }

  // Puts a card just before another one, or just after it. Cards hidden by a search or a filter keep their place.
  async function placeSpecialCard(id,{before,after}) {
    const order = orderedSpecialCards().map(card=>card.id), from = order.indexOf(id);
    if (from<0) return;
    order.splice(from,1);
    const anchor = order.indexOf(before || after);
    if (anchor<0) return;
    order.splice(before ? anchor : anchor+1,0,id);
    try { await save({...data,preferences:[...data.preferences.filter(row=>row.id!==specialOrderId),{id:specialOrderId,order}]}); }
    catch (error) { render(); say('Could not save the order. '+error.message,{error:true}); return; }
    // A card with several tags has the same place in its other categories.
    if (view==='binder' && [...el('results').querySelectorAll('.special-card')].filter(tile=>tile.dataset.cardId===id).length>1) render();
  }
  globalThis.makeSortable?.({root:el('results'),item:'.special-card',ignore:'.copy-counter',allowed:()=>view==='binder' && !damagedStorage,
    onStart:()=>dismissCardPreview(),
    onDrop:(tile,next,previous)=>void placeSpecialCard(tile.dataset.cardId,next ? {before:next.dataset.cardId} : {after:previous.dataset.cardId})});
  el('results').addEventListener('keydown',async event=>{
    const step = {ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[event.key], tile = event.altKey && step && view==='binder' && event.target.closest('.special-card');
    if (!tile || damagedStorage) return;
    event.preventDefault();
    const other = step<0 ? tile.previousElementSibling : tile.nextElementSibling;
    if (!other) return;
    if (step<0) other.before(tile); else other.after(tile);
    tile.querySelector('button').focus();
    await placeSpecialCard(tile.dataset.cardId,step<0 ? {before:other.dataset.cardId} : {after:other.dataset.cardId});
  });

  // A wanted card that was found moves into the collection. Without a full print, the editor opens first.
  // A card wanted for a deck is only ticked off, since decks are not part of the collection.
  async function fulfilWish(wish) {
    const forDeck = wish.category === 'Deck', destination = wish.category === 'Special Collection' ? 'binder' : wish.category === 'ex & Holo' ? 'holo' : 'cards';
    const variant = wish.variant === 'any-variant' ? 'normal' : wish.variant;
    if (!forDeck && (!wish.set || !wish.number || wish.variant === 'any-variant' || destination === 'cards' && !validSpecies(Number(wish.pokemonId)))) {
      openEditor(null,null,{...wish,id:undefined,destination,variant});
      editing.wish = wish.id;
      el('editorStatus').textContent = 'Complete the print, then save. It leaves your Wanted List.';
      return;
    }
    const before = data, card = {id:'manual:'+crypto.randomUUID(),pokemonId:destination!=='binder' && validSpecies(Number(wish.pokemonId)) ? Number(wish.pokemonId) : null,pokemonKey:destination!=='binder' && validSpecies(Number(wish.pokemonId)) ? wish.pokemonKey || String(wish.pokemonId) : '',
      name:wish.name,set:wish.set,number:wish.number,variant,image:safeImage(wish.image),...(wish.language ? {language:wish.language} : {}),...(destination==='cards' ? {} : {tags:[]}),...(destination==='holo' ? {shelf:'holo'} : {}),createdAt:new Date().toISOString()};
    try {
      await save({...data,...(forDeck ? {} : {[storeOf(destination)]:[...data[storeOf(destination)],card]}),preferences:withoutWish(wish.id)});
      render();
      say(forDeck ? wish.name+' ticked off your Wanted List.' : wish.name+' moved to '+binderNames[destination]+'.',{undo:async ()=>{
        const current = forDeck ? data : deletePokedexCard(data,storeOf(destination),card.id), original = before.preferences.find(item=>item.id===wish.id);
        try { await save({...current,preferences:current.preferences.map(item=>item.id===wish.id ? original : item)}); render(); say(wish.name+' is back on your Wanted List.'); }
        catch (error) { say('Could not undo. '+error.message,{error:true}); }
      }});
    } catch (error) { say('Could not move the card. '+error.message,{error:true}); }
  }
  // One copy found at a time: the entry leaves the list with the last copy.
  const withoutWish = (id,rows = data.preferences) => rows.map(item=>item.id!==id ? item : item.quantity>1 ? {...item,quantity:item.quantity-1} : {id,removed:true});

  function specialTile(card,index,rows) {
    const wanted = view==='wanted';
    const tile = node('article',null,'card species-card special-card');
    tile.dataset.cardId = card.id;
    if (view === 'holo') tile.dataset.stack = holoKey(card);
    const open = button(null,()=>openEditor(card,null,{destination:wanted ? 'wanted' : typeOfBinderCard(card)}));
    open.className = 'species-open';
    open.setAttribute('aria-label','Open '+title(card));
    const badge = node('span',variantIcons[card.variant] || '◇','tile-marker variant-marker');
    badge.title = displayVariant(card.variant);
    open.append(photo(card.image,'No image',card),badge);
    tile.append(open,node('h3',title(card),'special-card-title'),
      node('small',[card.set,card.number].filter(Boolean).join(' · ')));
    if (wanted) tile.append(node('small',[card.cardType,card.category,
      card.quantity+(card.quantity===1 ? ' copy wanted' : ' copies wanted')].filter(Boolean).join(' · ')));
    if (wanted && !damagedStorage) {
      const got = button('Got it',()=>void fulfilWish(card)); got.className = 'got-wish'; got.setAttribute('aria-label','Got it: '+title(card));
      tile.append(got);
    }
    if (view === 'holo') {
      const tags = normalizeSpecialTags(card.tags);
      if (tags.length) tile.append(node('small',tags.join(' · '),'special-tags'));
      tile.append(copyCounter(card));
    } else if (!wanted && !groupedSpecial) {
      const tags = normalizeSpecialTags(card.tags);
      tile.append(node('small',tags.join(' · ') || 'Untagged','special-tags'));
    }
    return tile;
  }

  function render() {
    dismissCardPreview();
    priceUI.reset();
    if (split() && speciesFilter) { paneEntry = speciesFilter; speciesFilter = null; }
    document.body.dataset.dexView = view;
    for (const button of document.querySelectorAll('[data-view]')) {
      const chosen = button.dataset.view === view, strip = button.parentElement;
      button.setAttribute('aria-pressed',String(chosen));
      // On phones the views scroll sideways: keep the chosen one in sight.
      if (chosen && strip.scrollWidth > strip.clientWidth)
        strip.scrollLeft = button.offsetLeft-strip.offsetLeft-(strip.clientWidth-button.offsetWidth)/2;
    }
    const owned = ownedSpecies();
    const completion = (owned.size*100/totalSpecies).toFixed(1);
    const remaining = totalSpecies-owned.size;
    const progress = el('collectionProgressBar');
    progress.max = totalSpecies;
    progress.value = owned.size;
    const progressLabel = owned.size+' / '+totalSpecies+' species · '+completion+'% · '+remaining+' missing';
    el('collectionProgressLabel').textContent = progressLabel;
    progress.setAttribute('aria-valuetext',progressLabel);
    const heading = {cards: 'Pokédex', holo:'ex & Holo', binder: 'Special Collection', wanted:'Wanted List', progress: 'Progress', recent:'History', value:'Collection value'};
    document.querySelector('.species-back')?.remove();
    el('viewHeading').textContent = speciesFilter ? entryName(speciesFilter) : heading[view];
    const showingDetails = Boolean(speciesFilter);
    const special = view === 'binder';
    const wanted = view==='wanted', holo = view==='holo';
    el('wantedCategoryField').hidden = !wanted;
    el('manualWanted').hidden = !wanted || showingDetails;
    el('collectionProgress').hidden = showingDetails || view !== 'cards';
    el('addCard').hidden = false;
    el('filters').hidden = showingDetails;
    const showCollection = view === 'cards' && !showingDetails;
    el('copyMissing').hidden = !showCollection;
    el('copyMissing').disabled = damagedStorage;
    // The bar keeps the same boxes in every view. One that has nothing to offer stays empty instead of moving the others.
    const idle = (box,off) => { box.toggleAttribute('data-idle',off); box.inert = off; };
    el('collectionFilter').hidden = special || holo;
    idle(el('collectionFilter'),!showCollection);
    el('holoGroups').hidden = !holo;
    el('specialGroups').hidden = !special;
    for (const button of collectionButtons) button.setAttribute('aria-pressed',String(button.dataset.collection === collection));
    el('variantField').hidden = special || wanted;
    idle(el('variantField'),['progress','value'].includes(view));
    el('specialTagField').hidden = !special;
    el('specialTools').hidden = !special;
    el('toggleCategories').hidden = true;
    el('groupSpecial').setAttribute('aria-pressed',String(groupedSpecial));
    el('flatSpecial').setAttribute('aria-pressed',String(!groupedSpecial));
    el('variantFilter').disabled = showCollection && collection === 'missing';
    el('regionField').hidden = special || wanted || holo || !!speciesFilter;
    el('holoTools').hidden = !holo;
    renderRegions(owned);
    if (view !== 'cards') renderPane();
    el('results').replaceChildren();
    el('resultCount').textContent = '';
    el('more').hidden = true;
    el('more').onclick = null;
    if (view === 'value') { el('resetFilters').disabled = !el('search').value; el('toggleCollectionFilters').textContent = 'Filters'; priceUI.renderValue(el('results'),el('search').value); return; }
    if (view === 'progress') { el('resetFilters').disabled = true; el('toggleCollectionFilters').textContent = 'Filters'; renderProgress(owned); return; }

    const search = normalizeSearch(el('search').value);
    const variant = special || wanted ? '' : el('variantFilter').value;
    const tagFilter = el('specialTagFilter');
    const previousTag = tagFilter.value;
    const specials = special ? orderedSpecialCards() : [];
    const categories = special ? specialCategories(specials,categoryOrder()) : [];
    if (special) {
      el('orderCategories').disabled = damagedStorage || categories.length<2;
      tagFilter.replaceChildren(new Option('All categories ('+specials.length+')',''),
        ...categories.map(group=>new Option(group.label+' ('+group.cards.length+')',group.key)));
      tagFilter.value = categories.some(group=>group.key===previousTag) ? previousTag : '';
    }
    const tag = special ? tagFilter.value : '';
    const region = el('regionFilter').value;
    const wantedCategory = wanted && el('wantedCategoryFilter').value;
    const filtersActive = Boolean(tag || wantedCategory || (!el('variantField').hidden && variant) || (!el('regionField').hidden && region) ||
      (showCollection && collection !== 'all'));
    const filtered = Boolean(search || filtersActive);
    el('toggleCollectionFilters').textContent = filtersActive ? 'Filters on' : 'Filters';
    el('resetFilters').disabled = !filtered;
    // Every word has to be found, but each one may be in the name, the set or the number.
    const words = search.split(/\s+/).filter(Boolean);
    const matches = (...values) => !words.length ||
      (texts => words.every(word => texts.some(text => text.includes(word))))(values.map(normalizeSearch));
    const speciesValues = entry => [entry.id,'#'+String(entry.id).padStart(4,'0'),entryName(entry),...(names[entry.id-1] || [])];
    const matchesSpecies = entry => matches(...speciesValues(entry));
    if (view === 'recent') {
      renderRecent(filtered && (card => (!variant || card.variant === variant) && matches(title(card),card.set,card.number,...(binderEntry(card) ? speciesValues(binderEntry(card)) : []))));
      return;
    }
    if (holo) { renderHolo(filtered,(card,entry)=>(!variant || card.variant === variant) &&
      matches(title(card),card.set,card.number,kindOf(card),...normalizeSpecialTags(card.tags),...(entry ? speciesValues(entry) : []))); return; }
    let rows, tile;
    const copiesByEntry = new Map();
    for (const card of data.cards) {
      const entry = catalogEntry(card);
      const group = copiesByEntry.get(entry.key) || {entry,cards:[]};
      group.cards.push(card);
      copiesByEntry.set(entry.key,group);
    }
    const featuredByEntry = new Map(data.preferences.filter(preference => preference.cardId)
      .map(preference => [preference.id,preference.cardId]));
    const selectedCardId = entry => preferredPrintId(featuredByEntry,entry.key,copiesByEntry.get(entry.key)?.cards || []);
    if (speciesFilter) {
      renderSpeciesDetails(speciesFilter,copiesByEntry.get(speciesFilter.key)?.cards || [],selectedCardId(speciesFilter));
      return;
    }

    const matchesCard = card => (!variant || card.variant === variant) &&
      matches(title(card),card.set,card.number,card.japaneseName,card.frenchName,card.cardType,
        ...(!wanted || validSpecies(Number(card.pokemonId)) ? speciesValues(catalogEntry(card)) : []));
    if (wanted) {
      rows = data.preferences.filter(card=>card.id.startsWith('wanted:') && !card.removed &&
        (!wantedCategory || card.category===wantedCategory) && matchesCard(card));
      tile = (card,index)=>specialTile(card,index,rows);
    } else if (special) {
      const results = categories.filter(group=>!tag || group.key===tag).map(group=>({
        ...group,cards:group.cards.filter(card=>matches(group.label) || matchesCard(card))
      })).filter(group=>group.cards.length);
      const visible = new Set(results.flatMap(group=>group.cards));
      rows = specials.filter(card=>visible.has(card));
      if (groupedSpecial && rows.length) {
        const count = rows.length+(rows.length===1 ? ' card' : ' cards');
        const multi = results.reduce((n,group)=>n+group.cards.length,0)>rows.length;
        const help = categories.length===1 ? 'Edit a card’s tags to create more categories.' :
          multi ? 'Cards with multiple tags appear in each category.' : '';
        el('resultCount').textContent = count+(help ? ' · '+help : '');
        renderCategories(results);
        return;
      }
      tile = specialTile;
    } else {
      const groups = new Map();
      for (const [key, {cards}] of copiesByEntry) {
        const matching = cards.filter(matchesCard);
        if (matching.length) groups.set(key,matching);
      }
      const extra = [...copiesByEntry.values()].filter(({entry}) => !entriesByKey.has(entry.key)).map(({entry}) => entry);
      rows = [...catalog,...extra].filter(entry => {
        if (!entryInRegion(entry,region)) return false;
        const collected = copiesByEntry.has(entry.key);
        if (collection === 'collected' && !collected || collection === 'missing' && collected) return false;
        return groups.has(entry.key) || !variant && matchesSpecies(entry);
      });
      const library = globalThis.PLAYMAT_STARTER_LIBRARY;
      const deckNames = tomaPokemonNames(library?.decks || [],readLocalList('codexPokemonPlaymat.decks.v1'),
        new Set(readLocalList('codexPokemonPlaymat.deletedDecks.v1')),
        [...(library?.cards || []),...readLocalList('codexPokemonPlaymat.cards.v1')].filter(card => typeof card?.name === 'string'));
      tile = entry => speciesTile(entry,groups.get(entry.key),deckNames,
        copiesByEntry.get(entry.key)?.cards.length || 0,selectedCardId(entry));
    }
    if (view === 'cards') queueMicrotask(()=>renderPane(rows.find(entry=>copiesByEntry.has(entry.key)) || rows[0]));
    if (filtered) el('resultCount').textContent = rows.length + (rows.length === 1 ? ' result' : ' results');
    if (!rows.length) {
      const emptyText = special ? 'Add a card and give it a tag to create a category.' :
        'Your Wanted List is empty. Add a card to start your hunt.';
      el('results').append(node('p',(special || wanted) && !filtered ? emptyText : 'No results match these filters.','note'));
      return;
    }
    const grid = node('div',null,special || wanted ? 'grid special-grid' : 'grid');
    renderPages(grid,rows,tile);
  }

  // Identical cards of ex & Holo share one tile. Each copy stays its own card, so values and sync need nothing new.
  const holoKey = card => JSON.stringify([PokedexPrices.identity(card),normalizeSearch(title(card))]);
  const holoCopies = card => holoCards().filter(other=>holoKey(other) === holoKey(card));
  const stacks = cards => [...new Map([...cards].reverse().map(card=>[holoKey(card),card])).values()].reverse();
  function copyCounter(card) {
    const box = node('div',null,'copy-counter'), copies = holoCopies(card).length, name = title(card);
    box.setAttribute('role','group'); box.setAttribute('aria-label','Copies of '+name);
    const less = button('−',()=>void changeCopies(card,-1)), more = button('+',()=>void changeCopies(card,1));
    less.setAttribute('aria-label','One copy less of '+name); more.setAttribute('aria-label','One more copy of '+name);
    less.disabled = damagedStorage || copies < 2; more.disabled = damagedStorage;
    const count = node('b','×'+copies); count.setAttribute('aria-live','polite');
    box.append(less,count,more);
    return box;
  }
  let countingCopies = Promise.resolve();
  function changeCopies(card,step) {
    // One change after the other, so quick taps are all counted.
    countingCopies = countingCopies.then(async ()=>{
      const copies = holoCopies(card);
      if (!copies.length || step < 0 && copies.length < 2) return;
      try {
        if (step > 0) {
          const {featured:_featured,...copy} = copies[0];
          await save({...data,binder:[...data.binder,{...copy,id:'manual:'+crypto.randomUUID(),createdAt:new Date().toISOString()}]});
        } else {
          const last = copies.reduce((a,b)=>(Date.parse(b.createdAt) || 0) >= (Date.parse(a.createdAt) || 0) ? b : a);
          await save(deletePokedexCard(data,'binder',last.id));
        }
        paintCopies(card);
      } catch (error) { say('Could not change the number of copies. '+error.message,{error:true}); }
    });
    return countingCopies;
  }
  // Only the numbers change: the cards on screen stay where they are.
  function paintCopies(card) {
    if (view !== 'holo') return;
    const copies = holoCopies(card).length, key = holoKey(card);
    for (const tile of el('results').querySelectorAll('.special-card')) {
      if (tile.dataset.stack !== key) continue;
      tile.querySelector('.copy-counter b').textContent = '×'+copies;
      tile.querySelector('.copy-counter button').disabled = copies < 2;
    }
    for (const section of el('results').querySelectorAll('.special-category')) {
      const total = (sectionCards.get(section) || []).reduce((n,item)=>n+holoCopies(item).length,0);
      section.querySelector('summary small').textContent = total+(total===1 ? ' card' : ' cards');
    }
    paintHoloValue();
  }
  const sectionCards = new WeakMap();
  function paintHoloValue() {
    const cards = holoCards(), different = stacks(cards).length;
    el('holoValue').replaceChildren(priceUI.summary(holoCards,cards.length+(cards.length===1 ? ' card' : ' cards')+(different < cards.length ? ' · '+different+' different' : '')));
  }

  // ex & Holo: grouped by kind or by theme (the tags), in the chosen order.
  let holoGrouping = 'kind';
  function renderHolo(filtered, matchesCard) {
    const cards = holoCards(), suggestions = holoSuggestions(data);
    for (const item of el('holoGroups').children) item.setAttribute('aria-pressed',String(item.dataset.holoGroup === holoGrouping));
    paintHoloValue();
    el('holoSuggest').hidden = damagedStorage || !suggestions.length;
    el('holoSuggest').textContent = 'Cards to move here? ('+suggestions.length+')';
    if (!cards.length) {
      el('results').append(node('p','This tab is for your ex cards and the shiny cards whose place in the Pokédex is already taken. Use “Add card”, or “Cards to move here?” for the ones already registered.','note'));
      return;
    }
    const price = card => PokedexPrices.quote(card,data.preferences)?.value ?? 0;
    const dex = card => binderEntry(card)?.id ?? 9999;
    const order = {recent:(a,b)=>(Date.parse(b.createdAt) || 0)-(Date.parse(a.createdAt) || 0),dex:(a,b)=>dex(a)-dex(b),
      value:(a,b)=>price(b)-price(a),set:(a,b)=>String(a.set || '').localeCompare(String(b.set || ''),undefined,{numeric:true}) ||
        String(a.number || '').localeCompare(String(b.number || ''),undefined,{numeric:true})}[el('holoSort').value];
    const found = cards.filter(card=>matchesCard(card,binderEntry(card)));
    const rows = stacks([...found].sort((a,b)=>order(a,b) || title(a).localeCompare(title(b)))).sort((a,b)=>order(a,b) || title(a).localeCompare(title(b)));
    if (filtered) el('resultCount').textContent = found.length+(found.length===1 ? ' card' : ' cards');
    if (!rows.length) { el('results').append(node('p','No results match these filters.','note')); return; }
    if (holoGrouping === 'all') { renderPages(node('div',null,'grid special-grid'),rows,specialTile); return; }
    const kinds = ['ex & V','Trainer’s Pokémon','Illustration rares','Holo & reverse','Trainers & Energy'];
    const counted = groups => groups.map(group=>({...group,total:group.cards.reduce((n,card)=>n+holoCopies(card).length,0)}));
    renderCategories(counted(holoGrouping === 'theme' ? specialCategories(rows).map(group=>({...group,key:'holo:'+group.key,label:group.tag ? group.label : 'No theme'})) :
      kinds.map(kind=>({key:'holo-kind:'+kind,label:kind,cards:rows.filter(card=>kindOf(card) === kind)})).filter(group=>group.cards.length)));
  }
  for (const item of el('holoGroups').children) item.addEventListener('click',()=>{ holoGrouping = item.dataset.holoGroup; limit = pageSize; render(); });
  el('holoSort').addEventListener('change',()=>{ limit = pageSize; render(); });

  // The list Toma checks before anything moves: nothing is ticked at first.
  const holoDialog = el('holoDialog'), holoPicked = new Set();
  let holoRows = [];
  const asBinderCard = (card,to) => {
    if (to === 'cards') return card;
    const entry = binderEntry(card);
    return {...card,name:card.name || (entry ? entryName(entry) : ''),tags:normalizeSpecialTags(card.tags)};
  };
  function paintHoloDialog() {
    el('holoMove').disabled = !holoPicked.size;
    el('holoMove').textContent = holoPicked.size ? 'Move '+holoPicked.size+(holoPicked.size===1 ? ' card' : ' cards') : 'Move cards';
    const all = holoRows.length > 0 && holoRows.every(row=>holoPicked.has(row.card.id));
    el('holoAll').textContent = all ? 'Untick all' : 'Tick all';
  }
  function fillHoloDialog() {
    const words = normalizeSearch(el('holoSearch').value).split(/\s+/).filter(Boolean), kind = el('holoVariant').value;
    holoRows = holoSuggestions(data).filter(({card})=>{
      const entry = binderEntry(card), text = normalizeSearch([title(card),card.set,card.number,...(entry ? [entryName(entry),...(names[entry.id-1] || [])] : [])].join(' '));
      return (!kind || card.variant === kind) && words.every(word=>text.includes(word));
    }).sort((a,b)=>(binderEntry(a.card)?.id ?? 0)-(binderEntry(b.card)?.id ?? 0));
    el('holoCount').textContent = holoRows.length+(holoRows.length===1 ? ' card' : ' cards');
    el('holoList').replaceChildren(...holoRows.map(({card,from,stays})=>{
      const item = node('label',null,'holo-pick'), box = node('input');
      box.type = 'checkbox'; box.checked = holoPicked.has(card.id);
      box.addEventListener('change',()=>{ if (box.checked) holoPicked.add(card.id); else holoPicked.delete(card.id); paintHoloDialog(); });
      const text = node('span');
      text.append(node('strong',title(card)),node('small',[card.set,card.number].filter(Boolean).join(' · ')),variantBadge(card.variant),
        node('small',from === 'binder' ? 'Now in Special Collection' : stays ? 'Stays in the Pokédex: '+([stays.set,stays.number].filter(Boolean).join(' ') || 'another card')+', '+displayVariant(stays.variant) : 'Your only card of this Pokémon'));
      item.append(box,photo(card.image,'No image'),text);
      return item;
    }),...(holoRows.length ? [] : [node('p','No cards here.','note')]));
    paintHoloDialog();
  }
  el('holoSuggest').addEventListener('click',()=>{
    holoPicked.clear(); el('holoSearch').value = ''; el('holoStatus').textContent = '';
    el('holoVariant').replaceChildren(new Option('All variants',''),...variants.filter(value=>value !== 'normal').map(value=>new Option(displayVariant(value),value)));
    fillHoloDialog(); holoDialog.showModal(); el('holoList').scrollTop = 0;
  });
  for (const id of ['holoSearch','holoVariant']) el(id).addEventListener('input',fillHoloDialog);
  el('holoAll').addEventListener('click',()=>{
    const all = holoRows.every(row=>holoPicked.has(row.card.id));
    for (const {card} of holoRows) if (all) holoPicked.delete(card.id); else holoPicked.add(card.id);
    fillHoloDialog();
  });
  el('holoCancel').addEventListener('click',()=>holoDialog.close());
  el('holoForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const picks = holoSuggestions(data).filter(({card})=>holoPicked.has(card.id));
    if (!picks.length || el('holoMove').disabled) return;
    el('holoMove').disabled = true;
    try {
      await moveCards(picks,'holo');
      holoDialog.close();
    } catch (error) { el('holoStatus').textContent = 'Could not move the cards. '+error.message; paintHoloDialog(); }
  });
  async function moveCards(picks,to) {
    const newId = () => 'manual:'+crypto.randomUUID();
    const {next,moved} = moveToBinder(data,picks,to,newId,asBinderCard);
    await save(next); render();
    say((moved.length===1 ? title(asBinderCard(moved[0].card,to))+' moved to ' : moved.length+' cards moved to ')+binderNames[to]+'.',{undo:async ()=>{
      try { await save(undoMove(data,moved,to,newId)); render(); say(moved.length===1 ? 'The card is back in its place.' : 'The cards are back in their place.'); }
      catch (error) { say('Could not undo. '+error.message,{error:true}); }
    }});
  }

  function updateFormChoices(preferred = '') {
    const form = el('editorForm');
    const id = Number(form.elements.namedItem('pokemonId').value);
    const select = form.elements.namedItem('pokemonForm');
    const options = formEntries.filter(entry=>entry.id===id);
    select.replaceChildren(node('option','Original'));
    select.firstElementChild.value = String(id);
    for (const entry of options) {
      const option = node('option',entry.label);
      option.value = entry.key;
      select.append(option);
    }
    if (preferred && ![...select.options].some(option=>option.value===preferred)) {
      const option = node('option','Imported form');
      option.value = preferred;
      select.append(option);
    }
    select.value = preferred || String(id);
    el('formField').hidden = editing?.type!=='cards' || select.options.length<=1;
  }
  const editorForm = el('editorForm');
  const editorFields = editorForm.elements;
  const editorNumber = mountNumberField(editorFields.number,el('editorSetTotal'));
  const editorPrice = node('div');
  editorPrice.id = 'editorPrice';
  editorPrice.hidden = true;
  editorForm.querySelector('.editor-fields').append(editorPrice);
  function updateEditorPrice() {
    editorPrice.replaceChildren();
    editorPrice.hidden = !['binder','holo'].includes(editing?.type) || !editing.card;
    if (editorPrice.hidden) return;
    const current = {...editing.card,set:editorFields.set.value,number:editorNumber.value(),variant:editorFields.variant.value};
    if (PokedexPrices.identity(current) !== PokedexPrices.identity(editing.card))
      editorPrice.append(node('small','Save the changed print reference before checking its price.'));
    else editorPrice.append(priceUI.cardPrice(editing.card));
  }
  for (const key of ['set','number','variant']) editorFields[key].addEventListener('input',updateEditorPrice);
  const editorNames = new Map();
  for (const entry of catalog) {
    const name = entryName(entry);
    const aliases = entry.label ? [name] : [...(names[entry.id-1] || []),name];
    for (const alias of aliases) editorNames.set(normalizeSearch(alias),entry);
  }
  const editorNameSuggestions = mountNameSuggestions(editorFields.name,entry=>{
    editorFields.pokemonId.value = entry.id;
    updateFormChoices(entry.key);
    updateEditorSpecies();
  },()=>editing?.type === 'cards');

  function updateEditorSpecies() {
    const id = Number(editorFields.pokemonId.value);
    const sprite = el('editorSprite'), organization = el('editorOrganization');
    const pokemon = editing.type==='cards' && validSpecies(id);
    sprite.hidden = organization.hidden = !pokemon;
    const form = pokemon ? catalogEntry({pokemonId:id,pokemonKey:editorFields.pokemonForm.value}) : null;
    const offer = form && !editing.card && hasOwnedPrint(data.cards,form.key);
    el('editorFeaturedOffer').hidden = !offer;
    if (!offer || editing.featuredEntryKey !== form.key) editorFields.makeFeatured.checked = false;
    editing.featuredEntryKey = offer ? form.key : null;
    const currentPreview = el('editorCurrentFeatured');
    currentPreview.replaceChildren();
    if (offer) {
      const copies = data.cards.filter(card=>catalogEntry(card).key === form.key);
      el('editorFeaturedMessage').textContent = 'Would you like to feature the new card?';
      currentPreview.append(ownedStrip(copies));
    }
    if (!form) return;
    sprite.replaceChildren(photo(pokemonSprites+form.sprite+'.png',''));
    organization.replaceChildren(node('span',generationLabel(id)),node('span','Binder '+binderNumber(id)));
  }

  // The picture and the collector's variant label are independent choices.
  function updateEditorArtwork() {
    const figure = el('editorArtwork');
    el('replacePhoto').textContent = editing.image ? 'Replace image' : 'Choose image';
    if (!editing.image) {
      figure.replaceChildren(node('figcaption','No image selected'));
      return;
    }
    const sameReference = editorFields.set.value.trim() === editing.reference.set &&
      editorNumber.value() === editing.reference.number;
    const label = sameReference || editing.image.startsWith('data:') ? editing.imageLabel : 'Image from the previous print';
    const image = node('img');
    image.alt = 'Image to save';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error',()=>{
      if (image.isConnected) figure.replaceChildren(node('figcaption','Preview unavailable. You can replace this image.'));
    },{once:true});
    figure.replaceChildren(image,node('figcaption',label));
    image.src = editing.image;
  }

  async function replacePhoto(file) {
    if (!file || editorSave.disabled) return;
    editorSave.disabled = true;
    el('replacePhoto').disabled = true;
    el('editorStatus').textContent = 'Preparing image…';
    try {
      editing.image = await PokedexPhoto.prepare(file);
      editing.imageLabel = 'Your photo';
      updateEditorArtwork();
      el('editorStatus').textContent = 'Your photo is ready. Save the card to keep it.';
    } catch {
      el('editorStatus').textContent = 'Image unchanged. Choose a readable image under 25 MB.';
    } finally {
      editorSave.disabled = false;
      el('replacePhoto').disabled = false;
    }
  }
  el('replacePhoto').addEventListener('click',()=>el('editorPhoto').click());
  el('editorPhoto').addEventListener('change',event=>{
    const file = event.target.files[0];
    event.target.value = '';
    void replacePhoto(file);
  });
  el('editor').addEventListener('paste',event=>{
    const file = PokedexPhoto.pastedImage(event.clipboardData);
    if (!file) return;
    event.preventDefault();
    void replacePhoto(file);
  });

  editorFields.name.addEventListener('input',()=>{
    if (editing.type !== 'cards') return;
    const entry = editorNames.get(normalizeSearch(editorFields.name.value));
    if (!entry) return;
    editorFields.pokemonId.value = entry.id;
    updateFormChoices(entry.key);
    updateEditorSpecies();
  });
  editorFields.pokemonId.addEventListener('input',()=>{
    const id = Number(editorFields.pokemonId.value);
    if (validSpecies(id)) editorFields.name.value = speciesName(id);
    updateFormChoices();
    updateEditorSpecies();
  });
  editorFields.pokemonForm.addEventListener('change',()=>{
    const id = Number(editorFields.pokemonId.value);
    if (validSpecies(id)) editorFields.name.value = entryName(catalogEntry({pokemonId:id,pokemonKey:editorFields.pokemonForm.value}));
    updateEditorSpecies();
  });
  editorFields.set.addEventListener('input',()=>editorNumber.clearTotal());
  for (const key of ['set','number']) editorFields[key].addEventListener('change',updateEditorArtwork);
  mountReferenceNavigation(editorFields.set,editorFields.number,editorNumber,updateEditorArtwork);
  function layoutEditor(type) {
    const dex = type === 'cards';
    editorFields.pokemonId.required = dex;
    editorFields.pokemonId.disabled = editorFields.pokemonForm.disabled = !dex;
    el('speciesField').hidden = !dex;
    el('editorNameLabel').textContent = dex ? 'Pokémon' : 'Card name';
    editorFields.name.required = !dex;
    el('editorTags').hidden = !['binder','holo'].includes(type);
    el('copiesField').hidden = editorFields.copies.disabled = type !== 'holo' || Boolean(editing?.card);
  }
  // Changing the binder of a card keeps everything else in the window.
  editorFields.keptIn.addEventListener('change',()=>{
    const type = editing.type = editorFields.keptIn.value;
    layoutEditor(type);
    if (type === 'cards') {
      const entry = binderEntry({name:editorFields.name.value,...(editorFields.name.value === editing.savedName ? {pokemonId:editing.pokemonId,pokemonKey:editing.pokemonKey} : {})});
      if (entry && !editorFields.pokemonId.value) editorFields.pokemonId.value = entry.id;
      updateFormChoices(entry?.key || '');
    } else { el('formField').hidden = true; showTagSuggestions(); }
    updateEditorSpecies();
    updateEditorPrice();
  });
  function openEditor(card, entry = speciesFilter, draft = null) {
    if (editorSave.disabled) return;
    const values = card || draft;
    const type = draft?.destination || (['binder','holo','wanted'].includes(view) ? view : 'cards');
    editing = {card,language:draft?.language,type,from:type,nextDestination:draft?.nextDestination,pokemonId:values?.pokemonId,pokemonKey:values?.pokemonKey,savedName:values?.name || '',image:safeImage(values?.image),wantedPrint:values,
      reference:{set:values?.set || '',number:values?.number || ''},
      imageLabel:draft?.imageLabel || (card ? 'Saved image' : 'Card image')};
    editorForm.reset();
    const inferred = type==='cards' && values?.name ? editorNames.get(normalizeSearch(values.name)) : null;
    const id = values?.pokemonId ?? entry?.id ?? inferred?.id;
    const formKey = values?.pokemonKey || entry?.key || inferred?.key;
    editorFields.name.value = values?.name || (type==='cards' && validSpecies(id) ? entryName(catalogEntry({pokemonId:id,pokemonKey:formKey})) : '');
    editorFields.set.value = editing.reference.set;
    editorNumber.set(editing.reference.number);
    const wanted = type==='wanted';
    const selected = normalizeVariant(values?.variant || (wanted ? 'any-variant' : 'normal'));
    const variantOptions = wanted ? ['any-variant',...variants] : variants;
    editorFields.variant.replaceChildren(...[...new Set([...variantOptions,selected])].map(value=>{
      const option = node('option',variantOptionLabel(value));
      option.value = value;
      return option;
    }));
    editorFields.variant.value = selected;
    editorNameSuggestions.close();
    layoutEditor(type);
    el('keptInField').hidden = wanted;
    editorFields.copies.value = draft?.copies || 1;
    editorFields.keptIn.value = wanted ? 'cards' : type;
    editorFields.pokemonId.value = type === 'cards' ? id ?? '' : '';
    el('wantedFields').hidden = el('findWanted').hidden = !wanted;
    editorFields.wantedCardType.disabled = !wanted;
    editorFields.wantedCardType.value = values?.cardType || '';
    editorFields.wantedQuantity.disabled = !wanted;
    editorFields.wantedQuantity.value = values?.quantity || 1;
    editorFields.wantedCategory.value = values?.category || (view==='wanted' && el('wantedCategoryFilter').value) ||
      (values?.cardType && values.cardType!=='Pokémon' ? 'Deck' : 'Pokédex');
    el('deleteCardConfirm').querySelector('p').textContent = wanted ? 'Remove this entry from your Wanted List?' : 'Delete this copy from your collection?';
    el('confirmDeleteCard').textContent = wanted ? 'Remove entry' : 'Delete this copy';
    editorFields.tags.value = normalizeSpecialTags(values?.tags).join(', ');
    if (['binder','holo'].includes(type)) showTagSuggestions();
    editorFields.name.placeholder = type === 'cards' ? 'Search Pokémon' : wanted ? 'Card name as printed' : '';
    updateFormChoices(validSpecies(Number(id)) ? catalogEntry({pokemonId:id,pokemonKey:formKey}).key : '');
    updateEditorSpecies();
    updateEditorArtwork();
    updateEditorPrice();
    el('editorHeading').textContent = wanted ? (card ? 'Edit wanted card' : 'Add wanted card') : card ? 'Edit card' : 'Add card';
    el('deleteCard').hidden = !card;
    if (el('saveNext')) el('saveNext').hidden = Boolean(card);
    el('deleteCardConfirm').hidden = true;
    const copies = card && type === 'holo' ? holoCopies(card).length : 1;
    el('editorStatus').textContent = copies > 1 ? 'You have '+copies+' copies. Changes apply to all of them. Moving or deleting takes one.' : '';
    el('editor').showModal();
    el('editorHeading').focus({preventScroll:true});
    editorNameSuggestions.close();
  }
  // Keep edits, category and copy count intact when looking up an existing wish.
  el('findWanted').addEventListener('click',()=>{
    if (editorSave.disabled) return;
    const print = {name:editorFields.name.value,set:editorFields.set.value.trim(),number:editorNumber.value()};
    openCardCapture({destination:'wanted',print,onReview:draft=>{
      const samePrint = draft.set===print.set && draft.number===print.number;
      editing.wantedPrint = draft;
      editing.language = draft.language;
      editorFields.name.value = draft.name;
      editorFields.set.value = draft.set;
      editorNumber.set(draft.number);
      editorFields.wantedCardType.value = draft.cardType || '';
      editorFields.variant.value = draft.variant || (samePrint ? editorFields.variant.value : 'any-variant');
      if (draft.image) {
        editing.reference = {set:draft.set,number:draft.number};
        editing.image = safeImage(draft.image);
        editing.imageLabel = draft.imageLabel || 'Card image';
      }
      updateEditorArtwork();
      el('editorStatus').textContent = 'Review the print and image, then save to update your Wanted List.';
    }});
  });
  const editorSave = el('saveCard') || editorForm.querySelector('button[type="submit"]');
  el('editorForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (editorSave.disabled) return;
    const another = event.submitter?.id === 'saveNext', wishId = editing.wish;
    const form = new FormData(event.currentTarget);
    const read = key => String(form.get(key) || '').trim();
    const {card, type, language} = editing;
    const image = safeImage(editing.image);
    const linked = type === 'holo' ? binderEntry({name:read('name'),...(read('name') === editing.savedName ? {pokemonId:editing.pokemonId,pokemonKey:editing.pokemonKey} : {})}) : null;
    const pokemonId = type === 'cards' ? Number(read('pokemonId')) : linked?.id ?? null;
    const store = storeOf(type), from = storeOf(editing.from), moving = Boolean(card) && store !== from;
    const {shelf:_shelf,...savedCard} = card || {};
    const entry = {...savedCard, ...(language ? {language} : {}), id:!moving && card?.id || (type==='wanted' ? 'wanted:' : 'manual:') + crypto.randomUUID(), pokemonId,
      pokemonKey: type === 'cards' ? read('pokemonForm') || String(pokemonId) : linked?.key || '',
      name:read('name'), set:read('set'), number:editorNumber.value(), variant:normalizeVariant(read('variant')) || 'normal',
      image, createdAt:card?.createdAt || new Date().toISOString()};
    if (card && PokedexPrices.identity(card) !== PokedexPrices.identity(entry)) {
      for (const field of ['value','currency','price_source','value_updated_at','price_status']) delete entry[field];
    }
    if (['binder','holo'].includes(type)) entry.tags = normalizeSpecialTags(read('tags'));
    if (type === 'holo') entry.shelf = 'holo';
    const copies = type === 'holo' && !card ? Math.min(99,Math.max(1,Math.trunc(Number(read('copies'))) || 1)) : 1;
    const wanted = type==='wanted';
    if (wanted) {
      if (!entry.name) {
        el('editorStatus').textContent = 'Enter a card name.';
        editorFields.name.focus();
        return;
      }
      entry.cardType = read('wantedCardType');
      const print = editing.wantedPrint;
      if (validSpecies(Number(print?.pokemonId)) && entry.name===print.name &&
          (!entry.cardType || entry.cardType==='Pokémon')) {
        entry.pokemonId = Number(print.pokemonId);
        entry.pokemonKey = print.pokemonKey || String(entry.pokemonId);
      }
      entry.category = read('wantedCategory');
      entry.quantity = Number(read('wantedQuantity'));
      if (!Number.isSafeInteger(entry.quantity) || entry.quantity<1) {
        el('editorStatus').textContent = 'Enter a positive whole number of copies.';
        return;
      }
    }
    const base = moving ? deletePokedexCard(data,from,card.id) : data;
    const rows = wanted ? data.preferences : base[store];
    // Copies of the same ex & Holo card are edited together; moving or deleting takes one of them.
    const twins = new Set(card && type === 'holo' && editing.from === 'holo' ? holoCopies(card).map(item=>item.id) : []);
    const updated = card && !moving ? rows.map(item => item.id === card.id ? entry : twins.has(item.id) ?
      {...item,name:entry.name,set:entry.set,number:entry.number,variant:entry.variant,image:entry.image,tags:entry.tags,pokemonId:entry.pokemonId,pokemonKey:entry.pokemonKey} : item) :
      [...rows,...Array.from({length:copies},(_,index)=>index ? {...entry,id:'manual:'+crypto.randomUUID()} : entry)];
    const makeFeatured = form.has('makeFeatured') && !card && type === 'cards' &&
      editing.featuredEntryKey === entry.pokemonKey && hasOwnedPrint(data.cards,entry.pokemonKey);
    const preferences = makeFeatured ? chooseFeaturedCard(data.preferences,entry.pokemonKey,entry.id) : base.preferences;
    editorSave.disabled = true;
    try {
      const kept = !wanted && wishId ? withoutWish(wishId,preferences) : preferences;
      await save(wanted ? {...data,preferences:updated} : {...base,[store]:updated,preferences:kept});
      el('editor').close();
      say(wanted ? 'Wanted List updated.' : makeFeatured ? 'Card saved and set as featured.' : card && type !== editing.from ? 'Card moved to '+binderNames[type]+'.' : copies > 1 ? copies+' copies saved in this browser.' : 'Card saved in this browser.');
      render();
      if (another) {
        const saved = title(updated[updated.length-1]);
        openCardCapture({destination:editing.nextDestination || type});
        el('scannerSaved').textContent = saved+(copies > 1 ? ' ×'+copies : '')+' saved. Next card:';
      }
    } catch (error) {
      el('editorStatus').textContent = error.name === 'QuotaExceededError' ?
        'This device has no room for the card. Free up device storage and try again.' :
        'Could not save the card. ' + error.message;
    } finally { editorSave.disabled = false; }
  });
  el('deleteCard').addEventListener('click',()=>{
    el('deleteCard').hidden = true;
    el('deleteCardConfirm').hidden = false;
    el('keepCard').focus();
  });
  el('keepCard').addEventListener('click',()=>{
    el('deleteCardConfirm').hidden = true;
    el('deleteCard').hidden = false;
    el('deleteCard').focus();
  });
  el('confirmDeleteCard').addEventListener('click',async event=>{
    const {type,card} = editing;
    if (!card) return;
    const confirm = event.currentTarget;
    confirm.disabled = true;
    try {
      const next = type==='wanted' ? {...data,preferences:data.preferences.map(item=>
        item.id===card.id ? {id:card.id,removed:true} : item)} : deletePokedexCard(data,storeOf(editing.from),card.id);
      if (next !== data) await save(next);
      el('editor').close();
      render();
      say('');
    } catch (error) {
      el('editorStatus').textContent = 'Could not delete the card. ' + error.message;
    } finally { confirm.disabled = false; }
  });
  el('cancelEdit').addEventListener('click', () => { if (!editorSave.disabled) el('editor').close(); });
  el('editor').addEventListener('cancel',event => { if (editorSave.disabled) event.preventDefault(); });
  el('addCard').addEventListener('click', () => {
    openCardCapture({destination:['binder','holo','wanted'].includes(view) ? view : 'cards',...(view === 'cards' && speciesFilter ? {entry:speciesFilter} : {})});
  });
  el('manualWanted').addEventListener('click',()=>openEditor(null,null,{destination:'wanted'}));
  const filterToggle = el('toggleCollectionFilters');
  filterToggle.addEventListener('click', () => {
    const open = filterToggle.getAttribute('aria-expanded') === 'true';
    filterToggle.setAttribute('aria-expanded', String(!open));
  });
  el('search').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
  });
  for (const item of document.querySelectorAll('[data-view]')) item.addEventListener('click', () => {
    view = item.dataset.view; speciesFilter = null; speciesReturn = null; collection = 'all'; limit = pageSize;
    for (const other of document.querySelectorAll('[data-view]')) other.setAttribute('aria-pressed',String(other === item));
    el('search').value = ''; el('variantFilter').value = ''; render();
  });
  for (const id of ['search','variantFilter','regionFilter','wantedCategoryFilter']) el(id).addEventListener('input', () => {
    if (['binder','holo'].includes(view)) closedCategories.clear();
    if (view === 'value' && id === 'search') { el('resetFilters').disabled = !el('search').value; priceUI.searchValue(el('search').value); return; }
    if (view === 'progress' && el('search').value) view = 'cards';
    limit = pageSize;
    render();
  });
  for (const item of collectionButtons) item.addEventListener('click', () => {
    collection = item.dataset.collection;
    if (collection === 'missing') el('variantFilter').value = '';
    limit = pageSize;
    render();
  });
  editorFields.tags.addEventListener('input',showTagSuggestions);
  el('specialTagFilter').addEventListener('change',()=>{
    closedCategories.delete(el('specialTagFilter').value);
    limit=pageSize;
    render();
  });
  el('specialHint').textContent = matchMedia('(pointer:coarse)').matches ? 'To change the order, hold a card and move it.' : 'To change the order, drag a card to its new place.';
  el('resetFilters').addEventListener('click', () => {
    if (!el('specialTagField').hidden) el('specialTagFilter').value = '';
    el('wantedCategoryFilter').value = '';
    el('search').value = '';
    el('variantFilter').value = '';
    if (!el('regionField').hidden) el('regionFilter').value = '';
    if (!el('collectionFilter').hidden) collection = 'all';
    limit = pageSize;
    render();
  });
  async function copyCollectionText(text,heading,confirmation) {
    try {
      await navigator.clipboard.writeText(text);
      say(confirmation);
    } catch {
      el('copyHeading').textContent=heading;
      el('copyText').value=text;
      el('copyDialog').showModal();
      el('copyText').focus(); el('copyText').select();
    }
  }
  el('copyMissing').addEventListener('click',()=>{
    const collected=new Set(data.cards.map(card=>catalogEntry(card).key));
    const missing=catalog.filter(entry=>!collected.has(entry.key));
    if (!missing.length) { say('Every Pokémon and regional form is collected.'); return; }
    void copyCollectionText(missing.map(entry=>dexLabel(entry.id)+' '+entryName(entry)).join('\n'),
      'Missing Pokémon','Copied '+missing.length+' missing Pokémon and forms.');
  });
  const shareDialog = el('shareDialog'), shareLink = el('shareLink'), feedback = el('shareFeedback');
  let shareRequest = 0, shareOwner;
  function clearShareLink() {
    el('shareReady').hidden = true;
    el('sharePreview').removeAttribute('href');
    shareLink.value = '';
  }
  function needSignIn() {
    clearShareLink();
    feedback.textContent = 'Sign in to sync your collection, then tap Share again.';
    el('shareSignIn').hidden = false;
    el('shareRetry').hidden = true;
  }
  async function prepareShare() {
    const job = ++shareRequest;
    const {client,sync} = collectionSync;
    const owner = shareOwner = client.getSession()?.userId;
    const current = () => job===shareRequest && shareDialog.open;
    clearShareLink();
    el('shareSignIn').hidden = el('shareRetry').hidden = true;
    feedback.textContent = 'Syncing your collection…';
    if (!shareDialog.open) shareDialog.showModal();
    if (!owner) return needSignIn();
    if (damagedStorage) {
      feedback.textContent = 'Recover your collection before sharing.';
      return;
    }
    try {
      let saved = await sync();
      // A pending edit may have arrived during a background upload.
      if (saved===false && current() && client.getSession()?.userId===owner) saved = await sync();
      if (!current()) return;
      if (client.getSession()?.userId!==owner) return needSignIn();
      if (!saved) {
        feedback.textContent = 'Could not finish syncing. Check your connection and try again.';
        el('shareRetry').hidden = false;
        return;
      }
      feedback.textContent = 'Preparing link…';
      const key = await client.collectionFullShareLink();
      if (!current()) return;
      if (client.getSession()?.userId!==owner) return needSignIn();
      if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key)) throw Error();
      const url = new URL('shared-collection.html',location.protocol==='file:' ?
        'https://eltomihub.github.io/tomtom-tcg-playmat/' : location.href);
      url.hash = new URLSearchParams({key}).toString();
      shareLink.value = el('sharePreview').href = url.href;
      el('shareSend').hidden = typeof navigator.share!=='function';
      el('shareReady').hidden = false;
      feedback.textContent = 'Link ready. Copy it or preview what others will see.';
    } catch (error) {
      if (!current()) return;
      if (!client.getSession()) return needSignIn();
      feedback.textContent = error.details?.message==='Sync the collection before sharing' ?
        'Add and sync a card before sharing.' : 'Could not create the link. Check your connection and try again.';
      el('shareRetry').hidden = false;
    }
  }
  el('shareLibrary').addEventListener('click',prepareShare);
  el('shareRetry').addEventListener('click',prepareShare);
  el('shareSignIn').addEventListener('click',event=>{
    event.stopPropagation();
    shareDialog.close();
    el('collectionSync').open = true;
    el('collectionSyncUsername').focus();
  });
  shareDialog.addEventListener('close',()=>{
    if (shareDialog.open) return;
    shareRequest++;
    clearShareLink();
  });
  window.addEventListener('storage',event=>{
    if (shareDialog.open && collectionSync.client.getSession()?.userId!==shareOwner) shareDialog.close();
  });
  shareLink.addEventListener('click',()=>shareLink.select());
  el('shareCopy').addEventListener('click',async ()=>{
    const link = shareLink.value;
    try {
      await navigator.clipboard.writeText(link);
      if (link===shareLink.value) feedback.textContent = 'Link copied.';
    } catch {
      if (link!==shareLink.value) return;
      shareLink.focus();
      shareLink.select();
      feedback.textContent = 'Link selected. Use Copy on your device.';
    }
  });
  el('shareSend').addEventListener('click',async ()=>{
    try { await navigator.share({title:'Shared collection',url:shareLink.value}); }
    catch (error) {
      if (error.name!=='AbortError') feedback.textContent = 'Sharing unavailable. Use Copy link instead.';
    }
  });
  for (const [region] of regions) {
    const option = node('option',regionIcons[region] + ' ' + region);
    option.value = region;
    el('regionFilter').append(option);
  }
  for (const value of variants) {
    const option = node('option',variantOptionLabel(value)); option.value = value; el('variantFilter').append(option);
  }
  render();
  const refreshView = async () => { if (await refreshCollection()) render(); };
  collectionChannel?.addEventListener('message',refreshView);
  window.addEventListener('focus',refreshView);
  collectionSync = mountPokedexSync({store:collectionStore,refresh:refreshView});
  const backupDialog = el('collectionBackup');
  const backupStatus = el('collectionBackupStatus');
  const backupFile = el('collectionBackupFile');
  const restoreButton = el('collectionBackupRestore');
  el('collectionBackupOpen').addEventListener('click', () => {
    backupStatus.textContent = '';
    backupFile.value = '';
    backupDialog.showModal();
  });
  el('collectionBackupDownload').addEventListener('click', async () => {
    try {
      const backup = await collectionStore.exportBackup();
      const url = URL.createObjectURL(new Blob([backup],{type:'application/json'}));
      const link = node('a');
      link.href = url;
      link.download = 'pokedex-backup-' + new Date().toISOString().replace(/[:.]/g,'-') + '.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      backupStatus.textContent = 'Collection backup downloaded.';
    } catch {
      backupStatus.textContent = 'Could not read the saved collection to create a backup.';
    }
  });
  el('collectionRestoreForm').addEventListener('submit',async event => {
    event.preventDefault();
    const file = backupFile.files[0];
    if (!file || restoreButton.disabled) return;
    restoreButton.disabled = true;
    backupStatus.textContent = '';
    try {
      const backup = parsePokedexBackup(await file.text());
      await collectionStore.restoreBackup(backup);
      await refreshView();
      collectionSync.changed();
      backupFile.value = '';
      backupStatus.textContent = 'Collection recovered in this browser.';
    } catch (error) {
      backupStatus.textContent = error.name === 'QuotaExceededError' ?
        'There is not enough browser storage to restore this backup. Your saved collection is unchanged.' :
        'Could not restore this file. Choose a Pokédex backup downloaded from this menu.';
    } finally {
      restoreButton.disabled = false;
    }
  });
  const openCardCapture = mountPokedexScanner({
    cards:()=>data.cards,holoCards:()=>holoCards(),suitsHolo:name=>exName(name) || trainerOwned(name),exCard:exName,
    savedPrints:()=>[...(globalThis.PLAYMAT_STARTER_LIBRARY?.cards || []),...readLocalList('codexPokemonPlaymat.cards.v1')],
    speciesNames:names,catalogEntry,displayVariant,variantOptionLabel,variantBadge,variants,safeImage,
    mountNumberField,mountNameSuggestions,mountReferenceNavigation,ownedStrip,
    openAdd:draft=>{
      openEditor(null,null,draft);
      // Saved straight from the result. Anything incomplete leaves the edit window open instead.
      if (draft.quick && (draft.destination==='holo' || validSpecies(Number(draft.pokemonId))) && el('editor').open) {
        editorFields.makeFeatured.checked = Boolean(draft.featured);
        editorForm.requestSubmit(el(draft.quick));
      }
    }
  });
  el('addCard').disabled = false;
  el('manualWanted').disabled = false;
})();
