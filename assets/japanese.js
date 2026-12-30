// Japanese key words, with furigana, in place of the English ones. Display only: the engine, saved data and Yami stay in English.
// The words come from the Pokémon TCG course of Kotoba Quest (data/cards.json); the first column is its card number.
// To go back to English for one word, delete its line. {漢字|かな} writes furigana.
// scope "all": every page. scope "card": card texts and the match only, because the word means something else in the menus.
// scope "later": not used yet. Toma wants the key words of the game only, not whole sentences (30 December 2026).
// Change "later" to "card" to switch such a word on.
(() => {
  'use strict';
  const root = document.documentElement;
  if (document.getElementById('mainMenu') && root.dataset.hubUi !== '2') return;
  const LIST = [
    // [Kotoba Quest, Japanese, meaning, English pattern, scope]
    [67, '{山札|やまふだ}の{上|うえ}', 'top of the deck', '[Tt]op of (?:your|the) deck', 'later'],
    [59, '{自分|じぶん}の{山札|やまふだ}を{切|き}る', 'shuffle your deck', '[Ss]huffle your deck', 'later'],
    [68, '{手札|てふだ}に{加|くわ}える', 'put into your hand', '[Pp]ut (?:it|them|that card|those cards) into your hand', 'later'],
    [64, 'ベンチに{出|だ}す', 'put onto your Bench', '[Pp]ut (?:it|them) onto your Bench', 'later'],
    [62, '{場|ば}に{出|だ}す', 'put into play', '[Pp]ut (?:it |them )?into play', 'later'],
    [54, 'のせる', 'put on', '[Pp]ut(?= (?:\\d+|up to \\d+) damage counters?)', 'later'],
    [61, '{与|あた}える', 'deal', '(?:does|do)(?= \\d+ (?:more |less )?damage)', 'later'],
    [60, '{受|う}ける', 'receive', 'takes?(?= \\d+ (?:less|more)? ?damage)', 'later'],
    [37, '{自分|じぶん}の{番|ばん}', 'your turn', '[Yy]our turn', 'later'],
    [43, '{相手|あいて}の', 'opponent’s', "(?:[Yy]our )?[Oo]pponent[’']s", 'later'],
    [43, '{相手|あいて}', 'opponent', '(?:[Yy]our )?[Oo]pponent', 'later'],
    [42, '{自分|じぶん}の', 'your', '[Yy]our', 'later'],
    [42, '{自分|じぶん}', 'you', '[Yy]ou', 'later'],
    [30, 'バトルポケモン', 'Active Pokémon', 'Active Pok[eé]mon', 'all'],
    [5, 'バトル{場|ば}', 'Active Spot', 'Active Spot', 'all'],
    [31, 'ベンチポケモン', 'Benched Pokémon', 'Benched Pok[eé]mon', 'all'],
    [33, 'ポケモンチェック', 'Pokémon Checkup', 'Pok[eé]mon Checkup', 'all'],
    [17, 'ポケモンのどうぐ', 'Pokémon Tool', 'Pok[eé]mon Tools?(?: cards?)?', 'all'],
    [9, 'たねポケモン', 'Basic Pokémon', 'Basic Pok[eé]mon', 'all'],
    [10, '{進化|しんか}ポケモン', 'Evolution Pokémon', 'Evolution Pok[eé]mon', 'all'],
    [19, '{基本|きほん}エネルギー', 'Basic Energy', 'Basic Energy(?: cards?)?', 'all'],
    [19, '{基本|きほん}', 'Basic (Energy)', 'Basic(?= ?(?:\\w+ )?Energy| ?\uE000)', 'all'],
    [20, '{特殊|とくしゅ}エネルギー', 'Special Energy', 'Special Energy(?: cards?)?', 'all'],
    [18, 'エネルギー', 'Energy', 'Energy(?: cards?)?', 'all'],
    [11, '1{進化|しんか}', 'Stage 1', 'Stage ?1', 'all'],
    [12, '2{進化|しんか}', 'Stage 2', 'Stage ?2', 'all'],
    [8, 'ポケモン', 'Pokémon', 'Pok[eé]mon(?! (?:Card|GO|TCG|Center|151))', 'all'],
    [13, 'トレーナーズ', 'Trainer card', 'Trainers?(?: cards?)?(?![’\'])', 'all'],
    [14, 'グッズ', 'Item', 'Items?(?: cards?)?', 'all'],
    [15, 'サポート', 'Supporter', 'Supporters?(?: cards?)?', 'all'],
    [16, 'スタジアム', 'Stadium', 'Stadiums?(?: cards?)?', 'all'],
    [17, 'どうぐ', 'Tool', 'Tools?(?: cards?)?', 'card'],
    [6, 'サイド', 'Prize cards', 'Prizes?(?: cards?)?|prizes', 'all'],
    [4, 'トラッシュ', 'discard pile', '[Dd]iscard pile', 'all'],
    [4, 'トラッシュ', 'discard pile', '^\\s*Discard\\s*$', 'card'],
    [56, 'トラッシュする', 'discard', '[Dd]iscard', 'later'],
    [5, 'バトル{場|ば}', 'Active Spot', 'Active', 'card'],
    [3, 'ベンチ', 'Bench', 'Bench', 'all'],
    [1, '{山札|やまふだ}', 'deck', '[Dd]eck', 'card'],
    [2, '{手札|てふだ}', 'hand', '[Hh]ands?', 'card'],
    [7, '{場|ば}', 'in-play area', '(?<=in )play', 'card'],
    [22, '{特性|とくせい}', 'Ability', 'Ability|Abilities', 'all'],
    [21, 'ワザ', 'attack', '(?<!\\b(?:cannot|can|can’t|to|may|must|not) )[Aa]ttacks?(?! and end| for free)', 'all'],
    [29, 'ダメカン', 'damage counter', '[Dd]amage counters?', 'all'],
    [28, 'ダメージ', 'damage', '[Dd]amage', 'all'],
    [32, 'きぜつ', 'Knocked Out', 'Knocked Out|Knock ?Outs?|[Kk]nockouts?', 'all'],
    [25, '{弱点|じゃくてん}', 'Weakness', 'Weakness|Weak', 'all'],
    [26, '{抵抗力|ていこうりょく}', 'Resistance', 'Resistance|Resist', 'all'],
    [27, 'にげる', 'retreat', '[Rr]etreat', 'all'],
    [34, '{先攻|せんこう}', 'going first', '(?:go|goes|going|plays|started) first', 'later'],
    [35, '{後攻|こうこう}', 'going second', '(?:go|goes|going|plays|started) second', 'later'],
    [36, '{対戦|たいせん}', 'match', '[Mm]atch(?:es)?', 'later'],
    [37, '{番|ばん}', 'turn', '[Tt]urns?', 'card'],
    [39, 'コイン', 'coin', '[Cc]oins?', 'all'],
    [40, 'オモテ', 'heads', '[Hh]eads|HEADS', 'all'],
    [41, 'ウラ', 'tails', '[Tt]ails|TAILS', 'all'],
    [44, '{効果|こうか}', 'effect', '[Ee]ffects?', 'later'],
    [45, '{特殊状態|とくしゅじょうたい}', 'Special Condition', 'Special Conditions?', 'all'],
    [46, 'どく', 'Poisoned', 'Poisoned', 'all'],
    [47, 'やけど', 'Burned', 'Burned', 'all'],
    [48, 'ねむり', 'Asleep', 'Asleep', 'all'],
    [49, 'マヒ', 'Paralyzed', 'Paralyzed', 'all'],
    [50, 'こんらん', 'Confused', 'Confused', 'all'],
    [24, '{退化|たいか}', 'devolution', '[Dd]evolves?', 'later'],
    [63, '{進化|しんか}させる', 'evolve', '[Ee]volve', 'later'],
    [23, '{進化|しんか}', 'evolution', 'Evolutions?|evolutions?', 'all'],
    [38, 'タイプ', 'type', '[Tt]ypes?', 'later'],
    [51, '{引|ひ}く', 'draw', '[Dd]raw(?= (?:\\d|a|cards?|until|the|up)\\b)', 'later'],
    [52, '{選|えら}ぶ', 'choose', '[Cc]hoose', 'later'],
    [53, 'つける', 'attach', '[Aa]ttach', 'later'],
    [55, '{入|い}れ{替|か}える', 'switch', '[Ss]witch', 'later'],
    [57, 'もどす', 'return', '[Rr]eturn', 'later'],
    [58, '{回復|かいふく}する', 'heal', '[Hh]eal', 'later'],
    [66, '{好|す}きなだけ', 'as many as you like', '[Aa]ny number of', 'later'],
    [65, 'すべて', 'all', '[Aa]ll', 'later'],
    [69, '{使|つか}う', 'use', '[Uu]se', 'later'],
  ];

  const WORDS = LIST.filter(word => word[4] !== 'later');

  // Where a word of scope "card" may be replaced, and where nothing is.
  const CARD = '#matchLayout,.play-card,#matchCardZoom,.card-choice-panel,.card-choice-overlay,#cardChoiceTray,.discard-viewer,#revealSheet,#libraryCardDetail .library-detail-copy,#playmatEffects,#coinFlipOverlay,.toast';
  const PLAIN = '#matchBoardToolbar,#playmatSettings,.chat-card,#matchResult';
  const NEVER = 'script,style,textarea,select,svg,noscript,[contenteditable],ja-word,.brand,#setupStatus,.energy-word,#playmatEffectAnnouncement,#backupToolsModal,#problemReportModal';
  const NAMES = globalThis.HUB_JAPANESE_NAMES || {attacks:{}, abilities:{}, pokemon:{}};
  const names = {...NAMES.abilities, ...NAMES.attacks};
  const safe = text => String(text).replace(/[&<>"]/g, sign => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[sign]);
  const quote = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 山札 with its reading above. The title gives the English word when the pointer rests on it.
  const furigana = (text, meaning) => {
    const inner = text.replace(/\{([^|}]+)\|([^}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
    return `<ja-word lang="ja" title="${safe(meaning)}">${inner}</ja-word>`;
  };
  const markup = WORDS.map(([, text, meaning]) => furigana(text, meaning));
  const plain = WORDS.map(([, text]) => text.replace(/\{([^|}]+)\|[^}]+\}/g, '$1'));
  const kanji = WORDS.map(([, text]) => text.includes('{'));

  // Names of cards and decks stay as they are: "Energy Switch" is a name, not two words.
  // Basic Energy cards are the exception, and "Switch" is only a name when no sentence follows.
  let guard = '', guardKey = null, patterns = {};
  const lists = () => [typeof registeredCards === 'undefined' ? [] : registeredCards, typeof registeredDecks === 'undefined' ? [] : registeredDecks];
  const refresh = () => {
    const [cards, decks] = lists(), key = cards.length + '/' + decks.length + '/' + decks.map(deck => deck.name).join('|');
    if (key === guardKey) return;
    guardKey = key;
    const found = [...new Set([...cards, ...decks].map(item => String(item?.name || '').trim()))].filter(name => name.length > 2 && !/^(Basic )?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy) Energy$/.test(name) && name !== 'Switch');
    guard = ['Switch(?! (?:your|1|in|out|a|their|this|the|it|with)\\b)', ...[...found, ...Object.keys(NAMES.pokemon)].sort((a, b) => b.length - a.length).map(quote)].join('|');
    patterns = {};
  };
  const patternFor = card => patterns[card] ||= new RegExp(`(?<![\\w-])(?:(${guard})|${WORDS.map(([, , , english, scope]) => scope === 'all' || card ? `(${english})` : '($^)').join('|')})(?!\\w)`, 'g');
  const quick = new RegExp(WORDS.map(([, , , english]) => english).join('|'));

  // An attack or Ability name is replaced where it is used as one: alone, as a heading, or in the move log.
  const known = Object.keys(names).sort((a, b) => b.length - a.length).map(quote).join('|');
  const nameUse = new RegExp(`(^\\s*|\\b(?:[Uu]sed?|[Ww]ith|[Uu]sing|after|from|for|by|because of|cannot use|Ability ·) )(${known})(?=\\s*$|!| ·|:|,|\\.| had\\b| put\\b| moved\\b| attached\\b| discarded\\b| switched\\b| recovered\\b| placed\\b| devolved\\b| prevented\\b| requires\\b| Knocked\\b| and\\b| with\\b| after\\b| that\\b)`, 'g');
  // A name of several words cannot be anything else: replaced anywhere in a card or a match.
  const longName = new RegExp(`(?<![\\w-])()(${Object.keys(names).filter(name => /[ -]/.test(name)).sort((a, b) => b.length - a.length).map(quote).join('|')})(?![\\w-])`, 'g');
  // These are also ordinary words or types: only inside a card, the log and the attack banner.
  const ORDINARY = /^(Psychic|Evolution|Devolution|Trade)$/;

  function translate(text, {card = false, energyNext = false, heading = card} = {}) {
    refresh();
    const parts = [], push = html => { if (html) parts.push({html}); };
    const words = piece => {
      let end = 0; const source = piece;
      for (const match of source.matchAll(patternFor(card))) {
        if (match[1] !== undefined) {
          if (!card || !Object.hasOwn(NAMES.pokemon, match[1])) continue;
          push(safe(source.slice(end, match.index)), false); push(furigana(NAMES.pokemon[match[1]], match[1]), true); end = match.index + match[0].length; continue;
        }
        const index = match.findIndex((value, at) => at > 1 && value !== undefined) - 2;
        push(safe(source.slice(end, match.index)), false); push(markup[index], true); end = match.index + match[0].length;
      }
      push(safe(source.slice(end)), false);
    };
    const source = energyNext ? text + '\uE000' : text;
    let end = 0;
    const uses = [...source.matchAll(nameUse), ...(card ? source.matchAll(longName) : [])].map(match => ({start:match.index + match[1].length, end:match.index + match[0].length, before:match[1], name:match[2]}))
      .sort((a, b) => a.start - b.start || b.end - a.end);
    for (const {start, end:stop, before, name} of uses) {
      if (start < end || ORDINARY.test(name) && !heading) continue;
      // "Evolution" is the attack of a Technical Machine only when it is used; elsewhere it is the word.
      if (/^(Evolution|Devolution)$/.test(name) && !/[Uu]se/.test(before)) continue;
      words(source.slice(end, start));
      push(`<ja-word lang="ja" title="${safe(name)}">${safe(names[name])}</ja-word>`, true); end = stop;
    }
    words(source.slice(end));
    return parts.map(part => part.html).join('').replace('\uE000', '');
  }

  const visit = node => {
    const text = node.data;
    if (!/[A-Za-z]{3}/.test(text)) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(NEVER)) return;
    nameUse.lastIndex = 0;
    const card = !!parent.closest(CARD) && !parent.closest(PLAIN);
    if (!card && !quick.test(text) && !nameUse.test(text)) return;
    const html = translate(text, {card, energyNext:!!node.nextElementSibling?.matches('.energy-word'), heading:!!parent.closest('.play-card,#matchCardZoom,.library-detail-copy,.bfx-banner,#arenaShout,#moveLog')});
    if (!html.includes('<ja-word')) return;
    // One wrapper for the whole text, so a button or a grid still sees a single item. Its own tag name keeps it clear of the page's "span" styles.
    const holder = document.createElement('ja-text'); holder.innerHTML = html; node.replaceWith(holder);
  };
  // A list cannot show furigana, so only words without kanji are replaced there.
  const option = node => {
    if (!node.hasAttribute('value') || node.dataset.ja) return;
    refresh(); node.dataset.ja = '1';
    const text = node.textContent.replace(patternFor(false), (whole, name, ...groups) => { if (name !== undefined) return whole; const index = groups.findIndex(value => value !== undefined); return index < 0 || index >= WORDS.length || kanji[index] ? whole : plain[index]; });
    if (text !== node.textContent) node.textContent = text;
  };
  const sweep = target => {
    if (target.nodeType === 3) { visit(target); return; }
    if (target.nodeType !== 1 || !target.isConnected) return;
    if (target.matches('option')) { option(target); return; }
    for (const node of target.querySelectorAll('option')) option(node);
    if (target.closest(NEVER)) return;
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT), found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    found.forEach(visit);
  };
  window.hubJapanese = {WORDS, names, translate, furigana, sweep};
  if (typeof MutationObserver === 'undefined' || !document.body) return;
  // Runs before the browser paints, so the English text is never seen.
  new MutationObserver(records => {
    const targets = new Set();
    for (const record of records) {
      if (record.type === 'characterData') targets.add(record.target);
      else for (const node of record.addedNodes) if (!(node.nodeType === 1 && node.matches('ja-word,ja-text'))) targets.add(node);
    }
    for (const target of targets) if (target.isConnected) sweep(target);
  }).observe(document.body, {childList:true, characterData:true, subtree:true});
  sweep(document.body);
})();
