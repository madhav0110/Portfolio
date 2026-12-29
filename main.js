const root = document.documentElement;
const themeToggle = document.querySelector('#theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

function switchTheme() {
  const light = root.dataset.theme !== 'light';
  root.dataset.theme = light ? 'light' : 'dark';
  themeToggle.setAttribute('aria-pressed', String(light));
  themeToggle.title = light ? 'Dark mode' : 'Light mode';
  themeColor.content = getComputedStyle(root).getPropertyValue('--paper').trim();
}

themeToggle.addEventListener('click', () => {
  if (document.startViewTransition && motion.matches) {
    document.startViewTransition(switchTheme);
  } else {
    switchTheme();
  }
});

const audio = document.querySelector('#audioPlayer');
const soundToggle = document.querySelector('#sound-toggle');

function syncSoundToggle() {
  const playing = !audio.paused && !audio.error;
  soundToggle.setAttribute('aria-pressed', String(playing));
  soundToggle.title = playing ? 'Pause music' : 'Play music';
}

soundToggle.addEventListener('click', async () => {
  if (audio.paused) {
    try {
      await audio.play();
    } catch {
      syncSoundToggle();
    }
  } else {
    audio.pause();
  }
});

audio.addEventListener('play', syncSoundToggle);
audio.addEventListener('pause', syncSoundToggle);
audio.addEventListener('error', syncSoundToggle);
document.querySelector('.site-controls').hidden = false;

const nav = document.querySelector('.site-nav');
const links = [...nav.querySelectorAll('a')];
const sections = links.map(link => document.querySelector(link.hash));
const header = document.querySelector('.site-header');
let currentLink = links[0];
let scrollFrame;

function moveMarker() {
  const center = currentLink.offsetLeft + currentLink.offsetWidth / 2;
  nav.style.setProperty('--marker', center + 'px');
}

function updateNavigation() {
  scrollFrame = undefined;
  const boundary = header.getBoundingClientRect().bottom + 24;
  let nextLink = links[0];

  for (const [index, section] of sections.entries()) {
    if (section.getBoundingClientRect().top > boundary) break;
    nextLink = links[index];
  }

  header.classList.toggle('scrolled', window.scrollY > 0);
  if (currentLink !== nextLink) {
    currentLink.removeAttribute('aria-current');
    nextLink.setAttribute('aria-current', 'location');
    currentLink = nextLink;
    moveMarker();
  }
}

function scheduleNavigationUpdate() {
  if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', scheduleNavigationUpdate, { passive: true });
window.addEventListener('resize', scheduleNavigationUpdate);
new ResizeObserver(moveMarker).observe(nav);
document.fonts.ready.then(moveMarker);
updateNavigation();

const hero = document.querySelector('.hero');
const portrait = hero.querySelector('.portrait');
const eyes = document.querySelector('.eyes');
const pointerMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

function movePortrait(event) {
  portrait.style.setProperty('--dx', 2 * event.clientX / innerWidth - 1);
  portrait.style.setProperty('--dy', 2 * event.clientY / innerHeight - 1);
}

function resetPortrait() {
  portrait.style.removeProperty('--dx');
  portrait.style.removeProperty('--dy');
}

function followPointer(event) {
  eyes.style.setProperty('--look-x', (event.clientX / innerWidth - 0.5) * 75 + '%');
  eyes.style.setProperty('--look-y', (event.clientY / innerHeight - 0.5) * 50 + '%');
}

function syncPointerMotion() {
  if (pointerMotion.matches) {
    hero.addEventListener('pointermove', movePortrait);
    hero.addEventListener('pointerleave', resetPortrait);
  } else {
    hero.removeEventListener('pointermove', movePortrait);
    hero.removeEventListener('pointerleave', resetPortrait);
    resetPortrait();
    eyes.style.removeProperty('--look-x');
    eyes.style.removeProperty('--look-y');
  }
  if (pointerMotion.matches && eyes.classList.contains('in-view')) {
    window.addEventListener('pointermove', followPointer);
  } else {
    window.removeEventListener('pointermove', followPointer);
  }
}

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    entry.target.classList.toggle('in-view', entry.isIntersecting);
  }
  syncPointerMotion();
});

pointerMotion.addEventListener('change', syncPointerMotion);
visibility.observe(portrait);
visibility.observe(eyes);
