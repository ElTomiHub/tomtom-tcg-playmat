/* Puts things in order by dragging them inside their own list. A mouse drags at once; a finger holds first, so the page
   still scrolls. Dragged items stay in the page while the others step around them: a finger would lose hold of them otherwise. */
(() => {
  'use strict';
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  globalThis.makeSortable = function makeSortable({root, item, grip = '', ignore = '', allowed = () => true, scrolls = false, hold = 300, onStart = () => {}, onDrop}) {
    let held = null, drag = null, dropped = false;
    const list = group => [...group.children].filter(child => child.matches(item));
    const letGo = () => { clearTimeout(held?.timer); held?.target.classList.remove('lifted'); held = null; };
    const offset = group => scrollY + (scrolls ? group.scrollTop : 0);
    const start = (x, y) => {
      const {target} = held, group = target.parentElement; letGo();
      if (!target.isConnected || list(group).length < 2) return;
      onStart(target); getSelection()?.removeAllRanges();
      drag = {target, group, x, y, startX:x, startY:y, left:target.offsetLeft, top:target.offsetTop, scroll:offset(group), before:list(group), over:null};
      target.classList.add('dragging'); document.documentElement.toggleAttribute('data-sorting', true);
      place(); drag.frame = requestAnimationFrame(follow);
    };
    const place = () => { const {target, group} = drag; target.style.transform = `translate(${drag.x - drag.startX + drag.left - target.offsetLeft}px,${drag.y - drag.startY + drag.top - target.offsetTop + offset(group) - drag.scroll}px) scale(1.04)`; };
    const under = () => {
      const {target, group} = drag, box = group.getBoundingClientRect(), inside = target.offsetParent === group;
      const x = drag.x - box.left + (inside ? 0 : group.offsetLeft), y = drag.y - box.top + (inside ? 0 : group.offsetTop) + (scrolls ? group.scrollTop : 0);
      return list(group).find(other => other !== target && x >= other.offsetLeft && x <= other.offsetLeft + other.offsetWidth && y >= other.offsetTop && y <= other.offsetTop + other.offsetHeight) || null;
    };
    const sort = () => {
      const {target, group} = drag, over = under();
      if (!over || over === drag.over) { drag.over = over; return; }
      const items = list(group), from = items.indexOf(target), to = items.indexOf(over), places = items.map(other => [other, other.offsetLeft, other.offsetTop]);
      if (to > from) for (const other of items.slice(from + 1, to + 1)) target.before(other); else for (const other of items.slice(to, from).reverse()) target.after(other);
      if (!calm()) for (const [other, left, top] of places) {
        const dx = left - other.offsetLeft, dy = top - other.offsetTop;
        if (other !== target && (dx || dy)) other.animate([{transform:`translate(${dx}px,${dy}px)`}, {transform:'none'}], {duration:170, easing:'ease-out'});
      }
      // The one now under the pointer is only a new target once the pointer has left it.
      drag.over = under();
    };
    const follow = () => {
      if (!drag) return;
      if (!drag.target.isConnected) { finish(false); return; }
      const box = scrolls ? drag.group.getBoundingClientRect() : {top:0, bottom:innerHeight}, edge = Math.min(80, (box.bottom - box.top) * .14), went = drag.y - drag.startY;
      // Only towards the edge: something picked up beside it must not run away.
      const speed = drag.y < box.top + edge && went < -16 ? drag.y - box.top - edge : drag.y > box.bottom - edge && went > 16 ? drag.y - box.bottom + edge : 0;
      if (speed) (scrolls ? drag.group : window).scrollBy({top:Math.max(-14, Math.min(14, speed / 4)), behavior:'instant'});
      if (drag.moved || speed) { drag.moved = false; sort(); place(); }
      drag.frame = requestAnimationFrame(follow);
    };
    const finish = keep => {
      const {target, group, before, frame} = drag, from = target.style.transform; cancelAnimationFrame(frame); drag = null;
      target.classList.remove('dragging'); target.style.transform = ''; document.documentElement.removeAttribute('data-sorting');
      if (!target.isConnected) return;
      if (!keep) { for (const other of before) group.append(other); return; }
      if (!calm()) target.animate([{transform:from}, {transform:'none'}], {duration:150, easing:'ease-out'});
      const now = list(group), at = now.indexOf(target);
      if (at !== before.indexOf(target)) onDrop(target, now[at + 1] || null, now[at - 1] || null);
    };
    root.addEventListener('pointerdown', event => {
      dropped = false;
      const target = event.target.closest(item);
      if (drag || !target || !root.contains(target) || event.button || !event.isPrimary || ignore && event.target.closest(ignore) || !allowed(target)) return;
      letGo(); held = {target, x:event.clientX, y:event.clientY, touch:event.pointerType !== 'mouse', ready:event.pointerType === 'mouse' || Boolean(grip && event.target.closest(grip))};
      if (!held.ready) held.timer = setTimeout(() => { held.ready = true; held.target.classList.add('lifted'); navigator.vibrate?.(12); }, hold);
    });
    document.addEventListener('pointermove', event => {
      if (drag) { drag.x = event.clientX; drag.y = event.clientY; drag.moved = true; return; }
      if (!held || Math.hypot(event.clientX - held.x, event.clientY - held.y) < (held.ready ? 6 : 10)) return;
      if (!held.ready) { letGo(); return; }
      start(held.x, held.y); if (drag) { drag.x = event.clientX; drag.y = event.clientY; drag.moved = true; }
    });
    document.addEventListener('pointerup', () => { letGo(); if (!drag) return; sort(); dropped = true; setTimeout(() => { dropped = false; }, 60); finish(true); });
    document.addEventListener('pointercancel', () => { letGo(); if (drag) finish(false); });
    root.addEventListener('touchmove', event => { if ((drag || held?.ready) && event.cancelable) event.preventDefault(); }, {passive:false});
    root.addEventListener('contextmenu', event => { if (drag || held?.touch) event.preventDefault(); });
    // Letting go must not open what was dragged.
    root.addEventListener('click', event => { if (dropped) { dropped = false; event.preventDefault(); event.stopImmediatePropagation(); } }, true);
    document.addEventListener('keydown', event => { if (drag && event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); finish(false); } }, true);
  };
})();
