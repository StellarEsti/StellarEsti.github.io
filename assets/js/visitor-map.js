(() => {
  'use strict';
  const map = document.querySelector('.visitor-map');
  if (!map) return;

  const views = map.querySelector('.atlas-views');
  const buttons = views.querySelectorAll('button');
  views.hidden = false;
  buttons.forEach(button => {
    button.addEventListener('click', () => {
      map.dataset.extent = button.dataset.extent;
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    });
  });

  const controls = map.querySelector('[data-visitor-controls]');
  const refresh = controls.querySelector('button');
  const status = controls.querySelector('[role="status"]');
  let image = map.querySelector('[data-visitor-image]');
  const source = image.dataset.src;
  const clock = new Intl.DateTimeFormat(document.documentElement.lang, {hour: '2-digit', minute: '2-digit', second: '2-digit'});

  function loadMap() {
    if (refresh.hasAttribute('aria-disabled')) return;
    refresh.setAttribute('aria-disabled', 'true');
    status.textContent = status.dataset.loading;
    const next = image.cloneNode(false);
    const url = new URL(source);
    // Request a map close to its display width so the provider's dots stay legible.
    const width = map.querySelector('.atlas-stage').clientWidth;
    url.searchParams.set('w', Math.min(1200, Math.max(320, width)));
    url.searchParams.set('refresh', Date.now());
    const timeout = setTimeout(() => finish(false), 15000);

    function finish(loaded) {
      clearTimeout(timeout);
      next.onload = next.onerror = null;
      refresh.removeAttribute('aria-disabled');
      if (loaded) {
        next.hidden = false;
        image.replaceWith(next);
        image = next;
        status.textContent = status.dataset.loaded + ' ' + clock.format(new Date());
      } else {
        status.textContent = status.dataset.error;
      }
    }

    next.onload = () => finish(next.naturalWidth > 1);
    next.onerror = () => finish(false);
    next.src = url.href;
  }

  controls.hidden = false;
  refresh.addEventListener('click', loadMap);
  window.addEventListener('pageshow', event => { if (event.persisted) loadMap(); });
  loadMap();
})();
