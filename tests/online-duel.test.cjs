const assert = require('node:assert/strict');
const {test,before,after} = require('node:test');
const {execFileSync} = require('node:child_process');
const {mkdtempSync,copyFileSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {pathToFileURL} = require('node:url');
const {randomUUID} = require('node:crypto');
const {watchDuelRoom} = require('../assets/duel-realtime.js');

let dir, handleDuel, catalog;
before(async()=>{
  dir = mkdtempSync(join(tmpdir(),'tomtom-duel-test-'));
  const root = join(__dirname,'..');
  execFileSync(process.execPath,[join(root,'scripts','build-duel-engine.cjs'),dir]);
  copyFileSync(join(root,'supabase','functions','duel-match','match.mjs'),join(dir,'match.mjs'));
  ({handleDuel} = await import(pathToFileURL(join(dir,'match.mjs')).href));
  ({catalog} = await import(pathToFileURL(join(dir,'catalog.generated.mjs')).href));
});
after(()=>{ if (dir) rmSync(dir,{recursive:true,force:true}); });

async function createRoom(first = 'guest', hostDeck = null) {
  const code = randomUUID();
  const room = {host:'Host',guest:'Guest',hostFace:null,first:null,result:null,closed:false,revision:0,state:null};
  const db = seat => ({
    load:async()=>structuredClone({...room,seat}),
    save:async(_,revision,expectedFirst,unflipped,state)=>{
      if (revision!==room.revision || expectedFirst!==room.first || unflipped && room.hostFace) return null;
      room.state=JSON.parse(JSON.stringify(state));
      return ++room.revision;
    }
  });
  const call=(seat,op,fields={})=>handleDuel({op,room:code,revision:room.revision,requestId:randomUUID(),...fields},db(seat));
  const move=(seat,action,fields)=>call(seat,'move',{action,...fields});
  for (const [seat,name] of [['host','Peter Dragonite'],['guest','Iono Fan']]) {
    const deck=(seat==='host' && hostDeck) || catalog.decks.find(row=>row.name===name);
    await call(seat,'deck',{name:deck.name,text:deck.decklist});
  }
  room.hostFace='heads';
  room.first=first;
  room.result=first==='host'?'heads':'tails';
  await call('host','read');
  return {room,call,move};
}

function take(owner,predicate) {
  for (const zone of ['deck','hand','prizes','bench']) {
    const i=owner[zone].findIndex(predicate);
    if (i<0) continue;
    const [card]=owner[zone].splice(i,1);
    if (zone==='prizes') owner.prizes.push(owner.deck.pop());
    return card;
  }
  throw Error('The test card is missing.');
}

async function chooseOpening(duel,seat) {
  let state=await duel.call(seat,'read');
  if (state.match.actions.main.some(action=>action.kind==='mulligan_bonus'))
    state=await duel.move(seat,{kind:'mulligan_bonus',count:0});
  const active=Object.entries(state.match.actions.hand).find(([,actions])=>actions.some(a=>a.kind==='active'))[0];
  state=await duel.move(seat,{kind:'active',card:active});
  const bench=Object.entries(state.match.actions.hand).find(([,actions])=>actions.some(a=>a.kind==='bench'))?.[0];
  if (bench) await duel.move(seat,{kind:'bench',card:bench});
  return duel.move(seat,{kind:'setup_ready'});
}

test('duels lock both decks, protect opening cards and resume the same turn after a reload',async()=>{
  const duel=await createRoom();
  const before=await duel.call('host','read');
  assert.equal(before.match.phase,'setup');
  assert.equal(before.match.opponent.hand,undefined);
  const hidden=duel.room.state.game.players.codex.hand[0];
  assert.ok(!JSON.stringify(before).includes(hidden.id));
  await chooseOpening(duel,'host');
  assert.deepEqual((await duel.call('guest','read')).match.opponent.active,{hidden:true});
  assert.equal((await chooseOpening(duel,'guest')).match.yours,true);
  const host=await duel.call('host','read');
  assert.equal(host.match.phase,'play');
  assert.equal(host.match.yours,false);
  assert.equal(host.match.you.prizeCount,6);
  assert.ok(host.match.opponent.active.name);
  await assert.rejects(duel.move('host',{kind:'pass'}),/unavailable/);
  const requestId=randomUUID();
  const revision=duel.room.revision;
  await duel.move('guest',{kind:'pass'},{requestId,revision});
  const reloaded=await duel.move('guest',{kind:'pass'},{requestId,revision});
  assert.equal(reloaded.match.turnNumber,2);
  await assert.rejects(duel.move('host',{kind:'pass'},{revision}),/changed/);
  assert.equal((await duel.call('host','read')).match.yours,true);
  assert.equal((await duel.move('host',{kind:'concede'})).match.winner,'opponent');
  assert.equal((await duel.call('guest','read')).match.winner,'you');
});

test('a deck search pauses for the acting player and keeps the inspected deck private',async()=>{
  const duel=await createRoom('host');
  await chooseOpening(duel,'host');
  await chooseOpening(duel,'guest');
  const actor=duel.room.state.game.players.you;
  const find=card=>card.name==='Nest Ball';
  if (!actor.hand.some(find)) {
    const index=actor.deck.findIndex(find);
    assert.ok(index>=0);
    actor.hand.push(...actor.deck.splice(index,1,actor.hand.pop()));
  }
  const item=actor.hand.find(find);
  assert.ok(item);
  const waiting=await duel.move('host',{kind:'trainer',card:item.id});
  assert.equal(waiting.choice.kind,'cards');
  assert.equal(waiting.choice.canCancel,false);
  assert.ok(waiting.choice.candidates.length);
  const requested=waiting.choice.candidates[0].id;
  const other=await duel.call('guest','read');
  assert.equal(other.waitingFor,'host');
  assert.equal(other.choice,undefined);
  assert.ok(!JSON.stringify(other).includes(requested));
  await assert.rejects(duel.call('guest','answer',{step:waiting.choice.step,answer:[requested]}),/other player/);
  await assert.rejects(duel.call('host','answer',{step:waiting.choice.step,answer:['missing']}),/eligible/);
  const completed=await duel.call('host','answer',{step:waiting.choice.step,answer:[requested]});
  assert.equal(completed.choice,undefined);
  assert.ok(completed.match.you.bench.some(card=>card.id===requested));
  assert.ok(completed.match.you.discard.some(card=>card.id===item.id));
});

test('a complete duel ends at deck-out with the correct winner on both screens',async()=>{
  const duel=await createRoom();
  await chooseOpening(duel,'host');
  let state=await chooseOpening(duel,'guest');
  for (let turn=0;turn<120 && state.match.phase==='play';turn++) {
    const side=duel.room.state.game.turn==='you'?'host':'guest';
    state=await duel.move(side,{kind:'pass'});
  }
  assert.equal(state.match.phase,'finished');
  const host=await duel.call('host','read'), guest=await duel.call('guest','read');
  assert.equal(host.match.phase,'finished');
  assert.match(host.match.reason,/could not draw/);
  assert.equal([host.match.winner,guest.match.winner].sort().join(','),'opponent,you');
});

test('Fainting Spell resolves both Prize awards before the two online promotion choices',async()=>{
  const {createDuelEngine}=await import(pathToFileURL(join(dir,'engine.generated.mjs')).href);
  let seed=42;
  const setup=createDuelEngine({catalog,random:()=>((seed=seed*16807%2147483647)/2147483647),choose:()=>null});
  const deck=await setup.validateDeck('Shadow','4 Gastly SV5K 80\n2 Gengar ex M6a 131\n2 Mega Darkrai ex M5 114\n52 Darkness Energy MEE 7');
  assert.deepEqual(deck.warnings,[]);
  const game=setup.start({host:deck,guest:deck},{host:'Host',guest:'Guest'},'you','heads',randomUUID());
  Object.assign(game,{phase:'play',turnNumber:3,firstTurn:false});
  const {you,codex}=game.players;
  you.turnsTaken=codex.turnsTaken=1;
  for (const owner of [you,codex]) {
    owner.active=take(owner,c=>c.name===(owner===you?'Mega Darkrai ex':'Gengar ex'));
    owner.bench.push(take(owner,c=>c.name==='Gastly'));
    owner.prizes=owner.deck.splice(0,6);
  }
  for (let n=0;n<2;n++) you.active.energy.push(take(you,c=>c.name==='Darkness Energy'));
  codex.active.damage=170;
  const move=async(side,action)=>{
    const engine=createDuelEngine({catalog,random:()=>0.1,choose:()=>null});
    engine.load(JSON.parse(JSON.stringify(game)));
    const result=await engine.apply(side,action);
    Object.assign(game,result.game);
    return result;
  };
  const result=await move('you',{kind:'attack',card:you.active.id,index:0});
  assert.deepEqual(result.coins,['Heads']);
  assert.equal(game.players.you.prizes.length,4);
  assert.equal(game.players.codex.prizes.length,3);
  assert.equal(game.pendingPromotion,'codex');
  assert.equal(game.pendingPromotionAfter,'you');
  await move('codex',{kind:'promote',card:codex.bench[0].id});
  assert.equal(game.pendingPromotion,'you');
  await move('you',{kind:'promote',card:you.bench[0].id});
  assert.equal(game.pendingPromotion,null);
  assert.equal(game.turn,'codex');
  assert.equal(game.turnNumber,4);
});

test('an attack awards a Prize and waits for the human guest to promote',async()=>{
  const duel=await createRoom('host');
  await chooseOpening(duel,'host');
  await chooseOpening(duel,'guest');
  await duel.move('host',{kind:'pass'});
  await duel.move('guest',{kind:'pass'});
  const {you,codex} = duel.room.state.game.players;
  const attacker=take(you,card=>card.name==='Dragonite ex');
  you.bench.push(you.active);
  you.active=attacker;
  attacker.energy.push(take(you,card=>card.name==='Water Energy'),take(you,card=>card.name==='Lightning Energy'));
  if (!codex.bench.length) codex.bench.push(take(codex,card=>card.meta.stage==='Basic'));

  const before=await duel.call('host','read');
  const meteor=before.match.actions.board[attacker.id].find(action=>action.kind==='attack' && action.label==='Meteor Break');
  assert.ok(meteor);
  const result=await duel.move('host',{kind:'attack',card:attacker.id,index:meteor.index});
  assert.equal(result.match.you.prizeCount,5);
  assert.equal(result.match.opponent.active,null);
  assert.equal(result.match.opponentPromotion,true);
  assert.ok(result.events.some(text=>/^Coin flips · (Heads|Tails)$/.test(text)));
  assert.deepEqual(result.lastMove,{revision:result.revision,seat:'host',kind:'attack',label:'Dragonite ex used Meteor Break.',attacker:attacker.id});
  const guest=await duel.call('guest','read');
  const promoted=guest.match.you.bench[0].id;
  const next=await duel.move('guest',{kind:'promote',card:promoted});
  assert.equal(next.match.you.active.id,promoted);
  assert.equal(next.match.yours,true);
  assert.equal(next.match.turnNumber,4);
});

test('Corkscrew Dive offers the host a draw at five cards before the guest promotes',async()=>{
  const duel=await createRoom('guest',catalog.decks.find(deck=>deck.name==='4 Seasons Djin'));
  await chooseOpening(duel,'host');
  await chooseOpening(duel,'guest');
  await duel.move('guest',{kind:'pass'});
  const {you,codex}=duel.room.state.game.players;
  you.deck.push(you.active,...you.bench.splice(0),...you.hand.splice(0));
  you.active=take(you,card=>card.name==='Tornadus');
  for (const name of ['Thundurus','Landorus','Enamorus']) you.bench.push(take(you,card=>card.name===name));
  you.hand=you.deck.splice(0,5);
  if (!codex.bench.length) codex.bench.push(take(codex,card=>card.meta.stage==='Basic'));
  codex.active.meta.hp=70;
  codex.active.meta.resistances=[];
  const waiting=await duel.move('host',{kind:'attack',card:you.active.id,index:0});
  assert.equal(waiting.choice?.accept,'Draw 1 card');
  assert.equal(waiting.match.you.prizeCount,6);
  assert.equal((await duel.call('guest','read')).waitingFor,'host');
  const result=await duel.call('host','answer',{step:waiting.choice.step,answer:true});
  assert.equal(result.match.you.hand.length,7);
  assert.equal(result.match.you.prizeCount,5);
  assert.equal(result.match.opponentPromotion,true);
});

test('Jolting Charge searches for two of each printed Energy type and can split the attachments',async()=>{
  const decklist = '4 Joltik SV7 108\n4 Dratini SVD 88\n18 Grass Energy MEE 1\n22 Lightning Energy MEE 4\n12 Water Energy MEE 3';
  const duel = await createRoom('guest',{name:'Jolting Charge test',decklist});
  await chooseOpening(duel,'host');
  await chooseOpening(duel,'guest');
  await duel.move('guest',{kind:'pass'});
  const {you,codex} = duel.room.state.game.players;
  if (you.active.name!=='Joltik') {
    const joltik = take(you,card=>card.name==='Joltik');
    you.bench.push(you.active);
    you.active = joltik;
  }
  if (!you.bench.length) you.bench.push(take(you,card=>card.name==='Dratini'));
  const attacker = you.active, bench = you.bench[0];
  attacker.energy.push(take(you,card=>card.name==='Water Energy'));
  const before = await duel.call('host','read');
  assert.equal(attacker.meta.language,'ja');
  const attack = before.match.actions.board[attacker.id].find(action=>action.label==='Jolting Charge');
  assert.ok(attack);
  const answer = (state,ids) => duel.call('host','answer',{step:state.choice.step,answer:ids});
  let waiting = await duel.move('host',{kind:'attack',card:attacker.id,index:attack.index});
  for (const [type, targets] of [['Grass',[attacker.id,bench.id]],['Lightning',[bench.id,bench.id]]]) {
    assert.equal(waiting.choice.max,2);
    assert.ok(waiting.choice.candidates.length>=3);
    assert.ok(waiting.choice.candidates.every(card=>card.name===type+' Energy'));
    const ids = waiting.choice.candidates.slice(0,3).map(card=>card.id);
    await assert.rejects(answer(waiting,ids),/eligible/);
    const guest = await duel.call('guest','read');
    assert.equal(guest.choice,undefined);
    assert.ok(!JSON.stringify(guest).includes(ids[0]));
    waiting = await answer(waiting,ids.slice(0,2));
    for (const target of targets) waiting = await answer(waiting,target);
  }
  assert.equal(waiting.choice,undefined);
  assert.equal(waiting.match.yours,false);
  assert.deepEqual(waiting.match.you.active.energy.map(card=>card.name),['Water Energy','Grass Energy']);
  assert.deepEqual(waiting.match.you.bench.find(card=>card.id===bench.id).energy.map(card=>card.name),
    ['Grass Energy','Lightning Energy','Lightning Energy']);
  assert.equal(waiting.match.you.deckCount,before.match.you.deckCount-4);
  assert.equal(duel.room.state.game.players.codex.active.damage,codex.active.damage);
});

test('unchanged reads avoid a full board response and a stale revision gets the latest turn',async()=>{
  const duel = await createRoom('host');
  await chooseOpening(duel,'host');
  const snapshot = await chooseOpening(duel,'guest');
  assert.deepEqual(await duel.call('guest','read',{knownRevision:snapshot.revision}),{unchanged:true,revision:snapshot.revision});
  const updated = await duel.move('host',{kind:'pass'});
  const other = await duel.call('guest','read',{knownRevision:snapshot.revision});
  assert.equal(other.revision,updated.revision);
  assert.equal(other.match.yours,true);
  assert.equal(other.match.opponent.hand,undefined);
  assert.ok(!('attacker' in other.lastMove));
  duel.room.closed = true;
  assert.equal((await duel.call('guest','read',{knownRevision:updated.revision})).closed,true);
});

test('the private revision socket uses room-scoped authentication and accepts only revision notices',()=>{
  let socket;
  class TestSocket {
    constructor(url) { this.url=url; this.readyState=1; this.listeners={}; this.sent=[]; socket=this; }
    addEventListener(event,listen) { this.listeners[event]=listen; }
    send(text) { this.sent.push(JSON.parse(text)); }
    emit(frame) { this.listeners.message({data:JSON.stringify(frame)}); }
    close() { this.readyState=3; this.listeners.close(); }
  }
  let session={userId:'host',access_token:'old-token'};
  const room=randomUUID(), revisions=[], states=[];
  const watcher=watchDuelRoom({projectUrl:'https://example.supabase.co',publishableKey:'sb_publishable_test',room,
    readSession:()=>session,onRevision:revision=>revisions.push(revision),onStatus:state=>states.push(state),Socket:TestSocket});
  try {
    watcher.sync();
    assert.equal(new URL(socket.url).protocol,'wss:');
    assert.ok(!socket.url.includes('old-token'));
    socket.listeners.open();
    const [join]=socket.sent;
    assert.equal(join.topic,'realtime:playmat-duel:'+room);
    assert.equal(join.payload.config.private,true);
    assert.equal(join.payload.access_token,session.access_token);
    const broadcast=(topic,event,revision)=>socket.emit({topic,event:'broadcast',payload:{event,payload:{revision}}});
    broadcast(join.topic,'revision',3);
    assert.deepEqual(revisions,[]);
    socket.emit({topic:join.topic,event:'phx_reply',ref:join.ref,payload:{status:'ok'}});
    broadcast('realtime:unrelated','revision',4);
    broadcast(join.topic,'other',5);
    broadcast(join.topic,'revision','6');
    broadcast(join.topic,'revision',7);
    assert.deepEqual(revisions,[7]);
    session={...session,access_token:'new-token'};
    watcher.sync();
    assert.deepEqual(socket.sent.at(-1).payload,{access_token:'new-token'});
    assert.deepEqual(states,[true]);
  } finally { watcher.close(); }
  assert.deepEqual(states,[true,false]);
});
