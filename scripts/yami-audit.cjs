// Loaded only in the offline integration VM. Do not import into the browser.
const vm=require('node:vm');
function probe(){
  const restore=restoreResolutionState;
  restoreResolutionState=function(...args){__audit.rollback=args[1]||'transaction';return restore(...args);};
  function before(s){
    globalThis.__audit={line:0,item:{},support:{},transfers:0};
    const p=player('codex'), foe=player('you'), team=[p.active,...p.bench].filter(Boolean);
    const options=[];
    const list=(c,kind,name,why,extra={})=>{
      const print=[c.name,c.setCode,c.cardNumber,c.language||'en'].join(' ');
      options.push({id:c.id,print,kind,name,legal:!why,...(why?{why}:{}),...extra});
    };
    function manual(action,args){
      const old=localAiEnabled;
      try{localAiEnabled=false;return actionUnavailableReason(action,{...args,side:'codex'});}
      finally{localAiEnabled=old;}
    }
    for(const c of p.hand){
      const kind=c.meta.category==='Trainer'?c.meta.trainerType.toLowerCase():c.meta.category.toLowerCase();
      const offered=s.playable.some(x=>x.id===c.id);
      const why=kind==='pokemon'?(offered?'':basicPokemon(c)?'Bench full or restricted':manual('evolve',{card:c})||'No evolution target'):
        manual(kind==='energy'?'energy':'trainer',{card:c});
      const legal=!why;
      const detail=legal&&!offered?{hiddenByReminder:true}:{};
      if(legal&&kind==='item'){
        const e=itemEffectRuleFor(c)?.effect;
        detail.effect=e?.operation||e?.type;
        if(e?.type==='discard_two_search_pokemon'&&stageTwoAiProfile()){
          detail.cheapDiscards=p.hand.filter(x=>x!==c&&aiCardKeepScore(x)<13).length;
          detail.searchMax=Math.max(-1,...p.deck.filter(x=>x.meta.category==='Pokemon').map(x=>stageTwoAiSearchScore(x)));
        }
        if(e?.type==='coin_gust_opponent')detail.catcherTarget=aiControlCatcherTarget()?.name||null;
      }
      if(legal&&kind==='supporter')detail.estimate=aiSupporterScore(c);
      if(legal&&kind==='energy'){
        const best=s.scores.filter(x=>x.type==='attach'&&x.card.id===c.id).sort((a,b)=>b.score-a.score)[0];
        if(best)Object.assign(detail,{estimate:best.score,target:best.target.id});
      }
      list(c,kind,c.name,legal?'':why||'No automatic play offered',detail);
    }
    for(const c of team){
      for(const ability of c.meta.abilities||[]){
        const legal=s.abilities.some(x=>x.id===c.id&&x.ability===ability.name);
        const detail={};
        if(legal&&ability.name==='Sky Transport'){
          detail.current=aiBestAttackScore(p.active);
          detail.bench=p.bench.map(x=>[x.name,aiBestAttackScore(x)]);
          detail.freeRetreat=canRetreatPokemon(p.active,'codex')&&retreatCostForPokemon(p.active)===0;
        }
        list(c,'ability',ability.name,legal?'':manual('ability',{pokemon:c,attack:ability})||'Passive, triggered or unavailable',detail);
      }
      const entries=attackEntries('codex',c);
      for(const {attack,index} of entries){
        const hit=s.scores.find(x=>x.type==='attack'&&x.pokemon.id===c.id&&x.index===index);
        list(c,'attack',attack.name,hit?'':manual('attack',{pokemon:c,attack})||'No legal attack entry',
          {index,estimate:hit?.score,cost:attackCostForPokemon(c,attack)});
      }
    }
    if(game.stadium?.card)list(game.stadium.card,'field','Stadium',canUseActiveStadium('codex')?'':'No available Stadium action');
    return {options,firstPositive:game.yamiDifficulty==='casual' && typeof aiChooseSupporter==='function',style:game.yamiStyle,difficulty:game.yamiDifficulty,first:game.firstPlayer==='codex'&&!p.turnsTaken,
      peter:!!hasPeterDragoniteStrategy(),iono:!!hasIonoFanStrategy(),djinn:!!hasDjinnStrategy(),zoo:!!stageTwoAiProfile(),active:p.active?.id};
  }
  return {before};
}

// Line IDs refer to the Phase 1 index. Capture returns and filters, without re-evaluating their predicates.
function instrument(r){
  const fn=vm.runInContext("typeof chooseLegacyAiAction==='function'?'chooseLegacyAiAction':'chooseLocalAiAction'",r.context);
  const source=vm.runInContext(fn+'.toString()',r.context).split('\n');
  // Preserve historical rule IDs when the Stage 2 preflight is present.
  const start=source.findIndex(line=>line.includes('const safety=!aiPrizeEndsMatch'));
  const added=start<0?0:4;
  if(!source[20516-20218+added].includes('transferAttachedEnergy'))throw Error('Review AI instrumentation offsets for this engine version');
  const code=source.map((line,i)=>{
    const n=added && i>=start && i<start+added ? 30000+i-start : 20218+i-(i>=start?added:0);
    if(n===20456)line=line.replace('return {card,','__audit.support[card.id]=target ? Math.max(score,16*strandScore(target)):score; return {card,');
    if(n>=20514&&n<=20590) return line.replace(/\breturn /g,'return __audit.item[card.id]='+n+', ');
    if(n===20352)line='__audit.abilities=true;'+line;
    if(n===20513)line='__audit.items=true;'+line;
    return line.replace(/\breturn /g,'return __audit.line='+n+', ');
  }).join('\n');
  vm.runInContext(fn+'=('+code+')',r.context);
  const planner=vm.runInContext('chooseAiPrizeLine.toString()',r.context);
  vm.runInContext('chooseAiPrizeLine=('+planner.replace('considerRetreat({type:\'trainer\', card:energySwitch,',
    '__audit.transfers++; considerRetreat({type:\'trainer\', card:energySwitch,')+')',r.context);
  const {before}=vm.runInContext('('+probe.toString()+')()',r.context);
  return {before,after:(q,a,step)=>classify(q,a,step,r.context.__audit)};
}

