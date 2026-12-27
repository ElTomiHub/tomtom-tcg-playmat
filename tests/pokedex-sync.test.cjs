const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createPokedexStore,deletePokedexCard,parsePokedexBackup} = require('../assets/pokedex-sync.js');

const empty = () => ({cards:[],binder:[],preferences:[]});
const withCard = (id, note = '') => ({...empty(),cards:[{id,note}]});
const session = {userId:'owner'};

function device(saved) {
  let value = saved ? JSON.stringify(saved) : null;
  return createPokedexStore({getItem:()=>value,setItem:(_,next)=>{value=next;}},'collection');
}

function server() {
  let revision = 0;
  let collection = null;
  return {
    getSession:()=>session,
    readRevisions:async()=>({collection:revision}),
    readCollection:async()=>({revision,collection}),
    async writeCollection(expected,next) {
      if (revision !== expected) return null;
      collection = structuredClone(next);
      return ++revision;
    }
  };
}

test('backup recovers card photos, variants, tags, featured prints, and binder order offline',()=>{
  const collection = {
    cards:[{id:'a',pokemonId:25,variant:'holo',image:'data:image/jpeg;base64,AA=='}],
    binder:[{id:'b',tags:['Favorites']},{id:'c'}],
    preferences:[{id:'featured:25',cardId:'a'},{id:'binder:special-order',order:['c','b']}]
  };
  const backup = parsePokedexBackup(device(collection).exportBackup());
  const fresh = device();
  assert.deepEqual(fresh.restoreBackup(backup),collection);
  assert.deepEqual(fresh.restoreBackup(backup),collection);
  assert.deepEqual(fresh.read().recovering,{cards:['a'],binder:['b','c'],preferences:['featured:25','binder:special-order']});
  assert.throws(()=>parsePokedexBackup(JSON.stringify(collection)),/Invalid Pokédex backup/);
  assert.throws(()=>parsePokedexBackup(device(withCard('a')).exportBackup().replace('"id":"a"','"id":"a","variant":1')),/Invalid card/);
});

test('recovery from a fresh device preserves newer cloud edits and recovers cloud-only deletions',async()=>{
  const cloud = server();
  const initial = {...withCard('deleted','original'),binder:[{id:'favorite',note:'old'}]};
  const source = device(initial);
  const backup = parsePokedexBackup(source.exportBackup());
  await source.sync(cloud,session);
  source.save(initial,{...deletePokedexCard(initial,'cards','deleted'),binder:[{id:'favorite',note:'new'}]});
  await source.sync(cloud,session);
  const fresh = device();
  fresh.restoreBackup(backup);
  await fresh.sync(cloud,session);
  assert.deepEqual(fresh.read().collection.cards,[{id:'recovered:1:deleted',note:'original'}]);
  assert.deepEqual(fresh.read().collection.binder,[{id:'favorite',note:'new'}]);
  assert.deepEqual(fresh.read().recovering,empty());
});

test('recovery keeps newer cards and restores a deleted card without reviving its old ID on sync',async()=>{
  const cloud = server();
  const initial = {...withCard('a','original'),preferences:[{id:'featured:25',cardId:'a'}]};
  const local = device(initial);
  await local.sync(cloud,session);
  const backup = parsePokedexBackup(local.exportBackup());
  local.save(initial,deletePokedexCard(initial,'cards','a'));
  const before = local.read().collection;
  local.save(before,{...before,cards:[{id:'newer'}]});
  local.restoreBackup(backup);
  local.restoreBackup(backup);
  await local.sync(cloud,session);
  const second = device();
  await second.sync(cloud,session);
  assert.deepEqual(second.read().collection.cards,[{id:'newer'},{id:'recovered:1:a',note:'original'}]);
  assert.deepEqual(second.read().collection.preferences.find(row=>row.id==='featured:25'),{id:'featured:25',cardId:'recovered:1:a'});
});

test('valid backup can recover from unreadable local data and a failed write leaves saved data intact',()=>{
  let raw = '{truncated';
  let fail = true;
  const local = createPokedexStore({getItem:()=>raw,setItem:(_,next)=>{
    if (fail) throw new Error('Storage full');
    raw = next;
  }},'collection');
  const backup = parsePokedexBackup(device(withCard('a')).exportBackup());
  assert.throws(()=>local.restoreBackup(backup),/Storage full/);
  assert.equal(raw,'{truncated');
  fail = false;
  assert.deepEqual(local.restoreBackup(backup),backup);
});

