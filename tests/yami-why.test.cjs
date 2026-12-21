const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {loadFixture,createEngineRunner}=require('./integration-harness.cjs');
const {fixture}=require('../scripts/yami-profiles.cjs');

function position(f=loadFixture()){
  const r=createEngineRunner(f,71);
  r.api.setup(f,r.random,r.choose,()=>true,{yamiDifficulty:'master'});
  const g=r.api.state(),p=g.players.codex,foe=g.players.you;
  Object.assign(g,{phase:'play',turn:'codex',turnNumber:4,firstPlayer:'you',firstTurn:false});
  Object.assign(p,{turnsTaken:1,hand:[],bench:[],discard:[],attackedThisTurn:false,energyAttachedThisTurn:false,supporterPlayedThisTurn:false});
  let id=0;
  const card=name=>{
    const c=f.cards.find(c=>c.name===name);
    assert.ok(c,name);
    return {...structuredClone(c),id:'why-'+id++,damage:0,energy:[],tools:[],conditions:[],evolutionStack:[],enteredTurn:1,evolvedTurn:null};
  };
  const run=source=>vm.runInContext(source,r.context);
  const step=async action=>{
    r.api.clearVisuals();
    const count=g.log.length;
    const original=r.context.chooseLocalAiAction;
    if(action) r.context.chooseLocalAiAction=()=>action;
    try { await r.api.aiStep(); } finally {r.context.chooseLocalAiAction=original;}
    const added=g.log.slice(0,g.log.length-count);
    const explained=added.filter(entry=>entry.reason);
    assert.equal(explained.length,1,added.map(entry=>entry.message).join('\n'));
    assert.ok(g.matchHistory.timeline.some(item=>item.reason===explained[0].reason && item.message===explained[0].message));
    return explained[0];
  };
  return {r,g,p,foe,run,card,step};
}

test('Djin explains the actual draw and Knock Out without exposing the other cards in hand',async()=>{
  const {r,g,p,foe,card,step,run}=position(fixture('HD'));
  p.active=card('Tornadus');
  p.bench=['Thundurus','Landorus','Enamorus'].map(card);
  p.hand=Array.from({length:5},()=>card('Shauna'));
  p.supporterPlayedThisTurn=true;
  foe.active=card('Hisuian Arcanine');
  foe.active.damage=90;
  foe.bench=[card('Hisuian Qwilfish')];
  const before=JSON.stringify(g),action=r.api.aiAction();
  assert.equal(action.name,'Corkscrew Dive');
  r.context.testAction=action;
  run('yamiDecisionReason(testAction)');
  assert.equal(JSON.stringify(g),before);
  const hit=await step();
  assert.match(hit.message,/Corkscrew Dive/);
  assert.match(hit.reason,/Knock Out.*Hisuian Arcanine.*draw 1 card before taking Prizes.*Incarnate Union/);
  assert.doesNotMatch(hit.reason,/Shauna/);
  assert.equal(p.hand.length,7);
  assert.equal(g.pendingPromotion,'you');
  run('renderLog()');
  assert.match(r.document.getElementById('moveLog').innerHTML,/Why\?.*Incarnate Union/s);
  r.api.finishMatch('codex','Test');
  assert.match(run('matchSummaryMarkup(buildMatchSummary())'),/Why\?.*Incarnate Union/s);
});

test('a Bench play, an Evolution and its activated Ability each explain the relevant move once',async()=>{
  const {p,card,step}=position();
  p.active=card('Dratini');
  const basic=card('Dratini'),evo=card('Dragonair');
  p.hand=[basic,evo];
  assert.match((await step({type:'bench',card:basic})).reason,/backup/);
  p.active.energy=[card('Water Energy')];
  assert.match((await step({type:'evolve',card:evo,target:p.active})).reason,/Evolutionary Guidance/);
  assert.match((await step({type:'ability',pokemon:p.active,abilityName:'Evolutionary Guidance'})).reason,/Evolution line/);
});

test('Items, Tools, Supporters, Stadium plays and Stadium uses retain separate reasons',async()=>{
  const {p,card,step}=position();
  p.active=card('Dratini');
  const item=card('Nest Ball'),tool=card('Bravery Charm'),stadium=card('Levincia'),supporter=card('Nemona');
  p.hand=[item,tool,stadium,supporter];
  p.deck.push(card('Dratini'));
  assert.match((await step({type:'trainer',card:item})).reason,/Basics/);
  assert.match((await step({type:'trainer',card:tool,targetId:p.active.id})).reason,/survive/);
  assert.match((await step({type:'play_stadium',card:stadium})).reason,/recover Lightning/);
  p.discard.push(card('Lightning Energy'));
  assert.match((await step({type:'stadium'})).reason,/recover Lightning/);
  const reason='I can draw before taking this knockout.';
  assert.equal((await step({type:'supporter',card:supporter,reason})).reason,reason);
});

test('passing without an attack explains the constraint, with no reason on the next player’s draw',async()=>{
  const {p,g,card,step}=position();
  p.active=card('Dratini');
  p.bench=[card('Dratini')];
  const pass=await step({type:'end_turn'});
  assert.match(pass.message,/ended its turn/);
  assert.match(pass.reason,/no legal attack/);
  assert.equal(g.turn,'you');
  assert.ok(!g.log.some(entry=>entry.turn===5 && entry.reason));
});

test('a failed Trainer transaction leaves no explanation, and future plan cards remain private',async()=>{
  const {r,p,card,run}=position();
  const item=card('Nest Ball');
  p.active=card('Dratini');
  p.hand=[item];
  const action={type:'trainer',card:item,pattern:'energy',line:['Nest Ball','Secret card'],reason:'I can follow this with Secret card.'};
  r.context.testAction=action;
  assert.doesNotMatch(run('yamiDecisionReason(testAction)'),/Secret card/);
  run('chooseLocalAiAction=()=>testAction; resolveBuiltInItem=async()=>false');
  await r.api.aiStep();
  const after=r.api.state();
  assert.ok(after.players.codex.hand.some(c=>c.id===item.id));
  assert.ok(after.log.some(entry=>entry.message.includes('resolution failed')));
  assert.equal(after.log.filter(e=>e.reason).length,0);
  assert.equal(after.matchHistory.timeline.filter(e=>e.reason).length,0);
});

test('Tornadus at six cards takes just the Prize and manual play never gets an AI reason',async()=>{
  const {r,g,p,foe,card,run}=position(fixture('HD'));
  r.api.setLocalAi(false);
  run("controlSide='codex'");
  p.active=card('Tornadus');
  p.bench=['Thundurus','Landorus','Enamorus'].map(card);
  p.hand=Array.from({length:6},()=>card('Shauna'));
  foe.active=card('Hisuian Arcanine');
  foe.active.damage=90;
  foe.bench=[card('Hisuian Qwilfish')];
  const size=p.deck.length;
  r.api.setChoices(r.random,null);
  assert.equal(await r.api.attack('codex',0),true);
  assert.equal(p.hand.length,7);
  assert.equal(p.deck.length,size);
  assert.equal(g.log.filter(e=>e.reason).length,0);
});

test('Yami explains a forced promotion, and its hand and the next card stay private',()=>{
  const {p,card,run,g}=position();
  p.active=null;
  p.bench=[card('Dratini')];
  p.hand=[card('Nemona')];
  assert.ok(run('promoteCodexAfterKnockout()'));
  assert.match(g.log[0].reason,/only Benched/);
  assert.doesNotMatch(g.log[0].reason,/Nemona/);
});
