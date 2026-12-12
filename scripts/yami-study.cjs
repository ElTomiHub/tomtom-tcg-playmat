// Node only. Pin the two historical engines so future edits cannot change the controls.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createHash}=require('node:crypto');
const {createBrowserStub,seededRandom}=require('../tests/integration-harness.cjs');
const {fixture}=require('./yami-profiles.cjs');
const {install,describe}=require('./yami-playtest.cjs');
const pinned={phase2a:'fc4416811eeefb2aa2e0212fba366d0c43083fac',stage1:'45aba15003455f77e0e5b981045c940ee9508e14'};
const root=path.join(__dirname,'..');
function source(key){
  const name=key==='revised'?'index.html':'study/'+key+'.html';
  const text=fs.readFileSync(path.join(root,name),'utf8').replace(/^\uFEFF/,'').replace(/\r?\n/g,'\r\n');
  if(pinned[key]){
    const sha=createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex');
    if(sha!==pinned[key])throw Error('Wrong pinned input for '+key);
  }
  return text.replace(/\r/g,'').split('\n');
}
// Build flags only. Map the hunks between the two immutable files using Phase 2A line numbers.
function variant({quota=false,draw=false,hisui=false,threshold=66,revised=false}={}){
  if(![50,66,80,100].includes(threshold))throw Error('Unexpected threshold');
  const adjust=s=>{
    const original='basicPokemon(c)?66:100';
    if(s.split(original).length!==2)throw Error('Review the Hisui threshold');
    return s.replace(original,'basicPokemon(c)?'+(hisui?threshold:100)+':100');
  };
  if(revised){
    if(!(quota&&draw&&hisui))throw Error('Revised draw requires the combined Stage 1 build');
    return adjust(source('revised').join('\n'));
  }
  const a=source('phase2a'),b=source('stage1');
  if(!quota&&!draw&&!hisui)return a.join('\n');
  if(quota&&draw&&hisui)return adjust(b.join('\n'));
  const changed={11908:3,13790:6,17619:2,18269:2,19555:75,19565:5,19656:5};
  let j=0;
  const v=a.map((line,i)=>{
    const n=i+1,len=changed[n]||1;
    const update=b.slice(j,j+=len).join('\n');
    if(line===update)return line;
    if(n===19555)return update; // Definitions only
    if(n===20549||n===20550){
      if(quota)return update;
      if(hisui&&n===20550)return "          stageTwoAiUltraTargets(codex.deck,stageTwo).length>0;";
      return line;
    }
    if(n===13790)return hisui?update:line;
    if(n>=19568&&n<=19688)return draw?update:line;
    return quota?update:line;
  });
  if(j!==b.length)throw Error('Unexpected source layout');
  return adjust(v.join('\n'));
}

