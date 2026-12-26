// Node-only replay of Stage 6 openings using the production chooser and dispatcher.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {fixture,profiles,catalog,key} = require('./yami-profiles.cjs');
const {createBrowserStub,seededRandom} = require('../tests/integration-harness.cjs');
const {install,describe} = require('./yami-playtest.cjs');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8').replaceAll('\r','');
const styles = ['aggro','balanced','control'];
const names = {D:'4 Seasons Djin',I:'Iono Fan',P:'Peter Dragonite',Z:'Psy Zoo',H:'Hisui Legends',S:'Skeleridge EX'};
function block(text,from,to) {
  const i=text.indexOf(from), j=text.indexOf(to,i+1);
  assert(i>=0 && j>i,from);
  return text.slice(i,j);
}
function compile(html,fast) {
  const study = read('scripts/yami-study.cjs');
  const optimize = block(study,'function optimize(){','function preset(');
  const preset = block(study,'function preset(','function compile(');
  const opening = block(html.slice(html.indexOf('function prepareOpeningPokemon(')),
    "      const codex = player('codex');","      logEvent('Mulligans resolved.");
  const setup = block(read('tests/integration-harness.cjs'),'setup(fixture, random, choose, coinFlip','      state() { return game;')
    .replace("controlSide = 'you'; placeSelected('active');",()=>`
      const sides = [game.players,game.resumeManifest,game.deckIds,game.resumeDecks];
      const swap = () => { for (const v of sides) [v.you,v.codex]=[v.codex,v.you]; };
      game.yamiStyle=options.otherStyle;
      swap();
      { ${opening} }
      swap();
      game.yamiStyle=options.yamiStyle;
      controlSide='you';
    `);
  const speed=fast ? block(read('scripts/yami-3b-lab.cjs'),'function speed(){','function fast(') : '';
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  // The matrix models Yami against an ordinary Master proxy for the player.
  // When disabled, only the defender override is bypassed. The resolver stays live.
  return vm.compileFunction(`
    const {window,document,localStorage,navigator,URL,setTimeout,clearTimeout,requestAnimationFrame,fetch}=env;
    ${script}
    ${optimize}
    optimize();
    ${speed}
    ${fast?'speed();':''}
    ${preset}
    const setupApi={${setup}};
    setupApi.setup(f,random,preset,null,settings);
    const restore=restoreResolutionState;
    restoreResolutionState=(state,label)=>{
      lab.rollbacks.push([game.turnNumber,label]);
      return restore(state,label);
    };
    if(typeof aiMarkedDefenderDue==='function') {
      const due=aiMarkedDefenderDue;
      aiMarkedDefenderDue=()=>lab.enabled && due();
    }
    if (lab.realPromotions) {
      // Let the real scorer handle automatic promotions. For the other seat
      // run that same function on a rotated copy, then submit the selected ID
      // through the player's normal promotion resolver on the live board.
      ${block(install.toString(),'function rotate(','let reversed=false')}
      const scripted=engineTestChoice, promote=promoteCodexAfterKnockout;
      engineTestChoice=(kind,d)=>kind==='promotion'?{handled:false,value:null}:scripted(kind,d);
      function pick(id,side) {
        const p=player('codex'), n=p.bench.length, first=p.bench[0]?.id;
        const ok=promote(id);
        if (ok) lab.promotions.push([side,n,Number(first!==p.active.id)]);
        return ok;
      }
      promoteCodexAfterKnockout=id=>pick(id,lab.seat);
      lab.pick=()=>{
        const live=game, log=logEvent, cue=queueActivePromotion;
        try {
          game=structuredClone({...live,log:[]});
          rotate(game);
          game.yamiStyle=lab.otherStyle;
          logEvent=queueActivePromotion=()=>{};
          if (!pick(null,1-lab.seat)) throw Error('Missing replacement');
          return player('codex').active.id;
        } finally { game=live; logEvent=log; queueActivePromotion=cue; }
      };
    }
    const ai=(${install.toString()})();
    return {ai,get:()=>game,promote:async()=>{controlSide=game.pendingPromotion;
      if(lab.realPromotions) selected={side:controlSide,zone:'bench',id:lab.pick()};
      await promoteSelected()},
      inspect:fn=>fn({game,chooseLocalAiAction,chooseOrdinary:typeof chooseOrdinaryAiAction==='function'&&chooseOrdinaryAiAction,
        player,lab,aiDepartures}),setChoice:fn=>{engineTestHooks.choose=fn},
      failRetreat:()=>{completeRetreat=()=>false}};
  `,['env','f','random','settings','globalThis','lab'],{filename:'stage9-replay.js'});
}
function studyRunner(html=read('index.html'),fast=false) {
  const create=compile(html,fast), cache=new Map();
  // Freeze the five lists and three extra print records used by the study.
  const lists=read('docs/yami-stage-6-matchups.md');
  const refs=[...lists.matchAll(/^### (\w) · .+\n\n\x60\x60\x60text\n([\s\S]*?)\n\x60\x60\x60/gm)];
  assert.equal(refs.length,5);
  const library=globalThis.PLAYMAT_STARTER_LIBRARY;
  const saved={...profiles},prints=require('../tests/fixtures/yami-stage9-prints.json');
  const prior=prints.map(c=>[key(c),catalog.get(key(c))]);
  try {
    for (const [,id,decklist] of refs) profiles[id]={...profiles[id],decklist};
    profiles.S={name:names.S,id:'test-S',decklist:library.decks.find(d=>d.name===names.S).decklist.replace(/PR-SV /gi,'SVP ')};
    for (const c of prints) catalog.set(key(c),c);
    for (const a of 'HDIPZS') for (const b of 'HDIPZS') cache.set(a+b,fixture(a+b));
  } finally {
    delete profiles.S;
    Object.assign(profiles,saved);
    for (const [id,c] of prior) if (c) catalog.set(id,c); else catalog.delete(id);
  }
  return async function replay(j,options={}) {
    const {context}=createBrowserStub(), lab=context.lab={rollbacks:[],realPromotions:options.realPromotions,promotions:[]};
    const difficulty=options.difficulty || 'master';
    const instance=create(context,cache.get(j.pair),seededRandom(j.seed),
      {yamiStyle:j.oc,otherStyle:j.oh,yamiDifficulty:difficulty},context,lab);
    const {ai,get,promote}=instance;
    const opening=['you','codex'].map(k=>get().players[k].active.name);
    const trace=[], exits=[], marks=[], moves=[], payments=[0,0], retreats=[0,0];
    let turns=0,seat,forced=0;
    for (;turns<150 && get().phase!=='finished';turns++) {
      assert.equal(get().phase,'play');
      seat=ai.prepare()==='human'?0:1;
      lab.seat=seat; lab.otherStyle=seat?j.oh:j.oc;
      lab.enabled=options.both || seat===j.defender;
      const turn=get().turnNumber;
      get().yamiStyle=seat?j.oc:j.oh;
      get().yamiDifficulty=difficulty;
      const start=get().players.codex.active;
      if (start?.doomCurseUntilTurn===turn) marks.push([turn,start.name,seat]);
      if (turn===options.stop) return {instance,lab,turn,seat,trace};
      for (let step=0;step<26;step++) {
        const p=get().players.codex, before=p.active, energy=before?.energy.length;
        const a=await ai.step(), g=get(), after=g.players.codex.active;
        if (!a) forced++;
        const d=a?describe(a):{type:'forced_end'};
        trace.push([seat?'ai':'human',turn,d,g.players.codex.hand.map(c=>c.id),g.players.you.active?.damage]);
        const paid=a?.type==='retreat'?energy-before.energy.length:0;
        if (a?.type==='retreat') {payments[seat]+=paid;retreats[seat]++}
        if (a?.markedExit) {
          assert.equal(step,0);
          assert.equal(after?.id,a.type==='evolve'?a.card.id:a.target?.id||a.targetId);
          assert(![after,...g.players.codex.bench].some(c=>c?.doomCurseUntilTurn===turn));
          const kind=a.type==='evolve'?'evolution':a.card?.name||a.type;
          exits.push([turn,kind,after.name,paid,before.id,after.id,seat]);
        }
        if (options.moves) moves.push([turn,a?.card?.name||a?.name||a?.abilityName||a?.type,after?.name,paid,after?.energy?.length]);
        if (g.pendingPromotion==='you') await promote();
        if (get().phase!=='play'||get().turn!=='codex'||get().turnNumber!==turn) break;
        assert(step<25,'turn stalled');
      }
    }
    assert(get().phase==='finished' && !get().matchCancelled);
    const winner=ai.winner()||'draw', win=winner==='draw'?-1:Number(winner==='codex');
    const prizes=['you','codex'].map(k=>6-get().players[k].prizes.length);
    if (!seat) prizes.reverse();
    const signature=createHash('sha256').update(JSON.stringify([opening,trace])).digest('hex').slice(0,24);
    return {signature,win,turns,prizes,exits,marks,retreats,payments,forced,rollbacks:lab.rollbacks,promotions:lab.promotions,moves,steps:trace.length};
  };
}
function game(a,b,seed,swap,as,bs) {
  return {pair:swap?b+a:a+b,seed,oh:swap?bs:as,oc:swap?as:bs,defender:1-swap};
}
module.exports={studyRunner,game,styles,names,read};
