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

// Public positions and relevant hand cards only. Hidden slots are modeled.
const F='Fighting Energy',L='Lightning Energy',P='Psychic Energy',R='Reversal Energy';
const A='Hisuian Arcanine',Z='Hisuian Zoroark',B='Hisuian Zorua',Q='Hisuian Qwilfish',O='Hisuian Overqwil';
const S='Switch',D="Lillie's Determination",U='Ultra Ball',E='Energy Switch';
function djin(tier='master'){
  const x=position('HD',tier),{g,p,foe,card,cards}=x;
  Object.assign(g,{turnNumber:15,firstPlayer:'codex',stadium:{card:card('Gapejaw Bog'),owner:'you'}});
  Object.assign(p,{turnsTaken:7,supporterPlayedThisTurn:true,prizes:p.prizes.slice(0,4),
    active:card('Tornadus',90,[L]),bench:[card('Enamorus',20,[P,P]),card('Landorus',20,[F])],
    hand:cards("Professor's Research",'Shauna',S,'Nest Ball',F,E,P),deck:cards('Landorus','Enamorus','Enamorus',...Array(17).fill(L))});
  foe.active=card(A,0,[R]);foe.prizes=foe.prizes.slice(0,1);
  foe.bench=[card(O,20),card(O,20),card(Q,20),card(Z,20,[R])];
  return x;
}
function hisui(){
  const x=position('DH','master','balanced'),{g,p,foe,card,cards}=x;
  Object.assign(g,{turnNumber:13,firstPlayer:'codex',stadium:{card:card('Gapejaw Bog'),owner:'codex'}});
  Object.assign(p,{turnsTaken:6,supporterPlayedThisTurn:true,prizes:p.prizes.slice(0,5),
    active:card(Z,70),bench:[card(A,110,[R]),card(B,20),card(Q,20)],hand:cards('Arezu',S,S,D,R)});
  p.bench[2].enteredTurn=13;
  foe.prizes=foe.prizes.slice(0,3);
  foe.active=card('Tornadus',100);
  foe.bench=[card('Thundurus',0,[L,L,L]),card('Enamorus',0,[P,P,P]),card('Landorus',30),card('Landorus')];
  return x;
}
test('Dec 10 Djin T15 #96 • pay, transfer, then resolve Corkscrew Dive',async()=>{
  const {act,step,g,p,foe}=djin(),before=JSON.stringify(g);
  const plan=act();
  assert.equal(plan.type,'attach');
  assert.equal(plan.card.name,F);
  assert.equal(plan.target.id,p.active.id);
  assert.deepEqual([...plan.line],[F,E,'Corkscrew Dive']);
  assert.deepEqual(act(),plan);
  assert.equal(JSON.stringify(g),before);
  await step();
  const move=await step();
  assert.equal(move.card.name,E);
  assert.equal(move.targetId.sourceId,p.bench[1].id);
  assert.equal(p.active.energy.length,3);
  assert.equal((await step()).name,'Corkscrew Dive');
  assert.equal(foe.active.damage,70);
});
test('Dec 13 Hisui T13 #81–86 • avoid the Switch back and paid retreat',async()=>{
  const {g,p,step,act}=hisui();
  const actions=[];
  while(g.turn==='codex' && g.turnNumber===13 && actions.length<8 && !g.pendingPromotion){
    const a=await step();actions.push(a.card?.name||a.name||a.type);
  }
  assert.ok(actions.filter(x=>x===S||x==='retreat').length<=1,actions.join(', '));
  assert.ok(actions.includes('Proud Fangs'),actions.join(', '));
  assert.ok(p.hand.some(c=>c.name===S));
});
test('Dec 13 Hisui T3 #18 • Ultra Ball supplies a real backup before passing',async()=>{
  const {g,p,foe,step,card,cards}=position('DH','master','balanced');
  Object.assign(g,{turnNumber:3,firstPlayer:'codex'});
  p.turnsTaken=1;p.active=card(Q);p.hand=cards(O,U,A,Z,"Boss's Command");
  p.deck=cards(B,Q,O,Z,R,R,R);
  foe.active=card('Tornadus');foe.bench=cards('Thundurus','Landorus','Enamorus','Tornadus');
  foe.prizes=foe.prizes.slice(0,5);
  assert.equal((await step()).card.name,U);
  assert.equal((await step()).type,'bench');
  assert.equal(p.bench.length,1);
});
test('Dec 13 Hisui T21 #130 • invisible top seven only influence actual Great Ball resolution',async()=>{
  for(const live of [false,true]){
    const {g,p,foe,card,cards,step,act,ev}=position('DH','master','balanced');
    g.turnNumber=21;p.turnsTaken=10;p.supporterPlayedThisTurn=true;
    p.active=card(Z,100);p.bench=[card(Q,20),card(A,20,[R]),card(B,20)];
    p.prizes=p.prizes.slice(0,2);foe.prizes=foe.prizes.slice(0,1);
    p.hand=cards('Perrin','Gapejaw Bog','Great Ball',D);
    foe.active=card('Thundurus',0,[L,L,L]);
    foe.bench=[card('Landorus',120),card('Enamorus',20,['Luminous Energy']),card('Thundurus',20),card('Tornadus',20)];
    p.deck=cards(Z,R,R,R,R,R,R,R,R,R);
    if(live)p.deck.reverse();
    const a=act();
    assert.equal(a.card.name,'Great Ball');
    assert.equal(a.pattern,undefined);
    await step();
    assert.equal(p.hand.some(c=>c.name===Z),live);
    assert.ok(!p.hand.some(c=>c.name===A));
  }
});
test('Dec 9 Hisui T19 #127 • safety beats the new planner',async()=>{
  const {g,p,foe,card,cards,step}=position('ZH');
  g.turnNumber=19;p.turnsTaken=9;p.active=card(A,20);
  g.stadium={card:card('Ancient Cemetery'),owner:'you'};
  p.hand=cards(S,S,D,U,D,D,U,'Zisu','Gapejaw Bog',O,S,Z,O,O,"Boss's Command");
  p.deck=cards(B,Q,Q,Q,R,R,R,R);
  p.prizes=p.prizes.slice(0,2);foe.prizes=foe.prizes.slice(0,2);
  foe.active=card('Mr. Mime',0,[P]);foe.bench=cards('Flutter Mane','Alakazam ex','Xerneas','Mr. Mime');
  assert.equal((await step()).card.name,U);
  assert.equal((await step()).type,'bench');
  assert.equal(p.bench[0].name,B);
});
test('Dec 12 Casual T8 #58 • legal Bellibolt evolution without planning',()=>{
  const {g,p,foe,card,cards,act,ev}=position('DI','casual','aggro');
  g.turnNumber=8;p.turnsTaken=3;p.supporterPlayedThisTurn=p.energyAttachedThisTurn=true;
  p.active=card("Iono's Tadbulb",0,[L,L]);
  p.bench=[card("Iono's Wattrel",0,[L]),card("Iono's Voltorb")];
  p.hand=cards('Canari',E,L,"Iono's Bellibolt ex",L);
  foe.active=card('Thundurus',0,[L]);
  foe.bench=[card('Landorus',0,[F]),card('Landorus'),card('Tornadus'),card('Enamorus',0,[P,P])];
  ev('aiPlanTurn=()=>{throw Error("Casual should not plan")}');
  assert.equal(act().card.name,"Iono's Bellibolt ex");
  assert.equal(act().type,'evolve');
  assert.equal(ev('matchAiFlags().planner'),false);
});

