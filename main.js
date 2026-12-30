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

const eyes = document.querySelector('.eyes');

function followPointer(event) {
  eyes.style.setProperty('--look-x', (event.clientX / innerWidth - 0.5) * 75 + '%');
  eyes.style.setProperty('--look-y', (event.clientY / innerHeight - 0.5) * 50 + '%');
}

function syncEyes() {
  if (motion.matches && eyes.classList.contains('in-view')) {
    window.addEventListener('pointermove', followPointer);
  } else {
    window.removeEventListener('pointermove', followPointer);
    eyes.style.removeProperty('--look-x');
    eyes.style.removeProperty('--look-y');
  }
}

motion.addEventListener('change', syncEyes);
new IntersectionObserver(([entry]) => {
  eyes.classList.toggle('in-view', entry.isIntersecting);
  syncEyes();
}).observe(eyes);

function setupGallery() {
  const list = document.querySelector('.project-list');
  const projects = [...list.querySelectorAll('.project')];
  const selector = document.createElement('div');
  selector.className = 'project-selector';
  selector.setAttribute('role', 'group');
  selector.setAttribute('aria-label', 'Choose a project');
  const dialog = document.querySelector('.project-zoom');
  const expand = document.querySelector('#expand-preview').content.firstElementChild;
  let active = 0;

  function select(index) {
    if (index === active) return;
    projects[active].hidden = true;
    selector.children[active].setAttribute('aria-pressed', 'false');
    projects[index].style.setProperty('--from', index > active ? '1rem' : '-1rem');
    projects[index].hidden = false;
    selector.children[index].setAttribute('aria-pressed', 'true');
    active = index;
  }

  projects.forEach((project, index) => {
    const name = project.querySelector('h3').textContent;
    project.id = 'project-' + index;
    project.hidden = index !== 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.append(project.querySelector('.project-icon'), name);
    button.setAttribute('aria-controls', project.id);
    button.setAttribute('aria-pressed', String(index === 0));
    button.addEventListener('click', () => select(index));
    selector.append(button);

    const image = project.querySelector('.project-media img');
    if (!image || !dialog.showModal) return;
    const zoom = expand.cloneNode(true);
    zoom.setAttribute('aria-label', 'Enlarge ' + name + ' preview');
    image.parentElement.replaceWith(zoom);
    zoom.prepend(image);
    zoom.addEventListener('click', () => {
      const large = image.cloneNode();
      large.loading = 'eager';
      dialog.append(large);
      dialog.setAttribute('aria-label', name + ' preview');
      dialog.showModal();
    });
  });

  selector.addEventListener('keydown', event => {
    const direction = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    const current = [...selector.children].indexOf(event.target);
    select((current + direction + projects.length) % projects.length);
    selector.children[active].focus();
  });
  dialog.addEventListener('close', () => dialog.querySelector('img')?.remove());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  list.prepend(selector);
}

setupGallery();
