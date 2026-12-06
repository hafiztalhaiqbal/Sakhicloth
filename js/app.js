// Sakhi Cloth House — page bootstrap.
import { loadProducts, groupDesigns, colorHex, priceText, waLink, esc, WHATSAPP } from './data.js';
import { initCatalogue } from './catalogue.js';

const $ = (s, r = document) => r.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conn = navigator.connection || {};
const lightMode = !!(conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || (navigator.deviceMemory && navigator.deviceMemory < 2));

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}
const hasGL = webglOK();

$('#year').textContent = new Date().getFullYear();

// Generic WhatsApp links get a friendly opening line.
document.querySelectorAll('a[data-wa]').forEach((a) => {
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Assalam o Alaikum, Sakhi Cloth House! I want to ask about your products.')}`;
});

// ---------- Header ----------
const bar = $('.topbar');
let lastY = 0;
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    bar.classList.toggle('scrolled', y > 40);
    bar.classList.toggle('hide', y > 500 && y > lastY + 4);
    if (y < lastY - 4 || y < 500) bar.classList.remove('hide');
    lastY = y;
    ticking = false;
  });
}, { passive: true });

// ---------- Scroll reveal ----------
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach((el, i) => {
    el.style.transitionDelay = (i % 4) * 70 + 'ms';
    io.observe(el);
  });
} else {
  document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
}

// ---------- Hero cloth (raw WebGL, no library) ----------
const heroCanvas = $('#hero-canvas');
const heroHint = $('.hero-hint');
if (!hasGL) heroHint.hidden = true;
if (hasGL) {
  const startHero = () => import('./hero-cloth.js')
    .then((m) => { if (!m.initHeroCloth(heroCanvas, { reduceMotion, lowPower: lightMode })) heroHint.hidden = true; })
    .catch((err) => { heroHint.hidden = true; console.warn('Hero cloth unavailable:', err); });
  if ('requestIdleCallback' in window) requestIdleCallback(startHero, { timeout: 1200 });
  else setTimeout(startHero, 300);
}

// ---------- Map (loads only on request) ----------
$('#map-load').addEventListener('click', () => {
  const q = encodeURIComponent('Jamia Masjid Server Mandi Road Dinga Punjab Pakistan');
  $('#map-box').innerHTML = `<iframe title="Map to Sakhi Cloth House" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${q}&output=embed"></iframe>`;
});

// ---------- Products ----------
loadProducts().then((products) => {
  const studio = initStudio(products);
  const cat = initCatalogue(products, {
    onView3D(p, size) {
      studio.select(p, size);
      $('#studio').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      studio.load3D(true);
    },
  });
  document.querySelectorAll('[data-go-type]').forEach((a) => a.addEventListener('click', () => cat.setType(a.dataset.goType)));
}).catch((err) => {
  console.error(err);
  $('#product-grid').innerHTML = `<p class="empty">Could not load the catalogue. Please refresh, or message us on <a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a>.</p>`;
});

