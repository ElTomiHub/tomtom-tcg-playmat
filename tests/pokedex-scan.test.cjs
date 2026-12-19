const {test}=require('node:test');
const assert=require('node:assert/strict');
const {printIdentity,checkCollection,availableVariants,readPrintedClues,makeCatalog,limitlessLink,cameraCrop,resolveScannerPrints,variantArtwork,variantClue,selectVisualVariant,parseLimitlessAttack,ownedVariantCounts,scanCardType}=require('../assets/pokedex-scan.js');
const names=[['Bulbasaur','Bulbizarre','フシギダネ'],['Pikachu','Pikachu','ピカチュウ']];

test('Limitless attack costs preserve Energy order while separating the name and damage',()=>{
  assert.deepEqual(parseLimitlessAttack('Speed Wing 60','CC'),
    {name:'Speed Wing',cost:['Colorless','Colorless'],damage:'60'});
  assert.deepEqual(parseLimitlessAttack('Dragon Burst 60 ×','RW'),
    {name:'Dragon Burst',cost:['Fire','Water'],damage:'60×'});
  assert.deepEqual(parseLimitlessAttack('Charge','L'),
    {name:'Charge',cost:['Lightning'],damage:''});
});

test('owned variants combine copies and legacy spelling for the matched print',()=>{
  assert.deepEqual(ownedVariantCounts([{variant:'normal'},{variant:'Normal Silver'},
    {variant:'Poké Ball Reverse Holo'},{variant:'masterball-reverse-holo'}]),
  [['normal',2],['pokeball-reverse-holo',1],['masterball-reverse-holo',1]]);
});

test('the portrait framing guide maps to the camera sensor and clamps the padded crop',()=>{
  const crop=cameraCrop(1600,900,{left:10,top:20,width:300,height:450},{left:35,top:45,right:285,bottom:445,width:250});
  assert.deepEqual(crop,{left:520,top:20,width:560,height:860});
  const edge=cameraCrop(300,450,{left:0,top:0,width:300,height:450},{left:0,top:0,right:300,bottom:450,width:300});
  assert.deepEqual(edge,{left:0,top:0,width:300,height:450});
});

test('manual lookup preserves localized candidates and a scan retries when its inferred language misses',async()=>{
  const catalog={lookup:async ({language})=>language==='ja' ? [] : [{code:'MEG',card:{name:language==='en'?'Pidgey':'Roucool'}}]};
  assert.deepEqual((await resolveScannerPrints(catalog,{set:'MEG',name:''})).map(match=>match.language),['en','fr']);
  assert.deepEqual((await resolveScannerPrints(catalog,{set:'MEG',name:'Roucool'})).map(match=>match.language),['fr']);
  assert.deepEqual((await resolveScannerPrints(catalog,{set:'MEG',name:'Pidgey',language:'ja'})).map(match=>match.language),['en']);
});

test('recognizes a Japanese scan with full-width punctuation and an English set with a language mark',()=>{
  assert.deepEqual(readPrintedClues('たね ピカチュウ HP60\nＳＶ２ａ ０２５／１６５',['SV2a'],names),
    {language:'ja',set:'SV2A',number:'025/165',name:'ピカチュウ'});
  assert.deepEqual(readPrintedClues('Basic Pikachu HP 60\nMEG EN 025/132',['MEG'],names),
    {language:'en',set:'MEG',number:'025/132',name:'Pikachu'});
  assert.deepEqual(readPrintedClues('Basic Pikachu HP 60\n025/165',[],names),
    {language:'en',set:'',number:'025/165',name:'Pikachu'});
});

test('split Japanese set codes and low-contrast OCR errors preserve the full collector reference',()=>{
  assert.deepEqual(readPrintedClues('ピカ チュ ウ\nS V 2 a　O2S ∕ I6S',['SV2a'],names,'ja'),
    {language:'ja',set:'SV2A',number:'025/165',name:'ピカチュウ'});
  assert.equal(readPrintedClues('Pikachu\nLOR TG05/TG30',['LOR'],names).number,'TG05/TG30');
});

test('a result contradicting the scanned Pokémon name needs confirmation',async()=>{
  const catalog={lookup:async ({language})=>language==='ja' ? [{code:'SV2a',card:{name:'ニャース'}}] : []};
  const [match]=await resolveScannerPrints(catalog,{language:'ja',set:'SV2A',name:'ピカチュウ',number:'052/165'});
  assert.equal(match.confirmName,true);
});

