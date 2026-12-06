// Hero: a hanging, gathered cloth simulated with Verlet physics and drawn with raw WebGL.
// No library, ~10 KB. Reacts to mouse and touch, pauses when off screen.

const VS = `
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec2 aUv;
uniform mat4 uProj;
uniform mat4 uView;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vP;
void main() {
  vN = aNor;
  vUv = aUv;
  vP = aPos;
  gl_Position = uProj * uView * vec4(aPos, 1.0);
}`;

const FS = `
precision mediump float;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vP;
uniform vec3 uCam;
uniform vec2 uSize;
uniform float uCells;
uniform float uTime;

const vec3 MADDER = vec3(0.49, 0.12, 0.18);
const vec3 INDIGO = vec3(0.14, 0.12, 0.33);
const vec3 PLUM   = vec3(0.30, 0.12, 0.26);
const vec3 GOLD   = vec3(0.85, 0.64, 0.26);
const vec3 CREAM  = vec3(0.95, 0.92, 0.86);

float band(float x, float a, float b, float w) { return smoothstep(a - w, a, x) - smoothstep(b, b + w, x); }

void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;

  vec2 q = vUv * uSize * uCells;
  // alternate rows offset, like hand block printing
  q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
  vec2 f = fract(q) - 0.5;

  // 8-point star medallion (ajrak-inspired) built from two diamonds
  float d1 = abs(f.x) + abs(f.y);
  vec2 r = vec2(f.x + f.y, f.x - f.y) * 0.7071;
  float d2 = max(abs(r.x), abs(r.y)) * 1.12;
  float star = min(d1, d2);
  float outline = band(star, 0.255, 0.285, 0.02);
  float inner = 1.0 - smoothstep(0.10, 0.12, star);
  float dotC = 1.0 - smoothstep(0.035, 0.05, length(f));
  float corner = 1.0 - smoothstep(0.06, 0.08, length(abs(f) - 0.5));
  float motif = clamp(outline + dotC + corner * 0.9, 0.0, 1.0);

  // twill weave micro-texture
  float t = fract(q.x * 16.0 + floor(q.y * 16.0) * 0.25);
  float ridge = smoothstep(0.0, 0.5, t) * smoothstep(1.0, 0.5, t);
  n = normalize(n + vec3(ridge - 0.5, (ridge - 0.5) * 0.6, 0.0) * 0.12);

  // dyed base: madder → plum → indigo across the cloth
  float g = clamp(vUv.x * 0.9 + vUv.y * 0.35 + sin(vUv.y * 5.0 + vUv.x * 3.0) * 0.06, 0.0, 1.0);
  vec3 base = mix(MADDER, PLUM, smoothstep(0.1, 0.55, g));
  base = mix(base, INDIGO, smoothstep(0.5, 1.0, g));
  base = mix(base, PLUM * 0.7, inner * 0.6);
  vec3 col = mix(base, GOLD, motif * 0.38);
  col *= 0.88 + ridge * 0.2;

  // lighting: warm key, cool fill, velvet sheen, zari (gold thread) glints
  vec3 V = normalize(uCam - vP);
  vec3 L1 = normalize(vec3(-0.5, 0.75, 0.7));
  vec3 L2 = normalize(vec3(0.8, -0.1, 0.45));
  float dif1 = max((dot(n, L1) + 0.35) / 1.35, 0.0);
  float dif2 = max(dot(n, L2), 0.0);
  vec3 light = vec3(1.0, 0.9, 0.78) * dif1 * 1.05 + vec3(0.45, 0.55, 0.85) * dif2 * 0.35 + vec3(0.12, 0.1, 0.16);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 2.4);
  vec3 H = normalize(L1 + V);
  float spec = pow(max(dot(n, H), 0.0), 28.0);
  col = col * light + rim * mix(vec3(0.55, 0.3, 0.35), GOLD, 0.35) * 0.5 + spec * mix(vec3(0.12), GOLD * 1.4, motif);

  // depth falloff for folds
  col *= 0.6 + 0.4 * smoothstep(-0.45, 0.15, vP.z);
  gl_FragColor = vec4(col, 1.0);
}`;

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(ex, ey, ez, tx, ty, tz) {
  let zx = ex - tx, zy = ey - ty, zz = ez - tz;
  let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; // up=(0,1,0) × z
  l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * ex + xy * ey + xz * ez), -(yx * ex + yy * ey + yz * ez), -(zx * ex + zy * ey + zz * ez), 1]);
}

