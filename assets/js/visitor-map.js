(() => {
  const map = document.querySelector('.visitor-map');
  if (!map) return;

  const views = map.querySelector('.atlas-views');
  const buttons = views.querySelectorAll('button');
  const image = map.querySelector('[data-visitor-image]');
  const error = map.querySelector('[data-visitor-error]');
  const retry = map.querySelector('[data-visitor-retry]');
  let timeout;

  views.hidden = false;
  buttons.forEach(button => {
    button.addEventListener('click', () => {
      map.dataset.extent = button.dataset.extent;
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    });
  });

  function finish(loaded) {
    clearTimeout(timeout);
    const returnFocus = loaded && document.activeElement === retry;
    image.hidden = !loaded;
    error.hidden = loaded;
    retry.removeAttribute('aria-disabled');
    if (returnFocus) map.querySelector('.atlas-source').focus({preventScroll: true});
  }

  function startTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(() => finish(false), 15000);
  }

  image.addEventListener('load', () => finish(image.naturalWidth > 1));
  image.addEventListener('error', () => finish(false));
  retry.addEventListener('click', () => {
    if (retry.getAttribute('aria-disabled') === 'true') return;
    retry.setAttribute('aria-disabled', 'true');
    startTimeout();
    const url = new URL(image.src);
    url.searchParams.set('retry', String(Date.now()));
    image.src = url.href;
  });

  if (image.complete) finish(image.naturalWidth > 1);
  else startTimeout();
})();
