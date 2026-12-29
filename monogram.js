// One continuous stroke. The upper arches form an M, the return stroke a W.
function mountSculpture() {
  const canvas = document.querySelector('.sculpture canvas');
  const poster = canvas.previousElementSibling;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  if (!motion.matches) {
    motion.addEventListener('change', mountSculpture, { once: true });
    return;
  }

  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  const size = Math.min(1024, Math.ceil(canvas.parentElement.clientWidth * Math.max(devicePixelRatio, 1.35)));
  canvas.width = canvas.height = size;

  const vertex = `#version 300 es
    precision highp float;
    uniform vec2 tilt;
    uniform bool reflected;
    out vec3 normal, position;
    const float tau = 6.2831853;

    vec3 stroke(float t) {
      float y = .52*sin(3.*t) + .12*sin(t);
      return vec3(1.06*cos(t)+.22*y, y, .35*sin(2.*t)+.065*sin(t));
    }

    mat2 rotate(float a) {
      return mat2(cos(a),sin(a),-sin(a),cos(a));
    }

    void main() {
      if (reflected) {
        vec2 uv = vec2(gl_VertexID%2, gl_VertexID/2);
        position = vec3(uv,0.);
        gl_Position = vec4(2.*uv.x-1., .44*uv.y-1., 0., 1.);
        return;
      }
      int ring = gl_VertexID/49;
      float t = tau * float(ring)/256.;
      float s = tau * float(gl_VertexID%49)/48.;
      vec3 tangent = normalize(stroke(t+.001)-stroke(t-.001));
      vec3 u = normalize(cross(tangent,vec3(0,0,1)));
      vec3 v = cross(tangent,u);
      normal = u*cos(s)+v*sin(s);
      position = stroke(t) + normal*(.178+.025*cos(6.*t));
      position.yz = rotate(tilt.y)*position.yz;
      normal.yz = rotate(tilt.y)*normal.yz;
      position.xz = rotate(tilt.x)*position.xz;
      normal.xz = rotate(tilt.x)*normal.xz;
      position.xy = rotate(.1)*position.xy;
      normal.xy = rotate(.1)*normal.xy;
      vec3 p = position * .715;
      p.y += .165;
      gl_Position = vec4(p.xy,-p.z,1.);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec3 normal, position;
    uniform sampler2D lake;
    uniform sampler2D mirror;
    uniform bool reflected;
    uniform float time;
    out vec4 color;

    void main() {
      if (reflected) {
        // Trace the monogram in short broken bands on the water.
        float d = 1.-position.y;
        float row = d*130. + position.x*2.;
        float wave = sin(8.*row+time) + sin(1.8*row-time) + sin(.53*row+time*.54);
        vec2 uv = vec2(position.x+.014*wave, .8*d+.037*wave);
        vec4 sheen = texture(mirror, uv);
        color = sheen * (.36+.095*wave) * smoothstep(0., .65, position.y);
        return;
      }
      vec3 n=normalize(normal);
      vec3 eye=normalize(vec3(0,0,6)-position);
      vec3 r=reflect(-eye,n);
      vec2 uv=vec2(.5+.49*r.x,.69-.65*r.y);
      vec3 env=texture(lake,uv).rgb;
      vec3 chrome=env * vec3(.97,1.01,1.05);
      float strip = abs(dot(r,normalize(vec3(-.2,1.,.15))));
      chrome += vec3(.83,.89,.98)*(.82*smoothstep(.33,.36,strip)*(1.-smoothstep(.38,.59,strip)) + .2*pow(strip,6.));
      float side=dot(r,normalize(vec3(-.7,.4,-.6)));
      chrome+=vec3(.96,.98,1.)*smoothstep(.86,.94,side);
      chrome+=vec3(1.,.81,.59)*smoothstep(.89,.99,dot(r,normalize(vec3(.9,.13,-.55))));
      chrome+=.48*pow(1.-max(dot(n,eye),0.),4.);
      chrome*=smoothstep(-.7,.19,position.z)*.78+.22;
      color=vec4(chrome,1.);
    }`;

  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  // Connect the rings sampled by the vertex shader, including each ring's seam.
  const faces = [];
  for (let i = 0; i < 256; i++) {
    for (let j = 0; j < 48; j++) {
      const a = i * 49 + j;
      faces.push(a, a + 1, a + 49, a + 1, a + 50, a + 49);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);

  const tilt = gl.getUniformLocation(program, 'tilt');
  const reflection = gl.getUniformLocation(program, 'reflected');
  const time = gl.getUniformLocation(program, 'time');

  const mirrorHeight = Math.ceil(size * .32);
  gl.uniform1i(gl.getUniformLocation(program, 'mirror'), 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, mirrorHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);

  function draw(x, y, seconds) {
    gl.viewport(0, 0, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(tilt, x, y);
    gl.uniform1f(time, seconds);
    gl.uniform1i(reflection, 0);
    gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, Math.floor(size * .22), size, mirrorHeight);
    gl.uniform1i(reflection, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.activeTexture(gl.TEXTURE0);
  }

  const lake = new Image();
  lake.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lake);
    gl.generateMipmap(gl.TEXTURE_2D);
    animate();
  };
  lake.src = 'src/webp/blue-hour.webp';

  function animate() {
    const hero = canvas.closest('.hero');
    let visible = false;
    let slowFrames = 0;
    let frame, last;
    let elapsed = 0;
    let pointerX = 0, pointerY = 0;
    let x = 0, y = 0;

    // A single slow turn on arrival. After settling, draw only in response to input.
    function render(now) {
      frame = null;
      // Retain the CSS animation alone if the GPU consistently misses 20 fps.
      slowFrames = now - last > 50 ? slowFrames + 1 : 0;
      if (slowFrames === 3) {
        canvas.hidden = true;
        poster.hidden = false;
        return;
      }
      const dt = Math.max(0, Math.min(64, now - last));
      last = now;
      elapsed += dt;
      const angle = Math.PI * Math.min(1, elapsed / 3600);
      const turn = Math.sin(angle) ** 2;
      const scroll = Math.min(1, window.scrollY / window.innerHeight);
      const dx = pointerX - x;
      const dy = pointerY + scroll * .38 - y;
      const ease = 1 - Math.exp(-dt / 145);
      x += dx * ease;
      y += dy * ease;
      draw(-.22 + x + .16 * turn, .24 + y, elapsed / 770);
      if (canvas.hidden) {
        canvas.hidden = false;
        poster.hidden = true;
      }
      if (elapsed < 3600 || Math.abs(dx) + Math.abs(dy) > .0004) {
        frame = requestAnimationFrame(render);
      }
    }

    function requestRender() {
      if (slowFrames === 3 || frame || !visible || !motion.matches || document.hidden || gl.isContextLost()) return;
      last = performance.now();
      frame = requestAnimationFrame(render);
    }

    function sync() {
      if (!motion.matches || gl.isContextLost()) {
        canvas.hidden = true;
        poster.hidden = false;
      }
      if (!visible || !motion.matches || document.hidden || gl.isContextLost()) {
        cancelAnimationFrame(frame);
        frame = null;
      } else {
        requestRender();
      }
    }

    hero.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      pointerX = .44 * (event.clientX / innerWidth - .5);
      pointerY = .32 * (event.clientY / innerHeight - .5);
      requestRender();
    });
    hero.addEventListener('pointerleave', () => {
      pointerX = pointerY = 0;
      requestRender();
    });
    window.addEventListener('scroll', requestRender, { passive: true });
    document.addEventListener('visibilitychange', sync);
    canvas.addEventListener('webglcontextlost', sync);
    motion.addEventListener('change', sync);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas.parentElement);
  }
}

mountSculpture();