test('first sync uploads the existing import and brings it to an empty device',async()=>{
  const cloud = server();
  const first = device({...withCard('cards:imported','from Lovable'),
    binder:[{id:'binder:first'}],preferences:[{id:'preferences:first'}]});
  const second = device();
  assert.equal(await first.sync(cloud,session),true);
  assert.equal(await second.sync(cloud,session),true);
  assert.deepEqual(second.read().collection,first.read().collection);
  assert.equal((await cloud.readCollection()).revision,1);
});

test('concurrent additions merge without duplicating imported IDs and preserve edits',async()=>{
  const cloud = server();
  const first = device(withCard('cards:imported'));
  const second = device(withCard('cards:imported'));
  await first.sync(cloud,session);
  await second.sync(cloud,session);
  let before = first.read().collection;
  first.save(before,{...before,cards:[{...before.cards[0],note:'Updated offline'},{id:'manual:phone'}]});
  before = second.read().collection;
  second.save(before,{...before,cards:[...before.cards,{id:'manual:pc'}]});
  const results = await Promise.all([first.sync(cloud,session),second.sync(cloud,session)]);
  assert.deepEqual(results,[true,false]);
  assert.equal(await second.sync(cloud,session),true);
  assert.equal(await first.sync(cloud,session),true);
  assert.deepEqual(first.read().collection,second.read().collection);
  assert.deepEqual(first.read().collection.cards,[
    {id:'cards:imported',note:'Updated offline'},{id:'manual:phone'},{id:'manual:pc'}
  ]);
  assert.deepEqual(second.read().pending,empty());
});

test('a save during an upload stays queued and an interrupted request loses no local cards',async()=>{
  const cloud = server();
  const local = device();
  local.save(empty(),withCard('manual:first'));
  await assert.rejects(local.sync({...cloud,readCollection:async()=>{throw new Error('Offline');}},session),/Offline/);
  const writeCollection = async (revision,data) => {
    const before = local.read().collection;
    local.save(before,{...before,cards:[...before.cards,{id:'manual:new'}]});
    return cloud.writeCollection(revision,data);
  };
  assert.equal(await local.sync({...cloud,writeCollection},session),false);
  assert.deepEqual(local.read().pending.cards,['manual:first','manual:new']);
  assert.equal(await local.sync(cloud,session),true);
  assert.deepEqual((await cloud.readCollection()).collection.cards.map(row=>row.id),['manual:first','manual:new']);
});

test('deleting a copy syncs the deletion across stale edits and repeated imports',async()=>{
  const cloud = server();
  const first = device({...withCard('cards:one'),binder:[{id:'binder:one'}]});
  const second = device();
  await first.sync(cloud,session);
  await second.sync(cloud,session);

  const old = second.read().collection;
  const before = first.read().collection;
  first.save(before,deletePokedexCard(before,'cards','cards:one'));
  await first.sync(cloud,session);
  second.save(old,{...old,cards:[{id:'cards:one',note:'offline edit'},{id:'cards:two'}]});
  await second.sync(cloud,session);
  await first.sync(cloud,session);
  assert.deepEqual(first.read().collection.cards,[{id:'cards:two'}]);
  assert.deepEqual(first.read().collection.binder,[{id:'binder:one'}]);

  const after = second.read().collection;
  second.save(after,{...after,cards:[...after.cards,{id:'cards:one'}]});
  assert.deepEqual(second.read().collection.cards,[{id:'cards:two'}]);
  const withBinder = second.read().collection;
  second.save(withBinder,deletePokedexCard(withBinder,'binder','binder:one'));
  await second.sync(cloud,session);
  await first.sync(cloud,session);
  assert.deepEqual(first.read().collection.binder,[]);
});

test('a stale tab cannot discard an independent addition made by another tab',()=>{
  const local = device(withCard('cards:imported'));
  const first = local.read().collection;
  const second = local.read().collection;
  local.save(first,{...first,cards:[...first.cards,{id:'manual:first-tab'}]});
  local.save(second,{...second,cards:[...second.cards,{id:'manual:second-tab'}]});
  assert.deepEqual(local.read().collection.cards.map(row=>row.id),['cards:imported','manual:first-tab','manual:second-tab']);
});

