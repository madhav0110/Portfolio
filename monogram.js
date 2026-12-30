// Both initials are cut from the same plane. Each point has a miter vector for
// the inset rings that build up the polished bevel on each side of the letters.
(() => {
  const contours = [
    [[0,100],[6,0],[30,0],[53,52],[75,0],[96,0],[117,100],[93,100],[82,41],[61,86],[45,86],[26,43],[23,100]],
    [[101,0],[125,0],[138,61],[156,0],[176,0],[193,61],[206,0],[230,0],[205,100],[181,100],[166,45],[150,100],[123,100]]
  ].map(bevelPath);
  const profile = [[4,16],[3.5,15.95],[3,15.75],[.5,13],[0,12],[0,-12],[.5,-13],[3,-15.75],[3.5,-15.95],[4,-16]];
  const finishes = [
    ['#060a0f','#182231','#4c5c70','#8e9eaf','#cbd6e0','#ffffff'],
    ['#160e07','#422409','#8b521e','#c58c4b','#ffd592','#fff8e2'],
    ['#020305','#070b10','#1c232e','#3c4554','#798698','#d2dceb']
  ];

  function bevelPath(outline) {
    const normals = outline.map(([x, y], i) => {
      const [x2, y2] = outline[(i + 1) % outline.length];
      const len = Math.hypot(x2 - x, y2 - y);
      return [(y - y2) / len, (x2 - x) / len];
    });

    return outline.map(([x, y], i) => {
      const [a, b] = normals[(i + normals.length - 1) % normals.length];
      const [c, d] = normals[i];
      const miter = 1 + a * c + b * d;
      return [x - 115, y - 50, (a + c) / miter, (b + d) / miter];
    });
  }

  const model = document.querySelector('.sculpture');
  const canvas = model.querySelector('canvas');
  const source = document.createElement('canvas');
  const ctx = source.getContext('2d');
  const output = canvas.getContext('2d');
  if (!ctx || !output) return;

  let finish = 0;

  function metal(x, y, x2, y2, stops) {
    const gradient = ctx.createLinearGradient(x, y, x2, y2);
    for (let i = 0; i < stops.length; i += 2) {
      gradient.addColorStop(stops[i], finishes[finish][stops[i + 1]]);
    }
    return gradient;
  }

  function paint(points, shading, rim = shading) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = shading;
    ctx.fill();
    ctx.lineWidth = .25;
    ctx.strokeStyle = rim;
    ctx.stroke();
  }

  // Pairs of distance along the edge and brightness in the chosen metal.
  function highlights(layer, up) {
    switch (layer) {
      case 1: return [0,2, .36,5, .6,4, 1,5];
      case 2: return up ? [0,5, .5,5, 1,4] : [0,4, .4,3, .56,2, .81,1, 1,3];
      case 3: return up ? [0,3, .28,5, .7,4, 1,3] : [0,1, .3,2, .6,1, .85,0, 1,2];
      case 4: return [0,1, .2,2, .55,4, .7,3, 1,4];
      default: return up
        ? [0,3, .21,5, .37,4, .67,3, .76,2, 1,3]
        : [0,2, .1,4, .19,2, .37,0, .48,1, .57,3, .6,4, .62,3, .7,1, .86,0, 1,2];
    }
  }

  function render(yaw, pitch) {
    const w = source.width;
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const light = 50 * Math.sin(yaw + .28);

    function drawLetter(contour) {
      const rings = profile.map(([inset, depth]) => contour.map(([x, y, dx, dy]) => {
        x += inset * dx;
        y += inset * dy;
        const u = x * ca + depth * sa;
        const v = depth * ca - x * sa;
        const z = v * cp + y * sp;
        const scale = 620 / (620 - z);
        return [u * scale, (y * cp - v * sp) * scale, z];
      }));

      // Cull the back-facing facets and paint the visible ones far to near.
      const sides = [];
      for (let i = 0; i < contour.length; i++) {
        const j = (i + 1) % contour.length;
        for (let k = 1; k < rings.length; k++) {
          const a = rings[k - 1][i], b = rings[k][i], c = rings[k][j], d = rings[k - 1][j];
          if ((b[0]-a[0]) * (d[1]-a[1]) <= (b[1]-a[1]) * (d[0]-a[0])) continue;
          sides.push({quad: [a,b,c,d], depth: a[2]+b[2]+c[2]+d[2], layer: Math.min(k, rings.length-k)});
        }
      }
      sides.sort((a, b) => a.depth - b.depth);
      for (const {quad, layer} of sides) {
        const [a, , , d] = quad;
        const lit = (d[0] - a[0]) * ca > 0;
        paint(quad, metal(a[0], a[1], d[0], d[1], highlights(layer, lit)));
      }

      // A thin line of sky separates the bright and dark parts of the lake.
      if (Math.abs(ca * cp) > 16 / 620) {
        const face = ca > 0 ? rings[0] : rings.at(-1);
        const shine = metal(-40+light, -74+28*sp, 21+light, 60+28*sp,
          [0,5, .12,4, .36,3, .465,4, .53,5, .55,4, .565,3, .58,2, .635,1, .79,2, .92,4, 1,5]);
        paint(face, shine, finishes[finish][4]);
      }
    }

    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.scale(w / 266, w / 266);
    ctx.translate(133, 109);
    ctx.rotate(-.056);
    const first = sa > 0 ? 1 : 0;
    drawLetter(contours[first]);
    drawLetter(contours[1 - first]);
    ctx.restore();

    output.clearRect(0, 0, w, w);
    output.drawImage(source, 0, 0);
    // Sample the actual rotated letters so the water follows every gesture.
    const band = Math.ceil(w / 440);
    for (let i = 0; i < w * .22; i += band) {
      const ripple = Math.sin(i * 5.1) + Math.cos(i * .83 + yaw) + Math.sin(i * .24);
      output.globalAlpha = (.30 + .085 * ripple) * (1 - i / (w * .22));
      const row = w * .72 - i * 1.7 + ripple * 4;
      output.drawImage(source, 0, row, w, band, ripple * w * .013, w * .75 + i, w, band);
    }
    output.globalAlpha = 1;
  }

  const rotator = model.querySelector('.rotator');
  const input = rotator.querySelector('input');
  const turn = model.querySelector('.turn');
  const hint = turn.querySelector('span');
  const swatches = model.querySelectorAll('.finishes button');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const rad = Math.PI / 180;
  let degrees = 0;
  let drag;
  let frame;
  let lean = 0;
  let pan = 0;

  function draw(angle) {
    render(.25 + angle * rad + pan, -.19 + lean);
  }

  function update(angle, spinning = false) {
    degrees = angle;
    input.value = angle;
    input.setAttribute('aria-valuetext', input.value + ' degrees');
    if (!spinning) {
      const reset = input.valueAsNumber % 360 !== 0;
      const text = reset ? 'Reset view' : 'Drag to rotate';
      if (hint.textContent !== text) {
        hint.textContent = text;
        turn.setAttribute('aria-label', reset ? 'Reset view of the MW monogram' : 'Spin the MW monogram. Drag to rotate.');
      }
    }
    draw(angle);
  }

  function spin() {
    cancelAnimationFrame(frame);
    const home = degrees === 0 || degrees === 360;
    if (!motion.matches) {
      update(home ? 45 : 0);
      return;
    }
    const start = home ? 0 : degrees;
    const distance = home ? 360 : (start > 180 ? 360 : 0) - start;
    const duration = home ? 1250 : 500;
    const begin = performance.now();
    function step(now) {
      const t = Math.min(1, Math.max(0, (now - begin) / duration));
      if (t === 1) return update(0);
      const eased = .5 - .5 * Math.cos(Math.PI * t);
      update(start + distance * eased, true);
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }

  // The camera follows the pointer and scroll independently of the chosen angle.
  let cameraFrame;
  let cursorX = 0, cursorY = 0;
  function moveCamera() {
    cameraFrame = null;
    const progress = Math.min(1, Math.max(0, scrollY / innerHeight));
    const dx = cursorX + progress * .58 - pan;
    const dy = cursorY - progress * .17 - lean;
    pan += dx * .18;
    lean += dy * .18;
    draw(degrees);
    if (Math.abs(dx) + Math.abs(dy) > .001) requestCamera();
  }

  function requestCamera() {
    if (motion.matches && !cameraFrame) cameraFrame = requestAnimationFrame(moveCamera);
  }

  window.addEventListener('scroll', () => {
    if (scrollY < innerHeight) requestCamera();
  }, {passive: true});
  rotator.addEventListener('pointerleave', () => {
    cursorX = cursorY = 0;
    requestCamera();
  });

  // Handle gestures on the surface. A native range would jump to the absolute
  // touch position on mobile, while a rotation needs the distance travelled.
  rotator.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    input.focus({preventScroll: true});
    rotator.setPointerCapture(event.pointerId);
    cancelAnimationFrame(frame);
    drag = {id: event.pointerId, x: event.clientX, start: degrees, moved: false};
  });

  rotator.addEventListener('pointermove', event => {
    if (!drag && motion.matches && event.pointerType === 'mouse') {
      const box = rotator.getBoundingClientRect();
      cursorX = (event.clientX - box.left - box.width / 2) / box.width * .28;
      cursorY = (event.clientY - box.top - box.height / 2) / box.height * .25;
      requestCamera();
    }
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 4) return;
    drag.moved = true;
    const angle = drag.start + dx * 360 / input.clientWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => update((angle % 360 + 360) % 360));
  });

  rotator.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId && !drag.moved) spin();
  });
  rotator.addEventListener('lostpointercapture', () => { drag = null; });
  input.addEventListener('input', () => {
    cancelAnimationFrame(frame);
    update(input.valueAsNumber);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      spin();
    }
  });
  turn.addEventListener('click', spin);
  motion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(cameraFrame);
    cameraFrame = null;
    cursorX = cursorY = pan = lean = 0;
    update(0);
  });
  swatches.forEach((button, index) => button.addEventListener('click', () => {
    finish = index;
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch === button));
    draw(degrees);
  }));

  function resize() {
    const size = Math.min(1200, Math.ceil(model.clientWidth * Math.min(2, Math.max(1.5, devicePixelRatio))));
    if (source.width === size && source.height === size) return;
    source.width = source.height = canvas.width = canvas.height = size;
    draw(degrees);
  }
  resize();
  model.querySelector('img').hidden = true;
  canvas.hidden = input.hidden = model.querySelector('.model-tools').hidden = false;
  new ResizeObserver(resize).observe(model);
})();
