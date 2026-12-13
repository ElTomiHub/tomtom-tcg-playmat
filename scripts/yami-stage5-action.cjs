// Offline VM only. Installed after the existing Stage 4 target adapter.
function intervene(){
  const lab=globalThis.lab, choose=chooseLocalAiAction;
  function candy(base,id){
    const p=player('codex'),foe=player('you'),board=[p.active,...p.bench];
    const item=p.hand.find(c=>c.id===id),natural=p.hand.find(c=>c.id===base.card);
    const dratini=board.find(c=>c.id===base.target);
    if(base.type!=='evolve'||natural?.name!=='Dragonair'||dratini?.name!=='Dratini'||
       !hasPeterDragoniteStrategy()||!canEvolveNormally('codex',natural,dratini)||
       !item||!canPlayTrainerEffect(item,'codex'))throw Error('Invalid Candy comparator');
    const hp=c=>effectivePokemonHp(c)-Number(c.damage||0);
    const attack=c=>Math.max(0,aiBestAttackScore(c));
    function score(c,t){
      const next={...c,id:t.id,energy:t.energy,tools:t.tools,damage:t.damage,conditions:[],
        cannotAttackUntilTurn:t.cannotAttackUntilTurn,evolutionStack:[...t.evolutionStack,t],evolvedTurn:game.turnNumber};
      const active=t===p.active;
      const nextBoard={...p,active:active?next:p.active,bench:p.bench.map(x=>x===t?next:x),
        hand:p.hand.filter(x=>x!==c&&(c===natural||x!==item))};
      const exposure=x=>!active||hp(x)>aiVisibleReplyDamage(x,true)?0:
        (!p.bench.length||foe.prizes.length<=prizeCountFor(x)?2000:90*prizeCountFor(x));
      const oldRisk=exposure(t),oldAttack=attack(t);
      const development=peterDragoniteDevelopmentScore(c,board);
      return aiProjectBoard(nextBoard,foe,()=>{
        const gain=attack(next)-oldAttack;
        // Use the existing Peter search rank and keep score for usable Guidance.
        let guidance=0;
        if(c===natural&&next.energy.length&&availablePokemonAbilities(next,'codex')
          .some(a=>pokemonAbilityEffectType(next,a)==='search_evolution_pokemon')){
          const pick=rankPeterDragoniteSearch(p.deck.filter(x=>x.meta?.category==='Pokemon'&&!basicPokemon(x)),1)[0];
          if(pick)guidance=Math.max(0,aiCardKeepScore(pick));
        }
        // Same attack and HP terms as Stage 4. Exposure and spare-card
        // weights come from the 3d planner. Don't downgrade a ready Active.
        const value=(active?2:1)*gain+hp(next)-hp(t)+development+oldRisk-exposure(next)
          +guidance-(c===natural?0:3);
        return {value,gain,guidance,card:c.name,target:t.id,evolution:c.id};
      });
    }
    const a=score(natural,dratini);
    let best;
    for(const t of board.filter(x=>x.name==='Dratini'&&basicPokemon(x)&&pokemonCanUseRareCandyTarget(x))){
      for(const c of p.hand.filter(x=>normalizePokemonStage(x.meta?.stage)==='stage 2'&&pokemonCanEvolveFrom(x,t,'codex'))){
        const b=score(c,t);
        if(t===p.active&&b.gain<0)continue;
        if(!best||b.value>best.value)best=b;
      }
    }
    return {a,b:best,trigger:!!best&&best.value>a.value};
  }
  lab.candy=candy;
  function locked(base){
    const p=player('codex');
    if(base.type==='end_turn')return {type:'end_turn'};
    if(base.type==='attack'){
      const attacker=[p.active,...p.bench].find(c=>c.id===lab.attacker);
      const hit=attacker&&playableAttacks('codex',false,attacker).find(x=>x.index===base.index&&x.attack.name===base.name);
      if(!hit||base.payment?.some(id=>!attacker.energy.some(e=>e.id===id)))
        throw Error('Lost the original attack or payment');
      return {type:'attack',name:base.name,index:base.index,attackerId:base.pokemon,discardEnergyIds:base.payment};
    }
    // Direct non-attack knockout. Retain the exact source and target IDs.
    const own=[p.active,...p.bench],card=p.hand.find(c=>c.id===base.card);
    const pokemon=own.find(x=>x.id===base.pokemon);
    if(base.card&&!card||base.pokemon&&!pokemon)throw Error('Missing KO resource');
    if(base.type==='ability')return {type:base.type,pokemon,abilityName:base.name,targetId:base.target};
    if(['trainer','supporter'].includes(base.type)&&canPlayTrainerEffect(card,'codex'))
      return {type:base.type,card,targetId:base.target};
    throw Error('Unsupported immediate KO '+base.type);
  }
  chooseLocalAiAction=()=>{
    if(lab.pending){
      const move=locked(lab.pending);
      lab.pending=null;
      lab.repeated=lab.describe(move);
      return move;
    }
    if(lab.first&&lab.id&&lab.plan){
      lab.first=false;
      const card=player('codex').hand.find(c=>c.id===lab.id),b=lab.plan.b;
      if(!lab.plan.trigger||!card)throw Error('Unqualified Candy');
      lab.target='Dratini → '+b.card;
      return {type:'trainer',card,targetId:{pokemonId:b.target,evolutionId:b.evolution}};
    }
    const first=lab.first,move=choose();
    if(first&&lab.id&&lab.repeat)lab.pending=lab.repeat;
    return move;
  };
}
module.exports={intervene};
