#!/usr/bin/env node
/**
 * Builds data/catalog.json — the catalog snapshot the API imports on first start.
 *
 * Sources:
 *  - CS2 cases & contents: ByMykel/CSGO-API (MIT) https://github.com/ByMykel/CSGO-API
 *  - Prices: Skinport public API https://api.skinport.com/v1/items (requires Brotli; Node fetch handles it)
 *
 * Usage: node tools/build-catalog.mjs [--offline]   (--offline reuses data/raw/*.json)
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = join(root, 'data', 'raw');
mkdirSync(rawDir, { recursive: true });
const offline = process.argv.includes('--offline');

async function cached(name, url, headers = {}) {
  const file = join(rawDir, name);
  if (offline && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const res = await fetch(url, { headers: { 'User-Agent': 'vault-catalog-builder/1.0', ...headers } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const text = await res.text();
  writeFileSync(file, text);
  return JSON.parse(text);
}

const crates = await cached('crates.json', 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/crates.json');
const skinport = await cached('skinport.json', 'https://api.skinport.com/v1/items?app_id=730&currency=USD&tradable=0', {
  'Accept-Encoding': 'br',
});

const price = new Map();
for (const p of skinport) {
  const usd = p.suggested_price ?? p.min_price;
  if (usd && usd > 0) price.set(p.market_hash_name, Math.max(1, Math.round(usd * 100)));
}

const WEARS = [
  ['FT', 'Field-Tested'],
  ['FN', 'Factory New'],
  ['MW', 'Minimal Wear'],
  ['WW', 'Well-Worn'],
  ['BS', 'Battle-Scarred'],
];

const items = new Map();
function addItem(baseName, wearCode, wearName, rarity, image) {
  const mhn = wearName ? `${baseName} (${wearName})` : baseName;
  const cents = price.get(mhn);
  if (!cents) return null;
  if (!items.has(mhn)) {
    const [weapon, skin] = baseName.includes(' | ') ? baseName.split(' | ') : [baseName, null];
    items.set(mhn, { marketHashName: mhn, name: baseName, weapon, skin, wear: wearCode, statTrak: false, rarity, imageUrl: image, priceCents: cents });
  }
  return mhn;
}

/** Picks up to `n` wears for a skin, preferring FT then FN. */
function variants(baseName, rarity, image, n) {
  const out = [];
  for (const [code, name] of WEARS) {
    if (out.length >= n) break;
    const mhn = addItem(baseName, code, name, rarity, image);
    if (mhn) out.push(mhn);
  }
  if (out.length === 0) {
    const vanilla = addItem(baseName, null, null, rarity, image);
    if (vanilla) out.push(vanilla);
  }
  return out;
}

