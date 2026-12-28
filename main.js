const root = document.documentElement;
const themeToggle = document.querySelector('#theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');

themeToggle.addEventListener('click', () => {
  const dark = themeToggle.getAttribute('aria-pressed') !== 'true';
  root.dataset.theme = dark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeColor.content = getComputedStyle(root).getPropertyValue('--paper').trim();
});

const audio = document.querySelector('#audioPlayer');
const soundToggle = document.querySelector('#sound-toggle');

function syncSoundToggle() {
  soundToggle.setAttribute('aria-pressed', String(!audio.paused));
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

const links = [...document.querySelectorAll('.site-nav a')];
const sections = links.map(link => document.querySelector(link.hash));
const header = document.querySelector('.site-header');

let currentLink = links[0];
let scrollFrame;

function updateNavigation() {
  scrollFrame = undefined;
  const boundary = header.getBoundingClientRect().bottom + 24;
  let nextLink = links[0];

  for (const [index, section] of sections.entries()) {
    if (section.getBoundingClientRect().top > boundary) break;
    nextLink = links[index];
  }

  if (currentLink !== nextLink) {
    currentLink.removeAttribute('aria-current');
    nextLink.setAttribute('aria-current', 'location');
    currentLink = nextLink;
  }
}

function scheduleNavigationUpdate() {
  if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', scheduleNavigationUpdate, { passive: true });
window.addEventListener('resize', scheduleNavigationUpdate);
scheduleNavigationUpdate();
