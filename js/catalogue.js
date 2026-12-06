// Catalogue: filters, code search, gradual loading, WhatsApp ordering.
import { TYPES, groupDesigns, colorHex, priceText, waLink, esc } from './data.js';

const BATCH = 12;

export function initCatalogue(products, { onView3D } = {}) {
  const grid = document.getElementById('product-grid');
  const end = document.getElementById('grid-end');
  const moreBtn = document.getElementById('load-more');
  const search = document.getElementById('code-search');
  const sizeSel = document.getElementById('size-filter');
  const catBox = document.getElementById('cat-filters');
  const count = document.getElementById('result-count');

  const designs = groupDesigns(products);
  const cardState = new Map(); // key -> { v: variantIndex, size }
  const state = { type: 'all', size: '', q: '' };
  let list = [];
  let shown = 0;

  // category counts
  catBox.querySelectorAll('button').forEach((b) => {
    const t = b.dataset.filter;
    const n = t === 'all' ? products.length : products.filter((p) => p.type === t).length;
    b.insertAdjacentHTML('beforeend', ` <span class="n">${n}</span>`);
  });

  function sizesFor(type) {
    const set = new Set();
    designs.forEach((d) => { if (type === 'all' || d.type === type) d.variants.forEach((v) => v.sizes.forEach((s) => set.add(s))); });
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }

  function fillSizes() {
    const opts = sizesFor(state.type);
    if (state.size && !opts.includes(state.size)) state.size = '';
    sizeSel.innerHTML = '<option value="">All sizes</option>' + opts.map((s) => `<option${s === state.size ? ' selected' : ''}>${esc(s)}</option>`).join('');
  }

  function apply() {
    const q = state.q.trim().toUpperCase().replace(/\s+/g, '');
    list = [];
    for (const d of designs) {
      if (state.type !== 'all' && d.type !== state.type) continue;
      let variants = d.variants;
      if (state.size) variants = variants.filter((v) => v.sizes.includes(state.size));
      if (!variants.length) continue;
      if (q) {
        const hit = variants.findIndex((v) => v.code.toUpperCase().replace(/\s+/g, '').includes(q));
        const nameHit = d.name.toUpperCase().replace(/\s+/g, '').includes(q);
        if (hit < 0 && !nameHit) continue;
        if (hit >= 0) {
          const st = cardState.get(d.key) || {};
          st.v = d.variants.indexOf(variants[hit]);
          cardState.set(d.key, st);
        }
      }
      list.push(d);
    }
    grid.innerHTML = '';
    shown = 0;
    if (!list.length) {
      grid.innerHTML = `<p class="empty">No design found${state.q ? ` for “${esc(state.q)}”` : ''}. Ask us directly on
        <a href="${waLink({ code: state.q || '-', name: '-', sizes: [], color: '-' })}" target="_blank" rel="noopener">WhatsApp</a>.</p>`;
    }
    const colours = list.reduce((n, d) => n + d.variants.length, 0);
    count.textContent = list.length ? `${list.length} design${list.length > 1 ? 's' : ''} · ${colours} colour code${colours > 1 ? 's' : ''}` : '';
    more();
  }

  function cardHTML(d) {
    const st = cardState.get(d.key) || { v: 0 };
    const p = d.variants[st.v] || d.variants[0];
    const size = st.size && p.sizes.includes(st.size) ? st.size : (state.size && p.sizes.includes(state.size) ? state.size : p.sizes[0] || '');
    st.size = size;
    cardState.set(d.key, st);
    const price = priceText(p);
    const sw = d.variants.map((v, i) => `<button type="button" class="swatch" data-v="${i}" aria-pressed="${v === p}" aria-label="${esc(v.color)} (${esc(v.code)})" title="${esc(v.color)} · ${esc(v.code)}"><i style="background:${esc(colorHex(v))}"></i></button>`).join('');
    const sizes = p.sizes.length
      ? `<label class="sr" for="sz-${esc(p.code)}">Size</label><select id="sz-${esc(p.code)}" data-size>${p.sizes.map((s) => `<option${s === size ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`
      : '';
    return `
      <div class="card-media">
        <img class="loading" src="${esc(p.thumb)}" alt="${esc(p.name)} — ${esc(p.color)} (${esc(p.code)})" width="320" height="320" loading="lazy" decoding="async">
        ${p.sample ? '<span class="sample-tag">Sample design</span>' : ''}
        <button type="button" class="card-3d" data-3d>View in 3D</button>
      </div>
      <div class="card-body">
        <span class="card-code">${esc(p.code)}</span>
        <h3 class="card-name">${esc(p.name)}</h3>
        <span class="card-meta">${esc(TYPES[p.type]?.label || p.type)} · ${esc(p.color)}</span>
        <div class="swatches" role="group" aria-label="Colour">${sw}</div>
        ${sizes}
        <p class="price${price ? '' : ' ask'}">${price ? esc(price) : 'Ask price on WhatsApp'}</p>
        <a class="btn btn-wa" href="${waLink(p, size)}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg>Order on WhatsApp</a>
      </div>`;
  }

  function renderCard(el, d) {
    el.innerHTML = cardHTML(d);
    const img = el.querySelector('img');
    const done = () => img.classList.remove('loading');
    if (img.complete) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  }

  function more() {
    const frag = document.createDocumentFragment();
    const next = list.slice(shown, shown + BATCH);
    next.forEach((d, i) => {
      const el = document.createElement('article');
      el.className = 'card';
      el.dataset.key = d.key;
      el.style.animationDelay = (i % BATCH) * 40 + 'ms';
      renderCard(el, d);
      frag.appendChild(el);
    });
    grid.appendChild(frag);
    shown += next.length;
    moreBtn.hidden = shown >= list.length;
  }

  // Gradual loading as the end of the grid comes near.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && shown < list.length) more();
    }, { rootMargin: '600px 0px' }).observe(end);
  }
  moreBtn.addEventListener('click', more);

  // Card interactions (event delegation)
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const d = designs.find((x) => x.key === card.dataset.key);
    const st = cardState.get(d.key);
    const sw = e.target.closest('.swatch');
    if (sw) {
      st.v = +sw.dataset.v;
      renderCard(card, d);
      card.querySelector(`.swatch[data-v="${st.v}"]`)?.focus();
      return;
    }
    if (e.target.closest('[data-3d]')) onView3D && onView3D(d.variants[st.v] || d.variants[0], st.size);
  });
  grid.addEventListener('change', (e) => {
    if (!e.target.matches('[data-size]')) return;
    const card = e.target.closest('.card');
    const d = designs.find((x) => x.key === card.dataset.key);
    const st = cardState.get(d.key);
    st.size = e.target.value;
    card.querySelector('.btn-wa').href = waLink(d.variants[st.v] || d.variants[0], st.size);
  });

  // Filters
  function setType(t) {
    state.type = t;
    catBox.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === t)));
    fillSizes();
    apply();
  }
  catBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setType(b.dataset.filter); });
  sizeSel.addEventListener('change', () => { state.size = sizeSel.value; apply(); });
  let t;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state.q = search.value; apply(); }, 160); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(t); state.q = search.value; apply(); search.blur(); } });

  // Shareable link: ?code=TW-101
  const qs = new URLSearchParams(location.search).get('code');
  if (qs) { search.value = qs; state.q = qs; }

  fillSizes();
  apply();
  return { setType };
}