test('Only the new planner uses the depth, reply and board limits',()=>{
  for(const [tier,depth,reply,budget] of [['master',4,true,64],['competitor',2,false,20]]){
    const {ev,act}=djin(tier);
    const profile=ev('aiPlanProfile(game.yamiDifficulty)');
    assert.equal(profile.depth,depth);
    assert.equal(profile.reply,reply);
    assert.equal(profile.energy+profile.search+profile.gust,budget);
    assert.equal(ev('matchAiFlags().planner'),true);
    ev('globalThis.replies=0;const checkReply=aiVisibleReplyDamage;aiVisibleReplyDamage=(c,prep)=>{if(prep)replies++;return checkReply(c,prep)}');
    const line=ev("aiPlanTurn({type:'end_turn'},aiPlanProfile(game.yamiDifficulty))");
    assert.equal(ev('replies>0'),reply);
    if(tier==='competitor')assert.equal(line,null);
    else assert.ok(line.line.length<=depth);
  }
});
test('Only the exact non-KO attach and transfer line survives even with Switch available',()=>{
  const {p,g,ev}=djin();
  p.retreatedThisTurn=true;
  const plan="aiPlanTurn({type:'end_turn'},aiPlanProfile('master'))";
  assert.equal(ev(plan).line.length,3);
  g.resumeManifest.codex=[];
  const alternative=ev(plan);
  assert.deepEqual([...alternative.line],[F,E,'Corkscrew Dive']);
});
test('Hisui search • the deck chooses the evolution without a planner override',async()=>{
  const {p,card,cards,step,act,ev}=hisui();
  p.bench=cards(Q,B);p.active=card(Z,20);
  p.hand=cards('Evolution Incense');p.deck=cards(Z,O,A,R,R,R);
  assert.equal(ev("aiPlanTurn(chooseLegacyAiAction({}),aiPlanProfile('master'))"),null);
  assert.equal(act().pattern,undefined);
  assert.equal(ev("stageTwoAiSearchChoice(player('codex').deck.slice(0,3),1)[0].name"),O);
  await step();
  assert.equal(p.hand[0].name,O);
  assert.equal((await step()).type,'evolve');
  assert.equal(p.bench[0].name,O);
});
test('Gust requires a KO and a legal Supporter slot. Catcher keeps its style gate',()=>{
  const {p,foe,ev,cards,card,g}=hisui();
  p.hand=cards("Boss's Command",O);p.supporterPlayedThisTurn=false;
  foe.bench=foe.bench.slice(0,1);p.bench=cards(B,Q);
  p.active=card(A);foe.active.damage=0;foe.bench[0].damage=110;
  const plan="aiPlanTurn({type:'attack'},aiPlanProfile('master'))";
  // Tornadus resists the full 30. Thundurus still takes a lethal hit.
  assert.equal(ev("aiExpectedAttackDamage(player('codex').active,player('codex').active.meta.attacks[0])"),0);
  const gust=ev(plan);
  assert.equal(gust.pattern,'gust');
  assert.equal(gust.targetId,foe.bench[0].id);
  p.supporterPlayedThisTurn=true;
  assert.equal(ev(plan),null);
  p.supporterPlayedThisTurn=false;foe.bench[0].damage=0;
  assert.equal(ev(plan),null);
  foe.bench[0].damage=110;
  p.hand=[position('HZ').card('Pokemon Catcher'),card(O)];g.yamiStyle='aggro';
  assert.equal(ev(plan),null);
  g.yamiStyle='control';
  assert.equal(ev(plan)?.pattern,'gust');
});
test('A pivot cannot return to a tied position, but a new funded attack can justify it',()=>{
  const {p,ev,g,card}=djin();
  p.bench=[card('Tornadus',0,[F,L])];
  const check=`(()=>{const p=player('codex'),f=player('you'),s=aiProjectedSwap(p,p.bench[0]);
    return aiMayReturn({turn:game.turnNumber,values:new Map([[s.active.id,0]])},p,s,f)})()`;
  assert.equal(ev(check),false);
  p.bench[0].energy.push(card(F));
  assert.equal(ev(check),true);
  assert.throws(()=>ev("aiProjectBoard(player('codex'),player('you'),()=>{throw Error('probe')})"),/probe/);
  assert.equal(ev('game'),g);
});
test('The fixed study has 600 seat-swapped games per tier pair on twenty fresh seeds',()=>{
  const {mirrors}=require('../scripts/yami-stage3-study.cjs');
  const seen=new Set(mirrors.map(x=>JSON.stringify(x)));
  assert.equal(seen.size,1800);
  for(const x of mirrors){
    assert.ok(x.seed>=371901 && x.seed<=371920);
    assert.equal(x.pair[0],x.pair[1]);
    assert.ok(seen.has(JSON.stringify({...x,tiers:{human:x.tiers.ai,ai:x.tiers.human}})));
  }
});