function classify(q,a,step,t){
  a=a||{type:'forced_end'};
  const selected=x=>x.kind==='ability'?a.type==='ability'&&a.pokemon.id===x.id&&a.abilityName===x.name:
    x.kind==='attack'?a.type==='attack'&&(a.attackerId||q.active)===x.id&&a.index===x.index:
    x.kind==='field'?a.type==='stadium':a.card?.id===x.id;
  const win=q.options.find(selected);
  const rule=({30001:'Bench safety',30003:'Setup before prize action',20223:'Master guaranteed KO',20241:'Djinn setup',20245:'Stage two setup',20262:'Stadium plan',20263:'Aggro prize line',
    20272:'Immediate knockout',20276:'Master prize setup',20347:'Bench Basic',20458:a.type==='supporter'?(q.firstPositive?'First positive Supporter':'Supporter ranking'):'Setup before hand reset',20498:'Control Catcher',
    20592:'First eligible Item',20595:'Energy placement',20599:'Djinn pivot',20611:'Prize line attack',20622:'Ranked attack'})[t.line]||a.type;
  const priority=a.pattern?'Planner '+a.pattern+' • '+a.line.join(' → '):rule+' @'+t.line;
  for(const x of q.options){
    const code=(reason,detail,score,winningScore)=>Object.assign(x,{reason,detail,score,winningScore});
    const sup=t.support[x.id], item=t.item[x.id], high=t.support[win?.id];
    if(x.kind==='supporter'&&sup!==undefined)x.actualScore=sup;
    if(x===win){
      if(t.rollback||step?.leftHand===false&&['trainer','supporter','bench','evolve','attach','play_stadium'].includes(a.type)&&!step.log.length)
        code('RESOLUTION_FAILED',t.rollback||'No transition or log');
      else code('SELECTED',priority);
    }else if(!x.legal)code('ILLEGAL',x.why);
    else if(x.kind==='supporter'&&sup!==undefined){
      if(sup<=0)code('SCORED_LOW','Positive score required',sup,Math.max(0,high||0));
      else if(q.firstPositive && t.line===20458)code('OUTRANKED',priority,sup,high);
      else if(high>sup)code('SCORED_LOW','Supporter ranking',sup,high);
      else code('OUTRANKED',priority);
    }else if(x.kind==='attack'&&t.line===20622&&win?.estimate>x.estimate)
      code('SCORED_LOW','Attack ranking',x.estimate,win.estimate);
    else if(x.kind==='energy'&&t.line===20595&&win?.estimate>x.estimate)
      code('SCORED_LOW','Energy placement',x.estimate,win.estimate);
    else if(item===20516&&x.effect==='transferAttachedEnergy'){
      x.transfers=t.transfers;
      if(!q.iono&&!q.djinn&&!(q.peter&&q.difficulty==='master'))code('GATED','Deck / Master transfer gate @20033, generic fallback excluded @20516');
      else if(!t.transfers)code('NOT_GENERATED','No eligible prize-line transfer');
      else code('NO_RULE','Transfer simulated but no winning line, generic fallback excluded @20516');
    }else if(item===20516&&x.effect==='coin_gust_opponent'){
      if(q.style!=='control'||q.difficulty==='casual')code('GATED','Control and non-Casual required @19205');
      else code('NOT_GENERATED','No KO or stranding target @19206–16');
    }else if(item===20550)code('GATED',x.effect==='discard_two_search_pokemon'
      ?'Two discards below 13 and a search target >= 100 (Hisui Basic >= 66 with 0–1 Bench) @20550'
      :'No nonnegative eligible search target @20550');
    else if(item===20521||item===20522||item===20517||item===20518||item===20527)
      code('GATED','Deck-specific Item exclusion @'+item);
    else if(x.kind==='item'&&item&&item!==20514)code('NO_RULE','Item predicate false @'+item);
    else if(x.kind==='ability'&&t.abilities&&t.line>20422)
      code('NO_RULE',x.name==='Sky Transport'?'Attack improvement / retreat or damage test failed @20413–22':'No ability rule fired');
    else if(x.kind==='energy'&&t.line>20595&&x.estimate<=0)code('SCORED_LOW','Positive placement required',x.estimate,0);
    else if(x.kind==='item'&&item===20514)code('NOT_GENERATED','Automatic Item filter rejected');
    else if(x.kind==='item'&&q.first&&t.line>20592&&!t.items)code('GATED','Opening turn');
    else if((a.type==='end_turn'||a.type==='forced_end')&&t.line!==20619)code('NO_RULE','No action selected');
    else if(['pokemon','stadium'].includes(x.kind)&&t.line>20350)code('NO_RULE','Development or Stadium predicate did not select it');
    else code('OUTRANKED',priority);
  }
  return {priority,options:q.options};
}
module.exports={instrument,classify};
