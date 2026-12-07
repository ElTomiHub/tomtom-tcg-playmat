'use strict';

(() => {
  if (!onlineDuelRoom) return;

  const client = createLibrarySyncClient({...playmatSyncConfig,storage:localStorage,fetcher:fetch.bind(window),sessionScope:'duelSession'});
  const roomLink = new URL('online-duel.html',location.href);
  const lobby = new URL(roomLink);
  roomLink.searchParams.set('room',onlineDuelRoom);
  const layout = $('matchLayout'), loading = $('onlineDuelLoading'), dock = $('cardActionMenu');
  const sourceCards = new Map((globalThis.PLAYMAT_STARTER_LIBRARY?.cards || []).map(card=>[cardMetadataKey(card),card]));
  let view, polling = false, sending = false, connection = '', notice = '', retry, layoutReady = false;
  let targetMove = null, dragged = null, highlighted = null, choiceToken = '', choiceShown = false;
  let refreshTimer, refreshQueued = false, live = false, reconnects = 0, recentCue, cueTimer;
  let pendingCard, pendingMotion, inspected;
  const field = $('matchField'), hand = $('handCards');

  const status = $('playmatTurnStatus');
  const actions = document.createElement('div');
  actions.className = 'online-card-actions';
  const localActions = dock.querySelector('.dock-card-buttons');
  localActions.after(actions);
  const extra = document.createElement('div');
  extra.className = 'online-match-tools';
  const quickAttacks = document.createElement('div');
  quickAttacks.className = 'online-attack-bar';
  quickAttacks.setAttribute('role','group');
  quickAttacks.setAttribute('aria-label','Active Pokémon attacks');
  $('endTurnBtn').closest('.end-turn-group').before(quickAttacks);
  $('endTurnBtn').closest('.action-buttons').append(extra);
  const cue = document.createElement('div');
  cue.className = 'online-turn-cue';
  cue.setAttribute('aria-hidden','true');
  cue.hidden = true;
  field.append(cue);
  const animations = document.createElement('div');
  animations.className = 'online-move-layer';
  animations.setAttribute('aria-hidden','true');
  document.body.append(animations);
  const targetAlternatives = document.createElement('div');
  targetAlternatives.className = 'online-target-alternatives';
  $('boardTargetPromptText').after(targetAlternatives);
  const exit = document.createElement('a');
  exit.className = 'btn small';
  exit.href = lobby.href;
  exit.textContent = 'Leave playmat';
  $('forfeitMatchBtn').after(exit);

  exit.addEventListener('click',()=>{
    try { sessionStorage.removeItem('playmat.duel.'+client.getSession()?.userId); } catch { /* The lobby remains available. */ }
  });

  $('forfeitMatchBtn').textContent = 'Concede';
  $('playmatPanel').querySelector('h1').textContent = 'Online duel';
  $('matchActivityPanel').querySelector('.side-panel-heading h2').textContent = 'Move history';
  $('matchActivityPanel').setAttribute('aria-label','Move history');
  $('matchLogBtn').setAttribute('aria-label','Move history');
  $('matchLogBtn').querySelector('.desktop-log-label').textContent = 'Move history';
  $('matchSaveStatus').textContent = 'Online duel';
  loading.querySelector('a').href = roomLink.href;

  // Work with the original renderer's view shape. Sealed zones contain counts only.
  function cardFor(row) {
    if (!row) return null;
    if (row.hidden) return {id:'face-down',name:'Face down',meta:{},energy:[],tools:[],conditions:[]};
    const print = sourceCards.get(cardMetadataKey(row));
    const base = print?.meta || {};
    const meta = {...base,energyType:row.energyType || base.energyType,category:row.category || base.category,trainerType:row.trainerType || base.trainerType,
      stage:row.stage || base.stage,types:row.types || base.types || [],
      image:row.image || base.image,hp:row.hp ?? base.hp,
      effect:row.text || base.effect,attacks:row.attacks || base.attacks || [],
      abilities:row.abilities?.map(item=>({name:item.name,effect:item.text})) || base.abilities || [],
      rules:row.rules || base.rules || [],retreat:row.retreat ?? base.retreat,
      weaknesses:row.weaknesses || base.weaknesses || [],resistances:row.resistances || base.resistances || []};
    const attachment = (card,index,zone,category)=>cardFor({...card,id:card.id || row.id+'-'+zone+'-'+index,category});
    return {id:row.id,name:row.name,setCode:row.setCode,cardNumber:row.cardNumber,
      language:row.language || print?.language || meta.language,meta,damage:row.damage || 0,onlineHp:row.hp,
      conditions:(row.conditions || []).map(condition=>({type:condition})),evolutionStack:[],
      energy:(row.energy || []).map((card,i)=>attachment(card,i,'energy','Energy')),
      tools:(row.tools || []).map((card,i)=>attachment(card,i,'tool','Trainer'))};
  }

  function displaySide(side,owner) {
    const sealed = (count,zone)=>Array.from({length:count},(_,i)=>({id:owner+'-'+zone+'-'+i}));
    return {name:side.name,deckName:side.deckName || side.name,didReady:side.ready,
      active:cardFor(side.active),bench:side.bench.map(cardFor),hand:side.hand?.map(cardFor) || sealed(side.handCount,'hand'),
      deck:sealed(side.deckCount,'deck'),prizes:sealed(side.prizeCount,'prize'),discard:side.discard.map(cardFor),
      lost:side.lost.map(cardFor),bonusOpeningIds:side.bonusOpeningIds || []};
  }

  function displayGame(snapshot) {
    const state = snapshot.match;
    const turn = state.yours?'you':'codex';
    const stadiumOwner = state.stadiumOwner==='opponent'?'codex':'you';
    const firstPlayer = snapshot.first===snapshot.seat?'you':'codex';
    const moves = [];
    let turnNumber = 0;
    for (const message of snapshot.events) {
      const changedTurn = /^Turn (\d+) · /.exec(message);
      if (changedTurn) turnNumber = Number(changedTurn[1]);
      if (!turnNumber && message.startsWith('Both players revealed')) turnNumber = 1;
      moves.unshift({message,turn:turnNumber});
    }
    return {players:{you:displaySide(state.you,'you'),codex:displaySide(state.opponent,'codex')},
      turnNumber:state.turnNumber,turn,firstPlayer,phase:state.phase,
      pendingPromotion:state.yourPromotion?'you':state.opponentPromotion?'codex':null,
      stadium:state.stadium?{owner:stadiumOwner,card:cardFor(state.stadium)}:null,
      log:moves,matchHistory:{id:onlineDuelRoom},
      announcedTurn:state.phase==='play'?state.turnNumber+':'+turn:null,
      winner:state.winner==='you'?'you':state.winner==='opponent'?'codex':null};
  }

  const baseHp = effectivePokemonHp;
  effectivePokemonHp = card=>card?.onlineHp ?? baseHp(card);
  canDragHandCard = card=>!sending && !view?.waitingFor && !!view?.match?.actions.hand[card?.id]?.length;
  canReorderHandCard = () => false;
  canDragBoardPokemon = () => false;
  localAiEnabled = false;
  controlSide = 'you';

  const button = (text,click,primary = true)=>{
    const node = document.createElement('button');
    node.className = primary?'btn small primary':'btn small';
    node.type = 'button';
    node.textContent = text;
    node.disabled = sending;
    node.addEventListener('click',click);
    return node;
  };
  const joinText = (title,detail)=>'<strong>'+escapeHtml(title)+'</strong>'+(detail?'<span>'+escapeHtml(detail)+'</span>':'');
  const currentMoves = ()=>view.match.actions;

  function availableFor(selection) {
    if (!selection || !view || view.waitingFor || sending || targetMove) return [];
    const {zone,id,side} = selection;
    if (zone==='stadium') return currentMoves().stadium;
    if (side!=='you') return [];
    return currentMoves()[zone==='hand'?'hand':'board'][id] || [];
  }

  function openSelection(next, keyboard) {
    const key = cardActionKey(next);
    if (key===openCardActionKey) { closeCardActionMenu(keyboard); return; }
    selected = next;
    openCardActionKey = key;
    renderOnline(false);
    if (keyboard) actions.querySelector('button')?.focus({preventScroll:true});
    if (dock.hidden && mobileMatchLayout()) setMobileMatchPanel('inspector');
  }

  function execute(action,id,target) {
    if (sending) return;
    if (action.targets && !target) {
      targetMove = {action,id};
      closeCardActionMenu();
      renderOnline(false);
      return;
    }
    targetMove = null;
    const {kind,name,index} = action;
    void send('move',{action:{kind,name,index,card:id,target}});
  }

  function setupStatus() {
    const match = view.match;
    const first = game.firstPlayer==='you'?'You start first':match.opponent.name+' starts first';
    if (match.phase==='finished') {
      return [match.winner==='you'?'Victory · You win':match.winner==='draw'?'Match drawn':match.opponent.name+' wins',match.reason || ''];
    }
    if (match.phase==='setup') {
      return ['Opening setup · '+first, match.you.ready?'Waiting for your opponent’s opening Pokémon.':
        currentMoves().main.some(action=>action.kind==='mulligan_bonus')?'Choose how many bonus cards to draw.':
        match.you.active?'Bench your other Basics or finish setup.':'Select a Basic Pokémon for your Active Spot.'];
    }
    const turn = 'Turn '+match.turnNumber+' · '+(match.yours?'Your turn':match.opponent.name+'’s turn');
    if (view.choice) return [turn,view.choice.title];
    if (view.waitingFor) return [turn,'Waiting for '+match.opponent.name+' to make a choice.'];
    if (match.yourPromotion) return [turn,'Pick a Benched Pokémon to promote to Active.'];
    if (match.opponentPromotion) return [turn,'Waiting for an opposing Pokémon to be promoted.'];
    return [turn,recentCue || ''];
  }

  function attackButton(action,card) {
    const attack = card.meta.attacks.find(move=>move.name===action.label);
    const node = button(action.label,()=>execute(action,card.id));
    node.classList.add('online-attack-button');
    if (attack) {
      node.title = [attack.cost?.join(' + '),attack.damage && attack.damage+' damage',attack.effect].filter(Boolean).join(' · ');
      if (attack.damage) {
        const damage = document.createElement('span');
        damage.textContent = attack.damage;
        damage.setAttribute('aria-label',attack.damage+' damage');
        node.append(damage);
      }
    }
    return node;
  }

  function renderQuickAttacks() {
    const card = game.players.you.active;
    const moves = !view.waitingFor && !targetMove && card ? (currentMoves().board[card.id] || []).filter(action=>action.kind==='attack') : [];
    const key = JSON.stringify([card?.id,moves]);
    if (quickAttacks.dataset.moves!==key) {
      quickAttacks.dataset.moves = key;
      quickAttacks.replaceChildren(...moves.map(action=>attackButton(action,card)));
    }
    for (const node of quickAttacks.children) node.disabled = sending;
    quickAttacks.hidden = !moves.length;
  }

  function renderActions() {
    renderQuickAttacks();
    const pass = currentMoves().main.find(action=>action.kind==='pass');
    const ready = currentMoves().main.find(action=>action.kind==='setup_ready');
    const bonus = currentMoves().main.find(action=>action.kind==='mulligan_bonus');
    $('endTurnBtn').closest('.end-turn-group').hidden = game.phase!=='play';
    $('endTurnBtn').disabled = !pass || sending;
    $('endTurnBtn').textContent = 'End turn';
    $('endTurnBtn').classList.toggle('primary',!quickAttacks.childElementCount);
    $('finishSetupBtn').hidden = game.phase!=='setup' || !ready;
    $('finishSetupBtn').disabled = sending;
    $('forfeitMatchBtn').disabled = game.phase==='finished' || sending;
    const prior = extra.querySelector('select')?.value;
    extra.replaceChildren();
    if (!bonus) return;
    const control = document.createElement('select');
    control.className = 'btn small';
    control.setAttribute('aria-label','Bonus cards to draw');
    for (let i=0;i<=bonus.max;i++) control.add(new Option(String(i),String(i)));
    control.value = prior ?? String(bonus.max);
    extra.append(control,button('Draw bonus cards',()=>void send('move',{action:{kind:bonus.kind,count:Number(control.value)}})));
  }

  function renderDock(card) {
    const control = card && openCardActionKey===cardActionKey(selected) ? availableFor(selected) : [];
    if (!control?.length) { closeCardActionMenu(); return; }
    $('selectionHint').textContent = card.name;
    $('actionAvailabilityMessage').textContent = '';
    actions.replaceChildren(...control.map(action=>{
      return action.kind==='attack' ? attackButton(action,card) : button(action.label,()=>execute(action,card.id));
    }));
    dock.hidden = false;
    cardActionAnchor()?.setAttribute('aria-expanded','true');
    positionCardActionMenu();
  }

  function submitChoice(answer) {
    const choice = view?.choice;
    if (choice) void send('answer',{step:choice.step,answer});
  }

  function renderChoices() {
    const choice = view.choice;
    const token = choice ? view.revision+'-'+choice.step : '';
    const nextChoice = token!==choiceToken;
    const overlay = $('cardChoiceOverlay'), prompt = $('boardTargetPrompt');
    const chosenMove = implicitTarget();
    if (nextChoice) { activeCardChoice = null; choiceShown = false; choiceToken = token; }
    const visibleTargets = new Set(['you','codex'].flatMap(side=>boardCardElements(side).map(node=>node.dataset.card)));
    const boardChoice = choice?.kind==='pokemon-target';
    const cardChoice = choice?.kind==='cards';
    const boardPrompt = targetMove || (choice && !cardChoice);
    const targets = targetMove?.action.targets || (boardChoice ? choice.candidates : []);
    const ids = new Set((chosenMove?.targets || targets).map(item=>item.id));
    const handMoves = !view.waitingFor && !sending && selected?.zone==='hand' ? currentMoves().hand[selected.id] || [] : [];
    const placements = new Set(handMoves.map(action=>action.kind));
    const highlightStadium = handMoves.some(action=>action.kind==='trainer' && !action.targets && findSelected()?.meta.trainerType?.toLowerCase()==='stadium');
    field.querySelector('.battle-stadium')?.classList.toggle('online-placement',highlightStadium);
    for (const element of field.querySelectorAll('[data-place][data-side="you"]')) {
      element.classList.toggle('online-placement',placements.has(element.dataset.place));
    }
    for (const element of layout.querySelectorAll('[data-card]')) {
      element.classList.toggle('target-option',ids.has(element.dataset.card));
    }
    prompt.hidden = !boardPrompt;
    if (boardPrompt) {
      $('boardTargetPromptText').textContent = targetMove?'Choose a target for '+targetMove.action.label:choice.title;
      $('finishBoardTargetBtn').hidden = !boardChoice || !choice.optional;
      $('finishBoardTargetBtn').disabled = sending;
      const cancel = $('cancelBoardTargetBtn');
      cancel.hidden = choice?.kind==='confirm' || (!targetMove && !choice.canCancel);
      cancel.disabled = sending;
      targetAlternatives.replaceChildren();
      if (choice?.kind==='confirm') {
        if (choice.message) {
          const message=document.createElement('p');
          message.textContent=choice.message;
          targetAlternatives.append(message);
        }
        targetAlternatives.append(button(choice.accept,()=>submitChoice(true)),button(choice.decline,()=>submitChoice(false),false));
      } else for (const target of targets.filter(item=>!visibleTargets.has(item.id))) {
        targetAlternatives.append(button(target.label || target.name,()=>{
          if (targetMove) execute(targetMove.action,targetMove.id,target.id);
          else submitChoice(target.id);
        }));
      }
      positionPlaymatChoice(prompt);
    }
    if (!cardChoice) {
      overlay.classList.add('hidden');
      return;
    }
    if (!activeCardChoice) {
      const visible = choice.visible.map(cardFor), ids = new Set(choice.candidates.map(card=>card.id));
      activeCardChoice = {side:'you',title:choice.title,visibleCards:visible,cards:visible.filter(card=>ids.has(card.id)),
        min:choice.min,max:choice.max,selected:new Set(),onePerCategory:choice.onePerCategory};
    }
    $('cardChoiceTitle').textContent = choice.title;
    $('cardChoiceDescription').textContent = choice.min===choice.max?'Choose '+choice.min+' to continue.':'Choose '+choice.min+' to '+choice.max+'.';
    $('cardChoiceCancelBtn').disabled = $('cardChoiceCloseBtn').disabled = !choice.canCancel || sending;
    overlay.classList.remove('hidden');
    if (nextChoice || !choiceShown) {
      renderCardChoice();
      $('cardChoiceGrid').scrollTop = 0;
    } else updateCardChoiceSelection(activeCardChoice);
    if (sending) $('cardChoiceConfirmBtn').disabled = true;
    if (!choiceShown) {
      choiceShown = true;
      ($('cardChoiceGrid').querySelector('button:not(:disabled)') || $('cardChoiceConfirmBtn')).focus({preventScroll:true});
    }
  }

  function implicitTarget() {
    if (sending || view.waitingFor || targetMove || selected?.zone!=='hand') return null;
    const moves = currentMoves().hand[selected.id] || [];
    return moves.length===1 && moves[0].targets?.length ? moves[0] : null;
  }

  function renderOnline(updateBoard = true) {
    if (!view?.match || !game) return;
    const [title,detail] = setupStatus();
    const targetHint = implicitTarget() ? 'Choose a highlighted target.' : '';
    const markup = joinText(title,connection || notice || (sending ? 'Playing your move…' : targetHint || detail));
    if (status.innerHTML!==markup) status.innerHTML = markup;
    status.dataset.turn = game.phase==='play' ? game.turn : game.phase;
    $('matchSaveStatus').textContent = connection?'Reconnecting…':live?'Live':'Online duel';
    field.dataset.onlineTurn = game.phase==='play' && !game.pendingPromotion ? game.turn : '';
    if (updateBoard) {
      const focused = document.activeElement?.dataset.handCard;
      const scroll = hand.scrollLeft;
      renderMatchBoard('you');
      renderHand('you');
      $('groupHandBtn').hidden = true;
      hand.scrollLeft = scroll;
      if (focused) handNode(focused)?.focus({preventScroll:true});
      renderLog();
    }
    for (const node of hand.querySelectorAll('[data-hand-card]')) {
      const available = !sending && !view.waitingFor && !!currentMoves().hand[node.dataset.handCard]?.length;
      node.draggable = available;
      node.classList.toggle('online-playable',available);
      node.classList.toggle('online-sending-card',pendingCard===node.dataset.handCard);
      node.classList.toggle('selected',selected?.zone==='hand' && selected.id===node.dataset.handCard);
    }
    for (const node of field.querySelectorAll('[data-card]')) {
      node.classList.toggle('selected',selected?.id===node.dataset.card && selected.zone===node.dataset.zone);
    }
    const card = findSelected();
    if (updateBoard || card?.id!==inspected) {
      renderInspector(card);
      inspected = card?.id;
    }
    renderActions();
    renderChoices();
    renderDock(card);
  }
  window.renderOnlineDuel = renderOnline;

  const handNode = id=>[...hand.querySelectorAll('[data-hand-card]')].find(node=>node.dataset.handCard===id);
  const boardNodes = ()=>new Map([...field.querySelectorAll('[data-card]')].map(node=>[node.dataset.card,node]));
  const wantsMotion = ()=>playmatEffectsEnabled && !prefersReducedPlaymatMotion();
  const centered = node=>{
    const spot = node?.getBoundingClientRect();
    return spot?.width && spot.height ? {x:spot.left+spot.width/2,y:spot.top+spot.height/2,spot} : null;
  };

  function floating(text,at,kind) {
    if (!playmatEffectsEnabled) return;
    const point = centered(at);
    if (!point) return;
    const label = document.createElement('span');
    label.className = 'online-move-number';
    label.dataset.kind = kind;
    label.textContent = text;
    label.style.left = point.x+'px';
    label.style.top = point.y+'px';
    animations.append(label);
    setTimeout(()=>label.remove(),760);
  }

  function animate(node,frames,duration) {
    if (wantsMotion()) node?.animate?.(frames,{duration,easing:'cubic-bezier(.2,.8,.2,1)'});
  }

  function previewMove(action) {
    pendingCard = action?.card;
    if (!wantsMotion() || !action?.card) return;
    const source = handNode(action.card);
    if (action.kind==='attack') {
      const attacker = boardNodes().get(action.card);
      const direction = view.match.yours ? -1 : 1;
      animate(attacker,[{transform:'translateY(0)'},{transform:'translateY('+(10*direction)+'px)'}],180);
    }
    const art = source?.querySelector('img'), start = centered(source);
    if (!art || !start) return;
    const destination = action.target ? boardNodes().get(action.target) : action.kind==='active' ? $('youActiveZone') :
      action.kind==='bench' ? field.querySelector('[data-place="bench"][data-side="you"]') :
      findSelected()?.meta.trainerType?.toLowerCase()==='stadium' ? $('stadiumSlot') : $('battleCenter');
    const end = centered(destination);
    if (!end) return;
    const image = art.cloneNode(false);
    image.className = 'online-card-in-flight';
    image.loading = 'eager';
    Object.assign(image.style,{left:start.spot.left+'px',top:start.spot.top+'px',width:start.spot.width+'px',height:start.spot.height+'px'});
    animations.append(image);
    pendingMotion = image;
    const dx = end.x-start.x, dy = end.y-start.y;
    image.animate?.([{transform:'translate(0,0) scale(1)',opacity:.96},
      {transform:`translate(${dx}px,${dy}px) scale(.8)`,opacity:.68}],{duration:220,fill:'forwards',easing:'ease-out'});
  }

  function movementFeedback(previous, snapshot, positions, previousHand) {
    const before = previous.match, next = snapshot.match, nodes = boardNodes();
    const move = snapshot.lastMove?.revision>previous.revision ? snapshot.lastMove : null;
    const attackerSide = move?.seat===snapshot.seat ? -1 : 1;
    if (move?.attacker && move.kind==='attack') animate(nodes.get(move.attacker),[{transform:'translateY(0)'},
      {transform:'translateY('+(24*attackerSide)+'px) scale(1.04)',offset:.36},{transform:'translateY(0)'}],350);
    for (const key of ['you','opponent']) {
      const old = before[key], latest = next[key];
      const priorCards = [old.active,...old.bench].filter(card=>card && !card.hidden);
      const publicCards = [latest.active,...latest.bench].filter(card=>card && !card.hidden);
      const other = key==='you' ? 'opponent' : 'you';
      if (move && next[other].prizeCount<before[other].prizeCount) {
        const defeated = priorCards.find(card=>!nodes.has(card.id) && latest.discard.some(item=>item.id===card.id));
        if (defeated) floating(defeated.name+' · Knocked Out',$(key==='you'?'youActiveZone':'codexActiveZone'),'damage');
      }
      for (const card of publicCards) {
        const node = nodes.get(card.id);
        if (!node) continue;
        const prior = priorCards.find(item=>item.id===card.id), start = positions.get(card.id) || previousHand.get(card.id);
        const end = centered(node);
        if (start && end && Math.abs(start.x-end.x)+Math.abs(start.y-end.y)>8) {
          animate(node,[{transform:`translate(${start.x-end.x}px,${start.y-end.y}px) scale(.91)`,opacity:.68},
            {transform:'translate(0,0) scale(1)',opacity:1}],310);
        } else if (!prior) {
          animate(node,[{transform:'translateY(9px) scale(.91)',filter:'brightness(1.46)',opacity:.58},
            {transform:'translateY(0) scale(1)',filter:'brightness(1)',opacity:1}],370);
        }
        if (!prior) continue;
        const damage = (card.damage || 0)-(prior.damage || 0);
        const attached = (card.energy || []).filter(energy=>!(prior.energy || []).some(oldEnergy=>oldEnergy.id===energy.id)).length;
        if (damage) {
          floating(damage>0?'−'+damage+' HP':'+'+(-damage)+' HP',node,damage>0?'damage':'energy');
          animate(node,[{filter:'brightness(1.8)'},{filter:'brightness(1)'}],300);
        } else if (attached) {
          floating('+'+attached+' Energy',node,'energy');
          animate(node,[{filter:'brightness(1.55)'},{filter:'brightness(1)'}],370);
        }
      }
      if (before.phase==='play' && latest.prizeCount!==old.prizeCount) {
        const row = $(key==='you'?'youRow':'codexRow');
        animate(row.querySelector('.side-prizes'),[{filter:'brightness(1.9)'},{filter:'brightness(1)'}],520);
      }
    }
    const handBefore = new Set((before.you.hand || []).map(card=>card.id));
    if (before.phase===next.phase && next.phase==='play') for (const card of next.you.hand || []) {
      if (!handBefore.has(card.id)) animate(handNode(card.id),[{opacity:.35,transform:'translateY(-14px)'},{opacity:1,transform:'translateY(0)'}],320);
    }
    if (next.stadium && next.stadium.id!==before.stadium?.id) animate(nodes.get(next.stadium.id),
      [{filter:'brightness(1.8)',opacity:.45},{filter:'brightness(1)',opacity:1}],400);
    if (next.phase==='play' && (next.turnNumber!==before.turnNumber || before.phase==='setup')) {
      showCue(next.yours?'Your turn':next.opponent.name+'’s turn',next.yours?'you':'opponent');
    } else if (next.phase==='finished' && before.phase!=='finished') {
      showCue(next.winner==='you'?'Victory':next.winner==='draw'?'Draw':next.opponent.name+' wins','finish');
    }
  }

  function showCue(message,kind) {
    clearTimeout(cueTimer);
    cue.dataset.kind = kind;
    cue.textContent = message;
    cue.hidden = false;
    animate(cue,[{opacity:0,translate:'-50% -34%'},{opacity:1,translate:'-50% -50%'}],200);
    cueTimer = setTimeout(()=>{ cue.hidden=true; },940);
  }

  function show(snapshot) {
    if (!snapshot.match || snapshot.closed) { location.replace(roomLink.href); return; }
    if (view && view.revision>=snapshot.revision) return;
    const previous = view;
    const positions = new Map(), previousHand = new Map();
    if (previous && wantsMotion()) {
      for (const [id,node] of boardNodes()) positions.set(id,centered(node));
      for (const node of hand.querySelectorAll('[data-hand-card]')) previousHand.set(node.dataset.handCard,centered(node));
    }
    if (snapshot.lastMove?.revision>(previous?.revision ?? snapshot.revision)) {
      recentCue = snapshot.lastMove.kind==='pass' ? '' : snapshot.lastMove.label;
    }
    view = snapshot;
    game = displayGame(snapshot);
    if (!layoutReady) {
      layoutReady = true;
      loading.hidden = true;
      layout.classList.remove('app-hidden','hidden');
      $('matchLogBtn').hidden = false;
      $('startGameBtn').hidden = true;
      document.title = 'Online duel · Tomtom TCG Hub';
      applyPanelLayout();
    }
    if (previous && (snapshot.match.turnNumber!==previous.match.turnNumber || view.waitingFor)) {
      targetMove = null;
      closeCardActionMenu();
    }
    if (selected && !findSelected()) selected = null;
    renderOnline();
    if (previous) movementFeedback(previous,snapshot,positions,previousHand);
  }

  function schedulingDelay() {
    if (reconnects) return Math.min(6000,600*2**Math.min(reconnects,4));
    if (view?.match.phase==='finished') return 5000;
    const waiting = !view || view.waitingFor || view.match.phase==='setup' || !view.match.yours;
    return waiting ? (live ? 1500 : 650) : (live ? 5500 : 2100);
  }

  function scheduleRefresh(delay=schedulingDelay()) {
    clearTimeout(refreshTimer);
    if (!document.hidden) refreshTimer = setTimeout(refresh,delay);
  }
  function requestRefresh() {
    if (document.hidden) return;
    if (polling || sending) refreshQueued = true;
    else scheduleRefresh(0);
  }
  const socket = watchDuelRoom({...playmatSyncConfig,room:onlineDuelRoom,readSession:client.getSession,
    onRevision:revision=>{ if (revision>(view?.revision || 0)) requestRefresh(); },
    onStatus:connected=>{
      live=connected;
      renderOnline(false);
      if (connected) requestRefresh();
      else scheduleRefresh();
    }});

  async function refresh() {
    if (document.hidden) return;
    if (polling || sending) { refreshQueued=true; return; }
    if (!client.getSession()) { location.replace(roomLink.href); return; }
    polling = true;
    try {
      const snapshot = await client.duelMatch({op:'read',room:onlineDuelRoom,knownRevision:view?.revision});
      const reconnected = !!connection;
      connection = '';
      reconnects = 0;
      if (!snapshot.unchanged) show(snapshot);
      if (reconnected) renderOnline(false);
      if (!document.hidden) socket.sync();
    } catch (error) {
      if (error.status===401 || error.status===404 || !client.getSession()) {
        socket.close();
        if (error.status===401) await client.signOut().catch(()=>{});
        location.replace(roomLink.href);
        return;
      }
      reconnects++;
      connection = 'Reconnecting to the room…';
      if (!layoutReady) loading.querySelector('p').textContent = connection;
      else renderOnline(false);
    } finally {
      polling = false;
      scheduleRefresh(refreshQueued && !reconnects && !sending ? 0 : undefined);
      if (!sending) refreshQueued = false;
    }
  }

  async function send(op,fields) {
    if (sending || !view) return;
    sending = true;
    notice = '';
    if (op==='move') previewMove(fields.action);
    closeCardActionMenu();
    renderOnline(false);
    try {
      const payload = retry?.revision===view.revision && retry?.signature===JSON.stringify({op,fields}) ? retry.payload :
        {op,room:onlineDuelRoom,revision:view.revision,requestId:crypto.randomUUID(),...fields};
      retry = {revision:view.revision,signature:JSON.stringify({op,fields}),payload};
      const next = await client.duelMatch(payload);
      retry = null;
      notice = next.notice || '';
      pendingMotion?.remove();
      pendingMotion = null;
      pendingCard = null;
      sending = false;
      show(next);
    } catch (error) {
      notice = error.details?.message || 'Could not send that move. Checking the room…';
      if (error.status && error.status<500) retry = null;
    } finally {
      pendingMotion?.remove();
      pendingMotion = null;
      pendingCard = null;
      sending = false;
      renderOnline(false);
      if (notice || refreshQueued) {
        refreshQueued = false;
        requestRefresh();
      } else if (!polling) scheduleRefresh();
    }
  }

  function stop(event) { event.preventDefault(); event.stopImmediatePropagation(); }
  function moveTo(eventTarget,cardId) {
    const allowed = currentMoves().hand[cardId] || [];
    const fieldCard = eventTarget.closest('[data-card][data-side="you"]');
    const place = eventTarget.closest('[data-place][data-side="you"]')?.dataset.place;
    if (fieldCard) {
      const target = fieldCard.dataset.card;
      const action = allowed.find(action=>action.targets?.some(item=>item.id===target));
      if (action) return {action,target};
    }
    const placeType = place==='active' ? 'active' : (place==='bench'||eventTarget.closest('[data-bench-drop-side="you"]'))?'bench':
      eventTarget.closest('.battle-stadium') ? 'stadium' : null;
    if (placeType) {
      const action = allowed.find(action=>action.kind===placeType || (placeType==='stadium' && action.kind==='trainer' && !action.targets));
      if (action) return {action,element:fieldCard || eventTarget.closest('[data-place], .bench-zone, .battle-stadium')};
    }
    return null;
  }

  document.addEventListener('click',event=>{
    const node = event.target.closest('button,a');
    if (!node) return;
    if (node.id==='homeBtn') { event.stopImmediatePropagation(); return; }
    if (!view) return;
    const {id,dataset} = node;
    if (id==='forfeitMatchBtn') {
      stop(event);
      if (!sending && game.phase!=='finished' && window.confirm('Concede this online duel?')) void send('move',{action:{kind:'concede'}});
      return;
    }
    if (id==='endTurnBtn' || id==='finishSetupBtn') {
      stop(event);
      const action = currentMoves().main.find(action=>action.kind===(id==='endTurnBtn'?'pass':'setup_ready'));
      if (action) execute(action);
      return;
    }
    if (id==='cardChoiceConfirmBtn' || id==='cardChoiceCancelBtn' || id==='cardChoiceCloseBtn' ||
        id==='cancelBoardTargetBtn' || id==='finishBoardTargetBtn') {
      stop(event);
      if (id==='cancelBoardTargetBtn' && targetMove) { targetMove = null;renderOnline(); }
      else if (id==='cardChoiceConfirmBtn' && view.choice?.kind==='cards') submitChoice([...activeCardChoice.selected]);
      else if (id==='finishBoardTargetBtn' && view.choice?.optional) submitChoice('finish-selection');
      else if (view.choice?.canCancel) submitChoice(null);
      return;
    }
    if (dataset.choiceCard && sending) { stop(event); return; }
    if ((dataset.handCard || dataset.card || dataset.place) && layout.contains(node)) {
      stop(event);
      if (sending) return;
      const side = dataset.side || 'you', zone = dataset.zone || 'hand', card = dataset.card || dataset.handCard;
      if (view.choice?.kind==='pokemon-target' && view.choice.candidates.some(item=>item.id===card)) submitChoice(card);
      else if (targetMove?.action.targets.some(item=>item.id===card)) execute(targetMove.action,targetMove.id,card);
      else if (implicitTarget()?.targets.some(item=>item.id===card)) execute(implicitTarget(),selected.id,card);
      else if (dataset.place && selected?.zone==='hand') {
        const move = moveTo(node,selected.id);
        if (move) execute(move.action,selected.id,move.target);
      } else if (card && !view.choice) openSelection({id:card,side,zone},event.detail===0);
    }
  },true);

  document.addEventListener('dragstart',event=>{
    const card = event.target.closest('[data-hand-card]')?.dataset.handCard;
    if (!card || !view || !currentMoves().hand[card]?.length) return;
    event.stopImmediatePropagation();
    dragged = card;
    closeCardActionMenu();
    event.dataTransfer.setData('text/plain',card);
    event.dataTransfer.effectAllowed = 'move';
  },true);
  function clearDrag() {
    highlighted?.classList.remove('online-drop-target');
    highlighted = null;
  }
  layout.addEventListener('dragover',event=>{
    if (!dragged || !view) return;
    clearDrag();
    const move = moveTo(event.target,dragged);
    if (!move) return;
    stop(event);
    event.dataTransfer.dropEffect = 'move';
    highlighted = move.element || event.target.closest('[data-card]');
    highlighted?.classList.add('online-drop-target');
  },true);
  layout.addEventListener('drop',event=>{
    if (!dragged || !view) return;
    stop(event);
    const card = dragged, move = moveTo(event.target,card);
    dragged = null;
    clearDrag();
    if (move) execute(move.action,card,move.target);
  },true);
  layout.addEventListener('dragend',()=>{dragged=null;clearDrag();},true);
  document.addEventListener('keydown',event=>{
    if (event.key!=='Escape') return;
    if (targetMove) { stop(event);targetMove=null;renderOnline(); }
    else if (view?.choice?.canCancel) { stop(event);submitChoice(null); }
  },true);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) { clearTimeout(refreshTimer); socket.close(); }
    else requestRefresh();
  });
  window.addEventListener('online',requestRefresh);
  window.addEventListener('pageshow',event=>{ if (event.persisted) requestRefresh(); });
  window.addEventListener('pagehide',()=>{
    clearTimeout(refreshTimer);
    socket.close();
    clearTimeout(refreshTimer);
    if (layoutReady) clearPlaymatEffects();
  });
  void refresh();
})();