// Each call gets fresh lexical game state and browser stubs. Reuse the real
// matcher after indexing by card name. Keep transaction resolution intact.
function optimize(){
  render=()=>{};
  const memo=fn=>{
    const m=new Map();
    return x=>{if(typeof x!=='string')return fn(x);if(!m.has(x))m.set(x,fn(x));return m.get(x);};
  };
  cleanCardKey=memo(cleanCardKey);
  normalizeCollectorNumber=memo(normalizeCollectorNumber);
  const original=matchEffectRule, indexes=new WeakMap();
  matchEffectRule=(rules,card,...args)=>{
    let groups=indexes.get(rules);
    if(!groups){
      groups=new Map();
      for(const rule of rules){
        const k=cleanCardKey(rule.cardName);
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(rule);
      }
      indexes.set(rules,groups);
    }
    const group=groups.get(cleanCardKey(card?.name));
    return group?original(group,card,...args):null;
  };
}
function preset(request){
  const c=request.candidates||[];
  if(request.kind==='cards')return c.slice(0,Math.max(1,Number(request.minCount||0)));
  if(request.kind==='prompt')return request.defaultValue;
  if(request.kind==='confirm')return true;
  return c[0]||null;
}
function compile(options,html=variant(options)){
  const s=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const harness=fs.readFileSync(path.join(root,'tests/integration-harness.cjs'),'utf8');
  const setup=harness.slice(harness.indexOf('setup(fixture, random, choose, coinFlip'),harness.indexOf('      state() { return game;'));
  const prefix='const {window,document,localStorage,navigator,URL,setTimeout,clearTimeout,requestAnimationFrame,fetch}=env;';
  const code=prefix+'\n'+s+'\n;('+optimize.toString()+')();\n'+
    'const api={'+setup+'};api.setup(f,random,scriptedChoice,null,settings);'+
    'const ai=('+install.toString()+')();return {ai,get:()=>game,check:()=>game.yamiStyle===settings.yamiStyle,'+
    'promote:async()=>{controlSide=game.pendingPromotion;await promoteSelected()},observe:('+observe.toString()+')};';
  return vm.compileFunction(code,['env','f','random','scriptedChoice','settings','globalThis'],{filename:'offline-yami.js'});
}
function observe(metrics){
  const rollback=restoreResolutionState;
  restoreResolutionState=function(...args){metrics.rollbacks++;return rollback(...args)};
  const cost=pickEffectCards;
  pickEffectCards=async function(side,title,candidates,count){
    const chosen=await cost(...arguments);
    if(side==='codex'&&title.startsWith('Ultra Ball:')&&chosen){
      const p=player('codex');
      const live=chosen.filter((c,i)=>isLiveCost(c,p,chosen.slice(0,i)));
      metrics.costs.push({turn:game.turnNumber,paid:chosen.length,live:live.length});
    }
    return chosen;
  };
  // Fixed proxy, identical for every build. No future draws.
  function isLiveCost(c,p,paid){
    const board=[p.active,...p.bench].filter(Boolean);
    if(basicPokemon(c))return p.bench.length<5;
    if(c.meta.category==='Pokemon')return board.some(b=>evolutionParentMatches(c,b));
    if(c.meta.category==='Energy')return energyAttachmentTargets(c,'codex').length>0;
    if(p.hand.some(x=>x!==c&&!paid.includes(x)&&cleanCardKey(x.name)===cleanCardKey(c.name)))return false;
    return canPlayTrainerEffect(c,'codex');
  }
}
const fixtureCache=new Map();
async function run(factory,job,measure=true){
  const {pair,seed,style,tiers}=job;
  if(!fixtureCache.has(pair))fixtureCache.set(pair,fixture(pair));
  const {context}=createBrowserStub();
  const {ai,get,promote,check,observe}=factory(context,fixtureCache.get(pair),seededRandom(seed),preset,
    {yamiStyle:style,yamiDifficulty:'master'},context);
  if(!check())throw Error('Style mismatch');
  const trace=[],metrics={costs:[],rollbacks:0},actions=[];
  if(measure)observe(metrics);
  let turns=0;
  for(;turns<150&&get().phase!=='finished';turns++){
    if(get().phase!=='play')throw Error('Unexpected phase '+get().phase);
    const seat=ai.prepare(),turn=get().turnNumber;
    if(tiers)get().yamiDifficulty=tiers[seat];
    for(let j=0;j<26;j++){
      const a=await ai.step(),g=get();
      const changed=()=>get().phase!=='play'||get().turn!=='codex'||get().turnNumber!==turn;
      if(!a&&!changed()&&!g.pendingPromotion)throw Error('Dispatcher blocked');
      const d=a?describe(a):{type:'forced_end'};
      trace.push([seat,turn,d,g.players.codex.hand.map(c=>c.id),g.players.you.active?.damage]);
      if(measure)actions.push([seat,turn,a?.card?.name||a?.abilityName||a?.name||d.type]);
      if(g.pendingPromotion==='you')await promote();
      if(changed())break;
      if(j===25)throw Error('Turn did not advance');
    }
  }
  if(get().phase!=='finished'||get().matchCancelled||metrics.rollbacks)throw Error('Incomplete or rolled back '+JSON.stringify(job));
  return {winner:ai.winner()||'draw',drawReason:ai.winner()?undefined:get().finishReason,turns,trace,actions,...metrics};
}
module.exports={compile,variant,run};
