// Night and Day. Loaded in the head so the page never flashes in the other mood.
(() => {
  'use strict';
  const root = document.documentElement, KEY = 'tomtomHub.mood';
  const read = () => { try { return localStorage.getItem(KEY) === 'day' ? 'day' : 'night'; } catch { return 'night'; } };
  const icons = {night:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19"/>', day:'<path d="M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500Z"/>'};
  const paint = () => {
    const mood = root.dataset.mood;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mood === 'day' ? '#ffffff' : '#121c33');
    for (const button of document.querySelectorAll('[data-mood-switch]')) {
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[mood]}</svg>`;
      button.setAttribute('aria-label', mood === 'day' ? 'Switch to Night' : 'Switch to Day');
      button.title = mood === 'day' ? 'Night' : 'Day';
    }
  };
  const set = mood => { root.dataset.mood = mood; paint(); dispatchEvent(new CustomEvent('hubmood', {detail:mood})); };
  root.dataset.mood = read();
  window.hubMood = {paint, toggle() { const next = root.dataset.mood === 'day' ? 'night' : 'day'; try { localStorage.setItem(KEY, next); } catch { /* The choice lasts for this visit. */ } set(next); }};
  document.addEventListener('click', event => { if (event.target.closest?.('[data-mood-switch]')) window.hubMood.toggle(); });
  addEventListener('storage', event => { if (event.key === KEY && read() !== root.dataset.mood) set(read()); });
  document.addEventListener('DOMContentLoaded', paint);
})();
