// Snapshot-based replay. Match recordings omit deck order, prizes, internal IDs and transient flags.
const fs=require('node:fs');
const vm=require('node:vm');
const {fixture,profiles,catalog,key}=require('./yami-profiles.cjs');
const {createEngineRunner,seededRandom}=require('../tests/integration-harness.cjs');
const {observer,compare,describe}=require('./yami-playtest.cjs');
const {instrument}=require('./yami-audit.cjs');

// A later prize-only hand increase can constrain hidden slots for post-match analysis.
// Stop at exchanges and ambiguous changes. Never infer hidden deck order.
function laterPrizes(record,index,side){
  const found=[];
  for(let i=index+1;i<record.steps.length;i++){
    const a=record.steps[i-1].players[side], b=record.steps[i].players[side];
    const n=a.prizeCount-b.prizeCount;
    if(n<0||record.steps[i].messages.some(m=>/Peonia|exchange.*Prize|shuffle.*Prize cards/i.test(m)))break;
    if(!n||b.hand.length!==a.hand.length+n||b.deckCount!==a.deckCount)continue;
    if(!record.steps[i].messages.some(m=>m.startsWith(b.name+' took '+n+' Prize')))continue;
    const diff=b.hand.slice();
    if(a.hand.every(c=>{
      const pos=diff.findIndex(v=>v.print===c.print);
      if(pos<0)return false;
      diff.splice(pos,1);
      return true;
    }))found.push(...diff.map(c=>({print:c.print,step:i})));
  }
  return found;
}
function restore(record,index,seed=1,pair){
  if(record.kind!=='pokemon-tcg-match-recording')throw Error('Expected a match recording');
  const s=record.steps[index];
  if(!s||s.phase!=='play'||s.turn!=='codex'||s.pendingPromotion)
    throw Error('Select a zero-based Yami play step with no pending promotion');
  const profile=name=>Object.keys(profiles).find(k=>profiles[k].name===name)||
    ({'Hisui Legends':'H','Psy Zoo':'Z'})[name];
  pair=pair||profile(s.players.you.deckName)+profile(s.players.codex.deckName);
  if(typeof pair!=='string'||pair.length!==2)throw Error('Unknown deck. Specify published profile pair.');
  const f=fixture(pair), r=createEngineRunner(f,seed);
  const ev=code=>vm.runInContext(code,r.context);
  const rand=seededRandom(seed);
  r.api.setup(f,r.random,r.choose,null,{yamiDifficulty:record.yamiDifficulty || 'competitor',yamiStyle:record.yamiStyle});
  const g=r.api.state();
  const first=record.steps.find(x=>x.phase==='play'&&x.turnNumber===1)?.turn||'codex';
  Object.assign(g,{turn:'codex',phase:'play',firstPlayer:first,turnNumber:s.turnNumber,firstTurn:s.turnNumber===1,
    pendingCheckup:null,pendingPromotion:null,stadium:null,stadiumPlayedThisTurn:false,log:[]});
  const earlier=record.steps.slice(0,index).filter(x=>x.phase==='play'&&x.turnNumber===s.turnNumber);
  let uid=0;
  const warnings=['Hidden cards modeled from profiles. Transient flags and internal IDs are approximate.'];
  for(const side of ['you','codex']){
    const p=g.players[side], q=s.players[side], pool=g.resumeManifest[side].slice();
    // Hidden draws and newly Benched cards need the same runtime fields as
    // visible Pokémon when replaying more than one action from a snapshot.
    function instance(source){
      return {...structuredClone(source),id:side+'-'+uid++,damage:0,energy:[],conditions:[],tools:[],evolutionStack:[]};
    }
    function take(x){
      const which=pool.findIndex(c=>key(c)===x.print.toUpperCase());
      const source=which>=0?pool.splice(which,1)[0]:catalog.get(x.print.toUpperCase());
      if(!source)throw Error('Missing metadata for '+x.print);
      if(which<0)warnings.push('Outside profile: '+x.print+' '+x.name);
      if(source.name!==x.name)warnings.push('Print name differs: '+x.print+' '+source.name+' vs '+x.name);
      return instance(source);
    }
    function build(x){
      if(!x)return null;
      const start=earlier[0]?.players[side];
      const newThisTurn=start&&![start.active,...start.bench].some(y=>y?.card.print===x.card.print);
      return {...take(x.card),conditions:x.conditions,damage:x.damage,tools:x.tools.map(take),energy:x.energy.map(take),
        evolutionStack:x.evolutions.map(take),enteredTurn:newThisTurn?s.turnNumber:1,evolvedTurn:null};
    }
    Object.assign(p,{active:build(q.active),bench:q.bench.map(build),hand:q.hand.map(take),discard:q.discard.map(take),
      turnsTaken:Math.floor((s.turnNumber-(side===first?0:1))/2),energyAttachedThisTurn:q.energyAttached,
      supporterPlayedThisTurn:q.supporterPlayed,retreatedThisTurn:q.retreated,attackedThisTurn:false});
    if(s.stadium&&!g.stadium&&pool.some(c=>key(c)===s.stadium.print.toUpperCase())){
      g.stadium={card:take(s.stadium),owner:side,side};
      g.stadiumPlayedThisTurn=!!earlier.length&&earlier[0].stadium?.print!==s.stadium.print;
    }
    const known=[];
    for(const clue of laterPrizes(record,index,side)){
      const pos=pool.findIndex(c=>key(c)===clue.print.toUpperCase());
      if(pos<0||known.length>=q.prizeCount)continue;
      known.push(pool.splice(pos,1)[0]);
      warnings.push(side+' prize inferred from step '+clue.step+': '+clue.print);
    }
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    if(pool.length+known.length<q.prizeCount+q.deckCount)throw Error('Inconsistent recorded counts for '+side);
    p.deck=pool.splice(0,q.deckCount).map(instance);
    p.prizes=known.concat(pool.slice(0,q.prizeCount-known.length)).map(instance);
  }
  ev("controlSide='codex'");
  return {r,ev,g,pair,warnings,s};
}
function replay(record,index,seed=1,profile){
  const {r,ev,g,pair,warnings,s}=restore(record,index,seed,profile);
  const audit=instrument(r),obs=ev('('+observer.toString()+')()'),state=obs.observe(),q=audit.before(state);
  const choice=r.api.aiAction(),decisions=audit.after(q,choice,null);
  const details=ev(`(()=>{
    const p=player('codex');
    return {profile:stageTwoAiProfile()||null,djinn:hasDjinnStrategy(),deckPokemon:p.deck.filter(c=>c.meta.category==='Pokemon').map(c=>c.name),
      eligibleEvolutions:p.deck.filter(rulelessEvolutionPokemon).map(c=>[c.name,stageTwoAiProfile()?stageTwoAiSearchScore(c):aiCardKeepScore(c)]),
      search:stageTwoAiProfile()?p.deck.filter(c=>c.meta.category==='Pokemon').map(c=>[c.name,stageTwoAiSearchScore(c)]):[],
      stadiumValues:p.hand.filter(c=>c.meta.trainerType==='Stadium').map(c=>[c.name,aiStadiumValue(c,p,player('you'),stageTwoAiProfile())]),
      board:[p.active,...p.bench].filter(Boolean).map(c=>({name:c.name,score:aiBestAttackScore(c),attacks:c.meta.attacks.map(a=>({name:a.name,cost:attackCostForPokemon(c,a),paid:canPayAttack(c,a)}))})),
      pivot:hasDjinnStrategy()?djinnPivotAction()?.target?.name:null};
  })()`);
  return {index,turn:s.turnNumber,pair,seed,warnings,style:g.yamiStyle,difficulty:g.yamiDifficulty,
    nextMessages:record.steps[index+1]?.messages,choice:describe(choice),...compare(choice,state),...decisions,
    board:state.board,details};
}
if(require.main===module){
  const [, ,filename,steps,seed,pair]=process.argv;
  if(!filename||!steps)throw Error('Usage: node scripts/yami-replay.cjs recording.json 74,87,96 [seed] [HD]');
  const record=JSON.parse(fs.readFileSync(filename,'utf8').replace(/^\uFEFF/,''));
  console.log(JSON.stringify(steps.split(',').map(i=>replay(record,Number(i),Number(seed||1),pair)),null,2));
}
module.exports={replay,restore};
