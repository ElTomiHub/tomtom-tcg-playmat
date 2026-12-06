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

  const status = $('playmatTurnStatus');
  const actions = document.createElement('div');
  actions.className = 'online-card-actions';
  const localActions = dock.querySelector('.dock-card-buttons');
  localActions.after(actions);
  const extra = document.createElement('div');
  extra.className = 'online-match-tools';
  $('endTurnBtn').closest('.action-buttons').append(extra);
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
  canDragHandCard = card=>!sending && !view?.choice && !view?.waitingFor && !!view?.match.actions.hand[card?.id]?.length;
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
    render();
    if (keyboard) actions.querySelector('button')?.focus({preventScroll:true});
    if (dock.hidden && mobileMatchLayout()) setMobileMatchPanel('inspector');
  }

  function execute(action,id,target) {
    if (sending) return;
    if (action.targets && !target) {
      targetMove = {action,id};
      closeCardActionMenu();
      render();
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
    return [turn,''];
  }

  function renderActions() {
    const pass = currentMoves().main.find(action=>action.kind==='pass');
    const ready = currentMoves().main.find(action=>action.kind==='setup_ready');
    const bonus = currentMoves().main.find(action=>action.kind==='mulligan_bonus');
    $('endTurnBtn').closest('.end-turn-group').hidden = game.phase!=='play';
    $('endTurnBtn').disabled = !pass || sending;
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
      const node=button(action.label,()=>execute(action,card.id));
      if (action.kind==='attack') {
        const attack = card.meta.attacks.find(move=>move.name===action.label);
        if (attack) node.title = [attack.cost?.join(' + '),attack.damage && attack.damage+' damage',attack.effect].filter(Boolean).join(' · ');
      }
      return node;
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
    if (nextChoice) { activeCardChoice = null; choiceShown = false; choiceToken = token; }
    const visibleTargets = new Set(['you','codex'].flatMap(side=>boardCardElements(side).map(node=>node.dataset.card)));
    const boardChoice = choice?.kind==='pokemon-target';
    const cardChoice = choice?.kind==='cards';
    const boardPrompt = targetMove || (choice && !cardChoice);
    const targets = targetMove?.action.targets || (boardChoice ? choice.candidates : []);
    const ids = new Set(targets.map(item=>item.id));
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
    renderCardChoice();
    if (sending) $('cardChoiceConfirmBtn').disabled = true;
    if (!choiceShown) {
      choiceShown = true;
      ($('cardChoiceGrid').querySelector('button:not(:disabled)') || $('cardChoiceConfirmBtn')).focus({preventScroll:true});
    }
  }

  function renderOnline() {
    if (!view?.match || !game) return;
    const focus = document.activeElement?.dataset.handCard;
    const handScroll = $('handCards').scrollLeft;
    const [title,detail] = setupStatus();
    const markup = joinText(title,connection || notice || detail);
    if (status.innerHTML!==markup) status.innerHTML = markup;
    status.dataset.turn = game.phase==='play' ? game.turn : game.phase;
    $('matchSaveStatus').textContent = sending?'Sending move…':'Online duel';
    renderMatchBoard('you');
    renderHand('you');
    $('groupHandBtn').hidden = true;
    $('handCards').scrollLeft = handScroll;
    if (focus) [...$('handCards').querySelectorAll('[data-hand-card]')].find(node=>node.dataset.handCard===focus)?.focus({preventScroll:true});
    const card = findSelected();
    renderInspector(card);
    renderActions();
    renderChoices();
    renderDock(card);
    renderLog();
  }
  window.renderOnlineDuel = renderOnline;

  function show(snapshot) {
    if (!snapshot.match || snapshot.closed) { location.replace(roomLink.href); return; }
    if (view && view.revision>=snapshot.revision) return;
    const previous = view?.match;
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
    if (previous && snapshot.match.turnNumber!==previous.turnNumber) {
      targetMove = null;
      closeCardActionMenu();
    }
    if (selected && !findSelected()) selected = null;
    renderOnline();
  }

  async function refresh() {
    if (polling || sending || document.hidden) return;
    if (!client.getSession()) { location.replace(roomLink.href); return; }
    polling = true;
    try {
      const previous = connection;
      connection = '';
      show(await client.duelMatch({op:'read',room:onlineDuelRoom}));
      if (previous && !retry) renderOnline();
    } catch (error) {
      if (error.status===401 || error.status===404 || !client.getSession()) {
        if (error.status===401) await client.signOut().catch(()=>{});
        location.replace(roomLink.href);
        return;
      }
      connection = 'Reconnecting to the room…';
      if (!layoutReady) loading.querySelector('p').textContent = connection;
      else renderOnline();
    } finally { polling = false; }
  }

  async function send(op,fields) {
    if (sending || !view) return;
    sending = true;
    notice = '';
    closeCardActionMenu();
    renderOnline();
    try {
      const payload = retry?.revision===view.revision && retry?.signature===JSON.stringify({op,fields}) ? retry.payload :
        {op,room:onlineDuelRoom,revision:view.revision,requestId:crypto.randomUUID(),...fields};
      retry = {revision:view.revision,signature:JSON.stringify({op,fields}),payload};
      const next = await client.duelMatch(payload);
      retry = null;
      notice = next.notice || '';
      show(next);
    } catch (error) {
      notice = error.details?.message || 'Could not send that move. Checking the room…';
      if (error.status && error.status<500) retry = null;
    } finally {
      sending = false;
      renderOnline();
      if (notice) void refresh();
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
    if ((dataset.handCard || dataset.card || dataset.place) && layout.contains(node)) {
      stop(event);
      if (sending) return;
      const side = dataset.side || 'you', zone = dataset.zone || 'hand', card = dataset.card || dataset.handCard;
      if (view.choice?.kind==='pokemon-target' && view.choice.candidates.some(item=>item.id===card)) submitChoice(card);
      else if (targetMove?.action.targets.some(item=>item.id===card)) execute(targetMove.action,targetMove.id,card);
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
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) void refresh(); });
  window.addEventListener('pagehide',()=>{ if (layoutReady) clearPlaymatEffects(); });
  setInterval(refresh,2000);
  void refresh();
})();