test('Dec 13 Iono T14 #100 • Energy Switch into a 180 damage Chain Bolt KO',async()=>{
  const {p,foe,g,act,step,cards,card}=position('DI','master','aggro');
  g.turnNumber=14;g.stadium={card:card('Levincia'),owner:'codex'};
  p.turnsTaken=6;p.energyAttachedThisTurn=true;p.prizes=p.prizes.slice(0,2);
  p.active=card("Iono's Voltorb",0,[L]);
  p.bench=[card("Iono's Bellibolt ex",0,[L]),card("Iono's Voltorb",0,[L,L]),card("Iono's Bellibolt ex",0,[L,L,L,L])];
  p.hand=cards('Iono','Judge',E,'Volkner','Superior Energy Retrieval','Energy Search');
  foe.active=card('Landorus');foe.active.tools=cards('Charm of Courage');
  foe.bench=[card('Enamorus',0,[P,'Luminous Energy']),card('Tornadus')];
  foe.bench[0].tools=cards('Brave Bangle');foe.prizes=foe.prizes.slice(0,4);
  assert.equal(act().card?.name,E);
  await step();
  assert.equal(p.active.energy.length,2);
  assert.equal((await step()).name,'Chain Bolt');
  assert.ok(g.log.some(e=>e.message.includes('Chain Bolt')&&e.message.includes('180')));
});
test('Dec 13 Iono T16 #112 • Bog hurts Voltorb but does not prohibit benching it',async()=>{
  const {p,g,foe,ev,card,cards}=position('HI','master','control');
  g.turnNumber=16;g.stadium={card:card('Gapejaw Bog'),owner:'you'};
  p.active=card("Iono's Bellibolt ex",110,[L,L,L]);
  p.bench=[card("Iono's Kilowattrel",0,[L]),card("Iono's Wattrel",0,[L])];
  p.hand=cards('Energy Search','Clavel',U,'Energy Search','Superior Energy Retrieval','Iono','Electric Generator',L,"Iono's Voltorb");
  foe.active=card(O);foe.bench=[card(Q),card(A,20)];
  p.prizes=p.prizes.slice(0,2);foe.prizes=foe.prizes.slice(0,2);
  ev("selected={side:'codex',zone:'hand',id:player('codex').hand.at(-1).id}");
  await ev("placeSelected('bench',false,false)");
  assert.equal(p.bench[2].name,"Iono's Voltorb");
  assert.equal(p.bench[2].damage,20);
});
test('Dec 13 Peter T13 #75 • Dragonair enables Mega Dragonite ex, no Dratini for Rare Candy',()=>{
  const {p,g,foe,ev,card,cards}=position('HP','master','balanced');
  g.turnNumber=13;g.firstPlayer='codex';p.turnsTaken=6;
  p.active=card('Dragonite ex',280,[L]);
  p.bench=[card('Drampa',130,[L,L]),card('Drampa'),card('Dragonair',0,[L])];
  p.bench[0].tools=cards('Bravery Charm');
  p.hand=cards('Mega Dragonite ex','Dragonite','Tatsugiri','Dragonite','Rare Candy');
  foe.active=card(A,100);
  assert.ok(ev("canEvolveNormally('codex',player('codex').hand[0],player('codex').bench[2])"));
  assert.ok(!ev("canPlayTrainerEffect(player('codex').hand[4],'codex')"));
});

