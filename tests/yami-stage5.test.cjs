const assert=require('node:assert/strict'),{test}=require('node:test');
const {games,setup,keep}=require('../scripts/yami-stage5-collect.cjs');
const {factory,plan}=require('../scripts/yami-stage5-trials.cjs');
const {check}=require('../scripts/yami-stage5-verify.cjs');
const {instance}=require('../scripts/yami-3b-lab.cjs');
const {fixture}=require('../scripts/yami-profiles.cjs');
const {summarize,qualifies}=require('../scripts/yami-stage5-report.cjs');
const {packet,writeReview}=require('../scripts/yami-review.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');

test('Stage 5 schedules use disjoint seeds, all decks, styles and seats',()=>{
  assert.equal(games.length,200);
  assert.equal(new Set(games.map(g=>g.seed)).size,200);
  const panel=k=>games.filter(g=>g.panel===k);
  for(const [k,first,n] of [['discovery',851001,30],['validation',852001,90],['candy',853001,20],['extension',854001,60]]){
    const jobs=panel(k);assert.equal(jobs.length,n);
    for(const [i,j] of jobs.entries())assert.equal(j.seed,first+i);
  }
  for(const deck of 'HIZDP')for(const seat of [0,1])for(const style of ['aggro','balanced','control'])
    assert.equal(panel('validation').filter(g=>g.pair[seat]===deck&&g.style===style).length,6);
  assert(panel('candy').every(g=>g.pair.includes('P')));
  assert(panel('extension').every(g=>['ZP','PZ'].includes(g.pair)));
});
test('Stage 5 setup preserves order, required Supporter slot, budget and Bench rescue',()=>{
  const observations=setup.map((card,id)=>({card,id:String(id),legal:true,reason:'OUTRANKED'})).reverse();
  const p={prizes:[1,2]},s={game:{players:{codex:p}},count:23,observations};
  const run=(a,panel='validation')=>keep({...s},a,{log:['Target was Knocked Out.']},{panel},{players:{codex:{prizes:[1]}}});
  assert.deepEqual(run({type:'attack'}).map(x=>x.card),setup);
  assert(!run({type:'supporter'}).some(x=>x.card==='Clavel'));
  s.count=24;assert.equal(run({type:'attack'}).length,0);
  s.observations=[{card:'Rare Candy',legal:true,reason:'OUTRANKED'}];
  assert.equal(run({type:'bench',card:{name:'Tatsugiri'}},'candy').length,0);
});
test('Stage 5 acceptance uses a strictly positive clustered lower bound and both minimum counts',()=>{
  const rows=Array.from({length:20},(_,i)=>({opening:i%8,a:10,b:16+i%2,gain:6+i%2,loss:0,reason:'OUTRANKED'}));
  assert(qualifies(summarize(rows)));
  assert(!qualifies(summarize(rows.slice(0,19))));
  assert(!qualifies(summarize(rows.map((x,i)=>({...x,opening:i%7})))));
  assert(!qualifies(summarize(rows.map((x,i)=>({...x,b:i%2?17:4})))));
  assert(!qualifies(summarize([])));
});
const make=factory();
function board(pair,style,turn){
  const h=instance(make,{pair,style,seed:851008});
  const g=structuredClone(h.get()),p=g.players.codex,q=g.players.you;
  Object.assign(g,{phase:'play',turn:'codex',firstTurn:false,firstPlayer:'you',turnNumber:turn,stadium:null,pendingPromotion:null,pendingCheckup:null});
  for(const owner of [p,q])Object.assign(owner,{turnsTaken:turn/2-1,attackedThisTurn:false,energyAttachedThisTurn:false,
    supporterPlayedThisTurn:false,bench:[],hand:[],discard:[]});
  const f=fixture(pair);let id=0;
  const card=(name,n)=>{
    const source=f.cards.find(c=>c.name===name&&(n===undefined||c.cardNumber===String(n)));
    assert.ok(source,name);
    return {...structuredClone(source),id:'stage5-'+id++,energy:[],tools:[],evolutionStack:[],conditions:[],damage:0,enteredTurn:1,evolvedTurn:null};
  };
  const cards=(...names)=>names.map(n=>card(n));
  return {h,g,p,q,card,cards};
}
test('851008 T6 • use Ultra Ball then the original Dimensional Hand from the Bench',async()=>{
  const {h,g,p,q,card,cards}=board('DZ','aggro',6);
  p.active=card('Mr. Mime');p.active.energy=cards('Psychic Energy');
  p.bench=cards('Alakazam ex','Abra');
  const attacker=p.bench[0];attacker.energy=cards('Psychic Energy','Psychic Energy');
  p.hand=cards('Jacinthe','Psychic Energy','Hatterene V','Switch','Ancient Cemetery','Dawn','Ultra Ball',"Lillie's Determination");
  q.active=card('Enamorus');q.active.damage=60;q.active.energy=cards('Luminous Energy','Psychic Energy');
  q.bench=cards('Thundurus','Tornadus','Enamorus');
  const s={game:g,kind:'attack',count:3,base:{type:'attack',pokemon:attacker.id,name:'Dimensional Hand',index:1}};
  assert.equal((await check(h,s,p.hand[6],610140020)).bench,true);
  assert(h.get().log.some(x=>x.message.includes('Dimensional Hand')));
});
test('Iono Fan • Ultra Ball followed by the saved end turn cannot launch another action',async()=>{
  const {h,g,p,q,card,cards}=board('ZI','control',16);
  p.active=card("Iono's Bellibolt ex");p.active.energy=cards('Lightning Energy');
  p.hand=cards('Ultra Ball','Iono','Levincia');
  p.bench=cards("Iono's Wattrel","Iono's Bellibolt ex","Iono's Voltorb");
  q.active=card('Giratina');
  const s={game:g,kind:'end',count:2,base:{type:'end_turn'}};
  await check(h,s,p.hand[0],610120000);assert.equal(h.get().turn,'you');
});
test('853015 T4 • compare Candy with the actual Dragonair and require a strict improvement',()=>{
  const {h,g,p,q,card,cards}=board('ZP','control',4);
  p.active=card('Dratini');p.bench=cards('Drampa','Dratini','Dratini','Drampa');
  p.hand=[card('Dragonair'),card('Dragonite',149),...cards('Nemona','Lance','Water Energy','Water Energy','Rare Candy','Lightning Energy')];
  q.active=card('Mr. Mime');q.bench=cards('Giratina','Xerneas','Flutter Mane');
  g.stadium={card:card('Ancient Cemetery'),owner:'you'};
  const s={game:g,count:2,base:{type:'evolve',card:p.hand[0].id,target:p.active.id},observations:[{id:p.hand[6].id}]};
  const result=plan(h,s);assert(result.trigger);assert(result.b.value>result.a.value);
  assert.equal(result.b.card,'Dragonite');
  assert.equal(result.b.target,p.active.id);
  assert.equal(p.active.name,'Dratini');
});
test('Plain-text review packets accept an offline-only diff and keep the engine label',t=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'yami-review-'));
  const report=path.join(folder,'review.md'),out=path.join(folder,'packet.txt'),txt=path.join(folder,'review.txt');
  t.after(()=>{for(const p of [report,out,txt])if(fs.existsSync(p))fs.unlinkSync(p);fs.rmdirSync(folder);});
  fs.writeFileSync(report,'# Evidence\n');
  const diff='diff --git a/scripts/test.cjs b/scripts/test.cjs\n+ok';
  writeReview('base','97cfb00',report,'## Stage 5\nNotes',diff,out);
  assert.equal(fs.readFileSync(report,'utf8'),fs.readFileSync(txt,'utf8'));
  const data=fs.readFileSync(out,'utf8');
  for(const part of ['UPDATED CHANGELOG','Engine 97cfb00','CODE CHANGES',diff,'engine is unchanged'])assert(data.includes(part));
  assert.throws(()=>packet('a','b','text','## Stage 5',''));
});