export function initHeroCloth(canvas, { reduceMotion = false, lowPower = false } = {}) {
  const gl = canvas.getContext('webgl', { antialias: !lowPower, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) return false;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const loc = (n) => gl.getUniformLocation(prog, n);
  const U = { proj: loc('uProj'), view: loc('uView'), cam: loc('uCam'), size: loc('uSize'), cells: loc('uCells'), time: loc('uTime') };
  const A = { pos: gl.getAttribLocation(prog, 'aPos'), nor: gl.getAttribLocation(prog, 'aNor'), uv: gl.getAttribLocation(prog, 'aUv') };
  const bPos = gl.createBuffer(), bNor = gl.createBuffer(), bUv = gl.createBuffer(), bIdx = gl.createBuffer();
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.078, 0.071, 0.169, 1);

  const D = 3, FOV = 40 * Math.PI / 180;
  const halfH = D * Math.tan(FOV / 2);
  let halfW, NX, NY, N, pos, prev, inv, cons, nor, idxCount, Wc, Hc;
  let iterations = lowPower ? 2 : 4;
  let dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
  let builtWidth = 0;

  function build() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const aspect = w / h;
    halfW = halfH * aspect;
    Wc = 2 * halfW * 1.3 + 0.4;
    Hc = 2 * halfH * 1.3;
    const mobile = w < 760;
    const budget = lowPower ? 520 : mobile ? 950 : 1700;
    NX = Math.max(14, Math.round(Math.sqrt(budget * Wc / Hc)));
    NY = Math.max(12, Math.round(budget / NX));
    N = NX * NY;
    pos = new Float32Array(N * 3); prev = new Float32Array(N * 3); inv = new Float32Array(N); nor = new Float32Array(N * 3);
    const uv = new Float32Array(N * 2);
    const dx = Wc / (NX - 1), dy = Hc / (NY - 1);
    const top = halfH * 1.1;
    const pinEvery = Math.max(3, Math.round(NX / (mobile ? 6 : 11)));
    const gather = 0.66;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      const x = -Wc / 2 + i * dx, y = top - j * dy;
      const z = Math.sin(i * 0.9) * 0.02 + Math.sin(j * 0.3 + i * 0.2) * 0.01;
      pos.set([x, y, z], k * 3);
      uv[k * 2] = i / (NX - 1); uv[k * 2 + 1] = j / (NY - 1);
      inv[k] = 1;
      if (j === 0 && (i % pinEvery === 0 || i === NX - 1)) {
        inv[k] = 0;
        pos[k * 3] = x * gather; // gathered: pins closer than the cloth width → folds
        pos[k * 3 + 2] = (Math.floor(i / pinEvery) % 2 ? -0.06 : 0.06);
      }
    }
    prev.set(pos);
    // constraints: structural, shear, bend  [a, b, rest]
    const c = [];
    const add = (a, b) => c.push(a, b, 0);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      if (i < NX - 1) add(k, k + 1);
      if (j < NY - 1) add(k, k + NX);
      if (i < NX - 1 && j < NY - 1) { add(k, k + NX + 1); add(k + 1, k + NX); }
      if (i < NX - 2) add(k, k + 2);
      if (j < NY - 2) add(k, k + 2 * NX);
    }
    cons = new Float32Array(c);
    for (let m = 0; m < cons.length; m += 3) {
      const a = cons[m] * 3, b = cons[m + 1] * 3;
      // rest lengths from the flat grid (not the gathered pins)
      const ia = cons[m] % NX, ja = (cons[m] / NX) | 0, ib = cons[m + 1] % NX, jb = (cons[m + 1] / NX) | 0;
      cons[m + 2] = Math.hypot((ib - ia) * dx, (jb - ja) * dy);
      void a; void b;
    }
    const idx = new Uint16Array((NX - 1) * (NY - 1) * 6);
    let p = 0;
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const k = j * NX + i;
      idx[p++] = k; idx[p++] = k + NX; idx[p++] = k + 1;
      idx[p++] = k + 1; idx[p++] = k + NX; idx[p++] = k + NX + 1;
    }
    idxCount = idx.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, bUv); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, pos.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.bufferData(gl.ARRAY_BUFFER, nor.byteLength, gl.DYNAMIC_DRAW);
    gl.uniform2f(U.size, Wc, Hc);
    gl.uniform1f(U.cells, (mobile ? 6 : 13) / (2 * halfW));
    builtWidth = w;
    for (let s = 0; s < (lowPower ? 50 : 90); s++) step(1 / 60, s * 0.016);
  }

  // pointer (world coords on z=0 plane)
  const ptr = { x: 0, y: 0, vx: 0, vy: 0, active: false, last: 0, boost: 0 };
  let camX = 0, camY = 0;
  function setPointer(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const nx = ((cx - r.left) / r.width) * 2 - 1, ny = -(((cy - r.top) / r.height) * 2 - 1);
    const x = nx * halfW, y = ny * halfH;
    const now = performance.now();
    if (ptr.active && now - ptr.last < 100) { ptr.vx = (x - ptr.x); ptr.vy = (y - ptr.y); }
    ptr.x = x; ptr.y = y; ptr.active = true; ptr.last = now;
    kick();
  }
  const hero = canvas.parentElement;
  hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') setPointer(e.clientX, e.clientY); }, { passive: true });
  hero.addEventListener('pointerdown', (e) => { setPointer(e.clientX, e.clientY); ptr.boost = 1; }, { passive: true });
  hero.addEventListener('pointerleave', () => { ptr.active = false; });
  hero.addEventListener('touchstart', (e) => { const t = e.touches[0]; setPointer(t.clientX, t.clientY); ptr.boost = 1; }, { passive: true });
  hero.addEventListener('touchmove', (e) => { const t = e.touches[0]; setPointer(t.clientX, t.clientY); }, { passive: true });
  hero.addEventListener('touchend', () => { ptr.active = false; }, { passive: true });

  const G = -6.5, DAMP = 0.982;
  function step(dt, t) {
    const dt2 = dt * dt;
    const wind = reduceMotion ? 0 : 1;
    const pr = 0.38, pr2 = pr * pr;
    const pactive = ptr.active && performance.now() - ptr.last < 1600;
    const speed = Math.min(Math.hypot(ptr.vx, ptr.vy) * 30, 3);
    for (let k = 0; k < N; k++) {
      if (!inv[k]) continue;
      const o = k * 3;
      const x = pos[o], y = pos[o + 1], z = pos[o + 2];
      const wz = wind * (Math.sin(t * 0.8 + x * 1.4) * 0.55 + Math.sin(t * 1.7 + y * 2.3 + x * 0.6) * 0.35 + Math.sin(t * 0.37 - x * 0.5) * 0.4) * 1.5;
      const wx = wind * Math.sin(t * 0.5 + y * 1.1) * 0.35;
      pos[o] = x + (x - prev[o]) * DAMP + wx * dt2;
      pos[o + 1] = y + (y - prev[o + 1]) * DAMP + G * dt2;
      pos[o + 2] = z + (z - prev[o + 2]) * DAMP + wz * dt2;
      prev[o] = x; prev[o + 1] = y; prev[o + 2] = z;
      if (pactive) {
        const ddx = pos[o] - ptr.x, ddy = pos[o + 1] - ptr.y, d2 = ddx * ddx + ddy * ddy;
        if (d2 < pr2) {
          const f = 1 - Math.sqrt(d2) / pr, ff = f * f;
          pos[o + 2] -= ff * (0.006 + speed * 0.01 + ptr.boost * 0.04);
          pos[o] += ptr.vx * ff * 0.25;
          pos[o + 1] += ptr.vy * ff * 0.25;
        }
      }
    }
    ptr.vx *= 0.85; ptr.vy *= 0.85; ptr.boost *= 0.8;
    for (let it = 0; it < iterations; it++) {
      for (let m = 0; m < cons.length; m += 3) {
        const a = cons[m], b = cons[m + 1], wa = inv[a], wb = inv[b], ws = wa + wb;
        if (!ws) continue;
        const ao = a * 3, bo = b * 3;
        const dx = pos[bo] - pos[ao], dy = pos[bo + 1] - pos[ao + 1], dz = pos[bo + 2] - pos[ao + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const diff = (d - cons[m + 2]) / (d * ws);
        pos[ao] += dx * diff * wa; pos[ao + 1] += dy * diff * wa; pos[ao + 2] += dz * diff * wa;
        pos[bo] -= dx * diff * wb; pos[bo + 1] -= dy * diff * wb; pos[bo + 2] -= dz * diff * wb;
      }
    }
  }

  function normals() {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      const l = (j * NX + Math.max(i - 1, 0)) * 3, r = (j * NX + Math.min(i + 1, NX - 1)) * 3;
      const u = (Math.max(j - 1, 0) * NX + i) * 3, d = (Math.min(j + 1, NY - 1) * NX + i) * 3;
      const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2];
      const bx = pos[u] - pos[d], by = pos[u + 1] - pos[d + 1], bz = pos[u + 2] - pos[d + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nor[k * 3] = nx / len; nor[k * 3 + 1] = ny / len; nor[k * 3 + 2] = nz / len;
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniformMatrix4fv(U.proj, false, perspective(FOV, w / h, 0.1, 20));
    // rebuild only when width changes a lot (mobile URL bar only changes height)
    if (!builtWidth || Math.abs(w - builtWidth) / builtWidth > 0.15) build();
  }

  function draw(t) {
    const tx = ptr.active ? ptr.x * 0.06 : 0, ty = ptr.active ? ptr.y * 0.04 : 0;
    camX += (tx - camX) * 0.05; camY += (ty - camY) * 0.05;
    gl.uniformMatrix4fv(U.view, false, lookAt(camX, camY, D, 0, 0, 0));
    gl.uniform3f(U.cam, camX, camY, D);
    gl.uniform1f(U.time, t);
    normals();
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(A.pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, bNor); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
    gl.vertexAttribPointer(A.nor, 3, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(A.nor);
    gl.bindBuffer(gl.ARRAY_BUFFER, bUv);
    gl.vertexAttribPointer(A.uv, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(A.uv);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
  }

  let running = false, visible = true, raf = 0, simT = 0, lastT = 0, acc = 0;
  let frames = 0, slowSum = 0, idleUntil = 0;
  function frame(now) {
    raf = 0;
    if (!running) return;
    const dtMs = lastT ? Math.min(now - lastT, 100) : 16;
    lastT = now;
    acc += dtMs / 1000;
    let steps = 0;
    while (acc >= 1 / 60 && steps < 2) { simT += 1 / 60; step(1 / 60, simT); acc -= 1 / 60; steps++; }
    if (steps === 2) acc = 0;
    draw(simT);
    // adapt: if the phone struggles, lower resolution and solver work
    if (frames < 90) {
      frames++; slowSum += dtMs;
      if (frames === 90 && slowSum / 90 > 30) {
        iterations = 2; dpr = Math.max(0.75, dpr * 0.7); builtWidth = 0; resize();
      }
    }
    if (reduceMotion && now > idleUntil) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || !visible || document.hidden) return;
    running = true; lastT = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  function kick() { if (reduceMotion) { idleUntil = performance.now() + 2500; start(); } }

  resize();
  draw(0);
  canvas.classList.add('ready');

  new IntersectionObserver((e) => { visible = e[0].isIntersecting; visible && !reduceMotion ? start() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : !reduceMotion && start()));
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (!running) draw(simT); }, 150); });
  if (!reduceMotion) start();
  return true;
}