// ---------- 3D Studio ----------
function initStudio(products) {
  const designs = groupDesigns(products);
  const stage = $('#stage');
  const els = {
    tabs: $('.type-tabs'), design: $('#sp-design'), colors: $('#sp-colors'), colorName: $('#sp-color-name'),
    sizes: $('#sp-sizes'), img: $('#sp-img'), sample: $('#sp-sample'), code: $('#sp-code'), name: $('#sp-name'),
    price: $('#sp-price'), order: $('#sp-order'), poster: $('#stage-poster-img'), msg: $('#stage-msg-text'),
    loadBtn: $('#load-3d'), loading: $('#stage-loading'), tools: $('#stage-tools'), hint: $('#stage-hint'), pose: $('#pose-switch'),
  };
  const st = { type: 'towel', design: null, v: 0, size: '', pose: 'folded' };
  let viewer = null;
  let loading = null;

  // disable tabs with no products
  els.tabs.querySelectorAll('button').forEach((b) => {
    if (!designs.some((d) => d.type === b.dataset.type)) b.disabled = true;
  });
  const firstType = designs[0]?.type || 'towel';

  function current() { return st.design.variants[st.v] || st.design.variants[0]; }

  function setType(type, keepDesign) {
    st.type = type;
    els.tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === type)));
    const ds = designs.filter((d) => d.type === type);
    els.design.innerHTML = ds.map((d) => `<option value="${esc(d.key)}">${esc(d.name)}</option>`).join('');
    if (!keepDesign) { st.design = ds[0]; st.v = 0; st.size = ''; }
    els.design.value = st.design.key;
    els.pose.hidden = !(viewer && type === 'towel');
  }

  function render() {
    const p = current();
    if (!p.sizes.includes(st.size)) st.size = p.sizes[0] || '';
    els.code.textContent = p.code;
    els.name.textContent = p.name;
    els.colorName.textContent = p.color || '';
    els.img.src = p.thumb;
    els.img.alt = `Photo of ${p.name}, ${p.color} (${p.code})`;
    els.img.parentElement.onclick = () => window.open(p.photo, '_blank', 'noopener');
    els.img.parentElement.style.cursor = 'zoom-in';
    els.sample.hidden = !p.sample;
    const price = priceText(p);
    els.price.textContent = price || 'Ask price on WhatsApp';
    els.price.classList.toggle('ask', !price);
    els.colors.innerHTML = st.design.variants.map((v, i) =>
      `<button type="button" class="swatch" data-v="${i}" aria-pressed="${i === st.v}" aria-label="${esc(v.color)} (${esc(v.code)})" title="${esc(v.color)} · ${esc(v.code)}"><i style="background:${esc(colorHex(v))}"></i></button>`).join('');
    els.sizes.innerHTML = p.sizes.map((s) => `<button type="button" class="chip" aria-pressed="${s === st.size}">${esc(s)}</button>`).join('');
    els.order.href = waLink(p, st.size);
    els.poster.src = p.photo;
    els.poster.alt = els.img.alt;
    if (viewer) viewer.show({ type: p.type, photo: p.photo, size: st.size, sizes: p.sizes, pose: st.pose });
  }

  els.tabs.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    setType(b.dataset.type);
    render();
  });
  els.design.addEventListener('change', () => {
    st.design = designs.find((d) => d.key === els.design.value);
    st.v = 0;
    render();
  });
  els.colors.addEventListener('click', (e) => {
    const b = e.target.closest('.swatch');
    if (!b) return;
    st.v = +b.dataset.v;
    render();
  });
  els.sizes.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    st.size = b.textContent;
    render();
  });
  els.pose.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    st.pose = b.dataset.pose;
    els.pose.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  });
  els.tools.addEventListener('click', (e) => {
    const b = e.target.closest('.tool');
    if (!b || !viewer) return;
    const t = b.dataset.tool;
    if (t === 'zoom-in') viewer.zoom(0.8);
    if (t === 'zoom-out') viewer.zoom(1.25);
    if (t === 'reset') viewer.reset();
    if (t === 'spin') b.setAttribute('aria-pressed', String(viewer.toggleSpin()));
  });

  function load3D(userAsked) {
    if (viewer || loading) return loading;
    if (!hasGL) return null;
    if (lightMode && !userAsked) return null;
    els.loadBtn.hidden = true;
    els.loading.hidden = false;
    els.msg.textContent = 'Loading 3D view…';
    loading = import('./viewer3d.js')
      .then((m) => m.createViewer($('#viewer-canvas'), { reduceMotion }))
      .then((v) => {
        viewer = v;
        stage.classList.add('live');
        els.loading.hidden = true;
        els.tools.hidden = false;
        els.hint.hidden = false;
        els.pose.hidden = st.type !== 'towel';
        if (reduceMotion) els.tools.querySelector('[data-tool="spin"]').setAttribute('aria-pressed', 'false');
        render();
      })
      .catch((err) => {
        console.warn('3D viewer failed, showing photo:', err);
        els.loading.hidden = true;
        els.msg.textContent = '3D view could not start on this device. Here is the real photo.';
        loading = null;
      });
    return loading;
  }

  // initial state
  setType(firstType);
  render();

  if (!hasGL) {
    els.msg.textContent = '3D is not supported on this device. Here is the real photo.';
  } else if (lightMode) {
    els.msg.textContent = 'Data saver is on. The 3D view uses about 200 KB of data.';
    els.loadBtn.hidden = false;
  } else {
    els.loadBtn.hidden = false;
    els.msg.textContent = 'The 3D view loads when you reach it.';
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((en) => {
        if (en[0].isIntersecting) { io.disconnect(); load3D(false); }
      }, { rootMargin: '250px 0px' });
      io.observe(stage);
    }
  }
  els.loadBtn.addEventListener('click', () => load3D(true));

  return {
    select(p, size) {
      const d = designs.find((x) => x.variants.includes(p));
      if (!d) return;
      st.design = d;
      st.v = d.variants.indexOf(p);
      st.size = size || '';
      setType(d.type, true);
      render();
    },
    load3D,
  };
}
