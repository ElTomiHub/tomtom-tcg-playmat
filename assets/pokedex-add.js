// Version 3 of the Add card and Edit card windows. It only presents the existing controls:
// every choice still goes through the original selects, so scanning and saving stay unchanged.
(() => {
  'use strict';
  if (!document.documentElement.dataset.mood) return;
  const el = id => document.getElementById(id);
  const make = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  // Tells when the page itself changes a select, which fires no event.
  const follow = (select, paint) => {
    const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    Object.defineProperty(select, 'value', {configurable:true, get() { return native.get.call(this); }, set(value) { native.set.call(this, value); paint(); }});
    select.addEventListener('change', paint);
    select.form?.addEventListener('reset', () => queueMicrotask(paint));
    new MutationObserver(paint).observe(select, {childList:true, attributes:true, attributeFilter:['disabled']});
    paint();
  };
  const choose = (select, value) => { select.value = value; select.dispatchEvent(new Event('input', {bubbles:true})); select.dispatchEvent(new Event('change', {bubbles:true})); };

  /* Pokédex, Special or Wanted: three buttons instead of a menu */
  const scanner = el('scanner'), destination = el('scannerDestination');
  const segments = make('div', {id:'scanSegments'}); segments.setAttribute('role', 'group'); segments.setAttribute('aria-label', 'Save to');
  for (const [value, label] of [['cards', 'Pokédex'], ['holo', 'ex & Holo'], ['binder', 'Special'], ['wanted', 'Wanted']]) {
    const button = make('button', {type:'button', textContent:label}); button.dataset.value = value;
    button.addEventListener('click', () => choose(destination, value)); segments.append(button);
  }
  destination.closest('label').after(segments);
  follow(destination, () => {
    segments.hidden = destination.disabled;
    for (const button of segments.children) button.setAttribute('aria-pressed', String(button.dataset.value === destination.value));
  });

  /* Variants: one tap on a tile */
  const VARIANTS = ['any-variant', 'normal', 'holo', 'reverse-holo', 'pokeball-reverse-holo', 'masterball-reverse-holo', 'energy-reverse-holo', 'illustration-rare', 'special'];
  const tiles = select => {
    const grid = make('div', {className:'variant-tiles'}); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Variant');
    const rank = value => { const index = VARIANTS.indexOf(value); return index < 0 ? 99 : index; };
    const paint = () => {
      const options = [...select.options].filter(option => option.value).sort((a, b) => rank(a.value) - rank(b.value));
      const key = options.map(option => option.value).join();
      if (grid.dataset.key !== key) {
        grid.dataset.key = key;
        grid.replaceChildren(...options.map(option => {
          const [icon, ...words] = option.textContent.split(' ');
          const mark = make('i', {textContent:icon}); mark.setAttribute('aria-hidden', 'true');
          const button = make('button', {type:'button'}, mark, make('span', {textContent:words.join(' ')})); button.dataset.value = option.value;
          button.addEventListener('click', () => choose(select, option.value));
          return button;
        }));
      }
      const listed = (select.dataset.listed || '').split(' ').filter(Boolean);
      for (const button of grid.children) {
        button.setAttribute('aria-pressed', String(button.dataset.value === select.value));
        button.toggleAttribute('data-unlisted', Boolean(listed.length) && !listed.includes(button.dataset.value));
      }
    };
    select.addEventListener('listed', paint);
    follow(select, paint);
    return grid;
  };
  const editor = el('editorForm'), editorVariant = editor.elements.variant;
  editorVariant.closest('label').classList.add('replaced-select');
  editorVariant.closest('label').after(tiles(editorVariant));

  const scanVariant = el('scanVariant'), scanTiles = tiles(scanVariant);
  scanVariant.closest('label').classList.add('replaced-select');
  const variantBox = make('div', {id:'scanVariants'}, make('h3', {textContent:'Variant'}), scanTiles, make('small', {textContent:'Dashed ones are not listed for this print.'}));

  /* Two steps: find the card, then check and save it */
  const result = el('scannerResult'), status = el('scannerStatus');
  const again = make('button', {type:'button', id:'scanAgain', textContent:'← Search again'});
  el('scannerLookup').prepend(make('h3', {className:'type-it', textContent:'Or type it'}));
  result.before(again);
  el('scannerLookup').before(status, el('scannerCandidates'));
  const step = () => {
    const info = result.querySelector('.scan-info'), review = Boolean(info), before = scanner.dataset.step;
    scanner.dataset.step = review ? 'review' : 'find'; again.hidden = !review;
    const listed = info?.querySelector('.scan-finishes');
    if (listed && !info.contains(variantBox)) listed.after(variantBox);
    if (review && before !== 'review') scanner.scrollTop = 0;
  };
  new MutationObserver(step).observe(result, {childList:true}); step();
  again.addEventListener('click', () => {
    result.replaceChildren(); status.textContent = '';
    const photo = el('scannerPhoto'); photo.hidden = true;
    if (mobile && !el('scannerStart').hidden && destination.value !== 'wanted') el('scannerStart').click();
    else { const set = el('scannerLookup').elements.set; setTimeout(() => { set.focus(); set.select(); }); }
  });
  scanner.addEventListener('close', () => { el('scannerSaved').textContent = ''; });

  /* On a computer, a picture can also be dropped on the window */
  const actions = scanner.querySelector('.scanner-actions'), mobile = navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  scanner.dataset.device = mobile ? 'phone' : 'computer';
  if (!mobile) {
    actions.prepend(make('p', {className:'drop-text'}, make('b', {textContent:'Drop or paste a card picture here'}), make('span', {textContent:'Ctrl+V or ⌘V. The set and number are read for you.'})));
    scanner.addEventListener('dragover', event => { event.preventDefault(); scanner.dataset.drop = ''; });
    scanner.addEventListener('dragleave', event => { if (!scanner.contains(event.relatedTarget)) delete scanner.dataset.drop; });
    scanner.addEventListener('drop', event => {
      event.preventDefault(); delete scanner.dataset.drop;
      if (![...event.dataTransfer.files].some(file => file.type.startsWith('image/'))) { status.textContent = 'Drop a picture file, or choose an image.'; return; }
      const input = el('scannerFile'); input.files = event.dataTransfer.files; input.dispatchEvent(new Event('change', {bubbles:true}));
    });
  }

  /* Edit window: close at the top right, like the Add window */
  const cancel = el('cancelEdit'), heading = el('editorHeading'), head = make('div', {className:'scanner-heading'});
  heading.before(head); head.append(heading, cancel); cancel.textContent = '×'; cancel.setAttribute('aria-label', 'Close without saving');
})();
