// Node-only self-play. Use the real UI action dispatcher in the offline test VM.
const vm = require('node:vm');
const {loadFixture, createEngineRunner} = require('../tests/integration-harness.cjs');

function install() {
  // The engine expects Yami to be codex. Rotate seat references at turn boundaries.
  function rotate(obj, seen = new Set()) {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
    seen.add(obj);
    const flip = x => x === 'you' ? 'codex' : x === 'codex' ? 'you' : x;
    if ('you' in obj || 'codex' in obj) {
      const {you,codex} = obj;
      if ('you' in obj && 'codex' in obj) Object.assign(obj,{you:codex,codex:you});
      else if ('you' in obj) { delete obj.you; obj.codex=you; }
      else { delete obj.codex; obj.you=codex; }
    }
    for (const [k,v] of Object.entries(obj)) {
      if (typeof v === 'object') rotate(v,seen);
      else if (v==='you'||v==='codex') obj[k]=flip(v);
    }
  }
  let reversed=false;
  const choose=chooseLocalAiAction;
  let action;
  chooseLocalAiAction=()=> (action=choose());
  scheduleLocalAiTurn=()=>{};
  render=()=>{};
  return {
    prepare(){
      if(game.turn==='you'){rotate(game); reversed=!reversed;}
      controlSide='codex';
      localAiActionCount=0;
      return reversed?'human':'ai';
    },
    async step(){
      action=null;
      await runLocalAiStep();
      return action;
    },
    winner(){return reversed && ['you','codex'].includes(game.winner)?oppositeSide(game.winner):game.winner;}
  };
}

function observer(){
  const ref=c=>c && ({id:c.id,print:[c.name,c.setCode,c.cardNumber,c.language||'en'].join(' ')});
  const field=p=>[p.active,...p.bench].filter(Boolean);
  const side=p=>({
    active:p.active?.id,bench:p.bench.map(c=>c.id),deck:p.deck.length,prizes:p.prizes.length,
    hand:p.hand.map(ref),discard:p.discard.map(ref),
    pokemon:field(p).map(c=>({...ref(c),damage:c.damage,hp:effectivePokemonHp(c),
      conditions:c.conditions,energy:c.energy.map(ref),tools:c.tools.map(ref)})),
    attached:p.energyAttachedThisTurn,supporter:p.supporterPlayedThisTurn,retreated:p.retreatedThisTurn
  });
  const board=()=>({self:side(player('codex')),foe:side(player('you')),stadium:ref(game.stadium?.card)});
  function observe(){
    const p=player('codex'), team=field(p), playable=[],abilities=[],scores=[];
    for(const c of p.hand){
      // Ignore only the manual UI lock while querying the read-only hand helper.
      const automatic=localAiEnabled;
      let play;
      try{localAiEnabled=false;play=availableHandPlay(c,'codex');}
      finally{localAiEnabled=automatic;}
      let verb=play?.verb;
      if((basicPokemon(c)||canDiveFromHand('codex',c)) && p.bench.length<5)verb='Bench';
      if(c.meta?.category==='Pokemon' && c.meta.evolveFrom && p.turnsTaken>0 &&
        team.some(t=>canEvolveNormally('codex',c,t)))verb='Evolve';
      if(!verb)continue;
      if(c.meta.category==='Energy'){
        const targets=energyAttachmentTargets(c,'codex');
        if(!targets.length)continue;
        for(const target of targets)scores.push({type:'attach',card:ref(c),target:ref(target),
          score:aiEnergyPlacementScore(c,target)});
      }
      playable.push({...ref(c),verb});
    }
    for(const c of team)for(const ability of availablePokemonAbilities(c,'codex'))
      abilities.push({...ref(c),ability:ability.name});
    if(canUseActiveStadium('codex'))abilities.push({...ref(game.stadium.card),ability:'Stadium'});
    const gen=genAiProfile();
    for(const {pokemon,attack,index} of sideAttackOptions('codex')){
      scores.push({type:'attack',pokemon:ref(pokemon),name:attack.name,index,
        score:gen?genAiTacticalScore(pokemon,attack):aiAttackScore(pokemon,attack)});
    }
    return structuredClone({playable,abilities,scores,board:board(),attackScale:gen?'genAiTacticalScore':'aiAttackScore'});
  }
  const draws=[];
  const record=recordDeckCardStat;
  recordDeckCardStat=function(side,c,field,...args){
    if(field==='drawn')draws.push({side,...ref(c)});
    return record(side,c,field,...args);
  };
  return {board,observe,draws};
}