test('the scan distinguishes regional form, print, and confirmed foil for ownership',()=>{
  const card={name:'ヒスイ ウインディV',dexId:[59],localId:'019',set:{cardCount:{official:68}}};
  const identity=printIdentity(card,'ja','S11a');
  assert.equal(identity.pokemonKey,'59-hisuian');
  assert.equal(identity.printedNumber,'019/68');
  const cards=[
    {id:'one',pokemonKey:'59-hisuian',set:'s11a',number:'19/068',variant:'Pokeball Reverse Holo'},
    {id:'two',pokemonKey:'59',set:'S11a',number:'019',variant:'pokeball-reverse-holo'},
    {id:'three',pokemonKey:'59-hisuian',set:'S11a',number:'019',variant:'normal'}
  ];
  assert.equal(checkCollection(cards,identity,'').exact.length,0);
  assert.deepEqual(checkCollection(cards,identity,'pokeball-reverse-holo').exact.map(row=>row.id),['one']);
  assert.equal(checkCollection(cards,identity,'holo').samePrint.length,2);
  assert.equal(limitlessLink('ja','SV2a','025/165'),'https://limitlesstcg.com/cards/jp/SV2a/25?translate=en');
  assert.equal(limitlessLink('ja','../test','025'),'');
});

test('shared English and French set numbers do not count as the same language print',()=>{
  const identity=printIdentity({name:'Latios',dexId:[381],localId:'101'},'fr','MEG');
  const cards=[
    {pokemonKey:'381',set:'MEG',number:'101/132',variant:'normal',language:'en'},
    {pokemonKey:'381',set:'MEG',number:'101/132',variant:'normal'},
    {pokemonKey:'381',set:'MEG',number:'101/132',variant:'normal',image:'https://assets.tcgdex.net/fr/me/me01/101/high.webp'}
  ];
  const result=checkCollection(cards,identity,'normal');
  assert.equal(result.sameSpecies.length,3);
  assert.equal(result.samePrint.length,2);
  assert.equal(result.exact.length,1);
  assert.equal(result.unknownLanguage,1);
});

test('foil clues require an explicit finish and variant artwork prefers exact references',()=>{
  assert.equal(variantClue('Pikachu - Master Ball Pattern.png'),'masterball-reverse-holo');
  assert.equal(variantClue('モンスターボールミラー'),'pokeball-reverse-holo');
  assert.equal(variantClue('You may put a Master Ball into your hand.'),'');
  assert.equal(variantClue('Pikachu non-holo'),'normal');
  const base='https://assets.tcgdex.net/ja/SV/SV2a/025/high.webp';
  const card={variants_detailed:[{type:'reverse',foil:'masterball',image:'https://assets.tcgdex.net/ja/finishes/master'}]};
  const copies=[
    {variant:'masterball-reverse-holo',image:base},
    {variant:'pokeball-reverse-holo',image:'https://example.com/pokeball.webp'}
  ];
  assert.deepEqual(variantArtwork(card,'masterball-reverse-holo',copies,[base]),
    [{url:'https://assets.tcgdex.net/ja/finishes/master/high.webp',label:'Selected variant · catalog'}]);
  assert.deepEqual(variantArtwork(card,'pokeball-reverse-holo',copies,[base]),
    [{url:'https://example.com/pokeball.webp',label:'Selected variant · collection photo'}]);
  assert.deepEqual(variantArtwork(card,'holo',copies,[base]),[]);
});

test('vision suggests a finish only when an exact image clearly beats other references',()=>{
  const variants=[{variant:'normal',pixels:[84,105,96]},{variant:'masterball-reverse-holo',pixels:[112,86,73]}];
  assert.equal(selectVisualVariant([[112,84,76],[100,95,80]],variants),'masterball-reverse-holo');
  assert.equal(selectVisualVariant([[98,95,84]],variants),'');
  assert.equal(selectVisualVariant([[112,86,73]],variants.slice(1)),'');
});

test('catalog options retain the Japanese 151 variants and classify illustration rares',()=>{
  assert.deepEqual(availableVariants({variants_detailed:[
    {type:'normal',size:'standard'},{type:'reverse',foil:'pokeball'},{type:'reverse',foil:'masterball'}
  ]}),['normal','pokeball-reverse-holo','masterball-reverse-holo']);
  assert.deepEqual(availableVariants({rarity:'Special illustration rare',variants:{holo:true}}),['illustration-rare']);
});

test('an English set abbreviation resolves the exact number and checks the printed denominator',async()=>{
  const result={id:'me01-101',localId:'101',name:'Latios',set:{id:'me01',cardCount:{official:132}}};
  const catalog=makeCatalog(async url=>{
    const {pathname,searchParams}=new URL(url);
    if (searchParams.get('abbreviation.official')==='eq:MEG') return Response.json([{id:'me01'}]);
    if (pathname.endsWith('/me01/101')) return Response.json(result);
    return new Response(null,{status:404});
  });
  const input={language:'en',set:'MEG',name:'Latios',insistSet:true};
  assert.deepEqual(await catalog.lookup({...input,number:'101/132'}),[{card:result,code:'MEG'}]);
  assert.deepEqual(await catalog.lookup({...input,number:'101/165'}),[]);
});

