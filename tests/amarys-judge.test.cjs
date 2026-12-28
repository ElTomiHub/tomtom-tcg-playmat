const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const { createEngineRunner, loadFixture } = require('./integration-harness.cjs');

const prints = [
  ['Amarys', 'SV8a', '194', 'PRE 132', 'Draw 4 cards. At the end of this turn, if you have 5 or more cards in your hand, discard your hand.'],
  ['Judge', 'SV9a', '83', 'DRI 222', 'Each player shuffles their hand into their deck and draws 4 cards.']
];
const read = (r, code, values={}) => {
  Object.assign(r.context, values);
  return vm.runInContext(code, r.context);
};

for (const [name, set, number, english, effect] of prints) {
  test(name+' repairs a missing Japanese print offline without matching a modified card', async () => {
    const r=createEngineRunner(loadFixture());
    const saved={id:'missing', name, setCode:set.toUpperCase(), cardNumber:number,
      categoryHint:'Trainer', meta:null, lookupError:'Failed to fetch'};
    r.api.loadSavedLibrary([saved]);
    const card=()=>r.api.libraryAudit().find(c=>c.id===saved.id);
    assert.equal(card().status,'implemented');
    await r.api.checkLibrary();
    const c=card();
    assert.equal(c.status,'implemented');
    assert.equal(c.lookupError,undefined);
    assert.equal(c.language,'ja');
    assert.equal(c.meta.category,'Trainer');
    assert.equal(c.meta.trainerType,'Supporter');
    assert.equal(c.meta.translationSource,english);
    assert.equal(c.meta.sourceUrl,'https://limitlesstcg.com/cards/jp/'+set+'/'+number);
    assert.equal(c.meta.image,'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpc/'+set+'/'+set+'_'+number+'_R_JP.png');
    assert.equal(c.meta.effect,effect);
    const details=await r.api.fetchDetails({...saved,cardNumber:number.padStart(3,'0')});
    assert.equal(details.effect,effect);
    await assert.rejects(r.api.fetchDetails({...saved,categoryHint:'Pokemon'}),/category/);
    for (const change of [x=>x.name+='!',x=>x.cardNumber='1',x=>x.setCode='SV8',x=>x.language='en',
      x=>x.meta.effect+='!',x=>x.meta.effect=x.meta.effect.replace('4','3'),x=>x.meta.sourceUrl+='?',
      x=>x.meta.translationSource='other',x=>x.meta.trainerType='Item',x=>x.meta.rules=['other']]) {
      const bad=structuredClone(c);
      change(bad);
      assert.equal(read(r,'supporterEffectRuleFor(bad)',{bad}),null,String(change));
      assert.notEqual(read(r,'cardImplementationState(bad).key'),'implemented');
    }
    const altered=structuredClone(c);
    altered.meta.effect+=' Extra instruction.';
    r.api.loadSavedLibrary([altered]);
    await r.api.checkLibrary();
    assert.equal(card().meta.effect,altered.meta.effect);
    assert.notEqual(card().status,'implemented');
  });
}

async function match(opening=false) {
  const fixture=loadFixture(), r=createEngineRunner(fixture,5);
  fixture.decks.human.decklist=fixture.decks.human.decklist.replace('3 Judge SVI 176','2 Amarys SV8A 194\n1 Judge SV9A 83');
  fixture.decks.ai.decklist=fixture.decks.ai.decklist.replace('1 Judge SVI 176','1 Amarys SV8A 194');
  for (const [name,set,number] of prints) {
    fixture.cards.push(structuredClone(read(r,'exactPrintFor(print)',{print:{name,setCode:set,cardNumber:number}})));
  }
  r.api.setup(fixture,r.random,r.choose,()=>true);
  r.api.setLocalAi(false);
  const g=r.api.state(),p=g.players.you,foe=g.players.codex;
  if (!opening) {
    await r.api.endTurnFor('you');
    await r.api.endTurnFor('codex');
  }
  function hand(name, extras=0, owner=p) {
    owner.deck.push(...owner.hand.splice(0));
    if (!owner.deck.some(c=>c.name===name)) {
      const prize=owner.prizes.findIndex(c=>c.name===name);
      assert.ok(prize>=0,name+' in Prizes');
      owner.deck.push(...owner.prizes.splice(prize,1,owner.deck.pop()));
    }
    const i=owner.deck.findIndex(c=>c.name===name);
    assert.ok(i>=0,name+' in deck');
    const [card]=owner.deck.splice(i,1);
    owner.hand.push(card,...owner.deck.splice(0,extras));
    return card;
  }
  return {r,api:r.api,g,p,foe,hand,fixture};
}

