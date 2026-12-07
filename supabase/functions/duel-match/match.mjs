import { createDuelEngine } from './engine.generated.mjs';
import { catalog } from './catalog.generated.mjs';

export const toSide = seat => seat==='host' ? 'you' : 'codex';
const toSeat = side => side==='you' ? 'host' : 'guest';
const emptyState = () => ({decks:{},game:null,pending:null,events:[],receipts:[]});
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export class DuelError extends Error {
  constructor(status,message) { super(message); this.status = status; }
}
const randomWord = () => crypto.getRandomValues(new Uint32Array(1))[0];
const entropy = () => randomWord()/4294967296;

function checkAnswer(choice,answer) {
  if (choice.kind==='confirm') return typeof answer==='boolean';
  if (answer===null) return choice.canCancel;
  if (choice.kind==='pokemon-target') {
    return answer==='finish-selection' && choice.optional || choice.candidates.some(card=>card.id===answer);
  }
  if (!Array.isArray(answer) || answer.length<choice.min || answer.length>choice.max ||
      new Set(answer).size!==answer.length || answer.some(id=>!choice.candidates.some(card=>card.id===id))) return false;
  if (!choice.onePerCategory) return true;
  return new Set(answer.map(id=>choice.candidates.find(card=>card.id===id).category)).size===answer.length;
}

async function runMove(state, seat, command, answers = [], previousDraws = []) {
  const draws = [...previousDraws];
  let cursor = 0, step = 0, emitChoice;
  const choiceReady = new Promise(resolve=>{emitChoice=resolve;});
  const nextRandom = () => {
    if (cursor===draws.length) draws.push(randomWord());
    if (cursor>=8192) throw new DuelError(422,'The move exceeded the supported number of random draws.');
    return draws[cursor++]/4294967296;
  };
  const engine = createDuelEngine({catalog,random:nextRandom,choose(details) {
    if (step>=80) throw new DuelError(422,'This move has too many decisions.');
    const respondingSide = details.side || toSide(seat);
    const candidates = (details.candidates || []).map(engine.publicCard);
    const kind = details.kind;
    if (!['cards','pokemon-target','confirm'].includes(kind)) throw new DuelError(422,'The engine cannot perform that choice online.');
    const choice = {kind,step,seat:toSeat(respondingSide),title:String(details.title || 'Choose an option'),
      message:details.message || '',accept:details.accept||'Yes',decline:details.cancel||'No',
      candidates,visible:(details.visibleCards || details.candidates || []).map(engine.publicCard),
      min:details.minCount??1,max:details.maxCount??1,optional:Boolean(details.optional),
      canCancel:!details.required && cursor===0,onePerCategory:Boolean(details.onePerCategory)};
    if (step<answers.length) {
      const answer = answers[step++];
      if (!checkAnswer(choice,answer)) throw new DuelError(422,'That selection is unavailable. Check the eligible options.');
      return answer;
    }
    // Reconstruct the same state from the recorded random draws and prior answers on the next request.
    emitChoice({pending:{seat,command,answers,draws,choice}});
    return new Promise(()=>{});
  }});
  engine.load(structuredClone(state.game));
  const result = engine.apply(toSide(seat),command).then(outcome=>({outcome}));
  return Promise.race([result,choiceReady]);
}

function clearMatchState(state) {
  state.pending = null;
  state.game = null;
  state.events = [];
  state.receipts = [];
  state.lastMove = null;
}

function addEvents(state, before, outcome) {
  const events = [];
  if (outcome.label) events.push(outcome.label);
  if (outcome.coins.length) events.push('Coin flips · '+outcome.coins.join(', '));
  if (before.phase==='play' && outcome.game.phase!=='setup') {
    for (const side of ['you','codex']) {
      const old = before.players[side], next = outcome.game.players[side];
      const prizes = old.prizes.length-next.prizes.length;
      const cards = [old.active,...old.bench].filter(Boolean);
      if (prizes>0) {
        events.push(next.name+' took '+prizes+' Prize card'+(prizes===1?'':'s')+'.');
        const knockedOut = cards.filter(card=>next.discard.some(item=>item.id===card.id)).map(card=>card.name);
        if (knockedOut.length) events.push(knockedOut.join(', ')+' Knocked Out.');
      }
    }
    if (outcome.game.phase==='play' && before.turnNumber!==outcome.game.turnNumber) {
      events.push('Turn '+outcome.game.turnNumber+' · '+outcome.game.players[outcome.game.turn].name);
    }
  }
  state.events.push(...events);
  if (state.events.length>120) state.events.splice(0,state.events.length-120);
}

function project(room,state) {
  const {seat,revision,first,closed} = room;
  const deck = state.decks[seat];
  const pending = state.pending;
  const response = {seat,revision,first,closed,ready:{host:Boolean(state.decks.host),guest:Boolean(state.decks.guest)},
    deck:deck?{name:deck.name,warnings:deck.warnings}:null,events:state.events,match:null,lastMove:state.lastMove || null};
  if (!state.game) return response;
  const engine = createDuelEngine({catalog,random:entropy,choose:()=>null});
  engine.load(state.game);
  response.match = engine.view(toSide(seat),Boolean(pending));
  if (pending) {
    response.waitingFor = pending.choice.seat;
    if (pending.choice.seat===seat) {
      const {seat:_,...choice} = pending.choice;
      response.choice = choice;
    }
  }
  return response;
}

