'use strict';

(() => {
  const el = id => document.getElementById(id);
  const client = createLibrarySyncClient({...playmatSyncConfig,storage:localStorage,fetcher:fetch.bind(window),sessionScope:'duelSession'});
  const enteredCode = new URLSearchParams(location.search).get('room');
  let invite = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(enteredCode || '') ? enteredCode : null;
  const errorMessages = new Set([
    'This room is unavailable or has expired.', 'This room is unavailable or full.', 'This room is unavailable.',
    'This coin choice is no longer available.', 'Only the coin winner can choose who starts.',
    'Use a display name of 1 to 32 characters.'
  ]);
  let room = null, busy = false;
  const rememberedRoom = () => sessionStorage.getItem('playmat.duel.'+client.getSession()?.userId);
  const status = el('duelStatus');

  function render() {
    const signedIn = Boolean(client.getSession());
    el('duelAuth').hidden = signedIn;
    el('duelSignOut').hidden = !signedIn;
    el('duelLobby').hidden = !signedIn || Boolean(room);
    el('duelRoom').hidden = !signedIn || !room;
    el('duelEnterButton').textContent = invite ? 'Join private room' : 'Create private room';
    if (!signedIn || !room) return;
    const players = el('duelPlayers');
    const names = [['Host',room.host],['Guest',room.guest || 'Waiting for a friend']];
    players.replaceChildren(...names.flatMap(([role,name]) => ['dt','dd'].map((tag,i) => {
      const node = document.createElement(tag);
      node.textContent = i ? name : role;
      return node;
    })));
    const choices = el('duelChoices');
    const actionButton = (label,operation,input) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => send(operation,room.code,input));
      choices.append(button);
    };
    choices.replaceChildren();
    el('duelClose').textContent = room.closed ? 'Back to lobby' : 'Close room';
    el('duelInvite').hidden = room.closed || room.seat !== 'host' || Boolean(room.guest);
    let message = '';
    if (room.closed) message = 'This room is closed.';
    else if (!room.guest) message = 'Share the invite link with your friend.';
    else if (room.first) message = room[room.first]+' will go first. This completes the room setup preview.';
    else if (room.result) {
      message = (room.result === 'heads' ? 'Heads' : 'Tails')+' · '+room[room.winner]+' won the flip.';
      if (room.seat === room.winner) {
        actionButton('I start', 'pick_first', room.seat);
        actionButton('My friend starts','pick_first', room.seat === 'host' ? 'guest' : 'host');
      } else message += ' Waiting for them to choose who starts.';
    } else if (room.seat === 'host' && !room.hostFace) {
      message = 'Choose your coin side.';
      actionButton('Heads','pick_face','heads');
      actionButton('Tails','pick_face','tails');
    } else if (room.seat === 'guest' && room.hostFace) {
      const face = room.hostFace === 'heads' ? 'tails' : 'heads';
      message = room.host+' picked '+room.hostFace+'. Confirm your side to flip.';
      actionButton('Take '+face+' and flip','pick_face',face);
    } else message = 'Waiting for '+room[room.seat === 'host' ? 'guest' : 'host']+' to choose a coin side.';
    const coin = el('duelCoinState');
    if (coin.textContent !== message) coin.textContent = message;
  }

  async function send(operation,code = null,input = null) {
    if (busy) return;
    busy = true;
    try {
      const next = await client.duelRoom(operation,code,input);
      const key = 'playmat.duel.'+client.getSession().userId;
      if (next.closed) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key,next.code);
      if (JSON.stringify(next) !== JSON.stringify(room)) {
        room = next;
        render();
      }
      if (status.textContent) status.textContent = '';
    } catch (error) {
      if (!client.getSession()) { room = null; render(); }
      const message = error.details?.message;
      if (operation === 'read' && errorMessages.has(message) && client.getSession()) {
        sessionStorage.removeItem('playmat.duel.'+client.getSession().userId);
        room = null;
        render();
      }
      status.textContent = errorMessages.has(message) ? message : 'Could not reach the room. Try again.';
    } finally { busy = false; }
  }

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
    void send(invite ? 'join' : 'create',invite,event.currentTarget.elements.displayName.value);
  });
  el('duelInvite').addEventListener('click',async () => {
    const url = new URL(location.pathname,location.origin);
    url.searchParams.set('room',room.code);
    try { await navigator.clipboard.writeText(url.href); status.textContent = 'Invite link copied.'; }
    catch { status.textContent = url.href; }
  });
  el('duelClose').addEventListener('click', () => {
    if (room.closed) {
      room = null;
      invite = null;
      history.replaceState(null,'',location.pathname);
      render();
    }
    else if (window.confirm('Close this room for both players?')) void send('close',room.code);
  });
  el('duelSignOut').addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    try { await client.signOut(); }
    catch { /* The local session was still cleared. */ }
    finally { busy = false; room = null; render(); }
  });
  render();
  if (client.getSession() && rememberedRoom() && (!invite || invite === rememberedRoom())) void send('read',rememberedRoom());
  setInterval(() => { if (room && !room.closed && !document.hidden) void send('read',room.code); },2200);
})();
