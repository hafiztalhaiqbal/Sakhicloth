// Shared data helpers: loading products.json, grouping colours into designs, WhatsApp links.

export const WHATSAPP = '923111598059';

export const TYPES = {
  towel: { label: 'Towel', plural: 'Towels' },
  comforter: { label: 'Comforter', plural: 'Comforters' },
  bedsheet: { label: 'Bed sheet', plural: 'Bed sheets' },
  pona: { label: 'Pona', plural: 'Pona' },
};

// Fallback swatch colours when a product has no "hex".
const COLOR_NAMES = {
  maroon: '#7a1f2b', red: '#b23a3a', 'madder red': '#9e2b3a', navy: '#1f2a4d', blue: '#2f5aa8', indigo: '#23306b',
  sky: '#8cc3e8', 'sky blue': '#8cc3e8', teal: '#2f6f6a', green: '#3f7a4a', mint: '#a9d0bb', olive: '#6b6b2e',
  gold: '#b8862b', yellow: '#e2c044', mustard: '#c9a227', orange: '#d9772b', peach: '#f0b598', pink: '#e59bb0',
  rose: '#c46b74', purple: '#6a3d8a', plum: '#5a2a4a', lavender: '#b7a4d6', brown: '#6b4a32', beige: '#d9c7a6',
  cream: '#efe3c8', ivory: '#e9dfc8', white: '#f7f4ee', grey: '#8a8a8f', gray: '#8a8a8f', silver: '#b9bcc2',
  charcoal: '#3b3d42', black: '#1d1d1f',
};

export function colorHex(p) {
  if (p.hex) return p.hex;
  return COLOR_NAMES[String(p.color || '').trim().toLowerCase()] || '#b9a98f';
}

let cache;
export function loadProducts() {
  if (!cache) {
    cache = fetch('products.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('products.json ' + r.status); return r.json(); })
      .then((list) => list
        .filter((p) => p && p.code && p.type)
        .map((p) => ({
          ...p,
          code: String(p.code).trim(),
          type: String(p.type).trim().toLowerCase().replace(/[\s_-]/g, ''),
          sizes: Array.isArray(p.sizes) ? p.sizes.map(String) : (p.sizes ? String(p.sizes).split(',').map((s) => s.trim()) : []),
          price: p.price == null ? '' : String(p.price).trim(),
          thumb: p.thumb || p.photo,
        })));
  }
  return cache;
}

// Colours that share the same type + name are one design.
export function groupDesigns(products) {
  const map = new Map();
  for (const p of products) {
    const key = p.type + '|' + (p.design || p.name || p.code).trim().toLowerCase();
    if (!map.has(key)) map.set(key, { key, type: p.type, name: p.name || p.code, variants: [] });
    map.get(key).variants.push(p);
  }
  return [...map.values()];
}

export function priceText(p) {
  if (!p.price) return null;
  return /^\d[\d,.]*$/.test(p.price) ? 'Rs ' + Number(p.price.replace(/,/g, '')).toLocaleString('en-PK') : p.price;
}

export function waLink(p, size) {
  const lines = [
    'Assalam o Alaikum, Sakhi Cloth House!',
    'I want to order:',
    `Code: ${p.code}`,
    `Name: ${p.name}`,
    `Size: ${size || (p.sizes && p.sizes[0]) || '-'}`,
    `Colour: ${p.color || '-'}`,
  ];
  if (!p.price) lines.push('Please tell me the price.');
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
