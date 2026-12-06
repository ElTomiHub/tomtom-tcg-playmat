const fs = require('node:fs');
const path = require('node:path');
const browserStub = fs.readFileSync(path.join(__dirname,'duel-engine','browser-stub.js'),'utf8');
const adapter = fs.readFileSync(path.join(__dirname,'duel-engine','bridge.js'),'utf8');


function buildDuelEngine(html) {
  let script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]?.replace(/\r\n/g,'\n');
  if (!script) throw new Error('Embedded playmat engine not found.');
  const swap = (old,replacement) => {
    if (!script.includes(old)) throw new Error('Online engine integration needs review: '+old.slice(0,100));
    script = script.replace(old,()=>replacement);
  };

  // Remove the browser's startup and supply the server-verified card catalog.
  const startup = script.lastIndexOf("    window.addEventListener('hashchange', showAddressedPage);");
  if (startup<0) throw new Error('Playmat startup changed.');
  script = script.slice(0,startup);
  swap('let registeredDecks = loadRegisteredDecks();','let registeredDecks = [];');
  swap('let registeredCards = loadRegisteredCards();','let registeredCards = catalog.cards.slice();');
  swap("function openingCardIsHidden(side) { return game?.phase === 'setup' && side === 'codex'; }",
       "function openingCardIsHidden() { return false; }");
  swap("p.bonusOpeningIds = [];\n        const bonus =","p.bonusOpeningIds = [];\n        if (engineTestHooks?.online) continue;\n        const bonus =");
  swap("if (!you.active || !basicPokemon(you.active) || !you.openingBasicIds.includes(you.active.id))",
       "if (!you.active || !openingPokemon(you.active) || !you.openingBasicIds.includes(you.active.id) || !player('codex').active)");

  // Forward both players' rule-driven decisions to the authenticated seat.
  swap("async function confirmInPlaymat({ title, message, accept, cancel, actions = [], choiceKind = 'confirm' })",
       "async function confirmInPlaymat({ title, message, accept, cancel, actions = [], choiceKind = 'confirm', side = controlSide })");
  swap("const scripted = engineTestChoice(choiceKind, { title, message: [message, ...actions].join('\\n') });\n      if (scripted.handled) return !!scripted.value;",
       "const scripted = engineTestChoice(choiceKind, { side, title, message: [message, ...actions].join('\\n'), accept, cancel });\n      if (scripted.handled) return !!(await scripted.value);");
  swap("scripted=engineTestChoice('confirm',{side:opponent,title:card.name,defaultValue:false});",
       "scripted=engineTestChoice('confirm',{side:opponent,title:card.name,message:p.name+' proposes that each player take a Prize card.',accept:'Both take a Prize',cancel:p.name+' draws 4 cards'});");
  swap("const accept=scripted.handled?!!scripted.value:opponent","const accept=scripted.handled?!!(await scripted.value):opponent");
  swap("title:'Exp. Share',message:","title:'Exp. Share',side:defenderSide,message:");
  swap("if (side !== 'codex' && !engineConfirm(",
       "if (!await confirmInPlaymat({side,title:ability.name,accept:'Use Ability',cancel:'Skip Ability',message:");
  swap("Fire Energy among them to ${card.name}?`)) continue;",
       "Fire Energy among them to ${card.name}?`})) continue;");
  swap("engineTestChoice('pokemon-target', { side, title, candidates: targets, optional });",
       "engineTestChoice('pokemon-target', { side, title, candidates: targets, optional, required: required || resolutionInformationRevealed });");
  swap("if (scripted.handled) return Promise.resolve(scripted.value).then(value => optional",
       "if (scripted.handled) return Promise.resolve(scripted.value).then(value => {\n        if (value===null && (runResolutionTransaction.depth || attackResolutionPending)) throw cancelledCardAction();\n        return optional");
  swap("value?.id)) || null);\n      if (side === 'codex' && localAiEnabled)",
       "value?.id)) || null;\n      });\n      if (side === 'codex' && localAiEnabled)");
  swap("const scripted = engineTestChoice('cards', { side, title, candidates: cards, visibleCards, minCount, maxCount });",
       "const seesHidden = visibleCards.some(card=>['you','codex'].some(owner=>player(owner).deck.includes(card) || player(owner).prizes.includes(card) || owner!==side && player(owner).hand.includes(card)));\n      if (seesHidden) markDeckInformationRevealed(side);\n      const wholeDeck = ['you','codex'].some(owner=>visibleCards.length===player(owner).deck.length && visibleCards.every(card=>player(owner).deck.includes(card)));\n      const inspected = wholeDeck ? visibleCards.slice().sort((left,right)=>left.name.localeCompare(right.name)||left.id.localeCompare(right.id)) : visibleCards;\n      const scripted = engineTestChoice('cards', { side, title, candidates: cards, visibleCards:inspected, minCount, maxCount, required: required || resolutionInformationRevealed, onePerCategory });");
  swap("if (scripted.handled) return Promise.resolve(scripted.value).then(value => normalizeScriptedCards(value, cards, minCount, maxCount));",
       "if (scripted.handled) return Promise.resolve(scripted.value).then(value => {\n        if (value===null && (runResolutionTransaction.depth || attackResolutionPending)) throw cancelledCardAction();\n        return normalizeScriptedCards(value, cards, minCount, maxCount);\n      });");

  // The local playmat automatically promotes Yami. Online both seats choose.
  swap("if(endingSide==='codex')promoteCodexAfterKnockout();","if(endingSide==='codex' && localAiEnabled)promoteCodexAfterKnockout();");
  swap("if(owner==='codex')promoteCodexAfterKnockout();else {game.pendingPromotion=owner;game.pendingAttackTurn=side;controlSide=owner;selected=null;logEvent('Choose a Pokémon from your Bench to promote to the Active Spot.');}",
       "if(game.pendingPromotion) game.pendingPromotionAfter=owner; else {game.pendingPromotion=owner;game.pendingAttackTurn=side;controlSide=owner;selected=null;logEvent('Choose a Pokémon from your Bench to promote to the Active Spot.');}");
  swap("if (defenderSide === 'codex') promoteCodexAfterKnockout();","if (defenderSide === 'codex' && localAiEnabled) promoteCodexAfterKnockout();");
  swap("if (game.pendingPromotion === 'codex' && !player('codex').active)","if (localAiEnabled && game.pendingPromotion === 'codex' && !player('codex').active)");
  swap("if (pendingAfter === 'codex') promoteCodexAfterKnockout();","if (pendingAfter === 'codex' && localAiEnabled) promoteCodexAfterKnockout();");
  swap("if (side === 'codex') {\n          promoteCodexAfterKnockout();\n          pending.shift();","if (side === 'codex' && localAiEnabled) {\n          promoteCodexAfterKnockout();\n          pending.shift();");
  swap("void resumeDoomCheckup(endingSide);return true;","window.onlineCheckup=resumeDoomCheckup(endingSide);return true;");

  return "export function createDuelEngine({catalog,random,choose:onlineChoose}) {\n"+browserStub+script+adapter+"\nreturn bindOnlineDuelEngine();\n}\n";
}

if (require.main===module) {
  const root = path.resolve(__dirname,'..');
  const output = process.argv[2];
  if (!output) throw new Error('Pass an output directory for the generated online engine.');
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'engine.generated.mjs'),buildDuelEngine(fs.readFileSync(path.join(root,'index.html'),'utf8')));
  const catalog = fs.readFileSync(path.join(root,'assets','starter-library.js'),'utf8');
  if (!catalog.includes('globalThis.PLAYMAT_STARTER_LIBRARY = ')) throw new Error('Starter library export changed.');
  fs.writeFileSync(path.join(output,'catalog.generated.mjs'),catalog.replace('globalThis.PLAYMAT_STARTER_LIBRARY = ','export const catalog = '));
}

module.exports = {buildDuelEngine};