function actionFrom(raw) {
  if (!raw || typeof raw!=='object' || typeof raw.kind!=='string' || raw.kind.length>32) {
    throw new DuelError(400,'Invalid match action.');
  }
  const command = {kind:raw.kind};
  for (const field of ['card','target','name']) {
    if (raw[field]!==undefined) {
      if (typeof raw[field]!=='string' || raw[field].length>120) throw new DuelError(400,'Invalid match target.');
      command[field] = raw[field];
    }
  }
  for (const field of ['index','count']) if (Number.isSafeInteger(raw[field])) command[field] = raw[field];
  return command;
}

export async function handleDuel(input, db) {
  if (!uuid.test(input?.room || '')) throw new DuelError(400,'Open a valid duel room.');
  if (!['read','deck','unlock','move','answer'].includes(input.op)) throw new DuelError(400,'Unknown duel request.');
  const mutating = input.op!=='read';
  if (mutating && (!uuid.test(input.requestId || '') || !Number.isSafeInteger(input.revision))) {
    throw new DuelError(400,'Reload the room before making a move.');
  }
  const room = await db.load(input.room);
  if (!room) throw new DuelError(404,'This room is unavailable or has expired.');
  const {seat} = room;
  const state = room.state || emptyState();
  if (mutating && state.receipts.some(item=>item.id===input.requestId && item.seat===seat)) return project(room,state);
  if (mutating && input.revision!==room.revision) throw new DuelError(409,'The room changed. Review the latest state and try again.');
  if (room.closed) {
    if (mutating) throw new DuelError(409,'This room is closed.');
    return project(room,state);
  }

  if (!mutating && state.game && input.knownRevision === room.revision) {
    return {unchanged:true,revision:room.revision};
  }

  let changed = false, requireUnflipped = false, notice;
  if (input.op==='deck') {
    if (!room.guest) throw new DuelError(409,'Wait for your opponent to join.');
    if (state.game || state.decks[seat]) throw new DuelError(409,'Your deck is already locked.');
    const engine = createDuelEngine({catalog,random:entropy,choose:()=>null});
    state.decks[seat] = await engine.validateDeck(input.name,input.text);
    changed = true;
  } else if (input.op==='unlock') {
    if (room.hostFace || state.game) throw new DuelError(409,'Decks are locked after the coin choice.');
    delete state.decks[seat];
    changed = requireUnflipped = true;
  } else if (input.op==='move' || input.op==='answer') {
    if (!state.game || state.game.phase==='finished') throw new DuelError(409,'There is no match in progress.');
    let result, command, actingSeat = seat;
    if (input.op==='answer') {
      const pending = state.pending;
      if (!pending || pending.choice.seat!==seat || pending.choice.step!==input.step) {
        throw new DuelError(409,'That choice has been answered or belongs to the other player.');
      }
      if (!checkAnswer(pending.choice,input.answer)) throw new DuelError(422,'Choose from the eligible options.');
      ({seat:actingSeat,command} = pending);
      result = await runMove(state,actingSeat,command,[...pending.answers,input.answer],pending.draws);
    } else {
      command = actionFrom(input.action);
      if (state.pending && command.kind!=='concede') throw new DuelError(409,'Finish the pending choice before making another move.');
      result = await runMove(state,seat,command);
    }
    if (result.pending) state.pending = result.pending;
    else {
      addEvents(state,state.game,result.outcome);
      if (result.outcome.label) {
        // The caption already enters the shared move history. Only attacks point at a public card.
        state.lastMove = {revision:room.revision+1,seat:actingSeat,kind:command.kind,label:result.outcome.label,
          ...(command.kind==='attack' && command.card ? {attacker:command.card} : {})};
      }
      notice = result.outcome.notice;
      state.game = result.outcome.game;
      state.pending = null;
    }
    changed = true;
  }

  if (!state.game && state.decks.host && state.decks.guest && room.first) {
    clearMatchState(state);
    const engine = createDuelEngine({catalog,random:entropy,choose:()=>null});
    state.game = engine.start(state.decks,{host:room.host,guest:room.guest},toSide(room.first),room.result,input.room);
    state.events.push((room.first==='host'?room.host:room.guest)+' will take the first turn.');
    changed = true;
  }
  if (!changed) return project(room,state);

  if (mutating) {
    state.receipts.push({seat,id:input.requestId});
    if (state.receipts.length>48) state.receipts.shift();
  }
  const revision = await db.save(input.room,room.revision,room.first,requireUnflipped,state);
  if (revision===null) {
    if (input.op==='read') {
      const latest = await db.load(input.room);
      if (!latest) throw new DuelError(404,'This room is unavailable or has expired.');
      return project(latest,latest.state || emptyState());
    }
    throw new DuelError(409,'The room changed. Review the latest state and try again.');
  }
  return {...project({...room,revision},state),...(notice?{notice}:{})};
}