test('wanted card type, finish, quantity and category sync separately from owned copies and survive backup',async()=>{
  const cloud=server(), desktop=device(), phone=device();
  const deck={id:'wanted:deck',name:'Rare Candy',cardType:'Item',variant:'any-variant',quantity:4,category:'Deck'};
  const special={...deck,id:'wanted:special',quantity:1,category:'Special Collection'};
  desktop.save(empty(),{...empty(),preferences:[deck,special]});
  await desktop.sync(cloud,session);
  await phone.sync(cloud,session);
  const collection=phone.read().collection;
  assert.deepEqual(collection,{cards:[],binder:[],preferences:[deck,special]});
  const backup=parsePokedexBackup(phone.exportBackup());
  assert.deepEqual(device().restoreBackup(backup),collection);
  phone.save(collection,{...collection,preferences:[{...deck,quantity:2},{id:special.id,removed:true}]});
  await phone.sync(cloud,session);
  await desktop.sync(cloud,session);
  assert.deepEqual(desktop.read().collection.preferences.filter(row=>!row.removed),[{...deck,quantity:2}]);
});

test('category order syncs independently of card order and survives a backup round trip',async()=>{
  const desktop=device(),phone=device(),cloud=server();
  const binder=[{id:'a',tags:['Stadiums','Favorites']},{id:'b'}];
  const cardOrder={id:'binder:special-order',order:['b','a']};
  const tagOrder={id:'binder:special-tag-order',order:['tag:stadiums','untagged','tag:favorites']};
  desktop.save(empty(),{...empty(),binder,preferences:[cardOrder]});
  await desktop.sync(cloud,session);
  await phone.sync(cloud,session);
  const previous=phone.read().collection;
  phone.save(previous,{...previous,preferences:[...previous.preferences,tagOrder]});
  await phone.sync(cloud,session);
  await desktop.sync(cloud,session);
  const saved=desktop.read().collection;
  assert.deepEqual(saved,{...empty(),binder,preferences:[cardOrder,tagOrder]});
  assert.deepEqual(device().restoreBackup(parsePokedexBackup(desktop.exportBackup())),saved);
  desktop.save(saved,{...saved,preferences:[cardOrder,{...tagOrder,order:[]}]});
  await desktop.sync(cloud,session);
  await phone.sync(cloud,session);
  assert.deepEqual(phone.read().collection.preferences,[cardOrder,{...tagOrder,order:[]}]);
});

test('an unchanged collection is not downloaded again, and any change still is',async()=>{
  const cloud = server();
  let downloads = 0;
  const counted = {...cloud,readCollection:async()=>{downloads++;return cloud.readCollection();}};
  const first = device(withCard('cards:one'));
  const second = device();
  await first.sync(counted,session);
  await second.sync(counted,session);
  downloads = 0;
  for (let pass = 0; pass < 3; pass++) assert.equal(await second.sync(counted,session),true);
  assert.equal(downloads,0);

  const before = first.read().collection;
  first.save(before,{...before,cards:[...before.cards,{id:'cards:two'}]});
  assert.equal(await first.sync(counted,session),true);
  assert.equal(downloads,1);
  assert.equal(await second.sync(counted,session),true);
  assert.equal(downloads,2);
  assert.deepEqual(second.read().collection,first.read().collection);

  await second.sync({...counted,getSession:()=>({userId:'other'})},{userId:'other'});
  assert.equal(downloads,3);
});

test('pictures from the earlier app open from their new address, also in old backups',()=>{
  const old = 'https://spoqfrrwuufktaeqmibw.supabase.co/storage/v1/object/public/card-images/owner/a.jpg';
  const current = 'https://wkoahwwmtpdzjiwsrpwm.supabase.co/storage/v1/object/public/card-images/owner/a.jpg';
  const saved = {...empty(),cards:[{id:'a',image:old},{id:'b',image:'https://example.com/b.jpg'}],binder:[{id:'c',image:old}]};
  const fresh = device();
  fresh.restoreBackup(parsePokedexBackup(JSON.stringify({format:'tomtom-pokedex-backup',version:1,collection:saved})));
  const {collection} = fresh.read();
  assert.deepEqual(collection.cards.map(card=>card.image),[current,'https://example.com/b.jpg']);
  assert.equal(collection.binder[0].image,current);
});
