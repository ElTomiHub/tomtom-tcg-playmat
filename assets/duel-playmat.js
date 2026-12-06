'use strict';

function mountDuelPlaymat(root, send, leave, isBusy) {
  let snapshot, inspected, targeted, choiceKey, picked = new Set();
  const make = (tag,text='',className='') => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function button(label,click,{primary=false,disabled=false}={}) {
    const node = make('button',label,primary?'primary':'');
    node.type = 'button';
    node.disabled = disabled || isBusy();
    node.addEventListener('click',click);
    return node;
  }
  function imageOf(card) {
    if (!card.image) return null;
    let url;
    try { url = new URL(card.image,location.href); } catch { return null; }
    if (url.protocol!=='https:') return null;
    const img = make('img');
    img.src = url.href;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.alt = '';
    return img;
  }
  function cardButton(card, click) {
    if (card.hidden) return make('span','Face down','duel-card duel-facedown');
    const node = button('',click);
    node.classList.add('duel-card');
    node.setAttribute('aria-label',card.name);
    node.setAttribute('aria-pressed',String(card.id===inspected));
    const image = imageOf(card);
    if (image) node.append(image);
    if (card.damage) node.append(make('span',String(card.damage),'duel-card-damage'));
    node.append(make('span',card.name));
    if (card.hp && card.damage) node.append(make('small',Math.max(0,card.hp-card.damage)+' / '+card.hp+' HP'));
    if (card.conditions?.length) node.append(make('small',card.conditions.join(', ')));
    if (card.energy?.length || card.tools?.length) {
      node.append(make('small',[
        card.energy?.length?card.energy.length+' Energy':'',
        card.tools?.length?card.tools.length+' Tool'+(card.tools.length===1?'':'s'):''
      ].filter(Boolean).join(' · ')));
    }
    return node;
  }
  function allCards(game) {
    return [...game.you.hand,game.you.active,...game.you.bench,...game.you.discard,...game.you.lost,
      game.opponent.active,...game.opponent.bench,...game.opponent.discard,...game.opponent.lost,game.stadium].filter(Boolean);
  }
  function select(card) {
    inspected = card.id;
    targeted = null;
    render(snapshot);
    if (matchMedia('(max-width: 760px)').matches) {
      root.querySelector('.duel-selected-actions button')?.scrollIntoView({block:'nearest'});
    }
  }
  function execute(action,card,target) {
    const {kind,index,name} = action;
    if (action.targets && !target) {
      targeted = {action,card};
      render(snapshot);
      return;
    }
    targeted = null;
    void send('move',{action:{kind,card,target,index,name}});
  }
  function fieldCard(card,own) {
    const target = targeted?.action.targets.find(item=>item.id===card.id);
    const choice = snapshot.choice;
    const legalChoice = choice?.kind==='pokemon-target' && choice.candidates.some(item=>item.id===card.id);
    const node = cardButton(card,()=>{
      if (legalChoice) void send('answer',{step:choice.step,answer:card.id});
      else if (target) execute(targeted.action,targeted.card,card.id);
      else select(card);
    });
    if (target || legalChoice) node.classList.add('duel-target');
    if (own && !card.hidden) {
      node.addEventListener('dragover',event=>event.preventDefault());
      node.addEventListener('drop',event=>{
        event.preventDefault();
        const id = event.dataTransfer.getData('text/plain');
        const action = snapshot.match.actions.hand[id]?.find(row=>row.targets?.some(item=>item.id===card.id));
        if (action) execute(action,id,card.id);
      });
    }
    return node;
  }
  function zone(title,content) {
    const node = make('div','','duel-zone');
    node.append(make('span',title,'duel-zone-title'),content);
    return node;
  }
  function sideView(side,own) {
    const container = make('section','','duel-side'+(own?' you':''));
    const line = make('div','','duel-player-line');
    line.append(make('h3',own?side.name+' · You':side.name),
      make('span',[side.handCount+' in hand',side.deckCount+' in deck',side.prizeCount+' Prizes'].join(' · '),'duel-piles'));
    if (side.mulligans) line.append(make('span',side.mulligans+' mulligan'+(side.mulligans===1?'':'s'),'duel-piles'));
    container.append(line);
    const showActive = zone('Active',side.active?fieldCard(side.active,own):make('span','Empty','duel-empty-slot'));
    const bench = make('div','','duel-bench');
    if (!side.bench.length) bench.append(make('span','Bench empty','duel-zone-title'));
    else for (const card of side.bench) bench.append(fieldCard(card,own));
    if (own) container.append(showActive,bench);
    else container.append(bench,showActive);

    for (const [cards,label] of [[side.discard,'Discard pile'],[side.lost,'Lost Zone']]) {
      if (!cards.length) continue;
      const details = make('details');
      details.dataset.pile = (own?'you':'other')+label;
      details.append(make('summary',label+' · '+cards.length));
      const strip = make('div','','duel-hand');
      for (const card of cards) strip.append(cardButton(card,()=>select(card)));
      details.append(strip);
      container.append(details);
    }
    return container;
  }
  function cardDetails(game) {
    const panel = make('section');
    const card = allCards(game).find(item=>item.id===inspected);
    if (!card) {
      panel.append(make('h3','Card details'),make('p','Select a card to see its details and available moves.'));
      return panel;
    }
    panel.append(make('h3',card.name));
    const info = [card.setCode,card.cardNumber,card.stage||card.trainerType||card.category].filter(Boolean).join(' · ');
    if (info) panel.append(make('p',info));
    if (card.hp) panel.append(make('p',Math.max(0,card.hp-card.damage)+' / '+card.hp+' HP'));
    if (card.energy?.length) panel.append(make('p','Energy · '+card.energy.map(item=>item.name).join(', ')));
    if (card.tools?.length) panel.append(make('p','Tools · '+card.tools.map(item=>item.name).join(', ')));
    if (card.text) panel.append(make('p',card.text));
    for (const rule of card.rules || []) if (typeof rule==='string') panel.append(make('p',rule));
    for (const ability of card.abilities || []) {
      panel.append(make('p',ability.name+(ability.text?' · '+ability.text:'')));
    }
    for (const attack of card.attacks || []) {
      panel.append(make('p',[attack.name,attack.cost?.join(' + '),attack.damage,attack.effect].filter(Boolean).join(' · ')));
    }
    return panel;
  }
  function choicePanel(choice) {
    const panel = make('section','','duel-choice-panel');
    panel.append(make('h3',choice.title));
    if (choice.message) panel.append(make('p',choice.message));
    const answer = value=>void send('answer',{step:choice.step,answer:value});
    if (choice.kind==='confirm') {
      panel.append(button(choice.accept,()=>answer(true),{primary:true}),button(choice.decline,()=>answer(false)));
      return panel;
    }
    const strip = make('div','','duel-choice-cards');
    const eligible = new Map(choice.candidates.map(card=>[card.id,card]));
    for (const card of choice.visible) {
      const node = cardButton(card,()=>{
        if (choice.kind==='pokemon-target') { answer(card.id); return; }
        if (picked.delete(card.id)) { render(snapshot); return; }
        if (picked.size>=choice.max) return;
        if (choice.onePerCategory && [...picked].some(id=>eligible.get(id)?.category===card.category)) return;
        picked.add(card.id);
        render(snapshot);
      });
      node.disabled = node.disabled || !eligible.has(card.id);
      node.setAttribute('aria-pressed',String(picked.has(card.id)));
      strip.append(node);
    }
    if (choice.kind==='cards') {
      panel.append(make('p',choice.min===choice.max?'Choose '+choice.min:'Choose '+choice.min+' to '+choice.max));
    } else panel.append(make('p','Select a highlighted Pokémon on the playmat or below.'));
    panel.append(strip);
    if (choice.kind==='cards') panel.append(button('Confirm selection',()=>answer([...picked]),{primary:true,disabled:picked.size<choice.min||picked.size>choice.max}));
    if (choice.optional) panel.append(button('Finish selection',()=>answer('finish-selection'),{primary:true}));
    if (choice.canCancel) panel.append(button('Cancel move',()=>answer(null)));
    return panel;
  }
  function mainActions(game) {
    const actions = make('div','','duel-match-actions duel-match-tools');
    for (const action of game.actions.main) {
      if (action.kind==='mulligan_bonus') {
        const label = make('label','Bonus cards ');
        const count = make('select');
        count.setAttribute('aria-label','Bonus cards to draw');
        for (let i=0;i<=action.max;i++) {
          const option = make('option',String(i));
          option.value=String(i);
          count.append(option);
        }
        count.value=String(action.max);
        label.append(count);
        actions.append(label,button('Draw selected',()=>void send('move',{action:{kind:action.kind,count:Number(count.value)}}),{primary:true}));
      } else actions.append(button(action.label,()=>execute(action),{primary:true}));
    }
    return actions;
  }
  function message(state) {
    const g = state.match;
    if (g.phase==='finished') return g.winner==='draw'?'Draw':g.winner==='you'?'You won':'Your opponent won';
    if (state.choice) return 'A choice is waiting for you.';
    if (state.waitingFor) return 'Waiting for your opponent to finish a choice.';
    if (g.phase==='setup') return g.you.ready?'Waiting for your opponent to confirm their opening Pokémon.':'Choose your Active Pokémon and any Benched Pokémon.';
    if (g.yourPromotion) return 'Choose a Benched Pokémon to promote.';
    if (g.opponentPromotion) return 'Waiting for your opponent to promote a Pokémon.';
    return 'Turn '+g.turnNumber+' · '+(g.yours?'Your turn':g.opponent.name+'’s turn');
  }
  function render(next) {
    snapshot = next;
    const game = next?.match;
    root.hidden = !game;
    if (!game) {
      root.replaceChildren();
      inspected = targeted = choiceKey = null;
      return;
    }
    const previousChoice = choiceKey;
    choiceKey = next.choice ? next.revision+'-'+next.choice.step : null;
    if (choiceKey!==previousChoice) picked = new Set();
    if (targeted && !game.actions.hand[targeted.card]?.some(action=>action.kind===targeted.action.kind)) targeted = null;
    const open = new Set([...root.querySelectorAll('details[open][data-pile]')].map(node=>node.dataset.pile));
    const handScroll = root.querySelector('.duel-private-hand')?.scrollLeft || 0;
    const heading = make('header','','duel-match-header');
    heading.append(make('h2','Live duel'));
    if (game.phase==='finished') heading.append(button('Back to room lobby',leave,{primary:true}));
    else heading.append(button('Concede',()=>{
      if (window.confirm('Concede this match?')) void send('move',{action:{kind:'concede'}});
    }));
    const status = make('p',message(next),'duel-match-status');
    status.setAttribute('role','status');
    const nodes = [heading,status];
    if (game.phase==='finished' && game.reason) nodes.push(make('p',game.reason));
    if (next.choice) nodes.push(choicePanel(next.choice));
    if (targeted) {
      const targets = make('div','','duel-match-actions');
      targets.append(make('span','Choose a target for '+targeted.action.label+' →'));
      for (const target of targeted.action.targets) targets.append(button(target.label,()=>execute(targeted.action,targeted.card,target.id)));
      targets.append(button('Cancel',()=>{targeted=null;render(snapshot);}));
      nodes.push(targets);
    }
    const layout = make('div','','duel-board'), field = make('div','','duel-field');
    const middle = make('div','','duel-stadium');
    if (game.stadium) middle.append(make('span','Stadium'),cardButton(game.stadium,()=>select(game.stadium)));
    else middle.append(make('span','No Stadium in play'));
    field.append(sideView(game.opponent,false),middle,sideView(game.you,true));
    field.append(make('strong','Your hand'));
    const hand = make('div','','duel-hand duel-private-hand');
    for (const card of game.you.hand) {
      const actions = game.actions.hand[card.id];
      const node = cardButton(card,()=>select(card));
      if (actions?.some(action=>action.targets)) {
        node.draggable=true;
        node.addEventListener('dragstart',event=>event.dataTransfer.setData('text/plain',card.id));
      }
      hand.append(node);
    }
    if (!game.you.hand.length) hand.append(make('span','No cards in hand'));
    field.append(hand);
    const selected = allCards(game).find(card=>card.id===inspected);
    const available = selected && (game.actions.hand[selected.id] || game.actions.board[selected.id] ||
      (game.stadium?.id===selected.id ? game.actions.stadium : []));
    if (available?.length) {
      const controls = make('div','','duel-match-actions duel-selected-actions');
      controls.append(make('strong',selected.name));
      for (const action of available) controls.append(button(action.label,()=>execute(action,selected.id),{primary:true}));
      field.append(controls);
    }
    field.append(mainActions(game));
    const sidebar = make('aside','','duel-sidebar');
    const activity = make('section');
    activity.append(make('h3','Match activity'));
    const list = make('ol','','duel-activity');
    for (const record of [...next.events].reverse()) list.append(make('li',record));
    activity.append(list);
    sidebar.append(cardDetails(game),activity);
    layout.append(field,sidebar);
    nodes.push(layout);
    root.replaceChildren(...nodes);
    for (const details of root.querySelectorAll('details[data-pile]')) details.open=open.has(details.dataset.pile);
    hand.scrollLeft=handScroll;
    if (choiceKey && choiceKey!==previousChoice) root.querySelector('.duel-choice-panel button:not(:disabled)')?.focus({preventScroll:true});
  }
  return {render};
}