function compare(a,s){
  const ranked=s.scores.filter(x=>x.type===a.type && Number.isFinite(x.score)).sort((x,y)=>y.score-x.score);
  const selected=ranked.find(x=>a.type==='attach'?x.card.id===a.card.id&&x.target.id===a.target.id:
    x.index===a.index&&x.pokemon.id===(a.attackerId||s.board.self.active));
  const best=ranked.find(x=>x!==selected);
  return {scale:a.type==='attach'?'aiEnergyPlacementScore':a.type==='attack'?s.attackScale:null,
    score:selected?.score??null,alternative:best??null,delta:selected&&best?best.score-selected.score:null};
}

function describe(a){
  return {type:a.type,card:a.card?.id,pokemon:a.pokemon?.id||a.attackerId,
    name:a.abilityName||a.name,target:a.target?.id||a.targetId,index:a.index,payment:a.discardEnergyIds};
}

async function play(f,seed,measure,options={}){
  const r=createEngineRunner(f,seed);
  if(options.cache)vm.runInContext(`{
    // Only immutable, primitive inputs to pure string normalizers.
    const memo=fn=>{
      const cache=new Map();
      return x=>{
        if(typeof x!=='string')return fn(x);
        if(!cache.has(x))cache.set(x,fn(x));
        return cache.get(x);
      };
    };
    cleanCardKey=memo(cleanCardKey);
    normalizeCollectorNumber=memo(normalizeCollectorNumber);
  }`,r.context);
  const run=fn=>vm.runInContext('('+fn.toString()+')()',r.context);
  r.api.setup(f,r.random,r.choose,null,options);
  const audit=measure&&options.audit?.(r);
  if(options.yamiStyle && (r.api.state().yamiStyle!==options.yamiStyle||r.api.state().yamiDifficulty!==options.yamiDifficulty))
    throw Error('Setup did not apply requested style or difficulty');
  const ai=run(install), obs=measure&&run(observer);
  const turns=[],trace=[];
  const opening=measure?structuredClone(obs.board()):null;
  let error;
  try{
    for(let i=0;i<150;i++){
      let g=r.api.state();
      if(g.winner || g.phase!=='play')break;
      const seat=ai.prepare();
      // With mixed opponents, apply the acting seat's tier after the perspective swap.
      if(options.tiers)g.yamiDifficulty=options.tiers[seat];
      const t={seat,turn:g.turnNumber,steps:[]};
      turns.push(t);
      for(let j=0;j<26;j++){
        const s=measure&&obs.observe();
        const choices=audit&&audit.before(s);
        const previous=measure&&new Set(g.log);
        const a=await ai.step();
        g=r.api.state();
        const changed=()=>g.winner||g.phase!=='play'||g.turn!=='codex'||g.turnNumber!==t.turn;
        if(!a&&!changed()&&!g.pendingPromotion)throw Error('Dispatcher blocked');
        const action=a?describe(a):{type:'forced_end'};
        trace.push([seat,t.turn,action,g.players.codex.hand.map(c=>c.id),g.players.you.active?.damage]);
        const step={action};
        t.steps.push(step);
        if(measure){
          const {scores,attackScale,...visible}=s;
          Object.assign(step,visible,compare(a||action,s));
          if(a?.card)step.leftHand=s.board.self.hand.some(c=>c.id===a.card.id)&&
            !g.players.codex.hand.some(c=>c.id===a.card.id);
          
          const inPlay=p=>[p.active,...p.bench].filter(Boolean)
            .flatMap(c=>[c,...c.energy,...c.tools,...c.evolutionStack]).map(c=>c.id);
          const ids=new Set(inPlay(g.players.codex));
          step.enteredPlay=s.board.self.hand.filter(c=>ids.has(c.id)).map(c=>c.id);
          step.log=g.log.filter(line=>!previous.has(line)).map(line=>line.message).reverse();
          if(audit)step.decisions=audit.after(choices,a,step);
        }
        if(g.pendingPromotion==='you'){
          await r.api.promote();
          g=r.api.state();
          step.promotion=g.players.you.active?.id;
        }
        if(measure)step.draws=obs.draws.splice(0);
        if(changed())break;
        if(j===25)throw Error('Turn did not advance');
      }
    }
  }catch(e){error=e.stack;}
  const winner=ai.winner();
  return {seed,winner,error:error||(!winner?'Incomplete game':undefined),opening,turns,trace};
}
function summarize(games,f){
  const outcomes={}, positiveDeltas=[];
  for(const seat of ['human','ai']){
    const cards=new Map(), opportunities=new Map();
    function stats(print){
      if(!cards.has(print))cards.set(print,{print,drawn:0,played:0});
      return cards.get(print);
    }
    for(const g of games){
      const p=seat==='ai'?g.opening.self:g.opening.foe;
      for(const c of [...p.hand,...p.pokemon])stats(c.print).drawn++;
      for(const c of p.pokemon)stats(c.print).played++;
      for(const t of g.turns){
        const available=new Map(),used=new Set();
        for(const [i,s] of t.steps.entries()){
          for(const c of s.draws)if((c.side==='codex')===(seat===t.seat))stats(c.print).drawn++;
          if(seat!==t.seat)continue;
          for(const c of [...s.playable,...s.abilities]){
            const key=JSON.stringify([c.id,c.ability]);
            available.set(key,c);
          }
          const a=s.action;
          for(const c of s.board.self.hand){
            if(s.enteredPlay.includes(c.id)||(s.leftHand&&a.card===c.id&&
              ['trainer','supporter','play_stadium','bench','attach','evolve'].includes(a.type))){
              stats(c.print).played++;
              used.add(JSON.stringify([c.id,null]));
            }
          }
          if(a.type==='ability')used.add(JSON.stringify([a.pokemon,a.name]));
          if(a.type==='stadium')used.add(JSON.stringify([s.board.stadium.id,'Stadium']));
          if(s.delta>0)positiveDeltas.push({seed:g.seed,seat,turn:t.turn,step:i+1,
            action:a,scale:s.scale,score:s.score,alternative:s.alternative,delta:s.delta,board:s.board});
        }
        for(const [key,c] of available){
          const group=JSON.stringify([c.print,c.ability]);
          if(!opportunities.has(group))opportunities.set(group,{print:c.print,ability:c.ability,available:0,unused:0});
          const row=opportunities.get(group);
          row.available++;
          if(!used.has(key))row.unused++;
        }
      }
    }
    const sorted=[...opportunities.values()].sort((a,b)=>b.unused-a.unused);
    outcomes[seat]={deck:f.decks[seat].name,neverPlayed:[...cards.values()].filter(x=>x.drawn&&!x.played),
      cards:sorted.filter(x=>!x.ability),abilities:sorted.filter(x=>x.ability)};
  }
  return {outcomes,positiveDeltas};
}

