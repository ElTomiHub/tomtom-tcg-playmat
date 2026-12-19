async function mountSharedCollection({catalog,catalogEntry,entryName,featuredCard,preferredPrintId,safeImage,normalizeSearch,regions,regionIcons,entryInRegion,variants,variantOptionLabel,normalizeVariant,normalizeSpecialTags,specialTagKey}) {
  const get = id => document.getElementById(id);
  const key = new URLSearchParams(location.hash.slice(1)).get('key') || '';
  const status = get('shareStatus');
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key)) {
    status.textContent = 'This collection link is incomplete.';
    return;
  }
  let data;
  try {
    const response = await fetch(playmatSyncConfig.projectUrl+'/rest/v1/rpc/playmat_collection_view',{
      method:'POST',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000),
      headers:{apikey:playmatSyncConfig.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({link_key:key})
    });
    if (!response.ok) throw Error();
    data = await response.json();
    if (!data) { status.textContent='This collection link is unavailable.'; return; }
  } catch { status.textContent='Could not load the shared collection. Refresh to try again.'; return; }

  const groups = new Map();
  for (const card of data.cards) {
    const key = catalogEntry(card).key;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(card);
  }
  const prefs = new Map(data.preferences.map(p=>[p.id,p]));
  const preferredPrints = new Map(data.preferences.map(p=>[p.id,p.cardId]));
  const order = new Map((prefs.get('binder:special-order')?.order || []).map((id,i)=>[id,i]));
  const specials = data.binder.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
  const region=get('galleryRegion'), variant=get('galleryVariant'), tag=get('galleryTag'), search=get('gallerySearch');
  for (const [name] of regions) region.add(new Option(regionIcons[name]+' '+name,name));
  for (const finish of variants) variant.add(new Option(variantOptionLabel(finish),finish));
  const tagCounts=new Map(), tagsById=new Map();
  for (const card of specials) {
    const tags=normalizeSpecialTags(card.tags);
    tagsById.set(card.id,tags.map(specialTagKey));
    for (const label of tags) {
      const key=specialTagKey(label), group=tagCounts.get(key) || {label,count:0};
      group.count++; tagCounts.set(key,group);
    }
  }
  tag.add(new Option('All tags ('+specials.length+')',''));
  for (const [key,group] of [...tagCounts].sort((a,b)=>a[1].label.localeCompare(b[1].label)))
    tag.add(new Option(group.label+' ('+group.count+')',key));
  const category=get('galleryCategory'), hasWanted=Array.isArray(data.wanted);
  const tabs=['dexTab','specialTab'];
  if (hasWanted) {
    get('wantedTab').hidden=false;
    tabs.push('wantedTab');
  }
  let view='dexTab', ownership='all';
  function wantedLabel(card) {
    const copies=Number(card.quantity) || 1;
    return [card.cardType,card.category,copies+(copies===1?' copy wanted':' copies wanted')].filter(Boolean).join(' · ');
  }
  function printLabel(card) {
    return [card.set,card.number,card.variant && variantOptionLabel(card.variant)].filter(Boolean).join(' · ');
  }
  function element(tag,text,cls) {
    const el=document.createElement(tag);
    if (text) el.textContent=text;
    if (cls) el.className=cls;
    return el;
  }
  function artwork(url,label) {
    const src=safeImage(url);
    const fallback=element('span','Artwork unavailable','fallback');
    if (!src) return fallback;
    const img=element('img'); img.loading='lazy'; img.alt=label; img.src=src;
    img.onerror=()=>img.replaceWith(fallback);
    return img;
  }
  function details(name,cards) {
    const dialog=get('sharedPrints'), list=dialog.querySelector('.grid');
    dialog.querySelector('h2').textContent=name;
    list.replaceChildren();
    if (!cards.length) list.append(element('p','Missing from this collection.'));
    for (const c of cards) {
      const row=element('article',null,'card');
      row.append(artwork(c.image,c.name || name),element('strong',c.name || name),
        element('small',printLabel(c)));
      if (view==='wantedTab') row.append(element('small',wantedLabel(c)));
      list.append(row);
    }
    dialog.showModal();
  }
  function render() {
    const dex=view==='dexTab', wanted=view==='wantedTab';
    const query=normalizeSearch(search.value);
    const contains=(...values)=>values.some(value=>normalizeSearch(value).includes(query));
    const matchPrint=c=>contains(c.name,c.set,c.number);
    const speciesMatches=r=>contains(entryName(r),String(r.id),'#'+String(r.id).padStart(4,'0'),...(POKEDEX_SPECIES_NAMES[r.id-1] || []));
    const covers=new Map();
    const byName=c=>matchPrint(c) || contains(...(POKEDEX_SPECIES_NAMES[Number(c.pokemonId)-1] || []));
    const matches=wanted ? data.wanted.filter(c=>(!category.value || c.category===category.value) &&
      (byName(c) || contains(c.cardType,c.category,printLabel(c)))) :
      !dex ? specials.filter(c=>(!tag.value || tagsById.get(c.id).includes(tag.value)) && byName(c)) :
      catalog.filter(r=>{
      if (!entryInRegion(r,region.value)) return false;
      const cards=groups.get(r.key) || [];
      if (ownership==='missing' && cards.length || ownership==='collected' && !cards.length) return false;
      const byName=speciesMatches(r);
      const matching=cards.filter(c=>(!variant.value || normalizeVariant(c.variant)===variant.value) && (byName || matchPrint(c)));
      if (matching.length) covers.set(r.key,featuredCard(matching,preferredPrintId(preferredPrints,r.key,cards)));
      return matching.length || (!variant.value && byName);
    });
    const filtered=Boolean(query || (wanted ? category.value : dex ? region.value || variant.value || ownership!=='all' : tag.value));
    get('galleryReset').disabled=!filtered;
    get('galleryCount').textContent=filtered ? matches.length+(matches.length===1?' result':' results') : '';
    get('galleryRegionField').hidden=get('galleryVariantField').hidden=get('collectionFilter').hidden=!dex;
    get('galleryTagField').hidden=view!=='specialTab' || !tagCounts.size;
    get('galleryCategoryField').hidden=!wanted;
    variant.disabled=ownership==='missing';
    for (const btn of document.querySelectorAll('[data-status]')) btn.setAttribute('aria-pressed',String(btn.dataset.status===ownership));
    const results=get('galleryResults'); results.replaceChildren();
    // Keep the existing tiles mounted so loading more does not move a phone's viewport.
    let shown=0;
    function appendPage() {
      const page=matches.slice(shown,shown+48);
      for (const r of page) {
        const cards=dex ? groups.get(r.key) || [] : [r];
        const cover=dex ? covers.get(r.key) : r;
        const name=dex ? entryName(r) : r.name;
        const tile=element('article',null,'card species-card'); tile.dataset.owned=String(!!cards.length);
        const open=element('button',null,'species-open'); open.setAttribute('aria-label','View '+name);
        open.append(artwork(cover?.image || (dex && 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+r.sprite+'.png'),name));
        open.onclick=()=>details(name,cards);
        tile.append(open,element('h3',name),element('small',dex ? '#'+String(r.id).padStart(4,'0') : printLabel(r)));
        if (wanted) tile.append(element('small',wantedLabel(r)));
        results.append(tile);
      }
      shown+=page.length;
      get('galleryMore').hidden=shown>=matches.length;
    }
    if (!matches.length) results.append(element('p',wanted && !filtered ? 'No wanted cards yet.' : 'No cards found.'));
    get('galleryMore').onclick=appendPage;
    appendPage();
    for (const id of tabs) get(id).setAttribute('aria-pressed',String(id===view));
  }
  function reset() {
    search.value=region.value=variant.value=tag.value=category.value='';
    ownership='all';
    render();
  }
  for (const id of tabs) get(id).onclick=()=>{view=id;reset();};
  for (const btn of document.querySelectorAll('[data-status]')) btn.onclick=()=>{
    ownership=btn.dataset.status; if (ownership==='missing') variant.value=''; render();
  };
  for (const field of [region,variant,tag,category]) field.onchange=render;
  get('galleryReset').onclick=reset;
  search.oninput=render;
  const count=(cards,label)=>cards.length+' '+label+(cards.length===1?' card':' cards');
  status.textContent='Read-only · '+count(data.cards,'Pokédex')+' · '+count(specials,'Special Collection')+
    (hasWanted ? ' · '+data.wanted.length+' Wanted List '+(data.wanted.length===1?'entry':'entries') : '');
  get('gallery').hidden=false; render();
}
