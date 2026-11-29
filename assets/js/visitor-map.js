(() => {
  const map = document.querySelector('.visitor-map');
  if (!map) return;

  const image = map.querySelector('[data-visitor-image]');
  const link = image.closest('a');
  const error = map.querySelector('[data-visitor-error]');
  const retry = map.querySelector('[data-visitor-retry]');
  let timeout;

  function finish(loaded) {
    clearTimeout(timeout);
    const returnFocus = loaded && document.activeElement === retry;
    link.hidden = !loaded;
    error.hidden = loaded;
    retry.disabled = false;
    if (returnFocus) link.focus({preventScroll: true});
  }

  function startTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(() => finish(false), 15000);
  }

  image.addEventListener('load', () => finish(image.naturalWidth > 1));
  image.addEventListener('error', () => finish(false));
  retry.addEventListener('click', () => {
    retry.disabled = true;
    startTimeout();
    const url = new URL(image.src);
    url.searchParams.set('retry', String(Date.now()));
    image.src = url.href;
  });

  if (image.complete) finish(image.naturalWidth > 1);
  else startTimeout();
})();