test('both Supporters respect opening turn, ownership and the once-per-turn limit', async () => {
  const {api,p,hand}=await match(true);
  const judge=hand('Judge');
  const amarys=p.deck.splice(p.deck.findIndex(c=>c.name==='Amarys'),1)[0];
  assert.equal(amarys.name,'Amarys');
  p.hand.push(amarys);
  for (const c of [amarys,judge]) await api.playCard('you',c.id);
  assert.equal(p.hand.length,2);
  assert.equal(p.supporterPlayedThisTurn,false);
  await api.endTurnFor('you');
  await api.playCard('you',amarys.id);
  assert.equal(p.endTurnHandCheck,undefined);
  await api.endTurnFor('codex');
  await api.playCard('you',amarys.id);
  assert.equal(p.supporterPlayedThisTurn,true);
  const before=Array.from(p.hand,c=>c.id);
  await api.playCard('you',judge.id);
  assert.deepEqual(Array.from(p.hand,c=>c.id),before);
  assert.ok(p.hand.includes(judge));
});

test('Judge first shuffles both hands, excludes itself, then draws four per player', async () => {
  const {r,api,p,foe,g,hand}=await match();
  const judge=hand('Judge',3), own=[...p.hand.slice(1),...p.deck], other=[...foe.hand,...foe.deck];
  read(r,`const drawBeforeJudge=drawCards, judgeSnapshots=[];
    drawCards=(side,n)=>{judgeSnapshots.push([side,player('you').hand.length,player('codex').hand.length]);return drawBeforeJudge(side,n);};`);
  await api.playCard('you',judge.id);
  assert.equal(read(r,'JSON.stringify(judgeSnapshots)'),JSON.stringify([['you',0,0],['codex',4,0]]));
  for (const [owner,expected] of [[p,own],[foe,other]]) {
    assert.equal(owner.hand.length,4);
    assert.deepEqual(new Set([...owner.deck,...owner.hand]),new Set(expected));
  }
  assert.ok(p.discard.includes(judge));
  assert.ok(g.log.some(e=>/Judge.*shuffled.*drew 4/.test(e.message)));
  assert.equal(p.endTurnHandCheck,undefined);
});

test('Judge handles short decks and an empty hand, and cannot be used for no effect', async () => {
  const {r,api,p,foe,hand}=await match();
  const judge=hand('Judge');
  p.deck=[];foe.deck=[];foe.hand=[];
  assert.equal(read(r,'canPlayTrainerEffect(judge,"you")',{judge}),false);
  p.deck.push(...p.prizes.splice(0,2));foe.hand.push(...foe.prizes.splice(0,3));
  await api.playCard('you',judge.id);
  assert.equal(p.hand.length,2);assert.equal(foe.hand.length,3);
  assert.ok(p.discard.includes(judge));
});

test('Amarys requires a draw and resolves as far as possible with a short deck', async () => {
  const {api,p,hand}=await match();
  const card=hand('Amarys',3), last=p.deck.pop();
  p.deck=[];
  await api.playCard('you',card.id);
  assert.ok(p.hand.includes(card));
  assert.equal(p.endTurnHandCheck,undefined);
  p.deck.push(last);
  await api.playCard('you',card.id);
  assert.equal(p.hand.length,4);
  assert.ok(p.hand.includes(last));
  await api.endTurnFor('you');
  assert.equal(p.hand.length,4);
});

