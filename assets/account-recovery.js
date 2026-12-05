'use strict';

(() => {
  const client = createLibrarySyncClient({...playmatSyncConfig,storage:localStorage,fetcher:fetch.bind(window)});
  const requestForm = document.getElementById('requestRecovery');
  const passwordForm = document.getElementById('finishRecovery');
  const status = document.getElementById('recoveryStatus');
  const redirect = new URL(location.pathname, location.origin).href;
  const params = new URLSearchParams(location.hash.slice(1));
  let token = params.get('type') === 'recovery' ? params.get('access_token') : null;
  if (location.hash) history.replaceState(null,'',location.pathname);
  requestForm.hidden = Boolean(token);
  passwordForm.hidden = !token;
  if (!token && params.has('error')) status.textContent = 'This link has expired. Request a new one below.';

  requestForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = requestForm.querySelector('button');
    submit.disabled = true;
    status.textContent = 'Requesting a reset link…';
    try {
      await client.recoverPassword(requestForm.elements.email.value.trim(),redirect);
      status.textContent = 'If this email has an account, look for a password reset link in your inbox.';
    } catch (error) {
      status.textContent = error.status === 429 ? 'Please wait a minute before requesting another link.' :
        'Could not request a reset link. Check your connection or try again later.';
    } finally { submit.disabled = false; }
  });

  passwordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const {password,confirmPassword} = passwordForm.elements;
    if (!token) return;
    if (password.value !== confirmPassword.value) {
      status.textContent = 'The passwords must match.';
      return;
    }
    const submit = passwordForm.querySelector('button');
    submit.disabled = true;
    try {
      await client.updateRecoveredPassword(token,password.value);
      token = null;
      passwordForm.reset();
      passwordForm.hidden = true;
      status.textContent = 'Password saved. Sign in again with your new password.';
      document.getElementById('recoveryReturn').hidden = false;
    } catch (error) {
      status.textContent = error.status === 401 || error.status === 403 ? 'This link has expired. Request a new one below.' :
        'Could not save the password. Try a longer, unique password.';
      if (error.status === 401 || error.status === 403) {
        token = null;
        passwordForm.reset();
        passwordForm.hidden = true;
        requestForm.hidden = false;
      }
    } finally { submit.disabled = false; }
  });
})();
