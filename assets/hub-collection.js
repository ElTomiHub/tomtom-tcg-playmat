(() => {
  'use strict';
  const storageKey = 'tomtom.pokedex.collection.v1';
  const menu = document.getElementById('mainMenu');
  const status = document.getElementById('menuCollectionStatus');
  const progress = document.getElementById('menuCollectionProgress');
  const store = createPokedexBrowserStore({database:globalThis.indexedDB,legacy:localStorage,key:storageKey});
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(storageKey) : null;
  const client = createLibrarySyncClient({...playmatSyncConfig,storage:localStorage,
    fetcher:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(12000)})});
  let running = false;

  function display(collection) {
    const species = new Set(collection.cards.map(card=>typeof card.pokemonId === 'string' &&
      /^\d+$/.test(card.pokemonId.trim()) ? Number(card.pokemonId) : card.pokemonId)
      .filter(id=>Number.isInteger(id) && id>=1 && id<=1025));
    const count = species.size;
    const percent = (count/1025*100).toFixed(1);
    status.textContent = count.toLocaleString() + ' / 1,025 species collected · ' + percent + '%';
    progress.value = count;
    progress.hidden = false;
  }

  async function refresh(syncOnline = true) {
    if (running || document.hidden || menu.classList.contains('app-hidden')) return;
    running = true;
    try {
      display((await store.read()).collection);
      const session = client.getSession();
      if (syncOnline && session) {
        try {
          if (await store.sync(client,session)) display((await store.read()).collection);
        } catch { /* Keep the saved collection progress visible while offline. */ }
      }
    } catch {
      status.textContent = 'Open Pokédex to check your saved collection.';
      progress.hidden = true;
    } finally { running = false; }
  }

  /* The Pokédex Wanted List, for the deck builder. The entries are the same ones the Pokédex makes for a deck. */
  const setKey = value => String(value || '').trim().toLowerCase();
  const numberKey = value => String(value || '').split('/')[0].trim().toLowerCase().replace(/^0+(?=.)/,'');
  let wishes = [], sending;
  const wanted = window.hubWanted = Object.assign(new EventTarget(),{
    find:card => wishes.find(wish => card.setCode && card.cardNumber && wish.set && wish.number
      ? setKey(wish.set)===setKey(card.setCode) && numberKey(wish.number)===numberKey(card.cardNumber)
      : wish.category==='Deck' && !wish.set && !wish.number && !(card.setCode && card.cardNumber) && setKey(wish.name)===setKey(card.name)),
    async load() {
      const saved = (await store.read()).collection.preferences.filter(row=>row.id.startsWith('wanted:') && !row.removed);
      if (JSON.stringify(saved)===JSON.stringify(wishes)) return;
      wishes = saved; wanted.dispatchEvent(new Event('change'));
    },
    // Saves one card with its number of copies; 0 takes it off the list.
    async set(card,quantity) {
      await wanted.load();
      const {collection} = await store.read(), current = wanted.find(card);
      if (!current && !quantity) return;
      const entry = !quantity ? {id:current.id,removed:true} : current ? {...current,quantity} :
        {id:'wanted:'+crypto.randomUUID(),pokemonId:null,pokemonKey:'',name:card.name,set:card.setCode || '',number:card.cardNumber || '',
          variant:'any-variant',image:card.image,cardType:card.cardType,category:'Deck',quantity,createdAt:new Date().toISOString()};
      await store.save(collection,{...collection,preferences:current ? collection.preferences.map(row=>row.id===current.id ? entry : row) : [...collection.preferences,entry]});
      channel?.postMessage('changed');
      await wanted.load();
      clearTimeout(sending); sending = setTimeout(()=>void send(),1200);
    }
  });
  async function send() {
    const session = client.getSession();
    if (!session) return;
    if (running) { sending = setTimeout(()=>void send(),1500); return; }
    running = true;
    try { await store.sync(client,session); await wanted.load(); }
    catch { /* Kept on this device: the main menu and the Pokédex send it later. */ }
    finally { running = false; }
  }
  channel?.addEventListener('message',()=>{ void refresh(false); void wanted.load().catch(()=>{}); });
  void wanted.load().catch(()=>{});
  window.addEventListener('focus',()=>void refresh());
  window.addEventListener('online',()=>void refresh());
  document.addEventListener('visibilitychange',()=>void refresh());
  window.addEventListener('storage',event=>{if(event.key===client.sessionKey) void refresh();});
  new MutationObserver(()=>void refresh()).observe(menu,{attributes:true,attributeFilter:['class']});
  setInterval(()=>void refresh(),30000);
  void refresh();
})();
