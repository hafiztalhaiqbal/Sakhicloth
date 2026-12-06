// 3D product viewer (Three.js). Loaded only when needed.
// Builds a separate shape per product type and wraps the product photo onto it as the fabric.
import * as THREE from './vendor/three.min.js';

const { OrbitControls } = THREE;
const TAU = Math.PI * 2;

// ---------- size parsing ----------
function inches(size, fallback) {
  const m = String(size || '').match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
  if (m) return [parseFloat(m[1]), parseFloat(m[2])];
  return fallback;
}
function bedScale(size) {
  const s = String(size || '').toLowerCase();
  if (/king/.test(s)) return 1.0;
  if (/queen/.test(s)) return 0.92;
  if (/double|full/.test(s)) return 0.86;
  if (/single|twin/.test(s)) return 0.55;
  const m = inches(size, null);
  return m ? Math.min(1.1, Math.max(0.45, m[0] / 108)) : 0.86;
}

// ---------- procedural fabric normal maps ----------
function heightToNormal(h, size, strength) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
    img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function weaveNormal() {
  const S = 128, cell = 8, h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
    const fx = (x % cell) / cell, fy = (y % cell) / cell;
    const over = (ci + cj) % 2 === 0;
    const warp = Math.sin(fx * Math.PI), weft = Math.sin(fy * Math.PI);
    h[y * S + x] = over ? warp * 0.8 + weft * 0.2 : weft * 0.8 + warp * 0.2;
  }
  return heightToNormal(h, S, 2.2);
}
function terryNormal() {
  const S = 128, h = new Float32Array(S * S);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 900; n++) {
    const cx = rnd() * S, cy = rnd() * S, r = 2 + rnd() * 2.5;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y);
      if (d > r) continue;
      const px = Math.floor(cx + x + S) % S, py = Math.floor(cy + y + S) % S;
      h[py * S + px] = Math.max(h[py * S + px], Math.cos((d / r) * Math.PI / 2));
    }
  }
  return heightToNormal(h, S, 1.6);
}
function basketTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a6434'; ctx.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const g = ctx.createLinearGradient(i * 16, j * 16, i * 16 + ((i + j) % 2 ? 16 : 0), j * 16 + ((i + j) % 2 ? 0 : 16));
    g.addColorStop(0, '#c9a165'); g.addColorStop(0.5, '#e2c189'); g.addColorStop(1, '#a57b43');
    ctx.fillStyle = g;
    ctx.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.55, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- geometry helpers ----------
// Assign UVs by dominant normal axis (box projection) so a photo wraps any shape.
function boxUV(geo, scale = 1) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale + 0.5; uv[i * 2 + 1] = v * scale + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Closed puffy cushion: rounded-rectangle outline, optional diamond quilting.
// Used for comforters, mattress and pillows.
function cushion({ w, l, top, bottom, seg = 64, quilt = 0, p = 6, edge = 0.35, sharp = 6 }) {
  const n = seg + 1;
  const pos = [], uv = [], idx = [];
  const surf = (sign, h) => {
    const base = pos.length / 3;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = i / seg * 2 - 1, v = j / seg * 2 - 1;
      const s = Math.max(Math.abs(u), Math.abs(v));
      let x = 0, z = 0;
      if (s > 0) {
        const dx = u / s, dz = v / s;
        const k = Math.pow(Math.pow(Math.abs(dx), p) + Math.pow(Math.abs(dz), p), -1 / p);
        x = dx * k * s; z = dz * k * s;
      }
      const fall = Math.pow(Math.max(0, 1 - Math.pow(s, sharp)), edge);
      let puff = 1;
      if (quilt) {
        const a = (u + 1) / 2, b = (v + 1) / 2;
        const q1 = (a + b) * quilt, q2 = (a - b) * quilt + 100;
        puff = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(Math.PI * q1) * Math.sin(Math.PI * q2)), 0.55);
      }
      pos.push(x * w / 2, sign * h * fall * (sign > 0 ? puff : 1), z * l / 2);
      uv.push((u + 1) / 2, sign > 0 ? 1 - (v + 1) / 2 : (v + 1) / 2);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * n + i, b = a + 1, c = a + n, d = c + 1;
      if (sign > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  };
  surf(1, top);
  surf(-1, bottom);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Grid surface whose vertices are placed by fn(u, v) -> [x, y, z]; u, v in [0,1].
