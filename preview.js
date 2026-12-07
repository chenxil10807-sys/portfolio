const hero = document.querySelector('.hero');
const stage = document.querySelector('.hero-stage');
const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
const uploadedImages = [
  'leaf-shaped-pen-1', 'leaf-shaped-pen-2',
  'companion-robot-1', 'companion-robot-2', 'companion-robot-3',
  'apple-shaped-lamp-1', 'apple-shaped-lamp-2', 'apple-shaped-lamp-3',
  'foldable-trash-can-1', 'foldable-trash-can-2', 'chair-1'
];
const images = uploadedImages.map(name => {
  const preload = new Image();
  preload.src = 'assets/' + name + '.png';
  return preload;
});
let previous;
let next = 1;
const active = [];

hero.addEventListener('pointermove', event => {
  if (!motion.matches || event.pointerType !== 'mouse') return;
  if (previous && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 58) return;
  const source = images[next % images.length];
  if (!source.complete || !source.naturalWidth) return;
  previous = { x: event.clientX, y: event.clientY };
  next += 1;
  stage.classList.add('is-active');
  const bounds = hero.getBoundingClientRect();
  const image = source.cloneNode();
  image.alt = '';
  image.className = 'trail-image';
  image.style.left = (event.clientX - bounds.left) + 'px';
  image.style.top = (event.clientY - bounds.top) + 'px';
  stage.append(image);
  active.push(image);
  if (active.length > 8) active.shift().remove();
  const tilt = next % 2 === 0 ? -8 : 6;
  const animation = image.animate([
    { opacity: 0, transform: 'translate(-50%, -38%) rotate(0deg) scale(.84)' },
    { opacity: 1, transform: 'translate(-50%, -50%) rotate(' + tilt + 'deg) scale(1)', offset: .2 },
    { opacity: 1, transform: 'translate(-50%, -57%) rotate(' + tilt + 'deg) scale(1)', offset: .48 },
    { opacity: 0, transform: 'translate(-50%, -73%) rotate(' + tilt + 'deg) scale(.93)' }
  ], { duration: 850, easing: 'ease-out', fill: 'both' });
  animation.onfinish = () => {
    image.remove();
    const index = active.indexOf(image);
    if (index >= 0) active.splice(index, 1);
    if (!active.length) stage.classList.remove('is-active');
  };
});
hero.addEventListener('pointerleave', () => { previous = undefined; });
motion.addEventListener('change', () => {
  if (motion.matches) return;
  for (const image of active.splice(0)) image.remove();
  stage.classList.remove('is-active');
  previous = undefined;
});

const scrollGallery = document.querySelector('.scroll-gallery');
const scrollStage = scrollGallery.querySelector('.scroll-gallery-stage');
const scrollMotion = matchMedia('(prefers-reduced-motion: no-preference)');
const tiles = [...document.querySelectorAll('.tile')];
const positions = [[-.62,-.39],[.62,.26],[-.6,.28],[.59,-.37],[0,0]];
let pendingFrame = 0;
let panelImages = [];
const clamp = value => Math.max(0, Math.min(1, value));

function drawGallery() {
  pendingFrame = 0;
  if (!scrollMotion.matches || !panelImages.length) return;
  const bounds = scrollGallery.getBoundingClientRect();
  const viewport = scrollStage.clientHeight;
  if (bounds.bottom < 0 || bounds.top > viewport) return;
  const progress = clamp((viewport - bounds.top) / bounds.height);
  const spread = Math.min(scrollStage.clientWidth * .32, 410);
  const rise = Math.min(viewport * .37, 295);
  panelImages.forEach((panel, index) => {
    const [x, y] = positions[index % positions.length];
    const duration = .35;
    const start = index / (panelImages.length - 1) * (1 - duration);
    const step = (progress - start) / duration;
    const depth = clamp(step);
    const opacity = clamp(step * 5) * clamp((1.05 - step) * 6);
    const spreadFactor = .55 + depth * 1.65;
    panel.style.opacity = opacity.toFixed(3);
    panel.style.zIndex = String(Math.round(depth * 100));
    panel.style.transform = 'translate(-50%, -50%) translate3d(' +
      (x * spread * spreadFactor).toFixed(1) + 'px,' +
      (y * rise * spreadFactor).toFixed(1) + 'px,' +
      (-740 + depth * 1010).toFixed(1) + 'px)';
  });
}

function queueGallery() {
  if (!pendingFrame && scrollMotion.matches) pendingFrame = requestAnimationFrame(drawGallery);
}