function evenlySpaced(arr, n) {
  if (arr.length <= n) return arr;
  const step = arr.length / n;
  return Array.from({ length: n }, (_, i) => arr[Math.floor(i * step)]);
}

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Source dates come as 2013/09/20 or 2014-2-19 — normalise to ISO yyyy-mm-dd. */
function normalizeDate(raw) {
  if (!raw) return null;
  const [y, m, d] = raw.split(/[-/]/).map(Number);
  if (!y || !m || !d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const officialCases = [];
const officialCrates = crates.filter((c) => c.type === 'Case' && Array.isArray(c.contains) && c.contains.length > 0);
for (const c of officialCrates) {
  const entries = [];
  for (const it of c.contains) {
    for (const mhn of variants(it.name, it.rarity.id, it.image, 2)) entries.push({ marketHashName: mhn, tier: it.rarity.id });
  }
  const rare = evenlySpaced([...(c.contains_rare ?? [])].sort((a, b) => a.name.localeCompare(b.name)), 8);
  for (const it of rare) {
    for (const mhn of variants(it.name, 'rare_special', it.image, 1)) entries.push({ marketHashName: mhn, tier: 'rare_special' });
  }
  if (entries.filter((e) => e.tier === 'rare_special').length === 0) continue;
  officialCases.push({
    slug: slugify(c.name),
    name: c.name,
    kind: 'official',
    category: 'official',
    imageUrl: c.image,
    firstSaleDate: normalizeDate(c.first_sale_date),
    description: null,
    entries,
  });
}

// ───────────── custom cases (curated pools over the imported items) ─────────────
const all = [...items.values()].sort((a, b) => a.priceCents - b.priceCents);
const byPrice = (min, max, filter = () => true) => all.filter((i) => i.priceCents >= min && i.priceCents <= max && filter(i));
const isKnife = (i) => i.name.startsWith('★') && !/Gloves|Wraps/.test(i.name);
const isGlove = (i) => i.name.startsWith('★') && /Gloves|Wraps/.test(i.name);
const weaponIs = (...w) => (i) => w.includes(i.weapon);
const uniq = (list) => [...new Map(list.map((i) => [i.marketHashName, i])).values()];

const custom = [
  { slug: 'pocket-change', name: 'Pocket Change', category: 'budget', pool: () => [...evenlySpaced(byPrice(1, 80), 20), ...evenlySpaced(byPrice(200, 1500), 4)] },
  { slug: 'starter', name: 'Starter Kit', category: 'budget', pool: () => [...evenlySpaced(byPrice(3, 200), 18), ...evenlySpaced(byPrice(500, 3000), 4), ...byPrice(1, 1e9, isKnife).slice(0, 1)] },
  { slug: 'ak-arsenal', name: 'AK Arsenal', category: 'featured', pool: () => evenlySpaced(all.filter(weaponIs('AK-47')), 20) },
  { slug: 'awp-scope', name: 'AWP Scope', category: 'featured', pool: () => evenlySpaced(all.filter(weaponIs('AWP')), 20) },
  { slug: 'm4-legacy', name: 'M4 Legacy', category: 'featured', pool: () => evenlySpaced(all.filter(weaponIs('M4A4', 'M4A1-S')), 20) },
  { slug: 'sidearm', name: 'Sidearm', category: 'featured', pool: () => evenlySpaced(all.filter(weaponIs('Desert Eagle', 'USP-S', 'Glock-18')), 20) },
  { slug: 'covert-ops', name: 'Covert Ops', category: 'featured', pool: () => evenlySpaced(all.filter((i) => i.rarity === 'rarity_ancient_weapon'), 20) },
  { slug: 'knife-hunt', name: 'Knife Hunt', category: 'premium', pool: () => [...evenlySpaced(all.filter(isKnife), 12), ...evenlySpaced(byPrice(100, 5000, (i) => !i.name.startsWith('★')), 12)] },
  { slug: 'glove-room', name: 'Glove Room', category: 'premium', pool: () => [...evenlySpaced(all.filter(isGlove), 12), ...evenlySpaced(byPrice(100, 5000, (i) => !i.name.startsWith('★')), 12)] },
  { slug: 'high-roller', name: 'High Roller', category: 'premium', pool: () => [...all.slice(-10), ...evenlySpaced(byPrice(1000, 20000), 15)] },
];

const customCases = custom.map((c) => {
  const pool = uniq(c.pool());
  const top = [...pool].sort((a, b) => b.priceCents - a.priceCents)[0];
  return {
    slug: c.slug,
    name: c.name,
    kind: 'custom',
    category: c.category,
    imageUrl: top.imageUrl,
    firstSaleDate: null,
    description: null,
    entries: pool.map((i) => ({ marketHashName: i.marketHashName, tier: i.rarity })),
  };
});

const usedNames = new Set([...officialCases, ...customCases].flatMap((c) => c.entries.map((e) => e.marketHashName)));
const out = {
  generatedAt: new Date().toISOString(),
  sources: {
    catalog: 'https://github.com/ByMykel/CSGO-API (MIT)',
    prices: 'https://api.skinport.com/v1/items (suggested_price, USD)',
  },
  items: [...items.values()].filter((i) => usedNames.has(i.marketHashName)),
  cases: [...customCases, ...officialCases],
};
writeFileSync(join(root, 'data', 'catalog.json'), JSON.stringify(out));
console.log(`catalog.json: ${out.items.length} items, ${customCases.length} custom + ${officialCases.length} official cases`);
