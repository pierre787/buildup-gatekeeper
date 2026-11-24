(() => {
  const root = document.getElementById('app');
  const userIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>';
  const exitIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M14 8l4 4-4 4M9 12h12"/></svg>';

  function mountHeader() {
    const french = document.documentElement.lang === 'fr';
    let header = root.querySelector('.preview-topbar');
    if (!header) {
      header = document.createElement('header');
      header.className = 'preview-topbar';
      header.innerHTML = `
        <div class="preview-topbar-brand">GATEKEEPER <span class="preview-topbar-mode"></span></div>
        <div class="preview-topbar-account">
          <span class="preview-avatar" role="img">${userIcon}</span>
          <span class="preview-topbar-divider" aria-hidden="true"></span>
          <a class="preview-exit">${exitIcon}</a>
        </div>`;
      header.querySelector('.preview-exit').href = new URL('../', window.location.href).pathname;
      root.prepend(header);
    }
    header.querySelector('.preview-topbar-mode').textContent = french ? 'Aperçu de l’interface' : 'UI preview';
    const avatar = header.querySelector('.preview-avatar');
    avatar.setAttribute('aria-label', french ? 'Avatar utilisateur — aperçu' : 'User avatar — preview');
    avatar.title = french ? 'Profil d’aperçu' : 'Preview profile';
    const exit = header.querySelector('.preview-exit');
    const exitLabel = french ? 'Quitter l’aperçu' : 'Exit preview';
    exit.setAttribute('aria-label', exitLabel);
    exit.title = exitLabel;
  }

  // The supplied preview replaces its root on navigation and language changes.
  new MutationObserver(mountHeader).observe(root, { childList: true });
  mountHeader();
})();