for(const [turn,expected] of [[10,'Levincia'],[12,L],[14,'Chain Bolt'],[16,'Electrical Streamer']]){
  test('Iono Fan Control T'+turn+' • replay the decision with and without the recorded Stadium',()=>{
    const {p,g,foe,ev,card,cards,act}=position('HI','master','control');
    g.turnNumber=turn;p.turnsTaken=turn/2-1;
    g.stadium={card:card(turn===12?'Levincia':'Gapejaw Bog'),owner:turn===12?'codex':'you'};
    const electric=(name,n,d=0)=>card("Iono's "+name,d,Array(n).fill(L));
    const bolt=electric('Bellibolt ex',({10:1,12:4,14:3,16:3})[turn],turn===10?0:turn===16?110:60);
    const orb=electric('Voltorb',turn===10?0:turn===12?1:2);
    p.active=turn===14?orb:bolt;
    p.bench=[electric('Kilowattrel',+(turn>=14)),electric('Wattrel',1)];
    if(turn!==16)p.bench.push(turn===14?bolt:orb);
    p.hand=turn===10?cards('Levincia','Energy Search','Clavel',L,U):
      cards('Energy Search','Clavel',U,'Energy Search','Superior Energy Retrieval');
    if(turn===10)p.discard=cards('Judge','Levincia','Canari','Great Ball','Electric Generator','Clavel',
      'Super Rod','Iono',"Iono's Bellibolt ex",L,L,L,L,"Iono's Tadbulb");
    if(turn===12)p.hand.push(card(L));
    if(turn>=14)p.hand.push(...cards('Iono','Electric Generator'));
    if(turn===16)p.hand.push(...cards(L,"Iono's Voltorb"));
    p.prizes=p.prizes.slice(0,10-turn/2);
    foe.active=turn===16?card(O):card(turn===14?Z:A,0,[R]);
    if(turn<14)foe.active.tools=cards('Leftovers');
    foe.bench=turn===16?[card(Q),card(A,20)]:turn===14?[card(O),card(Q),card('Hisuian Growlithe',20)]:
      turn===12?[card(Z,0,[R]),card(O),card(Q)]:[card(Z),card(Q),card('Hisuian Growlithe',20,[R])];
    if(turn===10)foe.bench[2].tools=cards('Leftovers');
    foe.prizes=foe.prizes.slice(0,turn===16?2:3);
    const pick=()=>{const a=act();return a.card?.name||a.abilityName||a.name};
    assert.ok(ev("player('codex').hand.filter(c=>['Clavel','Ultra Ball','Electric Generator'].includes(c.name)).every(c=>canPlayTrainerEffect(c,'codex'))"));
    assert.equal(pick(),expected);
    if(turn!==12){g.stadium=null;assert.equal(pick(),expected);}
  });
}
test('Peter T21 and T23 • Tatsugiri prevents an empty Bench, then Dratini enables Rare Candy',()=>{
  const {p,g,foe,ev,card,cards,act}=position('HP','master','balanced');
  g.turnNumber=21;g.firstPlayer='codex';p.turnsTaken=10;
  g.stadium={card:card('Gapejaw Bog'),owner:'you'};
  p.active=card('Drampa',30,['Water Energy']);
  p.hand=cards('Mega Dragonite ex','Dragonite','Tatsugiri','Rare Candy','Double Dragon Energy','Great Ball','Pokémon Catcher','Nest Ball',L);
  foe.active=card(A,0,[R]);foe.active.tools=cards('Leftovers');foe.bench=[];
  p.prizes=p.prizes.slice(0,2);foe.prizes=foe.prizes.slice(0,2);
  assert.equal(act().card?.name,'Tatsugiri');
  assert.ok(!ev("canPlayTrainerEffect(player('codex').hand[6],'codex')"));
  g.turnNumber=23;p.turnsTaken=11;
  p.active=card('Drampa',60,['Water Energy','Double Dragon Energy']);
  p.bench=[card('Tatsugiri',20),card('Dratini',20),card('Dratini')];
  p.hand=cards('Mega Dragonite ex','Dragonite','Rare Candy','Pokémon Catcher',L,'Youngster');
  foe.active.damage=70;
  assert.ok(ev("canPlayTrainerEffect(player('codex').hand[2],'codex')"));
  assert.equal(act().name,'Outrage');
});
test('Djin vs Hisui T16 #120 • the turn after the recording rewinds',()=>{
  const {p,g,foe,card,cards,act}=position('DH','master','control');
  g.turnNumber=16;p.turnsTaken=7;p.active=card(A);
  p.bench=[card(Z,20),card(Z),card('Hisuian Growlithe')];p.bench[0].tools=cards('Leftovers');
  p.hand=cards('Zisu','Evolution Incense',O,Z,'Arezu',R,R,'Leftovers');
  p.deck=cards('Iscan','Switch','Zisu','Great Ball','Gapejaw Bog','Evolution Incense','Gapejaw Bog','Arezu','Perrin',B);
  foe.hand=cards('Enamorus','Sonia','Switch',F,'Luminous Energy','Nest Ball');
  p.prizes=p.prizes.slice(0,3);foe.prizes=foe.prizes.slice(0,2);
  foe.active=card('Landorus',0,[L,F]);foe.bench=[card('Thundurus',0,[L,L]),card('Tornadus',50),card('Enamorus')];
  assert.equal(act().card?.name,'Leftovers');
});