function syncGallery() {
  if (scrollMotion.matches && !panelImages.length) {
    panelImages = images.map(source => {
      const panel = document.createElement('figure');
      const image = source.cloneNode();
      panel.className = 'scroll-panel';
      image.alt = '';
      panel.append(image);
      scrollStage.append(panel);
      return panel;
    });
  }
  scrollGallery.classList.toggle('is-ready', scrollMotion.matches);
  queueGallery();
}

if (typeof IntersectionObserver === 'function') {
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove('reveal-pending');
      reveal.unobserve(entry.target);
    });
  }, { threshold: .16 });
  if (scrollMotion.matches) tiles.forEach(tile => {
    tile.classList.add('reveal-ready', 'reveal-pending');
    reveal.observe(tile);
  });
}
window.addEventListener('scroll', queueGallery, { passive: true });
window.addEventListener('resize', queueGallery);
scrollMotion.addEventListener('change', syncGallery);
syncGallery();

const showcase = document.querySelector('.project-showcase');
const slideStage = showcase.querySelector('.project-slides');
const controls = showcase.querySelector('.showcase-controls');
const picker = controls.querySelector('.slide-picker');
const counter = controls.querySelector('.slide-count');
const palette = [
  ['#5A5B51', '#fff'], ['#D7D4CA', '#191917'], ['#99522F', '#fff'],
  ['#262723', '#fff'], ['#E5DED1', '#191917']
];
let selected = 0;
let cleanupTimer;
let touchStart;
let suppressClickUntil = 0;

const tabs = tiles.map((tile, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', tile.querySelector('span').textContent);
  button.setAttribute('aria-controls', 'project-slides');
  button.addEventListener('click', () => selectSlide(index, index > selected ? 1 : -1));
  picker.append(button);
  const [background, ink] = palette[index];
  tile.style.setProperty('--slide-bg', background);
  tile.style.setProperty('--slide-ink', ink);
  return button;
});

function resetSlideLayers() {
  tiles.forEach((tile, index) => {
    tile.classList.remove('entering', 'leaving');
    tile.hidden = index !== selected;
    tile.inert = index !== selected;
    tile.style.zIndex = '';
  });
}

function updateControls() {
  const [background, ink] = palette[selected];
  showcase.style.setProperty('--slide-bg', background);
  showcase.style.setProperty('--slide-ink', ink);
  counter.textContent = (selected + 1) + ' / ' + tiles.length;
  tabs.forEach((button, index) => button.setAttribute('aria-current', String(index === selected)));
}

function selectSlide(target, direction) {
  target = (target + tiles.length) % tiles.length;
  if (target === selected) return;
  clearTimeout(cleanupTimer);
  resetSlideLayers();
  const outgoing = tiles[selected];
  const shouldRestoreFocus = outgoing.contains(document.activeElement);
  selected = target;
  updateControls();
  if (!scrollMotion.matches) {
    resetSlideLayers();
  } else {
    const incoming = tiles[selected];
    showcase.style.setProperty('--direction', direction);
    showcase.style.setProperty('--wipe-left', direction > 0 ? '100%' : '0%');
    showcase.style.setProperty('--wipe-right', direction > 0 ? '0%' : '100%');
    outgoing.inert = true;
    outgoing.classList.add('leaving');
    incoming.hidden = false;
    incoming.inert = false;
    incoming.style.zIndex = '1';
    incoming.classList.add('entering');
    cleanupTimer = setTimeout(resetSlideLayers, 900);
  }
  if (shouldRestoreFocus) tiles[selected].focus();
}

controls.querySelector('[data-slide-prev]').addEventListener('click', () => selectSlide(selected - 1, -1));
controls.querySelector('[data-slide-next]').addEventListener('click', () => selectSlide(selected + 1, 1));
showcase.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  selectSlide(selected + direction, direction);
});
slideStage.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' && event.isPrimary) touchStart = event;
});
slideStage.addEventListener('pointercancel', () => { touchStart = undefined; });
slideStage.addEventListener('pointerup', event => {
  if (!touchStart || touchStart.pointerId !== event.pointerId) return;
  const dx = event.clientX - touchStart.clientX;
  const dy = event.clientY - touchStart.clientY;
  touchStart = undefined;
  if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  const direction = dx < 0 ? 1 : -1;
  suppressClickUntil = Date.now() + 350;
  selectSlide(selected + direction, direction);
});
slideStage.addEventListener('click', event => {
  if (event.detail > 0 && Date.now() < suppressClickUntil) event.preventDefault();
}, true);
showcase.classList.add('is-slider');
resetSlideLayers();
updateControls();
controls.hidden = false;