test('scanner ownership recognizes saved Sneasler prints with a legacy regional key',()=>{
  const {catalogEntry}=require('../assets/pokedex.js');
  const card={pokemonId:903,pokemonKey:'903-hisuian',set:'S10D',number:'075',language:'ja',variant:'holo'};
  const identity={pokemonKey:'903',set:'S10D',number:'75',language:'ja'};
  assert.deepEqual(checkCollection([card],identity,'holo',[],print=>catalogEntry(print).key).exact,[card]);
});

test('catalogue Trainer and Energy prints keep their card types without a Pokédex species',()=>{
  const cases=[
    [{name:'Rare Candy',category:'Trainer',trainerType:'Item'},'en','Item'],
    [{name:'Pepper',category:'Dresseur',trainerType:'Supporter'},'fr','Supporter'],
    [{name:'勇気のおまもり',category:'トレーナーズ',trainerType:'ポケモンのどうぐ'},'ja','Pokémon Tool'],
    [{name:'ビーチコート',category:'トレーナーズ',trainerType:'スタジアム'},'ja','Stadium'],
    [{name:'Énergie Eau',category:'Énergie'},'fr','Energy'],
    [{name:'Scoop Up',category:'Trainer'},'en','Trainer']
  ];
  for (const [card,language,expectedType] of cases) {
    assert.equal(scanCardType(card),expectedType);
    const identity=printIdentity({...card,localId:'025'},language,'test',names);
    assert.equal(identity.speciesId,0);
    assert.equal(identity.pokemonKey,'');
  }
  assert.equal(scanCardType({category:'Pokémon'}),'Pokémon');
  assert.equal(scanCardType({}), '');
});

const {corpusArtwork,makeVariantLookup}=require('../assets/pokedex-scan.js');

test('only distinct, actual front scans appear in the variant picker',()=>{
  const picture=(id,of)=>({front:{image:id.repeat(32),of}});
  const options=corpusArtwork({variants:[
    {name:'Standard',finish:'non_holo',picture:picture('a')},
    {name:'Master Ball pattern',finish:'master_ball',picture:picture('b')},
    {name:'Duplicate',picture:picture('b')},
    {name:'Stand-in',picture:picture('c',{id:'normal'})},
    {role:'oversized',picture:picture('d')},
    {picture:picture('!')},
    {name:'Unclassified',picture:picture('e')}
  ]});
  assert.deepEqual(options.map(o=>[o.label,o.finish]),[
    ['Normal','normal'],['Master Ball pattern','masterball-reverse-holo'],['Unclassified','']
  ]);
  assert.equal(options[1].url,'https://img.cardcorpus.com/s1/960/'+'b'.repeat(32)+'.avif');
  assert.equal(options[1].thumb,'https://img.cardcorpus.com/s1/240/'+'b'.repeat(32)+'.avif');
});

test('variant scans match a single set, language, printed total, number and species',async()=>{
  const set={id:'japanese/pokemon-card-151',code:'SV2a',language:'ja',printedTotal:165};
  const row={language:'ja',number:{short:'025'},species:[{id:25}],variants:[
    {finish:'poke_ball',name:'Poké Ball pattern',picture:{front:{image:'a'.repeat(32)}}}
  ]};
  const urls=[];
  const lookup=makeVariantLookup(async (url,options)=>{
    urls.push(url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.body,undefined);
    return Response.json(url.endsWith('/japanese.json') ? {sets:[set]} :
      {...set,cards:[row,{...row,language:'en'}]});
  });
  const card={set:{id:'SV2a',cardCount:{official:165}}};
  const identity={language:'ja',set:'sv2A',number:'25/165',speciesId:25};
  assert.deepEqual((await lookup(card,identity)).map(o=>o.finish),['pokeball-reverse-holo']);
  assert.deepEqual(await lookup(card,{...identity,speciesId:26}),[]);
  assert.deepEqual(await lookup(card,{...identity,number:'26'}),[]);
  assert.deepEqual(await lookup({set:{cardCount:{official:166}}},identity),[]);
  assert.deepEqual(urls,[
    'https://pokemon.cardcorpus.com/v1/sets/japanese.json',
    'https://pokemon.cardcorpus.com/v1/sets/japanese/pokemon-card-151.json'
  ]);
});

test('ambiguous set codes and mismatched trainer names do not supply variant images',async()=>{
  const set={id:'english/test',language:'en',code:'TST'};
  const identity={language:'en',set:'TST',number:'009'};
  const row={language:'en',name:'Rare Candy',number:{short:'9'},variants:[
    {finish:'reverse_holo',picture:{front:{image:'a'.repeat(32)}}}
  ]};
  const fetcher=sets=>async url=>Response.json(url.endsWith('/english.json') ? {sets} : {...set,cards:[row]});
  const lookup=makeVariantLookup(fetcher([set]));
  assert.deepEqual(await lookup({name:'Potion'},identity),[]);
  assert.equal((await lookup({name:'Rare Candy'},identity))[0].finish,'reverse-holo');
  assert.deepEqual(await makeVariantLookup(fetcher([set,set]))({name:'Rare Candy'},identity),[]);
});