async function main(){
  const args=process.argv.slice(2);
  const measure=args.includes('--diagnostics'),verify=args.includes('--verify');
  const [count='1',file,start='1']=args.filter(x=>!x.startsWith('--'));
  if(![count,start].every(x=>Number.isSafeInteger(+x)&&+x>0)||verify&&!measure||
    args.some(x=>x.startsWith('--')&&!['--diagnostics','--verify'].includes(x)))
    throw Error('Usage: node scripts/yami-playtest.cjs N [fixture.json] [firstSeed] [--diagnostics [--verify]]');
  const f=loadFixture(file),games=[];
  for(let i=0;i<+count;i++){
    const seed=+start+i;
    const g=await play(f,seed,measure,measure?{audit:require('./yami-audit.cjs').instrument}:{});
    if(verify){
      const baseline=await play(f,seed,false);
      const assert=require('node:assert/strict');
      assert.equal(g.winner,baseline.winner);
      assert.deepEqual(structuredClone(g.trace),structuredClone(baseline.trace));
    }
    delete g.trace;
    games.push(g);
    console.error('Seed',seed,g.error||g.winner,g.turns.length,'turns');
    if(g.error)process.exitCode=1;
  }
  const complete=games.filter(g=>!g.error);
  const report={gamesPerDeck:+count,completed:complete.length,verified:verify&&complete.length===games.length,
    seats:{human:f.decks.human.name,ai:f.decks.ai.name},winnerKeys:{you:'human',codex:'ai'}};
  if(measure){
    const r=createEngineRunner(f);
    r.api.setup(f,r.random,r.choose);
    Object.assign(report,summarize(complete,f),{coverage:r.api.effectAudit()});
  }
  console.log(JSON.stringify({...report,games},null,2));
}
module.exports={install,play,observer,compare,describe};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
