const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {createEngineRunner}=require('./integration-harness.cjs');

function position(pair,difficulty='master',style='control'){
  const f=fixture(pair),r=createEngineRunner(f,1),ev=s=>vm.runInContext(s,r.context);
  r.api.setup(f,r.random,r.choose,null,{yamiStyle:style,yamiDifficulty:difficulty});
  const g=r.api.state(),p=g.players.codex,foe=g.players.you;
  Object.assign(g,{turn:'codex',turnNumber:6,phase:'play',firstPlayer:'you',firstTurn:false});
  Object.assign(p,{turnsTaken:2,hand:[],bench:[],discard:[],energyAttachedThisTurn:false,supporterPlayedThisTurn:false});
  let id=0;
  function card(name,damage=0,energy=[]){
    const c=f.cards.find(c=>c.name===name);
    assert.ok(c,name);
    return {...structuredClone(c),id:'s2-'+id++,damage,energy:energy.map(x=>card(x)),
      conditions:[],tools:[],evolutionStack:[],enteredTurn:1,evolvedTurn:null};
  }
  const cards=(...names)=>names.map(n=>card(n));
  ev("controlSide='codex';render=()=>{};scheduleLocalAiTurn=()=>{}");
  const act=()=>r.api.aiAction();
  const step=async()=>{const a=act();await ev('runLocalAiStep()');return a};
  return {r,g,p,foe,ev,card,cards,act,step};
}
// December 10, Hisui vs Djin, step 74. Only the relevant modeled hidden Energy is needed.
function djin(){
  const x=position('HD'),{card,cards,g,p,foe}=x;
  Object.assign(g,{turnNumber:11,firstPlayer:'codex'});
  p.turnsTaken=5;
  p.active=card('Tornadus');
  p.bench=[card('Enamorus',20,['Psychic Energy']),card('Thundurus',20),card('Landorus',20)];
  p.hand=cards('Crispin',"Professor's Research",'Shauna','Switch','Nest Ball');
  p.prizes=p.prizes.slice(0,5);
  p.deck=cards('Psychic Energy','Fighting Energy','Lightning Energy','Switch','Nemona','Gloria','Sonia','Super Rod','Switch','Enamorus');
  foe.active=card('Hisuian Arcanine',90,['Reversal Energy']);
  foe.active.tools=cards('Leftovers');
  foe.bench=cards('Hisuian Overqwil','Hisuian Qwilfish','Hisuian Arcanine','Hisuian Qwilfish','Hisuian Zorua');
  foe.prizes=foe.prizes.slice(0,2);
  return x;
}
test('Djin T11 • Crispin and the manual attachment preserve the guaranteed Dive',async()=>{
  const {ev,p,foe,step,act}=djin();
  assert.equal(ev('chooseAiPrizeLine().guaranteedKnockout'),true);
  assert.equal(act().card?.name,'Crispin');
  await step();
  assert.equal(p.supporterPlayedThisTurn,true);
  assert.equal((await step()).type,'attach');
  assert.ok(p.energyAttachedThisTurn);
  assert.equal(act().name,'Corkscrew Dive');
  assert.ok(act().guaranteedKnockout);
  await step();
  assert.equal(p.prizes.length,4);
  assert.ok(foe.discard.some(c=>c.name==='Hisuian Arcanine'));
});
test('A match-winning Dive needs no setup',()=>{
  const {p,act}=djin();
  p.prizes=p.prizes.slice(0,1);
  assert.equal(act().name,'Corkscrew Dive');
  assert.equal(act().matchWinning,true);
});
function rescue(difficulty){
  const x=position('ZH',difficulty),{p,foe,card,cards,g}=x;
  g.turnNumber=19;
  p.active=card('Hisuian Arcanine',20);
  p.hand=cards('Ultra Ball','Switch','Switch','Hisuian Overqwil','Hisuian Overqwil');
  p.deck=cards('Hisuian Arcanine','Hisuian Zorua','Iscan','Switch');
  foe.active=card('Flutter Mane');
  foe.bench=cards('Abra');
  return x;
}
for(const tier of ['casual','competitor','master']){
  test(tier+' • T19 variant, save a Basic before a reset and bench it',async()=>{
    const {p,step,card}=rescue(tier);
    p.hand.push(card("Lillie's Determination"));
    assert.equal((await step()).card.name,'Ultra Ball');
    assert.equal((await step()).type,'bench');
    assert.equal(p.bench[0].name,'Hisuian Zorua');
    assert.equal(p.discard.length,3);
  });
  test(tier+' • a visibly lethal reply with one backup triggers search',async()=>{
    const {p,foe,cards,card,step}=rescue(tier);
    p.active.damage=120;
    p.bench=cards('Hisuian Arcanine');
    foe.active=card('Giratina',0,['Psychic Energy','Psychic Energy','Psychic Energy']);
    p.deck.unshift(...cards('Switch','Switch','Iscan','Iscan','Zisu','Arezu'));
    p.hand=cards('Great Ball',"Lillie's Determination");
    assert.equal((await step()).card.name,'Great Ball');
    assert.equal((await step()).type,'bench');
    assert.equal(p.bench.length,2);
  });
}
test('Direct Basic then Nest Ball then search Supporter, respecting first-turn locks',async()=>{
  const {p,foe,card,cards,act,step,g}=position('DI','casual');
  p.active=card("Iono's Tadbulb");foe.active=card('Enamorus');foe.bench=cards('Tornadus');
  p.deck=cards("Iono's Bellibolt ex","Iono's Wattrel",'Lightning Energy');
  p.hand=cards('Clavel','Nest Ball',"Iono's Voltorb");
  assert.equal(act().type,'bench');
  p.hand.pop();
  assert.equal(act().card.name,'Nest Ball');
  p.hand.pop();
  g.firstPlayer='codex';p.turnsTaken=0;
  assert.notEqual(act().type,'supporter');
  p.turnsTaken=2;
  assert.equal((await step()).card.name,'Clavel');
  assert.equal((await step()).type,'bench');
});
test('Empty Bench overrides search score and discard-value gates only for an affordable Basic',async()=>{
  const {p,cards,step,act}=rescue('master');
  p.hand=cards('Ultra Ball','Hisuian Zoroark');
  assert.notEqual(act().card?.name,'Ultra Ball');
  p.hand.push(...cards('Hisuian Overqwil'));
  p.deck=cards('Hisuian Arcanine','Hisuian Growlithe','Switch');
  assert.equal((await step()).card.name,'Ultra Ball');
  assert.equal((await step()).card.name,'Hisuian Growlithe');
});
// 4 Seasons Djin vs Iono Fan, Dec 12. Zero-based snapshots 42–44 and 58.
// Only model the known draws. No recorded account identifiers or hidden deck order.
function ionoReplay(turn){
  const x=position('DI','casual','aggro'),{p,foe,g,card,cards}=x;
  const L='Lightning Energy',six=turn===6;
  const charged=name=>card(name,0,[L]);
  g.turnNumber=turn;
  g.stadium={card:card('Levincia'),owner:'codex',side:'codex'};
  g.stadiumUsage={codex:turn};
  p.turnsTaken=turn/2-1;
  p.supporterPlayedThisTurn=true;
  p.energyAttachedThisTurn=!six;
  foe.active=six?card('Tornadus'):charged('Thundurus');
  foe.bench=[charged('Landorus'),card('Landorus'),six?charged('Thundurus'):card('Tornadus'),card('Enamorus',0,['Psychic Energy','Fighting Energy'])];
  foe.prizes=foe.prizes.slice(0,six?4:3);
  p.active=six?card("Iono's Kilowattrel"):card("Iono's Tadbulb",0,[L,L]);
  p.bench=six?[card("Iono's Tadbulb"),charged("Iono's Wattrel")]:[charged("Iono's Wattrel"),card("Iono's Voltorb")];
  p.hand=six?cards(L,L,L,L):cards('Canari','Energy Switch',L,"Iono's Bellibolt ex",L);
  p.deck=p.deck.slice(0,six?33:28);
  if(six)p.deck.push(...cards(L,'Electric Generator',L));
  return x;
}
test('Iono T8 step 58 • evolve, use Electrical Streamer and take the KO instead of Tiny Charge',async()=>{
  const {step,p,act,foe}=ionoReplay(8);
  assert.equal((await step()).type,'evolve');
  assert.equal(p.active.name,"Iono's Bellibolt ex");
  for(let i=0;i<2;i++)assert.equal((await step()).abilityName,'Electrical Streamer');
  assert.equal(p.active.energy.length,4);
  assert.equal(act().name,'Thunderous Bolt');
  await step();
  assert.ok(foe.discard.some(c=>c.name==='Thundurus'));
  assert.equal(p.prizes.length,5);
});
test('Iono T6 steps 42–44 • attach, pay Lightning from Kilowattrel and draw three',async()=>{
  const {step,p}=ionoReplay(6);
  assert.equal((await step()).type,'attach');
  const energy=p.active.energy[0];
  assert.ok(energy && p.hand.length===3);
  assert.equal((await step()).abilityName,'Flash Draw');
  assert.equal(p.active.energy.length,0);
  assert.ok(p.discard.includes(energy));
  assert.equal(p.hand.length,6);
  assert.equal(p.hand.filter(c=>c.name==='Lightning Energy').length,5);
  assert.ok(p.hand.some(c=>c.name==='Electric Generator'));
});

