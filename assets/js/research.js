(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(any-hover: hover)');
  const dialog = $('.demo-dialog');
  const player = $('video', dialog);
  const feature = $('.feature-image');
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

  const image = document.createElement('img');
  image.hidden = true;
  player.after(image);
  function showDemo(link) {
    stopPreview();
    opener = link;
    const thumb = $('img', link);
    const isImage = link.hasAttribute('data-zoom');
    $('#dialog-title').textContent = link.dataset.title;
    $('.dialog-details p').textContent = link.dataset.description || '';
    const more = $('.project-page', dialog);
    more.hidden = !link.dataset.project;
    if (link.dataset.project) more.href = link.dataset.project;
    player.hidden = isImage;
    image.hidden = !isImage;
    if (isImage) {
      image.src = link.href;
      image.alt = thumb.alt;
    } else {
      player.poster = thumb.src;
      player.src = link.href;
      player.muted = true;
    }
    dialog.showModal();
    refreshAnimation();
    if (!isImage) player.play().catch(() => {});
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-demo], [data-zoom], [data-feature-play]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return;
    e.preventDefault();
    showDemo(link.hasAttribute('data-feature-play') ? feature : link);
    opener = link;
  });
  $('.dialog-bar button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    image.removeAttribute('src');
    opener?.focus({preventScroll: true});
    refreshAnimation();
  });

  const views = {
    radar: {image: 'assets/research/projects/rbmap-hero.webp', video: 'assets/research/projects/rbmap.mp4', title: 'Radar occupancy field', alt: 'RBMap’s radar occupancy field and the sensor trajectory in a hallway'},
    lidar: {image: 'assets/research/rbmap-lidar.webp', video: 'assets/research/rbmap-lidar.mp4', title: 'LiDAR reference map', alt: 'LiDAR reference geometry and the sensor trajectory in the same hallway'}
  };
  for (const button of $$('[data-mode]')) button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    const view = views[mode];
    stopPreview();
    for (const other of $$('[data-mode]')) other.setAttribute('aria-pressed', String(other === button));
    const thumb = $('img', feature);
    thumb.src = view.image;
    thumb.alt = view.alt;
    const video = $('video', feature);
    video.removeAttribute('src');
    video.load();
    video.dataset.src = view.video;
    feature.href = view.video;
    feature.dataset.description = view.alt + '.';
    feature.setAttribute('aria-label', 'Play ' + view.title);
    $('[data-feature-play]').href = view.video;
    $('#feature-caption').textContent = view.title;
  });

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting && observedFrame === entry.target) stopPreview();
    }
  });
  for (const link of $$('.paper-media')) {
    function placeZoom() {
      const box = link.getBoundingClientRect();
      const extraHeight = box.height * 1.1;
      const above = Math.max(0, box.top - $('.mast').offsetHeight - 8);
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

  const menu = $('.menu-toggle');
  const navigation = $('#navigation');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    navigation.classList.toggle('open', open);
  }
  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  navigation.addEventListener('click', () => toggleMenu(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { toggleMenu(false); menu.focus(); }
  });
  const navLinks = $$('a', navigation);
  function markLocation() {
    const active = [...navLinks].reverse().find(link => $(link.hash).getBoundingClientRect().top <= window.innerHeight * .34) || navLinks[0];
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
