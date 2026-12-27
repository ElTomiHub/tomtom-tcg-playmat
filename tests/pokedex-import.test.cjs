const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inRegion,normalizeSavedVariants,binderNumber,catalogEntry,entryInRegion,tomaPokemonNames,normalizeSearch,featuredCard,chooseFeaturedCard,collectedSpecies,hasOwnedPrint,preferredPrintId}=require('../assets/pokedex.js');
const {evolutionFamily}=require('../assets/pokedex.js');
require('../assets/pokedex-species-names.js');
require('../assets/pokedex-evolutions.js');

test('evolution families include all stages and retain branching evolutions',()=>{
  const family=evolutionFamily('2');
  assert.equal(family.entry.key,'1');
  assert.equal(family.children[0].entry.key,'2');
  assert.equal(family.children[0].children[0].entry.key,'3');
  assert.equal(evolutionFamily('133').children.length,8);
  assert.equal(evolutionFamily('201').children.length,0);
});

test('regional evolution families follow their own parent forms',()=>{
  const meowth=evolutionFamily('52-galarian');
  assert.equal(meowth.entry.key,'52-galarian');
  assert.deepEqual(meowth.children.map(child=>child.entry.key),['863']);
  assert.deepEqual(evolutionFamily('52').children.map(child=>child.entry.key),['53']);
  const sneasel=evolutionFamily('903');
  assert.equal(sneasel.entry.key,'215-hisuian');
  assert.equal(sneasel.children[0].entry.key,'903');
  const raichu=evolutionFamily('26-alolan');
  assert.equal(raichu.entry.key,'172');
  assert.ok(raichu.children[0].children.some(child=>child.entry.key==='26-alolan'));
});

test('all bundled evolution relationships resolve to catalog entries without cycles',()=>{
  for(const key of new Set(globalThis.POKEDEX_EVOLUTION_LINKS.flat())) {
    const family=evolutionFamily(key);
    assert.ok(family,key);
    const visited=new Set();
    function visit(branch) {
      assert.ok(branch.entry,key);
      assert.equal(visited.has(branch.entry.key),false);
      visited.add(branch.entry.key);
      branch.children.forEach(visit);
    }
    visit(family);
    assert.ok(visited.has(key));
  }
});

test('species progress counts a Pokédex number once and ignores invalid saved numbers',()=>{
  const cards=[25,'025',25.5,'25.1','01025',1026,null,164].map(pokemonId=>({pokemonId}));
  assert.deepEqual([...collectedSpecies(cards)],[25,1025,164]);
});

test('Pokédex search has English, French and Japanese names for all 1025 species',()=>{
  const names=globalThis.POKEDEX_SPECIES_NAMES;
  assert.equal(names.length,1025);
  assert.ok(names.every(row=>row.length===3 && row.every(Boolean)));
  assert.deepEqual(names[0],['Bulbasaur','Bulbizarre','フシギダネ']);
  assert.equal(normalizeSearch(' FLABÉBÉ '),'flabebe');
  assert.equal(normalizeSearch('ふしぎだね'),'フシギダネ');
  assert.equal(normalizeSearch('ﾌｼｷﾞﾀﾞﾈ'),'フシギダネ');
});

test('featured choices replace the prior selection for one form and retain imported preferences',()=>{
  const cards=[{id:'imported',featured:'t',image:'imported.png'},{id:'new',image:'new.png'},{id:'no-image'}];
  const saved=[{id:'preferences:latest',pokemonKey:'59',normalOnly:true}];
  const base=chooseFeaturedCard(saved,'59','new');
  const withForm=chooseFeaturedCard(base,'59-hisuian','imported');
  const updated=chooseFeaturedCard(withForm,'59','no-image');
  assert.deepEqual(updated,[saved[0],{id:'featured:59',cardId:'no-image'},{id:'featured:59-hisuian',cardId:'imported'}]);
  assert.equal(featuredCard(cards,updated[1].cardId).id,'no-image');
  assert.equal(featuredCard(cards,'other-form').id,'imported');
  assert.equal(featuredCard(cards.slice(1)).id,'new');
  assert.equal(chooseFeaturedCard(updated,'59','no-image'),updated);
});

test('legacy silver variants become normal without collapsing physical copies',()=>{
  const saved={cards:[{id:'1',variant:'normal-silver'},{id:'2',variant:'normal'}],
    binder:[{id:'3',variant:'Normal Silver'}],preferences:[]};
  const migrated=normalizeSavedVariants(saved);
  assert.deepEqual(migrated.cards.map(({id,variant})=>[id,variant]),[['1','normal'],['2','normal']]);
  assert.equal(migrated.binder[0].variant,'normal');
  assert.equal(saved.cards[0].variant,'normal-silver');
  assert.equal(normalizeSavedVariants(migrated),migrated);
});

test('region filter uses National Pokédex boundaries',()=>{
  assert.equal(inRegion(151,'Kanto'),true);
  assert.equal(inRegion(152,'Kanto'),false);
  assert.equal(inRegion(898,'Galar'),true);
  assert.equal(inRegion(899,'Hisui'),true);
  assert.equal(inRegion(906,'Hisui'),false);
  assert.equal(inRegion(1025,'Paldea'),true);
});

