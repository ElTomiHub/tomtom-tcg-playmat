'use strict';

(() => {
  if (!location.hash.includes('type=recovery')) return;
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get('type') !== 'recovery' || !params.has('access_token')) return;
  const target = new URL('account-recovery.html',location.href);
  target.hash = location.hash;
  location.replace(target.href);
})();