// Variants covering timing, attachment and minimum draw gain.
function iono(style='aggro'){
  const x=position('PI','casual',style),{p,foe,card,cards}=x;
  p.active=card("Iono's Tadbulb",0,['Lightning Energy','Lightning Energy']);
  p.bench=cards("Iono's Voltorb");
  p.hand=cards("Iono's Bellibolt ex",'Lightning Energy');
  foe.active=card('Drampa');foe.bench=cards('Dratini');
  return x;
}
test('Casual • evolve Tadbulb before committing to Tiny Charge',async()=>{
  const {p,act,step}=iono();
  assert.equal((await step()).type,'evolve');
  assert.equal(p.active.name,"Iono's Bellibolt ex");
  assert.ok(['attach','ability'].includes(act().type));
});
test('Casual • a newly benched Tadbulb cannot evolve',()=>{
  const {p,g,act}=iono();
  p.active.enteredTurn=g.turnNumber;
  assert.notEqual(act().type,'evolve');
});
test('Flash Draw deliberately pays attached Lightning and draws to six only with enough gain',async()=>{
  const {p,card,cards,ev,step,act}=iono('balanced');
  p.bench=[card("Iono's Kilowattrel",0,['Lightning Energy'])];
  p.hand=cards('Energy Search','Energy Search','Energy Search','Energy Search');
  assert.equal(ev("ionoFanFlashDrawWorthwhile(player('codex').bench[0])"),false);
  p.hand.pop();
  assert.equal(act().abilityName,'Flash Draw');
  const energy=p.bench[0].energy[0];
  await step();
  assert.ok(p.discard.includes(energy));
  assert.equal(p.hand.length,6);
});
test('Great Ball cannot take a Basic below the seven inspected cards',async()=>{
  const {p,cards,step}=rescue('master');
  p.hand=cards('Great Ball');
  p.deck=cards('Hisuian Zorua','Switch','Iscan','Iscan','Iscan','Zisu','Zisu','Zisu');
  assert.equal((await step()).card.name,'Great Ball');
  assert.equal(p.hand.length,0);
  assert.equal(p.deck.length,8);
});
test('Volkner takes a payable Ultra Ball ahead of an unrelated Item',async()=>{
  const {p,cards,step}=iono('balanced');
  p.bench=[];
  p.hand=cards('Volkner','Judge');
  p.deck=cards('Energy Search','Ultra Ball','Lightning Energy',"Iono's Wattrel",'Energy Search');
  assert.equal((await step()).card?.name,'Volkner');
  assert.ok(p.hand.some(c=>c.name==='Ultra Ball'));
  assert.equal((await step()).card?.name,'Ultra Ball');
  assert.equal((await step()).type,'bench');
});
test('Night Stretcher can still rescue a Basic when none remain in deck',async()=>{
  const {p,cards,step}=rescue('master');
  const item=require('../scripts/yami-profiles.cjs').catalog.get('SFA 61');
  p.hand=[{...structuredClone(item),id:'stretcher'},...cards("Lillie's Determination")];
  p.deck=cards('Switch','Switch','Switch','Iscan','Iscan','Zisu','Zisu','Zisu','Zisu');
  p.discard=cards('Hisuian Arcanine','Hisuian Zorua');
  assert.equal((await step()).card?.name,'Night Stretcher');
  assert.equal((await step()).type,'bench');
});
test('Master preserves a non-attack prize step when setup would consume its attachment',()=>{
  const {p,foe,ev,act,card,cards}=iono('balanced');
  ev("game.yamiDifficulty='master'");
  p.hand=cards('Lightning Energy','Judge');
  p.active=card("Iono's Voltorb",0,['Lightning Energy']);
  foe.active.meta.hp=10;
  const line=ev('chooseAiPrizeLine()');
  assert.equal(line?.type,'attach');
  assert.equal(act().card.id,line.card.id);
  assert.equal(act().target.id,line.target.id);
});

