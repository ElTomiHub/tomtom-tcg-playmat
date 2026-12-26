// Shared menu: Play, Decks, Cards, Pokédex, Stats. Bottom bar on phones, left rail on wide screens.
(() => {
  'use strict';
  const root = document.documentElement;
  const onHub = !!document.getElementById('mainMenu');
  if (onHub && root.dataset.hubUi !== '2') return;
  const items = [
    ['menu', 'Play', './', '<path d="M7 4.500v15l12-7.500z"/>'],
    ['decks', 'Decks', './#decks', '<rect x="8" y="3" width="12" height="16" rx="2"/><path d="M5 7 3.500 18.500a2 2 0 0 0 2 2.500H15"/>'],
    ['library', 'Cards', './#library', '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>'],
    ['pokedex', 'Pokédex', 'pokedex.html', '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>'],
    ['statistics', 'Stats', './#statistics', '<path d="M4 4v16h16M9 16v-4m4 4V8m4 8v-6"/>']
  ];
  const nav = document.createElement('nav');
  nav.id = 'hubNav'; nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = '<a class="hub-nav-logo" href="./" aria-label="Tomtom TCG Hub"><img src="assets/hub-badge.svg" alt="" width="52" height="52"></a>' + items.map(([page, label, href, icon]) =>
    `<a href="${href}" data-hub-page="${page}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span></a>`).join('') + '<button type="button" class="hub-mood" data-mood-switch></button>';
  document.body.prepend(nav);
  root.classList.add('has-hub-nav');
  window.hubMood?.paint();
  window.markHubPage = page => {
    const current = {setup:'menu', campaign:'menu'}[page] || page;
    for (const link of nav.querySelectorAll('[data-hub-page]')) {
      if (link.dataset.hubPage === current) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    }
  };
  if (!onHub) window.markHubPage('pokedex');
})();
