'use strict';

(() => {
  const el = id=>document.getElementById(id);
  const client = createLibrarySyncClient({...playmatSyncConfig,storage:localStorage,fetcher:fetch.bind(window),sessionScope:'duelSession'});
  const enteredCode = new URLSearchParams(location.search).get('room');
  let invite = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(enteredCode || '') ? enteredCode : null;
  let room = null, duel = null, busy = false, moving = false, reconnecting = false;
  const key = ()=> 'playmat.duel.'+client.getSession()?.userId;
  const rememberedRoom = ()=>sessionStorage.getItem(key());
  const status = el('duelStatus');
  const deckForm = el('duelDeckForm');
  const deckOptions = deckForm.elements.deck;
  const deckData = new Map();
  const mat = mountDuelPlaymat(el('duelMatch'),sendMatch,returnToLobby,()=>moving);
  const allowedErrors = new Set([
    'This room is unavailable or has expired.','This room is unavailable or full.','This room is unavailable.',
    'This coin choice is no longer available.','Only the coin winner can choose who starts.',
    'Use a display name of 1 to 32 characters.','Concede the active match before closing the room.',
    'Both players must lock in a deck before the coin flip.','Both players must lock in a deck before choosing who starts.'
  ]);

  function readList(name) {
    try {
      const values = JSON.parse(localStorage.getItem('codexPokemonPlaymat.'+name+'.v1') || '[]');
      return Array.isArray(values)?values:[];
    } catch { return []; }
  }

  function loadDeckOptions() {
    const deleted = new Set(readList('deletedDecks'));
    for (const deck of [...(globalThis.PLAYMAT_STARTER_LIBRARY?.decks || []),...readList('decks')]) {
      if (deck?.id && deck.name && typeof deck.decklist==='string' && !deleted.has(deck.id)) deckData.set(deck.id,deck);
    }
    deckOptions.replaceChildren(new Option('Select a deck',''));
    for (const deck of deckData.values()) deckOptions.add(new Option(deck.name,deck.id));
    deckOptions.add(new Option('Paste a deck list…','paste'));
  }
  loadDeckOptions();

  function render() {
    const signedIn = Boolean(client.getSession());
    const playing = signedIn && Boolean(duel?.match);
    el('duelAuth').hidden = signedIn;
    el('duelSignOut').hidden = !signedIn || playing;
    el('duelLobby').hidden = !signedIn || Boolean(room);
    el('duelRoom').hidden = !signedIn || !room || playing;
    el('duelEnterButton').textContent = invite ? 'Join private room' : 'Create private room';
    document.querySelector('.duel-page').classList.toggle('is-playing',playing);
    document.querySelector('.duel-intro').hidden = playing;
    mat.render(playing?duel:null);
    if (!signedIn || !room || playing) return;

    const players = el('duelPlayers');
    const names = [['Host',room.host,room.hostReady],['Guest',room.guest || 'Waiting for a friend',room.guestReady]];
    players.replaceChildren(...names.flatMap(([role,name,ready])=>{
      const term=document.createElement('dt'), desc=document.createElement('dd');
      term.textContent=role; desc.textContent=name+(ready?' · Deck ready':'');
      return [term,desc];
    }));
    const deckPanel = el('duelDeckPanel'), locked = Boolean(room[room.seat+'Ready']);
    deckPanel.hidden = room.closed || !room.guest;
    deckForm.hidden = locked;
    el('duelLockedDeck').hidden = !locked;
    el('duelLockedName').textContent = duel?.deck?.name ? duel.deck.name+' · Locked in' : 'Your deck is locked in.';
    const warnings = duel?.deck?.warnings || [];
    el('duelDeckWarnings').hidden = !warnings.length;
    el('duelDeckWarnings').textContent = warnings.length ? 'Some effects are unavailable online for '+warnings.join(', ')+'.' : '';
    el('duelUnlock').hidden = Boolean(room.hostFace);
    el('duelUnlock').disabled = moving;
    deckForm.querySelector('button').disabled = moving;
    const choices = el('duelChoices');
    choices.replaceChildren();
    const actionButton = (label,operation,input) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click',()=>send(operation,room.code,input));
      choices.append(button);
    };
    el('duelClose').textContent = room.closed?'Back to lobby':'Close room';
    el('duelInvite').hidden = room.closed || room.seat!=='host' || Boolean(room.guest);
    let message;
    if (room.closed) message='This room is closed.';
    else if (!room.guest) message='Share the invite link with your friend.';
    else if (!room.hostReady || !room.guestReady) message=locked?'Waiting for your opponent to choose a deck.':'Lock in your deck to continue.';
    else if (room.first) message=room[room.first]+' will go first. Dealing opening hands…';
    else if (room.result) {
      message=(room.result==='heads'?'Heads':'Tails')+' · '+room[room.winner]+' won the flip.';
      if (room.seat===room.winner) {
        actionButton('I start','pick_first',room.seat);
        actionButton('My friend starts','pick_first',room.seat==='host'?'guest':'host');
      } else message+=' Waiting for them to choose who starts.';
    } else if (room.seat==='host' && !room.hostFace) {
      message='Choose your coin side.';
      actionButton('Heads','pick_face','heads');
      actionButton('Tails','pick_face','tails');
    } else if (room.seat==='guest' && room.hostFace) {
      const face=room.hostFace==='heads'?'tails':'heads';
      message=room.host+' picked '+room.hostFace+'. Confirm your side to flip.';
      actionButton('Take '+face+' and flip','pick_face',face);
    } else message='Waiting for the host to choose a coin side.';
    el('duelCoinState').textContent=message;
  }

  function setMatch(view) {
    if (duel && view.revision<duel.revision) return;
    duel = view;
    if (!room) return;
    room.matchRevision = view.revision;
    room.hostReady = view.ready.host;
    room.guestReady = view.ready.guest;
  }

  async function syncMatch(next,force = false) {
    if (next.closed || !next.guest) return;
    if (force || !duel || duel.revision !== next.matchRevision || next.first && !duel.match && next.hostReady && next.guestReady) {
      setMatch(await client.duelMatch({op:'read',room:next.code}));
    }
  }

  function updateRoom(next) {
    const changedRoom = room?.code!==next.code;
    if (changedRoom) duel = null;
    room = next;
    if (duel && next.matchRevision<duel.revision) setMatch(duel);
    if (next.closed) sessionStorage.removeItem(key());
    else sessionStorage.setItem(key(),next.code);
  }

  async function send(operation,code = null,input = null) {
    if (busy || moving) return;
    busy = true;
    const previous = JSON.stringify(room);
    const revision = duel?.revision;
    try {
      const next = await client.duelRoom(operation,code,input);
      updateRoom(next);
      let changed = previous!==JSON.stringify(room);
      if (operation==='close') { duel = null; changed = true; }
      else await syncMatch(next);
      if (changed || revision!==duel?.revision) render();
      if (reconnecting || operation!=='read') status.textContent = '';
      reconnecting = false;
    } catch (error) {
      const message = error.details?.message;
      if (!client.getSession()) {
        room = duel = null;
        render();
      } else if (operation==='read' && allowedErrors.has(message)) {
        sessionStorage.removeItem(key());
        room = duel = null;
        render();
      }
      if (operation==='read') reconnecting = true;
      status.textContent = allowedErrors.has(message) ? message : operation==='read'
        ? 'Connection interrupted. Reconnecting to the room…' : 'Could not reach the room. Try again.';
    } finally { busy = false; }
  }

  async function sendMatch(op,fields = {}) {
    if (!room || moving) return;
    moving = true;
    const code = room.code;
    const requestId = crypto.randomUUID();
    const payload = {op,room:code,revision:duel?.revision ?? room.matchRevision,requestId,...fields};
    render();
    status.textContent = op==='deck'?'Verifying your deck…':'Sending…';
    try {
      const view = await client.duelMatch(payload);
      if (room?.code===code) setMatch(view);
      status.textContent=view.notice || '';
    } catch (error) {
      if (error.status===401) {
        try { await client.signOut(); } catch { /* The local session is cleared. */ }
        room = duel = null;
        status.textContent='Your session expired. Sign in again to return to the room.';
      } else {
        status.textContent=error.details?.message || 'Could not update the match. Reconnecting…';
        if (room?.code===code) {
          try { await syncMatch(room,true); } catch { reconnecting = true; }
        }
      }
    } finally {
      moving = false;
      render();
    }
  }

  function returnToLobby() {
    sessionStorage.removeItem(key());
    invite = room = duel = null;
    history.replaceState(null,'',location.pathname);
    render();
  }

  deckOptions.addEventListener('change',()=>{
    el('duelCustomDeck').hidden=deckOptions.value!=='paste';
  });
  deckForm.addEventListener('submit',event=>{
    event.preventDefault();
    const deck = deckData.get(deckOptions.value);
    const name = deck?.name || deckForm.elements.deckName.value.trim();
    const text = deck?.decklist || deckForm.elements.deckList.value.trim();
    if (!name || !text) { status.textContent='Choose a saved deck or paste a named 60-card deck list.'; return; }
    void sendMatch('deck',{name,text});
  });
  el('duelUnlock').addEventListener('click',()=>void sendMatch('unlock'));

  const signIn = el('duelLogin');
  const register = el('duelRegister');
  const authToggle = el('duelAuthToggle');
  const showPassword = el('duelShowPassword');
  const newPassword = register.elements.password;
  const authErrors = {
    credentials: 'Could not sign in. Check your username and password.',
    invalid_username: 'Use 3–24 letters, numbers, or underscores for your username.',
    username_taken: 'That username is taken. Choose another one.',
    invalid_email: 'Enter a valid recovery email.',
    invalid_password: 'Use at least 8 characters. If you used a long password, try a shorter one.',
    account_details: 'Could not create the account. Check your details or try signing in.',
    account_created: 'Your account was created. Sign in with your username and password.',
    try_later: 'Too many attempts. Wait a moment and try again.'
  };

  function setPasswordVisible(visible) {
    newPassword.type = visible ? 'text' : 'password';
    showPassword.textContent = visible ? 'Hide password' : 'Show password';
  }

  function showAuthForm(registering) {
    const previous = registering ? signIn : register;
    const next = registering ? register : signIn;
    if (previous.elements.username.value) next.elements.username.value = previous.elements.username.value;
    previous.elements.password.value = '';
    setPasswordVisible(false);
    signIn.hidden = registering;
    register.hidden = !registering;
    el('duelAuthHeading').textContent = registering ? 'Create an account' : 'Sign in';
    authToggle.textContent = registering ? 'Back to sign in' : 'Create an account';
  }

  showAuthForm(new URLSearchParams(location.search).get('account') === 'create');
  authToggle.addEventListener('click', () => {
    showAuthForm(register.hidden);
    status.textContent = '';
    (register.hidden ? signIn : register).elements.username.focus();
  });
  showPassword.addEventListener('click', () => setPasswordVisible(newPassword.type === 'password'));

  async function submitAuth(event) {
    event.preventDefault();
    if (authToggle.disabled) return;
    const form = event.currentTarget;
    const creating = form === register;
    const {username, email, password} = form.elements;
    const name = username.value.trim();
    const submit = event.submitter || form.querySelector('button.primary');
    submit.disabled = authToggle.disabled = true;
    showPassword.disabled = creating;
    status.textContent = creating ? 'Creating your account…' : 'Signing in…';
    try {
      if (creating) await client.registerForDuel(name,email.value.trim(),password.value);
      else await client.signInForDuel(name,password.value);
      if (creating) register.reset();
      showAuthForm(false);
      el('duelEnter').elements.displayName.value = name;
      status.textContent = creating ? 'Account created. You’re signed in.' : '';
      render();
      if (rememberedRoom() && (!invite || invite === rememberedRoom())) await send('read',rememberedRoom());
      if (!room) el('duelEnter').elements.displayName.focus();
    } catch (error) {
      const code = error.details?.code;
      if (code === 'account_created') {
        showAuthForm(false);
        register.reset();
        signIn.elements.password.focus();
      }
      status.textContent = authErrors[code] || 'Could not reach the account service. Try again.';
    } finally {
      password.value = '';
      setPasswordVisible(false);
      submit.disabled = authToggle.disabled = showPassword.disabled = false;
    }
  }

  signIn.addEventListener('submit',submitAuth);
  register.addEventListener('submit',submitAuth);

  el('duelEnter').addEventListener('submit',event=>{
    event.preventDefault();
    void send(invite?'join':'create',invite,event.currentTarget.elements.displayName.value);
  });
  el('duelInvite').addEventListener('click',async ()=>{
    const url = new URL(location.pathname,location.origin);
    url.searchParams.set('room',room.code);
    try { await navigator.clipboard.writeText(url.href); status.textContent='Invite link copied.'; }
    catch { status.textContent=url.href; }
  });
  el('duelClose').addEventListener('click',()=>{
    if (room.closed) returnToLobby();
    else if (window.confirm('Close this room for both players?')) void send('close',room.code);
  });
  el('duelSignOut').addEventListener('click',async ()=>{
    if (busy || moving) return;
    busy=true;
    try { await client.signOut(); }
    catch { /* The local session was still cleared. */ }
    finally { busy=false; room=duel=null; render(); }
  });
  render();
  if (client.getSession() && rememberedRoom() && (!invite || invite===rememberedRoom())) void send('read',rememberedRoom());
  setInterval(()=>{
    if (room && !room.closed && !document.hidden) void send('read',room.code);
  },2500);
})();