test('Peter T8 • Drasna can find a Basic before a non-final Mighty Meteor (ZP, Aggro seed 6)',()=>{
  const {g,p,foe,card,cards,act,ev}=position('ZP','master','aggro');
  g.turnNumber=8;
  p.active=card('Dragonite ex',60,['Lightning Energy','Water Energy']);
  p.prizes=p.prizes.slice(0,5);
  p.hand=cards('Mega Dragonite ex','Lightning Energy','Pokémon Catcher','Dragonair',
    'Water Energy','Switch','Exp. Share','Drasna');
  p.deck=cards('Dratini','Water Energy','Water Energy','Lightning Energy','Lightning Energy',
    'Dratini','Tatsugiri','Drampa','Drasna','Switch');
  foe.active=card('Mewtwo',0,['Psychic Energy','Psychic Energy']);
  foe.bench=cards('Flutter Mane','Xerneas','Kadabra','Abra');
  assert.equal(ev('chooseAiPrizeLine().guaranteedKnockout'),true);
  assert.equal(act().card?.name,'Drasna');
});

test('Psy Zoo T18 • keep the exact prize evolution after charging Flutter Mane (ZH, Balanced seed 1)',async()=>{
  const {g,p,foe,card,cards,ev,step,act}=position('HZ','master','balanced');
  g.turnNumber=18;
  g.stadium={card:card('Gapejaw Bog'),owner:'you',side:'you'};
  p.turnsTaken=8;
  const P='Psychic Energy',R='Reversal Energy',L="Lillie's Determination";
  p.active=card('Xerneas',20,[P,'Telepath Psychic Energy',P]);
  p.bench=[card('Kadabra',20,[P,P]),card('Flutter Mane',20),card('Abra',20,[P])];
  p.hand=cards('Switch','Pokemon Catcher',L,P,'Alakazam ex','Dawn',L,'Mewtwo','Ultra Ball');
  p.deck=p.deck.slice(0,17);
  foe.active=card('Hisuian Zoroark');
  foe.bench=[card('Hisuian Overqwil',120,[R]),card('Hisuian Overqwil',20,[R]),
    card('Hisuian Overqwil',20),card('Hisuian Arcanine',20,[R]),card('Hisuian Arcanine',20,[R])];
  foe.prizes=foe.prizes.slice(0,2);
  const line=ev('chooseAiPrizeLine()');
  assert.equal(line?.type,'evolve');
  const first=await step();
  assert.equal(first.type,'attach');
  assert.equal(first.target.name,'Flutter Mane');
  assert.equal(act().type,'evolve');
  assert.equal(act().card.id,line.card.id);
  assert.equal(act().target.id,line.target.id);
});
