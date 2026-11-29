(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(any-hover: hover)');
  const dialog = $('.demo-dialog');
  const player = $('video', dialog);
  const compare = $('.mode-switch', dialog);
  const film = $('.film-window');
  const strip = $('.film-sequence', film);
  const reelToggle = $('.reel-toggle');
  let observedFrame;
  let opener;
  let reelPaused = reduced.matches;
  let onScreen = false;
  let pointerInside = false;
  let touchInProgress = false;
  let manualUntil = 0;
  let cycle = 0;
  let animation;
  let previousTime;
  let remainder = 0;
  document.documentElement.classList.add('enhanced');

  function stopPreview() {
    if (!observedFrame) return;
    $('video', observedFrame).pause();
    observedFrame.classList.remove('is-playing');
    observedFrame = undefined;
  }

  function preview(frame) {
    if (!frame || observedFrame === frame || reduced.matches || dialog.open || document.hidden) return;
    const video = $('video', frame);
    if (!video) return;
    stopPreview();
    observedFrame = frame;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.muted = true;
    video.play().then(() => {
      if (observedFrame === frame) frame.classList.add('is-playing');
    }).catch(() => {
      if (observedFrame === frame) stopPreview();
    });
  }

  function setReelLabel() {
    $('span', reelToggle).textContent = reelPaused ? 'Play reel' : 'Pause reel';
    $('use', reelToggle).setAttribute('href', reelPaused ? '#i-play' : '#i-pause');
    reelToggle.setAttribute('aria-pressed', String(reelPaused));
  }

  // A full sequence on either side keeps real cards reachable by keyboard and
  // lets the same native scroll surface support dragging, stepping and looping.
  function copyStrip() {
    const copy = strip.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    for (const link of $$('a', copy)) link.tabIndex = -1;
    return copy;
  }
  strip.before(copyStrip());
  strip.after(copyStrip());

  function measure() {
    const width = strip.getBoundingClientRect().width;
    const proportion = cycle ? (film.scrollLeft % cycle) / cycle : 0;
    cycle = width;
    film.scrollLeft = cycle * (1 + proportion);
  }

  function wrapScroll() {
    if (!cycle) return;
    if (film.scrollLeft >= 2 * cycle) film.scrollLeft -= cycle;
    else if (film.scrollLeft < cycle * .25) film.scrollLeft += cycle;
  }

  function advance(time) {
    const elapsed = previousTime === undefined ? 0 : Math.min(time - previousTime, 60);
    previousTime = time;
    if (!reelPaused && !pointerInside && !touchInProgress && !film.contains(document.activeElement) && time > manualUntil) {
      remainder += elapsed * .031;
      const pixels = Math.floor(remainder);
      if (pixels > 0) {
        remainder -= pixels;
        film.scrollLeft += pixels;
        wrapScroll();
      }
    }
    animation = requestAnimationFrame(advance);
  }

  function refreshAnimation() {
    cancelAnimationFrame(animation);
    previousTime = undefined;
    if (onScreen && !document.hidden && !dialog.open && !reelPaused) animation = requestAnimationFrame(advance);
  }

  measure();
  new ResizeObserver(measure).observe(strip);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    refreshAnimation();
  }).observe(film);
  film.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && hover.matches) pointerInside = true; });
  film.addEventListener('pointerleave', () => { pointerInside = false; });
  film.addEventListener('pointerdown', () => { touchInProgress = true; });
  function releasePointer() {
    if (!touchInProgress) return;
    touchInProgress = false;
    manualUntil = performance.now() + 1200;
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);
  film.addEventListener('scrollend', () => { if (!touchInProgress) wrapScroll(); });
  reelToggle.addEventListener('click', () => {
    reelPaused = !reelPaused;
    setReelLabel();
    refreshAnimation();
  });
  setReelLabel();
  for (const button of $$('[data-step]')) button.addEventListener('click', () => {
    manualUntil = performance.now() + 1600;
    wrapScroll();
    const spacing = parseFloat(getComputedStyle(strip).columnGap);
    const distance = $('.film-card', strip).getBoundingClientRect().width + spacing;
    film.scrollBy({left: Number(button.dataset.step) * distance, behavior: reduced.matches ? 'instant' : 'smooth'});
  });

  const figurePane = document.createElement('div');
  figurePane.className = 'figure-pane';
  figurePane.id = 'figure-pane';
  figurePane.tabIndex = 0;
  figurePane.setAttribute('role', 'region');
  figurePane.setAttribute('aria-label', 'Research figure');
  figurePane.hidden = true;
  const image = document.createElement('img');
  figurePane.append(image);
  player.after(figurePane);

  const fullImage = $('.full-figure', dialog);
  function sizeFigure(full) {
    figurePane.classList.toggle('full-size', full);
    fullImage.textContent = full ? 'Fit image' : 'Full-size image';
    fullImage.setAttribute('aria-pressed', String(full));
  }
  fullImage.addEventListener('click', () => sizeFigure(!figurePane.classList.contains('full-size')));

  function clearPlayer() {
    player.pause();
    player.onloadedmetadata = null;
    player.preload = 'none';
    if (player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
  }
  function showDemo(link) {
    stopPreview();
    clearPlayer();
    opener = link;
    const thumb = $('img', link) || $('img', link.closest('.paper'));
    const isImage = link.hasAttribute('data-zoom');
    $('#dialog-title').textContent = link.dataset.title;
    $('.dialog-details p').textContent = link.dataset.description || '';
    const more = $('.project-page', dialog);
    more.hidden = !link.dataset.project;
    if (link.dataset.project) more.href = link.dataset.project;
    fullImage.hidden = !isImage;
    sizeFigure(false);
    compare.hidden = !link.hasAttribute('data-comparison');
    for (const button of $$('[data-mode]', compare)) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === 'radar'));
    }
    player.hidden = isImage;
    figurePane.hidden = !isImage;
    if (isImage) {
      image.src = link.href;
      image.alt = thumb.alt;
    } else {
      player.poster = link.dataset.poster || thumb.src;
      player.src = link.href;
      player.muted = true;
    }
    dialog.showModal();
    refreshAnimation();
    if (!isImage) player.play().catch(() => {});
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-demo], [data-zoom]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return;
    e.preventDefault();
    showDemo(link);
  });
  $('.dialog-bar > button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    // A previous close event may arrive after the next preview has opened.
    if (dialog.open) return;
    clearPlayer();
    image.removeAttribute('src');
    if (document.activeElement === document.body) opener?.focus({preventScroll: true});
    refreshAnimation();
  });

  const views = {
    radar: {image: 'assets/research/projects/rbmap-hero.webp', video: 'assets/research/projects/rbmap.mp4', alt: 'RBMap’s radar occupancy field and the sensor trajectory in a hallway'},
    lidar: {image: 'assets/research/rbmap-lidar.webp', video: 'assets/research/rbmap-lidar.mp4', alt: 'LiDAR reference geometry and the sensor trajectory in the same hallway'}
  };
  for (const button of $$('[data-mode]')) button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const view = views[button.dataset.mode];
    const time = player.currentTime;
    const playing = !player.paused;
    for (const other of $$('[data-mode]', compare)) {
      other.setAttribute('aria-pressed', String(other === button));
    }
    player.onloadedmetadata = () => {
      player.currentTime = Math.min(time, player.duration);
      if (playing) player.play().catch(() => {});
      player.onloadedmetadata = null;
    };
    player.preload = 'auto';
    player.poster = view.image;
    player.src = view.video;
    player.load();
    $('.dialog-details p').textContent = view.alt + '.';
  });

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting && observedFrame === entry.target) stopPreview();
    }
  });
  for (const link of $$('.paper-media')) {
    function placeZoom() {
      const box = link.getBoundingClientRect();
      const scale = Math.max(1, Math.min(2.7, (innerWidth - box.left - 12) / box.width, (innerHeight - 20) / box.height));
      link.style.setProperty('--zoom-scale', scale);
      const extraHeight = box.height * (scale - 1);
      if (!extraHeight) return;
      const above = Math.max(0, box.top - 8);
      const below = Math.max(0, window.innerHeight - box.bottom - 8);
      const origin = Math.min(above, Math.max(extraHeight / 2, extraHeight - below));
      link.style.setProperty('--zoom-origin', (100 * origin / extraHeight) + '%');
    }
    link.addEventListener('pointerenter', placeZoom);
    link.addEventListener('focus', placeZoom);
  }
  for (const link of $$('[data-demo]')) {
    const frame = link.matches('.media-frame') ? link : $('.media-frame', link);
    if (!frame || !$('video', frame)) continue;
    visibility.observe(frame);
    link.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && hover.matches) preview(frame); });
    link.addEventListener('pointerleave', () => { if (observedFrame === frame) stopPreview(); });
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) preview(frame); });
    link.addEventListener('blur', () => { if (observedFrame === frame) stopPreview(); });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopPreview(); player.pause(); }
    refreshAnimation();
  });
  reduced.addEventListener('change', () => {
    reelPaused = reduced.matches;
    if (reelPaused) stopPreview();
    setReelLabel();
    refreshAnimation();
  });

  const themeButton = $('.theme-toggle');
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
    $('use', themeButton).setAttribute('href', dark ? '#i-moon' : '#i-sun');
    $('meta[name="theme-color"]').content = dark ? '#000000' : '#ffffff';
  }
  let savedTheme;
  try { savedTheme = localStorage.getItem('research-theme'); } catch {}
  setTheme(savedTheme === 'dark');
  themeButton.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme !== 'dark');
    try { localStorage.setItem('research-theme', document.documentElement.dataset.theme); } catch {}
  });

  const navigation = $('#navigation');
  const navLinks = $$('a', navigation);
  function markLocation() {
    let active = navLinks[0];
    if (window.scrollY > 2) {
      const threshold = Math.min(window.innerHeight * .22, 150);
      for (const link of navLinks) {
        if ($(link.hash).getBoundingClientRect().top <= threshold) active = link;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) active = navLinks[navLinks.length - 1];
    }
    for (const link of navLinks) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  markLocation();
  window.addEventListener('scroll', markLocation, {passive: true});

  const visitors = $('.visitor-map');
  visitors.addEventListener('toggle', () => {
    const frame = $('iframe', visitors);
    if (visitors.open && !frame.hasAttribute('src')) frame.src = frame.dataset.src;
  });
})();
