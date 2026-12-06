
function bindOnlineDuelEngine() {
    render = noop;
    showToast = noop;
    queueMatchAutosave = captureUndoSnapshot = noop;
    queuePlaymatEffect = queueHiddenCardMovement = queueCardMovement = queuePrizeMovement = noop;
    queuePokemonPositionSwitch = queueActivePromotion = queueAttackFeedback = noop;
    queuePokemonVisualEffect = queueAbilityVisualEffect = queueAttackVisualEffect = queueStadiumCue = noop;
    queueDeckShuffleEffect = announceTurnStart = announceMatchActivity = noop;
    recordDeckStarted = recordDeckResult = recordDeckCardStat = recordDiagnostic = noop;
    syncFinishedMatchHistory = queueFinishedProgress = presentFinishedMatch = awardMastery = noop;
    scheduleLocalAiTurn = noop;
    flipEffectCoin = async () => {
      const heads = randomCoin({visual:false});
      coinFlips.push(heads ? 'Heads' : 'Tails');
      return heads;
    };
    localAiEnabled = false;
    playmatEffectsEnabled = playmatSoundEnabled = false;
    const coinFlips = [];
    installEngineTestHooks({online:true,random,choose:onlineChoose});

    const fail = message => { const error = new Error(message); error.duel = true; throw error; };
    const ownBoard = side => [player(side).active,...player(side).bench].filter(Boolean);
    const permit = (actions, action) => actions.some(allowed =>
      allowed.kind === action.kind && (allowed.index ?? null) === (action.index ?? null) &&
      (allowed.name ?? null) === (action.name ?? null) &&
      (allowed.targets ? allowed.targets.some(target => target.id === action.target) : !action.target)
    );

    async function validateDeck(name,text) {
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 65 ||
          typeof text !== 'string' || !text || text.length > 12000) fail('Enter a deck name and a 60-card deck list.');
      const quantities = text.split(/\r?\n/).filter(line=>!line.trim().startsWith('#')).map(line => (line.trim().match(/^(\d+)\s*[x×]?\s/) || line.trim().match(/[x×]\s*(\d+)$/))?.[1]);
      if (quantities.reduce((sum,qty) => sum + Number(qty || 0),0) !== 60) fail('Your deck must contain exactly 60 cards.');
      const parsed = parseDeck(text,{allocateIds:false});
      if (!parsed.valid) fail([...parsed.issues,...parsed.copyIssues.map(issue=>'More than four copies: '+issue)].slice(0,3).join(' ') || 'Enter a valid 60-card deck list.');
      await resolveDeckMetadata(parsed,noop);
      const incomplete = [...new Set(parsed.cards.filter(card=>!hasVerifiedCardData(card)).map(card=>card.name))];
      if (incomplete.length) fail('Could not verify these card prints: '+incomplete.slice(0,5).join(', ')+'. Check the set and collector numbers.');
      if (!parsed.cards.some(openingPokemon)) fail('Include at least one Basic Pokémon that can start the game.');
      const distinct = new Map(parsed.cards.map(card => [cardMetadataKey(card),card]));
      if ([...distinct.values()].filter(card=>card.meta?.aceSpec || /\bACE SPEC\b/.test((Array.isArray(card.meta?.rules) ? card.meta.rules.join(' ') : String(card.meta?.rules || '')))).length > 1) {
        fail('Only one ACE SPEC card can be used in a deck.');
      }
      return {
        name:name.trim(),
        cards:parsed.cards.map(({name,setCode,cardNumber,language,categoryHint,meta}) => ({name,setCode,cardNumber,language,categoryHint,meta})),
        warnings:[...new Set(parsed.cards.filter(card=>effectSupportFor(card)!=='automatic').map(card=>card.name))].slice(0,15)
      };
    }

    function start(decks, names, first, result, id) {
      const toDeck = (side,deck) => ({cards:deck.cards.map((card,index)=>({...card,id:side+'-'+index+'-'+Math.floor(random()*4294967296).toString(36)}))});
      const you = newPlayer(names.host,toDeck('you',decks.host),decks.host.name);
      const codex = newPlayer(names.guest,toDeck('codex',decks.guest),decks.guest.name);
      game = {
        players:{you,codex}, deckIds:{you:'host',codex:'guest'}, stadium:null, stadiumUsage:{},
        stadiumPlayedThisTurn:false, vstarPowerUsed:{you:false,codex:false}, phase:'setup', turn:first, firstPlayer:first,
        turnNumber:1, firstTurn:true, attackKnockoutTurns:{}, attackKnockoutTrackingStartedTurn:1, log:[],
        openingCoin:{face:result?.toUpperCase(),first,method:'chosen'}, openingReady:{}, openingBonus:{},
        pendingPromotion:null,pendingPromotionAfter:null,pendingCheckup:null,winner:null,
        matchHistory:newMatchHistory(),lastPlayedCards:{}
      };
      game.matchHistory.id = id;
      resolveOpeningMulligans(false);
      return game;
    }

    function load(state) { game = state; }

    function publicCard(card) {
      if (!card) return null;
      const {id,name,setCode,cardNumber} = card;
      const {category,trainerType,stage,effect,effectText,text,description,attacks,abilities,rules,image,types,weaknesses,resistances,retreat} = card.meta || {};
      const attachment = ({id,name,setCode,cardNumber,language,meta})=>({id,name,setCode,cardNumber,language,
        image:meta?.image,text:meta?.effect,energyType:meta?.energyType,trainerType:meta?.trainerType});
      return {id,name,setCode,cardNumber,language:card.language || card.meta?.language,image,category,trainerType,stage,types,weaknesses,resistances,retreat,
        hp:(category==='Pokemon'||isOpeningDoll(card)) ? effectivePokemonHp(card) : null,
        damage:card.damage || 0, conditions:(card.conditions || []).map(c=>c.type),
        energy:(card.energy || []).map(attachment),
        tools:(card.tools || []).map(attachment),
        rules:Array.isArray(rules)?rules:[],text:effect || effectText || text || description || '',
        attacks:(attacks || []).map(({name,cost,damage,effect})=>({name,cost,damage,effect})),
        abilities:(abilities || []).map(({name,effect,text})=>({name,text:text||effect}))
      };
    }

    function actions(side) {
      const result = { hand:{}, board:{}, main:[], stadium:[] };
      if (!game || game.phase === 'finished') return result;
      const p = player(side), board = ownBoard(side);
      const action = (kind,label,more = {}) => ({kind,label,...more});
      const targets = cards => cards.map(card=>({id:card.id,label:card.name}));
      if (game.phase === 'setup') {
        if (game.openingReady[side]) return result;
        const bonus = Math.min(p.bonusDraws,Math.max(0,p.deck.length-6));
        if (bonus && !game.openingBonus[side]) {
          result.main.push(action('mulligan_bonus','Choose bonus cards',{max:bonus}));
          return result;
        }
        for (const card of p.hand) {
          const opening = p.openingBasicIds.includes(card.id);
          const row = [];
          if (!p.active && opening && openingPokemon(card)) row.push(action('active','Place Active'));
          if (p.bench.length<5 && (basicPokemon(card) || opening && isOpeningDoll(card))) row.push(action('bench','Place on Bench'));
          if (row.length) result.hand[card.id] = row;
        }
        for (const card of board) result.board[card.id] = [action('return_opening','Return to hand')];
        if (p.active) result.main.push(action('setup_ready','Confirm opening Pokémon'));
        return result;
      }
      if (game.pendingPromotion) {
        if (game.pendingPromotion === side) {
          for (const card of p.bench) result.board[card.id] = [action('promote','Promote to Active')];
        }
        return result;
      }
      if (game.turn !== side || game.pendingCheckup) return result;
      for (const card of p.hand) {
        const row = [];
        const category = card.meta?.category;
        if ((basicPokemon(card) || canDiveFromHand(side,card)) && p.bench.length<5) row.push(action('bench','Play to Bench'));
        if (category==='Pokemon' && !basicPokemon(card)) {
          const options = directEvolutionTargets(card,side);
          if (options.length) row.push(action('evolve','Evolve',{targets:targets(options)}));
        }
        if (category==='Energy' && effectSupportFor(card)==='automatic' && !actionUnavailableReason('energy',{side,card})) {
          row.push(action('attach','Attach Energy',{targets:targets(energyAttachmentTargets(card,side))}));
        }
        if (category==='Trainer') {
          const type = card.meta.trainerType?.toLowerCase() || '';
          const stadium = type==='stadium';
          if (!actionUnavailableReason(stadium?'stadium':'trainer',{side,card})) {
            if (type.includes('tool')) {
              const options = toolAttachmentTargets(side);
              if (options.length) row.push(action('trainer','Attach Tool',{targets:targets(options)}));
            } else if (['stadium','item','supporter'].includes(type)) row.push(action(stadium?'stadium':'trainer','Play '+card.meta.trainerType));
          }
        }
        if (row.length) result.hand[card.id] = row;
      }
      for (const pokemon of board) {
        const row = [];
        for (const {index,attack} of attackEntries(side,pokemon)) {
          if (!actionUnavailableReason('attack',{side,pokemon,attack})) row.push(action('attack',attack.name,{index}));
        }
        for (const ability of livePokemonAbilities(pokemon)) {
          if (!actionUnavailableReason('ability',{side,pokemon,attack:ability})) row.push(action('ability',ability.name,{name:ability.name}));
        }
        if (canDiscardOpeningDoll(side,pokemon)) row.push(action('discard_doll','Discard from play'));
        if (p.active===pokemon && canRetreatPokemon(pokemon,side)) row.push(action('retreat','Retreat'));
        if (row.length) result.board[pokemon.id] = row;
      }
      if (game.stadium && !actionUnavailableReason('stadium-ability',{side})) {
        result.stadium.push(action('stadium_ability','Use '+game.stadium.card.name));
      }
      result.main.push(action('pass','End turn'));
      return result;
    }

    async function apply(side,action) {
      if (!game || game.phase==='finished') fail('This match has finished.');
      controlSide = side;
      const p = player(side);
      if (action.kind==='concede') {
        finishMatch(oppositeSide(side),p.name+' conceded');
        return {game,label:p.name+' conceded.',coins:[]};
      }
      const available = actions(side);
      const list = action.card && action.card!==game.stadium?.card.id ? [...(available.hand[action.card] || []),...(available.board[action.card] || [])] : [...available.main,...available.stadium];
      if (!permit(list,action)) fail('That move is unavailable. Check the turn and select a legal action.');
      const boardCard = ownBoard(side).find(card=>card.id===action.card);
      const handCard = p.hand.find(card=>card.id===action.card);
      const fingerprint = () => JSON.stringify({...game,log:undefined,matchHistory:undefined});
      const before = fingerprint();
      const wasSetup = game.phase==='setup';
      const source = boardCard || handCard || (action.kind==='stadium_ability' ? game.stadium?.card : null);
      selected = source ? {side,zone:handCard?'hand':p.active===source?'active':'bench',id:source.id} : null;
      let label = '';
      switch(action.kind) {
        case 'active':
        case 'bench':
        case 'stadium':
          await placeSelected(action.kind);
          label = wasSetup ? '' : p.name+' played '+source.name+'.';
          break;
        case 'return_opening':
          if (p.active===boardCard) p.active = null;
          else p.bench.splice(p.bench.indexOf(boardCard),1);
          p.hand.push(boardCard);
          break;
        case 'mulligan_bonus': {
          const maximum = list.find(item=>item.kind==='mulligan_bonus').max;
          if (!Number.isInteger(action.count) || action.count<0 || action.count>maximum) fail('Choose a valid number of bonus cards.');
          for (let i=0;i<action.count;i++) {
            const card = p.deck.pop();
            p.hand.push(card);
            p.bonusOpeningIds.push(card.id);
          }
          game.openingBonus[side] = true;
          label = p.name+' took '+action.count+' bonus card'+(action.count===1?'':'s')+'.';
          break;
        }
        case 'setup_ready':
          game.openingReady[side] = true;
          if (game.openingReady.you && game.openingReady.codex) {
            finishPokemonSetup();
            label = 'Both players revealed their opening Pokémon. '+player(game.turn).name+' drew for turn 1.';
          }
          break;
        case 'attach':
          await attachSelected(action.target);
          label = p.name+' attached '+source.name+'.';
          break;
        case 'evolve':
          pendingEvolutionId = source.id;
          await evolveAt(side,p.active?.id===action.target?'active':'bench',action.target);
          label = p.name+' evolved into '+source.name+'.';
          break;
        case 'trainer':
          await playTrainerSelected(action.target || null);
          label = p.name+' played '+source.name+'.';
          break;
        case 'stadium_ability':
          await useActiveStadiumAbility(side);
          label = p.name+' used '+source.name+'.';
          break;
        case 'retreat':
          await retreatSelected();
          label = p.name+' retreated '+source.name+'.';
          break;
        case 'promote':
          await promoteSelected();
          label = p.name+' promoted '+source.name+'.';
          break;
        case 'discard_doll':
          discardOpeningDoll(side,source);
          label = p.name+' discarded '+source.name+'.';
          break;
        case 'ability':
          await usePokemonAbility(side,source,action.name,false);
          label = p.name+' used '+action.name+'.';
          break;
        case 'attack': {
          const {attack} = attackEntries(side,source).find(item=>item.index===action.index);
          const count = attackEffectChoiceCount(source,attack);
          const energy = count ? await chooseCardsInApp(side,attack.name+' · choose Energy to discard',source.energy,count,count) : [];
          if (energy===null) return {game,label:'',coins:[]};
          await useAttack(side,action.index,energy.map(c=>c.id),false,source.id);
          label = source.name+' used '+attack.name+'.';
          break;
        }
        case 'pass':
          await endTurn();
          label = p.name+' ended their turn.';
          break;
        default:
          fail('Unknown move.');
      }
      if (typeof window.onlineCheckup === 'object') await window.onlineCheckup;
      if (!wasSetup && before===fingerprint()) return {game,label:'',coins:[],notice:'The move ended without changing the match.'};
      if (game.log.length>150) game.log.length = 150;
      return {game,label,coins:coinFlips.slice()};
    }

    function view(side,locked) {
      controlSide = side;
      const opp = oppositeSide(side);
      const field = owner => {
        const p = player(owner);
        const hidden = game.phase==='setup' && owner!==side;
        const card = row => hidden ? {hidden:true} : publicCard(row);
        return {name:p.name,deckName:owner===side?p.deckName:null,active:p.active?card(p.active):null,
          bench:p.bench.map(card),discard:p.discard.map(publicCard),lost:p.lost.map(publicCard),
          handCount:p.hand.length, deckCount:p.deck.length, prizeCount:p.prizes.length,
          ...(owner===side ? {hand:p.hand.map(publicCard),bonusOpeningIds:p.bonusOpeningIds} : {}),
          ...(game.phase==='setup' ? {ready:Boolean(game.openingReady[owner]),mulligans:p.mulligans} : {})
        };
      };
      return {phase:game.phase,turnNumber:game.turnNumber,yours:game.turn===side,
        yourPromotion:game.pendingPromotion===side,opponentPromotion:game.pendingPromotion===opp,
        winner:game.phase==='finished' ? game.winner===side?'you':game.winner?'opponent':'draw' : null,
        reason:game.finishReason||null,you:field(side),opponent:field(opp),
        stadium:publicCard(game.stadium?.card),stadiumOwner:game.stadium ? game.stadium.owner===side?'you':'opponent' : null,actions:locked?{hand:{},board:{},main:[],stadium:[]}:actions(side)};
    }

    return {validateDeck,start,load,apply,view,publicCard};
}
