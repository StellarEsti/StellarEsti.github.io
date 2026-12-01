(() => {
  const image = document.querySelector('.visitor-figure img');
  if (!image) return;
  const error = document.querySelector('.visitor-error');
  const retry = error.querySelector('button');
  const source = image.src;

  function showResult() {
    const loaded = image.naturalWidth > 1;
    image.parentElement.hidden = !loaded;
    error.hidden = loaded;
    retry.disabled = false;
  }

  image.addEventListener('load', showResult);
  image.addEventListener('error', showResult);
  retry.addEventListener('click', () => {
    retry.disabled = true;
    const url = new URL(source);
    url.searchParams.set('retry', Date.now());
    image.src = url.href;
  });
  if (image.complete) showResult();
})();