function gridSurface(sx, sy, fn) {
  const g = new THREE.PlaneGeometry(1, 1, sx, sy);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = fn(uv.getX(i), 1 - uv.getY(i));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Cloth draped over a rectangle (bed) or a disc (basket): flat on top, curls over the edge, hangs with folds.
function drapePoint(hx, hz, top, rr, floor) {
  const ex = Math.max(Math.abs(hx.x) - hx.half, 0), ez = Math.max(Math.abs(hz.x) - hz.half, 0);
  const e = Math.hypot(ex, ez);
  if (e === 0) return [hx.x, top, hz.x];
  const dx = ex / e * Math.sign(hx.x), dz = ez / e * Math.sign(hz.x);
  const ox = Math.sign(hx.x) * Math.min(Math.abs(hx.x), hx.half), oz = Math.sign(hz.x) * Math.min(Math.abs(hz.x), hz.half);
  const arc = Math.PI / 2 * rr;
  let out, y;
  if (e < arc) { const a = e / rr; out = rr * Math.sin(a); y = top - rr + rr * Math.cos(a); }
  else { const hang = e - arc; out = rr + hang * 0.08; y = top - rr - hang; }
  if (floor != null && y < floor) { out += floor - y; y = floor; }
  return [ox + dx * out, y, oz + dz * out];
}

// ---------- the viewer ----------
export async function createViewer(canvas, { reduceMotion = false } = {}) {
  const lowPower = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 && innerWidth < 760);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1a30, 1.25));
  const key = new THREE.DirectionalLight(0xffe2bd, 2.4); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.1); rim.position.set(-4, 3, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffc6a8, 0.45); fill.position.set(-3, 1, 4); scene.add(fill);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minPolarAngle = Math.PI * 0.08;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 1.1;
  controls.addEventListener('start', () => { controls.autoRotate = false; syncSpin(); });

  const loader = new THREE.TextureLoader();
  const photoCache = new Map();
  const NORMALS = { weave: weaveNormal(), terry: terryNormal() };
  const basketTex = basketTexture();
  const shadowTex = shadowTexture();
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  function photo(url) {
    if (!photoCache.has(url)) {
      photoCache.set(url, new Promise((res, rej) => loader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = maxAniso;
        res(t);
      }, undefined, rej)));
    }
    return photoCache.get(url);
  }

  function fabric(tex, { repeat = [1, 1], normal = 'weave', nrep = 12, nscale = 0.5 } = {}) {
    const map = tex.clone();
    map.repeat.set(repeat[0], repeat[1]);
    map.needsUpdate = true;
    const nm = NORMALS[normal].clone();
    nm.repeat.set(nrep * repeat[0], nrep * repeat[1]);
    nm.needsUpdate = true;
    const opts = { map, normalMap: nm, normalScale: new THREE.Vector2(nscale, nscale), roughness: 0.88, metalness: 0, side: THREE.DoubleSide };
    return lowPower
      ? new THREE.MeshStandardMaterial(opts)
      : new THREE.MeshPhysicalMaterial({ ...opts, sheen: 0.5, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xfff0dc) });
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 0.6 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x3e271b, roughness: 0.55 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9d4cc, metalness: 0.9, roughness: 0.25 });

  // ---------- product builders ----------
  const builders = {
    towel(tex, size, pose) {
      const [w, h] = inches(size, [27, 54]);
      const g = new THREE.Group();
      if (pose === 'hanging') {
        const W = w * 0.02, L = h * 0.02, back = L * 0.42, rb = 0.035;
        const barY = L - back + 0.25;
        const geo = gridSurface(28, 90, (u, v) => {
          const x = (u - 0.5) * W, s = v * L;
          let y, z;
          if (s < back) { y = -(back - s); z = -rb - (back - s) * 0.04; }
          else if (s < back + Math.PI * rb) { const phi = -Math.PI / 2 + (s - back) / rb; z = rb * Math.sin(phi); y = rb * Math.cos(phi); }
          else { const d = s - back - Math.PI * rb; y = -d; z = rb + d * 0.05 + Math.sin(u * TAU * 2.2 + 0.6) * 0.018 * Math.min(d / 0.3, 1); }
          return [x, y + barY, z];
        });
        g.add(new THREE.Mesh(geo, fabric(tex, { repeat: [1, L / W], normal: 'terry', nrep: 10, nscale: 0.9 })));
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W + 0.4, 20), chrome);
        bar.rotation.z = Math.PI / 2; bar.position.y = barY; g.add(bar);
        for (const sx of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, barY, 16), chrome);
          post.position.set(sx * (W / 2 + 0.2), barY / 2, 0); g.add(post);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), chrome);
          foot.position.set(sx * (W / 2 + 0.2), 0.01, 0); g.add(foot);
        }
        return g;
      }
      // folded stack of three towels
      const s = 0.045, FW = Math.max(0.28, w * s * 0.5), FD = FW * 0.62, FH = 0.05 + w * 0.0011;
      const prof = new THREE.Shape();
      const r = FH / 4, rb = Math.min(0.02, FH / 3);
      prof.moveTo(-FD / 2 + rb, 0);
      prof.lineTo(FD / 2 - r, 0);
      prof.absarc(FD / 2 - r, r, r, -Math.PI / 2, Math.PI / 2, false);
      prof.lineTo(FD / 2 - r - 0.006, FH / 2);
      prof.absarc(FD / 2 - r, FH * 0.75, r, -Math.PI / 2, Math.PI / 2, false);
      prof.lineTo(-FD / 2 + rb, FH);
      prof.absarc(-FD / 2 + rb, FH - rb, rb, Math.PI / 2, Math.PI, false);
      prof.lineTo(-FD / 2, rb);
      prof.absarc(-FD / 2 + rb, rb, rb, Math.PI, Math.PI * 1.5, false);
      const geo = new THREE.ExtrudeGeometry(prof, { depth: FW, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.012, bevelSegments: 4, curveSegments: 10 });
      geo.rotateY(-Math.PI / 2);
      geo.translate(FW / 2, 0, 0);
      boxUV(geo, 1 / (FW * 1.1));
      const mat = fabric(tex, { repeat: [1, 1], normal: 'terry', nrep: 9 * FW, nscale: 1 });
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set((k - 1) * 0.012, k * (FH + 0.012) + 0.012, (k % 2 ? 1 : -1) * 0.01);
        m.rotation.y = [0.03, -0.05, 0.02][k];
        g.add(m);
      }
      return g;
    },

    comforter(tex, size) {
      const k = bedScale(size);
      const W = 0.9 + 0.9 * k, L = 2.0, T = 0.09;
      const geo = cushion({ w: W, l: L, top: T, bottom: T * 0.45, seg: lowPower ? 70 : 110, quilt: 6 * Math.max(W, L) / 2, p: 8, edge: 0.3, sharp: 10 });
      // soft drape: lift one corner, gentle wave
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        const cx = Math.max(0, x / (W / 2)), cz = Math.max(0, z / (L / 2));
        const lift = Math.pow(cx * cz, 2) * 0.28;
        p.setY(i, p.getY(i) + lift + Math.sin(x * 3.1 + z * 1.7) * 0.012);
      }
      geo.computeVertexNormals();
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, fabric(tex, { repeat: [W / 0.8, L / 0.8], normal: 'weave', nrep: 10, nscale: 0.35 }));
      m.position.y = T * 0.45 + 0.01;
      g.add(m);
      g.scale.setScalar(0.62);
      return g;
    },

    bedsheet(tex, size) {
      const k = bedScale(size);
      const W = 0.95 + 0.8 * k, L = 2.0, MT = 0.5, d = 0.32, rr = 0.06;
      const g = new THREE.Group();
      // frame
      const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.22, L + 0.1), wood);
      base.position.y = 0.2; g.add(base);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.07), woodDark);
        leg.position.set(sx * (W / 2), 0.05, sz * (L / 2)); g.add(leg);
      }
      const head = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.95, 0.08), wood);
      head.position.set(0, 0.47, -L / 2 - 0.06); g.add(head);
      const headPanel = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.55, 0.02), woodDark);
      headPanel.position.set(0, 0.6, -L / 2 - 0.015); g.add(headPanel);
      // mattress
      const mat = cushion({ w: W, l: L, top: 0.09, bottom: 0.09, seg: 24, p: 10, edge: 0.15, sharp: 14 });
      const mattress = new THREE.Mesh(mat, new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.95 }));
      mattress.position.y = 0.4; g.add(mattress);
      // sheet draped over the mattress
      const top = MT + 0.004;
      const sheet = gridSurface(lowPower ? 60 : 90, lowPower ? 70 : 110, (u, v) => {
        const x = (u - 0.5) * (W + 2 * d), z = -L / 2 + v * (L + d);
          const p = drapePoint({ x, half: W / 2 }, { x: z, half: L / 2 }, top, rr, 0.15);
        // folds along hanging edges
        const hang = Math.max(0, top - p[1]);
        const along = Math.abs(x) > W / 2 ? z : x;
        const f = Math.sin(along * 9 + 1.3) * 0.025 * Math.min(hang / 0.2, 1);
        if (Math.abs(x) > W / 2) p[0] += Math.sign(x) * f; else if (z > L / 2) p[2] += f;
        return p;
      });
      g.add(new THREE.Mesh(sheet, fabric(tex, { repeat: [(W + 2 * d) / 0.7, (L + d) / 0.7], normal: 'weave', nrep: 14, nscale: 0.3 })));
      // pillows with matching covers
      const n = k > 0.6 ? 2 : 1;
      const pw = n === 2 ? (W - 0.12) / 2 : W * 0.75;
      const pg = cushion({ w: pw, l: 0.42, top: 0.07, bottom: 0.05, seg: 36, p: 4, edge: 0.45, sharp: 4 });
      const pmat = fabric(tex, { repeat: [pw / 0.7, 0.6], normal: 'weave', nrep: 14, nscale: 0.3 });
      for (let i = 0; i < n; i++) {
        const pm = new THREE.Mesh(pg, pmat);
        pm.position.set(n === 2 ? (i - 0.5) * (pw + 0.05) : 0, top + 0.055, -L / 2 + 0.3);
        pm.rotation.x = -0.18;
        g.add(pm);
      }
      g.scale.setScalar(0.7);
      return g;
    },

    pona(tex, size) {
      const [a] = inches(size, [20, 20]);
      const S = a * 0.045, R = 0.3, H = 0.17;
      const g = new THREE.Group();
      // woven roti basket (chhabba)
      const prof = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(0.16 + (R - 0.16) * Math.pow(t, 0.6), t * H)); }
      prof.push(new THREE.Vector2(R + 0.015, H));
      const bt = basketTex.clone(); bt.repeat.set(10, 2); bt.needsUpdate = true;
      const basket = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.85, side: THREE.DoubleSide }));
      g.add(basket);
      // cloth over it: domed by the rotis, falls over the rim with folds
      const dome = 0.07;
      const cloth = gridSurface(lowPower ? 50 : 80, lowPower ? 50 : 80, (u, v) => {
        const x = (u - 0.5) * S, z = (v - 0.5) * S;
        const r = Math.hypot(x, z), th = Math.atan2(z, x);
        if (r < R) return [x, H + dome * (1 - (r / R) ** 2) + 0.012, z];
        const e = r - R, rr = 0.03, arc = Math.PI / 2 * rr;
        let out, y;
        if (e < arc) { const ang = e / rr; out = rr * Math.sin(ang); y = H + 0.012 - rr + rr * Math.cos(ang); }
        else { const hang = e - arc; out = rr + hang * 0.12 + Math.sin(th * 7) * 0.03 * Math.min(hang / 0.08, 1); y = H + 0.012 - rr - hang; }
        if (y < 0.004) { out += 0.004 - y; y = 0.004; }
        const rad = R + out;
        return [Math.cos(th) * rad, y, Math.sin(th) * rad];
      });
      g.add(new THREE.Mesh(cloth, fabric(tex, { repeat: [1, 1], normal: 'weave', nrep: 18, nscale: 0.35 })));
      g.scale.setScalar(1.25);
      return g;
    },
  };

  // ---------- scene management ----------
  const stageGroup = new THREE.Group();
  scene.add(stageGroup);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);

  let current = null, reqId = 0, fitDist = 3, appear = 1;
  const target = new THREE.Vector3();

  function dispose(obj) {
    obj.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => {
          if ([wood, woodDark, chrome].includes(m)) return;
          if (m.map) m.map.dispose();
          if (m.normalMap) m.normalMap.dispose();
          m.dispose();
        });
      }
    });
  }

  function frame(first) {
    const box = new THREE.Box3().setFromObject(stageGroup);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    target.copy(sphere.center);
    fitDist = sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.aspect < 1 ? 1.05 / Math.max(camera.aspect, 0.6) : 1.0);
    controls.minDistance = fitDist * 0.45;
    controls.maxDistance = fitDist * 1.8;
    const size = box.getSize(new THREE.Vector3());
    shadow.scale.set(size.x * 1.5 + 0.3, size.z * 1.5 + 0.3, 1);
    shadow.position.x = sphere.center.x; shadow.position.z = sphere.center.z;
    if (first) {
      const dir = new THREE.Vector3(0.75, 0.55, 1).normalize();
      camera.position.copy(target).addScaledVector(dir, fitDist);
    } else {
      const dir = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(target).addScaledVector(dir, fitDist);
    }
    controls.target.copy(target);
    controls.update();
  }

  let firstShow = true;
  async function show({ type, photo: url, size, pose }) {
    const my = ++reqId;
    const tex = await photo(url);
    if (my !== reqId) return;
    const build = builders[type] || builders.towel;
    const obj = build(tex, size, pose);
    if (current) { stageGroup.remove(current); dispose(current); }
    current = obj;
    stageGroup.add(obj);
    frame(firstShow);
    firstShow = false;
    appear = 0;
    wake();
  }

  // ---------- render loop (pauses when hidden) ----------
  let visible = true, raf = 0, needsRender = true;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (current) frame(false);
    needsRender = true;
    wake();
  }
  new ResizeObserver(resize).observe(canvas);

  function loop(now) {
    raf = -1; // mark "running" so change events inside this frame do not schedule a second loop
    if (!visible || document.hidden) { raf = 0; return; }
    let changed = controls.update();
    if (appear < 1) {
      appear = Math.min(1, appear + 0.06);
      const e = 1 - Math.pow(1 - appear, 3);
      stageGroup.scale.setScalar(0.94 + 0.06 * e);
      stageGroup.position.y = (1 - e) * 0.05;
      changed = true;
    }
    if (changed || needsRender) { renderer.render(scene, camera); needsRender = false; }
    // adapt: if frames are slow (weak phone), render at a lower resolution
    if (lastFrame && now - lastFrame < 250) {
      slowAvg = slowAvg * 0.9 + (now - lastFrame) * 0.1;
      if (++frameCount > 40 && slowAvg > 45 && renderer.getPixelRatio() > 0.8) {
        renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() * 0.7));
        renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
        frameCount = 0; slowAvg = 16;
      }
    }
    lastFrame = now;
    if (controls.autoRotate || changed || appear < 1) raf = requestAnimationFrame(loop);
    else { raf = 0; lastFrame = 0; }
  }
  let lastFrame = 0, slowAvg = 16, frameCount = 0;
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
  controls.addEventListener('change', () => { needsRender = true; wake(); });
  canvas.addEventListener('pointerdown', wake);
  canvas.addEventListener('wheel', wake, { passive: true });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) { needsRender = true; wake(); } }).observe(canvas);
  document.addEventListener('visibilitychange', wake);

  let spinBtnSync = () => {};
  function syncSpin() { spinBtnSync(controls.autoRotate); }
  const spinBtn = document.querySelector('[data-tool="spin"]');
  if (spinBtn) spinBtnSync = (on) => spinBtn.setAttribute('aria-pressed', String(on));

  resize();

  return {
    show,
    zoom(f) {
      const dir = camera.position.clone().sub(controls.target);
      const len = THREE.MathUtils.clamp(dir.length() * f, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), len);
      needsRender = true; wake();
    },
    toggleSpin() { controls.autoRotate = !controls.autoRotate; wake(); return controls.autoRotate; },
    reset() { frame(true); controls.autoRotate = !reduceMotion; syncSpin(); needsRender = true; wake(); },
  };
}