test('regional forms own separate prints and keep the original species binder',()=>{
  const standard=catalogEntry({pokemonId:59,pokemonKey:'59'});
  const hisuian=catalogEntry({pokemonId:59,pokemonKey:'59-hisuian'});
  assert.notEqual(standard.key,hisuian.key);
  assert.equal(hasOwnedPrint([{pokemonId:59}],standard.key),true);
  assert.equal(hasOwnedPrint([{pokemonId:59}],hisuian.key),false);
  assert.equal(hasOwnedPrint([{pokemonId:59,pokemonKey:hisuian.key}],hisuian.key),true);
  assert.equal(hisuian.sprite,10230);
  assert.equal(binderNumber(hisuian.id),1);
  assert.equal(entryInRegion(hisuian,'Hisui'),true);
  assert.equal(entryInRegion(hisuian,'Kanto'),false);
  assert.equal(entryInRegion(standard,'Kanto'),true);
  assert.deepEqual([386,387,721,722].map(binderNumber),[1,2,2,3]);
});

test('the Toma marker uses local deck overrides and excludes deleted and non-Toma decks',()=>{
  const deck=(id,category,name)=>({id,category,decklist:'Pokémon: 1\n1 '+name+' S9A 020\nTrainer: 1\n1 Arven SVI 166'});
  const bundled=[deck('one','Toma','Squirtle'),deck('two','Master','Charizard'),deck('three','Toma','Pikachu')];
  const saved=[deck('one','Toma','Hisuian Arcanine V')];
  assert.deepEqual([...tomaPokemonNames(bundled,saved,new Set(['three']),[])],['hisuian arcanine']);
});

test('regional print names do not duplicate native Hisui evolutions',()=>{
  for (const id of [899,900,901,902,903,904,905]) {
    const legacy = {id:'saved-'+id,pokemonId:id,pokemonKey:id+'-hisuian'};
    assert.deepEqual(catalogEntry(legacy),catalogEntry({pokemonId:id}));
    assert.equal(hasOwnedPrint([legacy],String(id)),true);
    const preference = new Map([['featured:'+legacy.pokemonKey,legacy.id]]);
    assert.equal(preferredPrintId(preference,String(id),[legacy]),legacy.id);
    assert.equal(preferredPrintId(preference,String(id),[{...legacy,pokemonKey:String(id)}]),legacy.id);
  }
  assert.equal(catalogEntry({pokemonId:215,pokemonKey:'0215-Hisuian'}).key,'215-hisuian');
  assert.equal(catalogEntry({pokemonId:128,pokemonKey:'128-paldean-blaze'}).key,'128-paldean-blaze');
  assert.equal(catalogEntry({pokemonId:128,pokemonKey:'128-paldean'}).key,'128-paldean');
});

const {specialCategories}=require('../assets/pokedex.js');

test('grouping preserves card order, physical copies and distinct tags on each card',()=>{
  const first={id:'a',tags:[' Favorites ','Trainers','FAVORITES']};
  const second={id:'b',tags:'["trainers","Items"]'};
  const third={id:'c',tags:'Items|Favorites'};
  const missing={id:'d',tags:' , ; '};
  const cards=[second,first,missing,third];
  const groups=specialCategories(cards);
  assert.deepEqual(groups.map(g=>g.label),['Favorites','Items','trainers','Untagged']);
  assert.deepEqual(groups.map(g=>g.cards.map(c=>c.id)),[['a','c'],['b','c'],['b','a'],['d']]);
  assert.equal(groups[0].cards[0],groups[2].cards[1]);
  assert.equal(new Set(groups.flatMap(g=>g.cards)).size,4);
  assert.deepEqual(first.tags,[' Favorites ','Trainers','FAVORITES']);
});

test('category order ignores removed tags and appends new categories without moving cards',()=>{
  const cards=[{id:'a',tags:'Favorites,Trainers'},{id:'b',tags:'Items'},{id:'c'}];
  const groups=specialCategories(cards,['untagged','tag:removed','tag:trainers']);
  assert.deepEqual(groups.map(g=>g.label),['Untagged','Trainers','Favorites','Items']);
  assert.deepEqual(cards.map(c=>c.id),['a','b','c']);
  assert.deepEqual(specialCategories([],['tag:trainers']),[]);
});

test('a literal Untagged tag stays separate from cards with no tags',()=>{
  const groups=specialCategories([{id:'1'},{id:'2',tags:'Untagged'}]);
  assert.deepEqual(groups.map(g=>g.key),['tag:untagged','untagged']);
  assert.notEqual(groups[0].label,groups[1].label);
});

test('linked groups join Pokémon that do not evolve into each other',()=>{
  require('../assets/pokedex-groups.js');
  const {pokemonGroups}=require('../assets/pokedex.js');
  const ids=key=>pokemonGroups(key).map(group=>group.entries.map(entry=>entry.key));
  assert.deepEqual(ids('645'),[['641','642','645','905']]);
  assert.deepEqual(ids('377'),[['377','378','379','486','894','895']]);
  assert.deepEqual(ids('144-galarian'),[['144-galarian','145-galarian','146-galarian']]);
  assert.deepEqual(ids('nothing'),[]);
  for (const [name,members] of globalThis.POKEDEX_GROUPS) for (const key of members)
    assert.ok(pokemonGroups(key).some(group=>group.name===name && group.entries.length===members.length),name+' '+key);
});
