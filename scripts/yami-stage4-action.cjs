// Offline action adapter for the frozen engine. No random samples are used
// to choose a target. All moves go through the normal transactional dispatcher.
function adapt(){
  const lab=globalThis.lab;
  const choose=chooseLocalAiAction;
  // The ordinary Rod fallback can take the first three cards or even zero.
  // For a forced play rank eligible cards and require a meaningful recovery.
  lab.rod=(xs,limit)=>{
    const plan=hasDjinnStrategy()?djinnRodChoices(xs,limit):[];
    const picks=plan.length?plan:aiInspectedCardChoices(xs,limit,1);
    if(!picks.length)throw Error('No recovery target');
    lab.target=picks.map(x=>x.name).join(' + ');
    return picks;
  };
  function select(card){
    const side='codex',p=player(side),foe=player('you'),board=[p.active,...p.bench];
    const best=(xs,score)=>xs.map(x=>({x,v:score(x)})).sort((a,b)=>b.v-a.v)[0]?.x;
    const hp=c=>effectivePokemonHp(c)-Number(c.damage||0);
    const attack=c=>Math.max(0,aiBestAttackScore(c));
    const power=(a,b=foe)=>aiProjectBoard(a,b,()=>attack(a.active));
    const upgrade=(c,t)=>({...c,energy:t.energy,tools:t.tools,damage:t.damage,conditions:[],
      evolutionStack:[...t.evolutionStack,t],evolvedTurn:game.turnNumber});
    const value=(c,t)=>{const next=upgrade(c,t);
      return (attack(next)-attack(t))*(t===p.active?2:1)+hp(next)-hp(t)+peterDragoniteDevelopmentScore(c,board)};
    if(card.meta.category==='Pokemon'){
      if(basicPokemon(card))return p.bench.length<5?{type:'bench',card}:null;
      const target=best(board.filter(t=>canEvolveNormally(side,card,t)),t=>value(card,t));
      return target?{type:'evolve',card,target}:null;
    }
    if(!canPlayTrainerEffect(card,side))return null;
    const a={type:card.meta.trainerType.toLowerCase()==='supporter'?'supporter':'trainer',card};
    const target=t=>t?{...a,targetId:t.id}:null;
    if(card.name==='Rare Candy'){
      const pairs=board.filter(t=>pokemonCanUseRareCandyTarget(t)&&basicPokemon(t)).flatMap(t=>p.hand.filter(c=>
        normalizePokemonStage(c.meta?.stage)==='stage 2'&&pokemonCanEvolveFrom(c,t,side)).map(c=>({t,c})));
      const x=best(pairs,({t,c})=>value(c,t));
      return x?{...a,targetId:{pokemonId:x.t.id,evolutionId:x.c.id}}:null;
    }
    if(card.name==='Energy Switch'){
      const choices=board.flatMap(s=>s.energy.filter(e=>isBasicEnergy(e.name)).flatMap(e=>board.filter(d=>d!==s).map(d=>({s,e,d}))));
      const x=best(choices,({s,e,d})=>{
        const moved=c=>c===s?{...c,energy:c.energy.filter(y=>y!==e)}:c===d?{...c,energy:[...c.energy,e]}:c;
        const next={...p,active:moved(p.active),bench:p.bench.map(moved)};
        return aiProjectBoard(next,foe,()=>2*attack(next.active)+next.bench.reduce((n,c)=>n+attack(c),0))
          +aiEnergyPlacementScore(e,d)/1000;
      });
      return x?{...a,targetId:{sourceId:x.s.id,energyId:x.e.id,destinationId:x.d.id}}:null;
    }
    if(card.name==='Switch')return target(best(p.bench,t=>power(aiProjectedSwap(p,t))+hp(t)/1000));
    if(/Catcher$/.test(card.name))return target(best(foe.bench,t=>power(p,aiProjectedSwap(foe,t))-hp(t)/1000));
    if(card.name==='Jacinthe')return target(best(board.filter(t=>t.damage>0&&pokemonHasType(t,'psychic')),
      t=>Math.min(t.damage,150)+(t===p.active?0.1:0)));
    if(card.name==='Brave Bangle'){
      const options=toolAttachmentTargets(side);
      return target(best(options,t=>{
        const upgraded={...t,tools:[...t.tools,card]};
        return (attack(upgraded)-attack(t))*(t===p.active?2:1)+attack(upgraded)/1000+(t===p.active?0.01:0);
      }));
    }
    // Eligible Perrin, Generator, Clavel and Ultra Ball targets
    // are chosen in their own card resolvers (including deck-specific ranks).
    return a;
  }
  chooseLocalAiAction=()=>{
    if(!lab.first)return choose();
    lab.first=false;
    const p=player('codex');
    const move=lab.id?select(p.hand.find(c=>c.id===lab.id)):choose();
    if(!lab.id&&lab.recorded)return lab.recorded(move,p);
    if(!move)throw Error('No target '+p.hand.find(c=>c.id===lab.id)?.name);
    if(lab.id){
      const ids=[...p.hand,p.active,...p.bench,...player('you').bench,...p.deck];
      const label=id=>ids.find(x=>x.id===id)?.name;
      const t=move.targetId;
      lab.target=move.target?.name||(typeof t==='string'?label(t):
        t?.evolutionId?label(t.pokemonId)+' → '+label(t.evolutionId):
        t?.sourceId?label(t.sourceId)+' → '+label(t.destinationId):'resolver');
    }
    return move;
  };
}
module.exports={adapt};
