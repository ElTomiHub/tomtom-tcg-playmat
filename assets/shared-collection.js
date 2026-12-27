// The public, read-only page behind a share link. It reuses the Pokédex styles, so the same class
// names give the same look. It never shows tags, notes or prices: the server does not send them.
async function mountSharedCollection({catalog,national,formEntries,catalogEntry,entryName,featuredCard,preferredPrintId,collectedSpecies,
  evolutionFamily,pokemonGroups,safeImage,normalizeSearch,regions,entryInRegion,variants,variantIcons,displayVariant,variantOptionLabel,normalizeVariant}) {
  const el = id => document.getElementById(id);
  const node = (tag,text,cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (text,run,cls) => { const e = node('button',text,cls); e.type = 'button'; e.addEventListener('click',run); return e; };
  const plural = (n,one,many = one+'s') => n.toLocaleString('en')+' '+(n === 1 ? one : many);
  const sprites = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const names = globalThis.POKEDEX_SPECIES_NAMES || [];
  const total = national.length, pageSize = 48;
  const status = el('shareStatus');
  const say = text => { status.replaceChildren(node('p',text)); };

  const key = new URLSearchParams(location.hash.slice(1)).get('key') || '';
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key)) { say('This link is incomplete. Ask for the full link and open it again.'); return; }
  async function load(photos) {
    const response = await fetch(playmatSyncConfig.projectUrl+'/rest/v1/rpc/playmat_collection_gallery',{
      method:'POST',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(photos ? 60000 : 20000),
      headers:{apikey:playmatSyncConfig.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({link_key:key,photos})
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  let data;
  try { data = await load(false); }
  catch {
    say('The collection could not be opened. Check your connection.');
    status.append(button('Try again',()=>location.reload(),'primary'));
    return;
  }
  if (!data) { say('This link no longer works. Ask for a new one.'); return; }

  for (const card of [...data.cards,...data.binder]) card.variant = normalizeVariant(card.variant);
  const copies = new Map();
  for (const card of data.cards) {
    const entry = catalogEntry(card);
    if (!copies.has(entry.key)) copies.set(entry.key,[]);
    copies.get(entry.key).push(card);
  }
  const preferred = new Map(data.preferences.filter(row=>row.cardId).map(row=>[row.id,row.cardId]));
  const order = new Map((data.preferences.find(row=>row.id === 'binder:special-order')?.order || []).map((id,i)=>[id,i]));
  const specials = [...data.binder].sort((a,b)=>(order.get(a.id) ?? Infinity)-(order.get(b.id) ?? Infinity) || 0);
  const wanted = Array.isArray(data.wanted) ? data.wanted : [];
  const owned = collectedSpecies(data.cards);
  const wide = matchMedia('(min-width:1180px)');
  let view = 'showcase', collection = 'all', region = '', opened = null, paneEntry = null, returnTo = null, more = null;

  const cardsOf = entry => copies.get(entry.key) || [];
  const cover = (entry,cards = cardsOf(entry)) => featuredCard(cards,preferredPrintId(preferred,entry.key,cardsOf(entry)));
  const cardName = card => card.name || (card.pokemonId ? entryName(catalogEntry(card)) : 'Card');
  const print = card => [card.set,card.number].filter(Boolean).join(' · ');
  const foil = variant => variant === 'holo' || String(variant).endsWith('reverse-holo') || ['illustration-rare','special'].includes(variant);

  // The owner's own photos arrive after the page, so friends on a phone do not wait for them.
  const photoOf = new Map(), waiting = new Map();
  function picture(url,fallback = 'No image',id) {
    if (url === 'photo' && !photoOf.has(id)) {
      const hold = node('span',null,'fallback photo-waiting');
      waiting.set(hold,{id,fallback});
      return hold;
    }
    const src = safeImage(url === 'photo' ? photoOf.get(id) : url);
    if (!src) return node('span',fallback,'fallback');
    const image = node('img');
    image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.draggable = false;
    image.addEventListener('error',()=>image.replaceWith(node('span',fallback,'fallback')),{once:true});
    image.src = src;
    return image;
  }
  const cardPicture = card => picture(card.image,'No image',card.id);

  function badge(variant) {
    const box = node('span',null,'variant-badge'), icon = node('span',variantIcons[variant] || '◇');
    icon.setAttribute('aria-hidden','true');
    box.append(icon,node('span',displayVariant(variant)));
    return box;
  }
  function marker(position,text,label) {
    const mark = node('span',text,'tile-marker '+position);
    mark.title = label; mark.setAttribute('aria-label',label);
    return mark;
  }

  /* One card, large */
  const viewer = el('cardViewer'), art = viewer.querySelector('.viewer-art');
  let deck = [], at = 0;
  function showCard(index) {
    at = (index+deck.length)%deck.length;
    const card = deck[at];
    art.replaceChildren(cardPicture(card));
    art.toggleAttribute('data-foil',foil(card.variant));
    art.style.removeProperty('--rx'); art.style.removeProperty('--ry');
    el('viewerTitle').textContent = cardName(card);
    el('viewerPrint').textContent = print(card);
    el('viewerVariant').replaceChildren(...(card.variant ? [badge(card.variant)] : []));
    for (const turn of viewer.querySelectorAll('.viewer-turn')) turn.hidden = deck.length < 2;
  }
  function openCard(cards,card) { deck = cards; showCard(Math.max(0,cards.indexOf(card))); viewer.showModal(); }
  for (const turn of viewer.querySelectorAll('.viewer-turn')) turn.addEventListener('click',()=>showCard(at+Number(turn.dataset.turn)));
  viewer.querySelector('.viewer-close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',event=>{ if (event.target === viewer || event.target.tagName === 'FIGURE') viewer.close(); });
  viewer.addEventListener('keydown',event=>{
    const step = {ArrowLeft:-1,ArrowRight:1}[event.key];
    if (step && deck.length > 1) { event.preventDefault(); showCard(at+step); }
  });
  // The card leans towards the pointer and the light follows. Nothing runs while the pointer is still.
  art.addEventListener('pointermove',event=>{
    if (event.pointerType !== 'mouse') return;
    const box = art.getBoundingClientRect(), x = (event.clientX-box.left)/box.width, y = (event.clientY-box.top)/box.height;
    art.style.setProperty('--ry',(x-.5)*14+'deg'); art.style.setProperty('--rx',(.5-y)*14+'deg');
    art.style.setProperty('--lx',x*100+'%'); art.style.setProperty('--ly',y*100+'%');
  });
  art.addEventListener('pointerleave',()=>{ for (const name of ['--rx','--ry','--lx','--ly']) art.style.removeProperty(name); });
  let swipe = null;
  viewer.addEventListener('touchstart',event=>{ swipe = event.touches.length === 1 ? event.touches[0].clientX : null; },{passive:true});
  viewer.addEventListener('touchend',event=>{
    if (swipe === null || deck.length < 2) return;
    const moved = event.changedTouches[0].clientX-swipe; swipe = null;
    if (Math.abs(moved) > 45) showCard(at+(moved < 0 ? 1 : -1));
  });

  /* Tiles */
  function speciesTile(entry,matching) {
    const all = cardsOf(entry), shown = cover(entry,matching.length ? matching : all), name = entryName(entry);
    const tile = node('article',null,'card species-card');
    tile.dataset.owned = String(all.length > 0); tile.dataset.key = entry.key;
    const open = button(null,()=>openSpecies(entry),'species-open');
    open.setAttribute('aria-label',name+(all.length ? ', '+plural(all.length,'card') : ', missing'));
    open.append(shown ? shown.image ? cardPicture(shown) : picture(sprites+'other/official-artwork/'+entry.sprite+'.png') : picture(sprites+entry.sprite+'.png'));
    if (shown) open.append(marker('variant-marker',variantIcons[shown.variant] || '◇',displayVariant(shown.variant)));
    if (all.length > 1) open.append(marker('count-marker','×'+all.length,plural(all.length,'card')));
    const heading = node('h3',null,'species-name');
    heading.title = name; heading.append(node('span',name));
    tile.append(open,heading,node('small','#'+String(entry.id).padStart(4,'0')));
    return tile;
  }
  function cardTile(card,rows,{wish = false} = {}) {
    const tile = node('article',null,'card species-card special-card'), open = button(null,()=>openCard(rows,card),'species-open');
    open.setAttribute('aria-label','View '+cardName(card));
    open.append(cardPicture(card));
    if (card.variant && card.variant !== 'any-variant') open.append(marker('variant-marker',variantIcons[card.variant] || '◇',displayVariant(card.variant)));
    tile.append(open,node('h3',cardName(card),'special-card-title'),node('small',print(card)));
    if (wish) {
      const count = Number(card.quantity) || 1;
      tile.append(node('small',[card.cardType,card.category,plural(count,'copy','copies')+' wanted'].filter(Boolean).join(' · ')));
    }
    return tile;
  }

  /* One Pokémon */
  function relations(selected) {
    const box = node('div',null,'species-relations');
    const link = entry => {
      const item = button(null,()=>{ if (entry.key !== selected.key) openSpecies(entry); },'species-relation-link');
      const has = copies.has(entry.key);
      item.dataset.owned = String(has);
      if (entry.key === selected.key) item.setAttribute('aria-current','page');
      item.setAttribute('aria-label',entryName(entry)+(has ? ', collected' : ', missing'));
      item.append(picture(sprites+entry.sprite+'.png',''),node('span',entryName(entry)));
      return item;
    };
    const tree = family => {
      const branch = node('div',null,'evolution-branch');
      branch.append(link(family.entry));
      if (family.children.length) {
        const arrow = node('span','→','evolution-arrow'), children = node('div',null,'evolution-children');
        arrow.setAttribute('aria-hidden','true');
        if (family.children.every(child=>!child.children.length)) children.classList.add('evolution-leaves');
        children.append(...family.children.map(tree));
        branch.append(arrow,children);
      }
      return branch;
    };
    const add = (title,content,cls) => { const part = node('section',null,cls); part.append(node('h3',title),content); box.append(part); };
    const row = entries => { const list = node('div',null,'regional-form-links'); list.append(...entries.map(link)); return list; };
    const family = evolutionFamily(selected.key);
    if (family?.children.length) add('Evolution line',tree(family),'species-evolutions');
    const regional = formEntries.filter(entry=>entry.id === Number(selected.id) && entry.region);
    if (regional.length) add('Regional forms',row([national[Number(selected.id)-1],...regional]),'species-regional-forms');
    for (const group of pokemonGroups(selected.key)) add(group.name,row(group.entries),'species-group');
    return box;
  }
  function speciesDetail(entry,container) {
    const cards = cardsOf(entry), main = cover(entry), all = main ? [main,...cards.filter(card=>card !== main)] : [];
    const layout = node('div',null,'species-detail'), links = relations(entry);
    if (links.childElementCount) layout.append(links);
    const printTile = (card,cls) => {
      const tile = node('article',null,'card '+cls), open = button(null,()=>openCard(all,card),'print-open');
      open.setAttribute('aria-label','View '+[entryName(entry),print(card),displayVariant(card.variant)].filter(Boolean).join(', '));
      open.append(cardPicture(card));
      if (print(card)) tile.append(open,node('small',print(card))); else tile.append(open);
      tile.append(badge(card.variant));
      return tile;
    };
    if (main) layout.append(printTile(main,'featured-print'));
    else {
      const missing = node('section',null,'card species-missing');
      missing.append(picture(sprites+entry.sprite+'.png',''),node('p','Not in the collection yet.','note'));
      layout.append(missing);
    }
    const side = node('div',null,'species-sidebar'), info = node('section',null,'card species-info');
    const top = node('div',null,'species-info-top'), overview = node('div',null,'species-overview'), titles = node('div',null,'species-localized');
    titles.append(node('small','#'+String(entry.id).padStart(4,'0')));
    for (const [i,lang] of ['en','fr','ja'].entries()) {
      const value = i ? names[entry.id-1]?.[i] : entryName(entry);
      if (!value) continue;
      const label = node(i ? 'span' : 'strong',value); label.lang = lang; titles.append(label);
    }
    const count = node('div',null,'species-localized');
    count.append(node('span',cards.length ? plural(cards.length,'card')+' collected' : 'Missing'));
    overview.append(picture(sprites+entry.sprite+'.png',''),titles,count);
    top.append(overview); info.append(top);
    const counts = new Map(); for (const card of cards) counts.set(card.variant,(counts.get(card.variant) || 0)+1);
    if (counts.size) {
      const list = node('ul',null,'variant-counts');
      for (const [variant,n] of counts) { const item = node('li'); item.append(badge(variant),node('small','×'+n)); list.append(item); }
      info.append(list);
    }
    side.append(info);
    if (all.length > 1) {
      const shelf = node('section',null,'species-prints'), grid = node('div',null,'species-print-grid');
      grid.append(...all.slice(1).map(card=>printTile(card,'alternate-print')));
      shelf.append(node('h3','Other prints'),grid); side.append(shelf);
    }
    layout.append(side); container.append(layout);
    for (const current of links.querySelectorAll('[aria-current="page"]')) {
      const strip = current.closest('section').lastElementChild;
      if (strip.scrollWidth > strip.clientWidth) strip.scrollLeft += current.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-current.offsetWidth)/2;
    }
  }
  function renderPane(fallback) {
    const pane = el('speciesPane'), shown = wide.matches && view === 'cards';
    document.body.dataset.split = String(shown);
    pane.hidden = !shown; pane.replaceChildren();
    if (!shown) return;
    paneEntry ||= fallback || national[0];
    if (pane.dataset.key !== paneEntry.key) pane.scrollTop = 0;
    pane.dataset.key = paneEntry.key;
    speciesDetail(paneEntry,pane);
    for (const tile of el('results').querySelectorAll('.species-card[data-key]')) {
      if (tile.dataset.key === paneEntry.key) tile.setAttribute('aria-current','true'); else tile.removeAttribute('aria-current');
    }
  }
  // On a phone a Pokémon replaces the list, and the phone's own Back button returns to the same place.
  function openSpecies(entry) {
    if (wide.matches) {
      paneEntry = entry;
      if (view === 'cards') renderPane(); else { view = 'cards'; reset(); scrollTo(0,0); }
      return;
    }
    if (!opened) { returnTo = {view,scroll:scrollY,count:el('results').querySelectorAll('.species-card').length}; history.pushState({species:entry.key},''); }
    else history.replaceState({species:entry.key},'');
    opened = entry; view = 'cards'; render(); scrollTo(0,0); el('viewHeading').focus({preventScroll:true});
  }
  addEventListener('popstate',()=>{
    if (viewer.open) viewer.close();
    if (!opened) return;
    const last = opened, back = returnTo;
    opened = null; view = back?.view || 'cards'; render();
    while (view === 'cards' && more && el('results').querySelectorAll('.species-card').length < (back?.count || 0)) more();
    scrollTo(0,back?.scroll || 0);
    el('results').querySelector('[data-key="'+CSS.escape(last.key)+'"] button')?.focus({preventScroll:true});
  });

  /* Views */
  function pages(rows,tile,cls = 'grid') {
    const list = node('div',null,cls), next = el('more');
    let shown = 0;
    more = () => {
      if (shown >= rows.length) return;
      list.append(...rows.slice(shown,shown+pageSize).map(tile));
      shown = Math.min(shown+pageSize,rows.length); next.hidden = shown >= rows.length;
      if (shown >= rows.length) more = null;
    };
    el('results').append(list); next.hidden = true; more(); next.onclick = ()=>more?.();
  }
  new IntersectionObserver(items=>{ if (items.some(item=>item.isIntersecting) && !el('more').hidden && scrollY > 0) more?.(); },{rootMargin:'700px'}).observe(el('more'));

  const regionCount = (first,last) => [...owned].filter(id=>id >= first && id <= last).length;
  function regionChips(target,choose,active) {
    const rows = [['','All',1,total],...regions.map(([name,first,last])=>[name,name,first,last])];
    target.replaceChildren(...rows.map(([value,label,first,last])=>{
      const max = last-first+1, count = regionCount(first,last), chip = button(null,()=>choose(value)), bar = node('i');
      chip.dataset.region = value; chip.setAttribute('aria-label',label+', '+count+' of '+max+' collected');
      if (active !== null) chip.setAttribute('aria-pressed',String(active === value));
      bar.style.setProperty('--done',count/max*100+'%');
      chip.append(node('strong',label),node('small',count+'/'+max),bar);
      return chip;
    }));
  }
  function showcase() {
    const box = el('results');
    const intro = node('section',null,'showcase-intro'), numbers = node('div',null,'showcase-numbers');
    const lead = node('p',null,'showcase-lead'), bar = node('progress');
    bar.max = total; bar.value = owned.size; bar.setAttribute('aria-label','Pokémon collected');
    lead.append(node('strong',owned.size.toLocaleString('en')),node('span','of '+total.toLocaleString('en')+' Pokémon collected'));
    const rares = data.cards.filter(card=>['illustration-rare','special'].includes(card.variant));
    const facts = [[data.cards.length+specials.length,'cards'],[data.cards.filter(card=>foil(card.variant)).length+specials.filter(card=>foil(card.variant)).length,'foil cards'],
      [[...rares,...specials.filter(card=>['illustration-rare','special'].includes(card.variant))].length,'illustration rares']];
    for (const [n,label] of facts) { const item = node('p'); item.append(node('strong',n.toLocaleString('en')),node('span',label)); numbers.append(item); }
    const text = node('div'); text.append(lead,bar,numbers);
    // Three favourites, in the owner's own order.
    const fan = node('div',null,'showcase-fan'), stars = specials.filter(card=>card.image).slice(0,3);
    for (const card of stars) { const open = button(null,()=>openCard(specials,card)); open.setAttribute('aria-label','View '+cardName(card)); open.append(cardPicture(card)); fan.append(open); }
    intro.append(text,fan); box.append(intro);
    const shelf = (title,rows,link,go) => {
      if (!rows.length) return;
      const part = node('section',null,'showcase-shelf'), head = node('div',null,'shelf-head'), strip = node('div',null,'shelf-cards');
      head.append(node('h3',title),button(link,go));
      strip.append(...rows.slice(0,24).map(card=>{ const open = button(null,()=>openCard(rows,card)); open.setAttribute('aria-label','View '+cardName(card)); open.append(cardPicture(card),node('span',cardName(card))); return open; }));
      part.append(head,strip); box.append(part);
    };
    shelf('Special Collection',specials,'See all '+specials.length,()=>go('binder'));
    shelf('Illustration rares',rares,'See all '+rares.length,()=>{ go('cards'); el('variantFilter').value = 'illustration-rare'; render(); });
    const map = node('section',null,'showcase-regions'), grid = node('div');
    regionChips(grid,value=>{ go('cards'); region = value; render(); },null);
    map.append(node('h3','Region by region'),grid); box.append(map);
  }

  function render() {
    waiting.clear();
    document.body.dataset.dexView = view;
    const list = view === 'cards' && !opened, strip = el('sharedViews');
    for (const item of strip.querySelectorAll('[data-view]')) {
      item.setAttribute('aria-pressed',String(item.dataset.view === view));
      if (item.dataset.view === view && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = item.offsetLeft-strip.offsetLeft-(strip.clientWidth-item.offsetWidth)/2;
    }
    document.querySelector('.species-back')?.remove();
    el('viewHeading').textContent = opened ? entryName(opened) : {showcase:'Showcase',cards:'Pokédex',binder:'Special Collection',wanted:'Wanted List'}[view];
    el('gallery').dataset.view = opened ? 'species' : view;
    el('filters').hidden = view === 'showcase' || Boolean(opened);
    el('collectionFilter').hidden = !list; el('wantedCategoryField').hidden = view !== 'wanted'; el('variantField').hidden = view === 'wanted';
    el('regionChips').hidden = !list;
    if (list) { const box = el('regionChips'), left = box.scrollLeft; regionChips(box,value=>{ region = region === value ? '' : value; render(); },region); box.scrollLeft = left; }
    const counts = {all:'',collected:owned.size,missing:total-owned.size};
    for (const item of document.querySelectorAll('[data-collection]')) { item.dataset.count = counts[item.dataset.collection]; item.setAttribute('aria-pressed',String(item.dataset.collection === collection)); }
    el('variantFilter').disabled = list && collection === 'missing';
    el('results').replaceChildren(); el('resultCount').textContent = ''; el('more').hidden = true; more = null;
    if (view !== 'cards') renderPane();
    if (opened) {
      const back = button('← Back',()=>history.back(),'species-back');
      el('viewHeading').after(back); renderPane(); speciesDetail(opened,el('results'));
      return;
    }
    if (view === 'showcase') { showcase(); return; }

    const words = normalizeSearch(el('search').value).split(/\s+/).filter(Boolean);
    const matches = values => !words.length || (texts=>words.every(word=>texts.some(text=>text.includes(word))))(values.map(normalizeSearch));
    const speciesValues = entry => ['#'+String(entry.id).padStart(4,'0'),entryName(entry),...(names[entry.id-1] || [])];
    const cardValues = card => [card.name,card.set,card.number,card.cardType,card.variant && displayVariant(card.variant),...(names[Number(card.pokemonId)-1] || [])];
    const variant = el('variantField').hidden ? '' : el('variantFilter').value, category = view === 'wanted' ? el('wantedCategoryFilter').value : '';
    const filters = Boolean(variant || category || list && (region || collection !== 'all'));
    el('toggleCollectionFilters').textContent = variant || category || list && collection !== 'all' ? 'Filters on' : 'Filters';
    el('resetFilters').disabled = !(filters || words.length);
    let rows;
    if (list) {
      rows = catalog.flatMap(entry=>{
        if (!entryInRegion(entry,region)) return [];
        const cards = cardsOf(entry);
        if (collection === 'collected' && !cards.length || collection === 'missing' && cards.length) return [];
        const matching = cards.filter(card=>(!variant || card.variant === variant) && matches([...cardValues(card),...speciesValues(entry)]));
        return matching.length || !variant && matches(speciesValues(entry)) ? [[entry,matching]] : [];
      });
      if (rows.length) pages(rows,([entry,matching])=>speciesTile(entry,matching));
      if (!paneEntry || words.length || filters) { const first = rows.find(([entry])=>cardsOf(entry).length) || rows[0]; if (first && !rows.some(([entry])=>entry.key === paneEntry?.key)) paneEntry = first[0]; }
      renderPane();
    } else {
      rows = (view === 'binder' ? specials : wanted).filter(card=>(!variant || card.variant === variant) && (!category || card.category === category) && matches(cardValues(card)));
      if (rows.length) pages(rows,card=>cardTile(card,rows,{wish:view === 'wanted'}),'grid special-grid');
    }
    if (filters || words.length) el('resultCount').textContent = plural(rows.length,'result');
    else if (!list) el('resultCount').textContent = plural(rows.length,'card');
    if (!rows.length) el('results').append(node('p',view === 'wanted' && !filters && !words.length ? 'Nothing on the list right now.' : 'No cards match this search.','note'));
  }
  function reset() {
    for (const id of ['search','variantFilter','wantedCategoryFilter']) el(id).value = '';
    region = ''; collection = 'all'; render();
  }
  function go(next) {
    if (opened) { opened = null; history.replaceState(null,''); }
    view = next; reset(); scrollTo(0,0);
  }

  for (const finish of variants) el('variantFilter').add(new Option(variantOptionLabel(finish),finish));
  for (const item of document.querySelectorAll('[data-view]')) {
    if (item.dataset.view === 'wanted') item.hidden = !Array.isArray(data.wanted);
    item.addEventListener('click',()=>go(item.dataset.view));
  }
  for (const item of document.querySelectorAll('[data-collection]')) item.addEventListener('click',()=>{
    collection = item.dataset.collection; if (collection === 'missing') el('variantFilter').value = ''; render();
  });
  el('resetFilters').addEventListener('click',reset);
  el('toggleCollectionFilters').addEventListener('click',event=>event.currentTarget.setAttribute('aria-expanded',String(event.currentTarget.getAttribute('aria-expanded') !== 'true')));
  for (const id of ['search','variantFilter','wantedCategoryFilter']) el(id).addEventListener('input',render);
  el('search').addEventListener('keydown',event=>{ if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur(); });
  wide.addEventListener('change',()=>{ if (wide.matches && opened) { paneEntry = opened; opened = null; history.replaceState(null,''); } render(); });

  status.remove(); el('sharedViews').hidden = false; el('gallery').hidden = false; render();

  if ([...data.cards,...data.binder].some(card=>card.image === 'photo')) {
    try { for (const [id,image] of Object.entries(await load(true))) photoOf.set(id,image); }
    catch { /* Each waiting photo says so below. */ }
    for (const [hold,{id,fallback}] of waiting) hold.replaceWith(picture(photoOf.has(id) ? 'photo' : '',photoOf.has(id) ? fallback : 'Photo unavailable',id));
    waiting.clear();
    for (const card of [...data.cards,...data.binder]) if (card.image === 'photo' && !photoOf.has(card.id)) card.image = '';
  }
}