test('Amarys uses the final hand count, keeping four after an attachment and clearing the check', async () => {
  const {api,p,hand,g}=await match();
  const card=hand('Amarys');
  const index=p.deck.findIndex(c=>c.meta.category==='Energy');
  p.hand.push(p.deck.splice(index,1)[0]);
  await api.playCard('you',card.id);
  assert.equal(p.hand.length,5);
  api.attachFor('you',p.hand[0].id,p.active.id);
  assert.equal(p.hand.length,4);
  await api.endTurnFor('you');
  assert.equal(p.hand.length,4);
  assert.equal(p.endTurnHandCheck,undefined);
  assert.ok(g.log.some(e=>/Amarys.*kept/.test(e.message)));
  await api.endTurnFor('codex');
  await api.endTurnFor('you');
  assert.equal(p.hand.length,5);
});

test('attack Prize is the fifth card and is discarded before the next turn', async () => {
  const {api,g,p,foe,hand}=await match();
  const card=hand('Amarys');
  p.active.energy.push(p.deck.splice(p.deck.findIndex(c=>c.name==='Lightning Energy'),1)[0]);
  foe.active.damage=Number(foe.active.meta.hp)-10;
  const prizes=[...p.prizes];
  await api.playCard('you',card.id);
  assert.equal(p.hand.length,4);
  const drawn=[...p.hand];
  await api.attack('you',0);
  if(g.pendingPromotion) await api.promote();
  assert.equal(p.prizes.length,5);
  assert.equal(p.hand.length,0);
  assert.ok([...drawn,prizes.find(c=>!p.prizes.includes(c))].every(c=>p.discard.includes(c)));
  assert.equal(g.turn,'codex');
  assert.equal(g.log.filter(e=>/Amarys.*discarded all 5/.test(e.message)).length,1);
});

test('Checkup Prizes arrive after the Amarys check', async () => {
  const {api,g,p,foe,hand}=await match();
  const card=hand('Amarys');
  await api.playCard('you',card.id);
  foe.active.damage=Number(foe.active.meta.hp)-10;
  foe.active.conditions=[{type:'poisoned'}];
  await api.endTurnFor('you');
  if(g.pendingPromotion) await api.promote();
  assert.equal(p.prizes.length,5);
  assert.equal(p.hand.length,5);
  assert.equal(p.endTurnHandCheck,undefined);
});

test('Amarys survives save and resume, rejects altered pending checks and affects only its owner', async () => {
  const {api,r,p,hand,fixture,foe}=await match();
  const card=hand('Amarys',2);
  await api.playCard('you',card.id);
  assert.equal(p.hand.length,6);
  assert.equal(api.saveMatch(),true);
  const key='codexPokemonPlaymat.unfinishedMatch.v1', raw=r.context.localStorage.getItem(key);
  for (const field of ['sourceId','threshold','source','turn']) {
    const invalid=JSON.parse(raw);
    invalid.game.players.you.endTurnHandCheck[field]='bad';
    assert.throws(()=>api.validateMatch(invalid));
  }
  const fresh=createEngineRunner(fixture);
  fresh.api.restoreBackup(api.backup());
  fresh.context.localStorage.setItem(key,raw);
  assert.equal(fresh.api.resumeMatch(),true);
  const resumed=fresh.api.state().players;
  const ids=resumed.you.hand.map(c=>c.id);
  await fresh.api.endTurnFor('you');
  assert.equal(resumed.you.hand.length,0);
  assert.ok(ids.every(id=>resumed.you.discard.some(c=>c.id===id)));
  assert.equal(resumed.codex.hand.length,foe.hand.length+1);
  assert.equal(resumed.you.endTurnHandCheck,undefined);
});

test('Yami considers the discard threshold and uses the same resolution', async () => {
  const {r,api,p,foe,hand}=await match();
  await api.endTurnFor('you');
  const card=hand('Amarys',0,foe);
  const score=()=>read(r,'aiSupporterScore(amarys)',{amarys:card});
  assert.ok(score()>0);
  assert.match(read(r,'yamiDecisionReason({type:"supporter",card:amarys})'),/fewer than 5/);
  foe.hand.push(...foe.deck.splice(0,5));
  assert.ok(score()<0);
  const size=p.hand.length;
  await api.playCard('codex',card.id);
  assert.equal(foe.hand.length,9);
  await api.endTurnFor('codex');
  assert.equal(foe.hand.length,0);
  assert.equal(p.hand.length,size+1);
});
