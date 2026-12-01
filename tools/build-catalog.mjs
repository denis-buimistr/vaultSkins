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

// Themed cases: original names + procedural cover art (rendered by the web app from `theme`).
// [name, emblem, primary, secondary, pattern, target price in USD]
const THEMED = {
  budget: [
    ['Rookie', 'target', '#4ade80', '#14532d', 'chevrons', 0.35], ['Scrapyard', 'wrench', '#a8a29e', '#44403c', 'rivets', 0.4],
    ['Copper Coin', 'coins', '#f59e0b', '#78350f', 'dots', 0.45], ['Street Art', 'spray', '#f472b6', '#831843', 'stripes', 0.5],
    ['Tin Can', 'box', '#94a3b8', '#334155', 'rivets', 0.55], ['Spark', 'zap', '#facc15', '#713f12', 'chevrons', 0.6],
    ['Lucky Penny', 'clover', '#34d399', '#064e3b', 'dots', 0.65], ['Night Shift', 'moon', '#818cf8', '#1e1b4b', 'stars', 0.7],
    ['Bubblegum', 'candy', '#f9a8d4', '#9d174d', 'dots', 0.75], ['Mint Fresh', 'leaf', '#6ee7b7', '#065f46', 'waves', 0.8],
    ['Cardboard', 'package', '#d6a76c', '#6b4423', 'stripes', 0.85], ['Rust Belt', 'cog', '#ea580c', '#431407', 'rivets', 0.9],
    ['Dust Devil', 'wind', '#fbbf24', '#78350f', 'waves', 1.0], ['Pixel', 'gamepad', '#22d3ee', '#164e63', 'grid', 1.1],
    ['Chili', 'flame', '#ef4444', '#7f1d1d', 'chevrons', 1.2], ['Lemonade', 'citrus', '#fde047', '#854d0e', 'dots', 1.3],
    ['Graffiti', 'spray', '#a78bfa', '#4c1d95', 'stripes', 1.45], ['Camo', 'shield', '#84cc16', '#365314', 'grid', 1.6],
    ['Bandit', 'mask', '#64748b', '#0f172a', 'stripes', 1.75], ['Firecracker', 'sparkles', '#fb7185', '#881337', 'stars', 1.9],
  ],
  featured: [
    ['Ember', 'flame', '#fb923c', '#7c2d12', 'waves', 2.2], ['Glacier', 'snowflake', '#7dd3fc', '#0c4a6e', 'grid', 2.5],
    ['Magma', 'mountain', '#f97316', '#450a0a', 'waves', 2.8], ['Toxic', 'biohazard', '#a3e635', '#1a2e05', 'hex', 3.0],
    ['Jungle', 'trees', '#22c55e', '#052e16', 'waves', 3.3], ['Desert Fox', 'sun', '#f59e0b', '#78350f', 'stripes', 3.6],
    ['Neon Nights', 'sparkles', '#e879f9', '#4a044e', 'grid', 4.0], ['Cyberpunk', 'cpu', '#22d3ee', '#3b0764', 'hex', 4.4],
    ['Samurai', 'swords', '#f43f5e', '#1c1917', 'stripes', 4.8], ['Pirate', 'anchor', '#fbbf24', '#1e293b', 'rivets', 5.2],
    ['Voodoo', 'skull', '#c084fc', '#2e1065', 'dots', 5.6], ['Arcade', 'gamepad', '#f472b6', '#1e1b4b', 'grid', 6.0],
    ['Thunder', 'zap', '#fde047', '#1e3a8a', 'chevrons', 6.5], ['Phantom', 'ghost', '#cbd5e1', '#1e293b', 'stars', 7.0],
    ['Kraken', 'waves', '#2dd4bf', '#042f2e', 'waves', 7.5], ['Viper', 'target', '#4ade80', '#022c22', 'hex', 8.0],
    ['Falcon', 'feather', '#fcd34d', '#422006', 'chevrons', 8.5], ['Wolfpack', 'moon', '#93c5fd', '#172554', 'stars', 9.0],
    ['Sakura', 'flower', '#fbcfe8', '#831843', 'dots', 9.5], ['Aurora', 'sparkles', '#5eead4', '#312e81', 'waves', 10.0],
    ['Nebula', 'orbit', '#a78bfa', '#1e1b4b', 'stars', 11.0], ['Comet', 'rocket', '#38bdf8', '#0f172a', 'stars', 12.0],
    ['Spartan', 'shield', '#dc2626', '#451a03', 'rivets', 13.0], ['Pharaoh', 'pyramid', '#facc15', '#1e3a8a', 'stripes', 14.0],
    ['Outlaw', 'crosshair', '#d97706', '#292524', 'rivets', 15.0], ['Heist', 'lock', '#34d399', '#111827', 'grid', 16.0],
    ['Synthwave', 'music', '#f0abfc', '#3b0764', 'grid', 17.0], ['Nitro', 'gauge', '#ef4444', '#0f172a', 'chevrons', 18.0],
  ],
  premium: [
    ['Obsidian', 'gem', '#a1a1aa', '#09090b', 'hex', 20], ['Sapphire', 'gem', '#60a5fa', '#172554', 'hex', 22],
    ['Ruby', 'gem', '#f43f5e', '#4c0519', 'hex', 24], ['Emerald Isle', 'gem', '#34d399', '#022c22', 'hex', 26],
    ['Golden Hour', 'sun', '#fbbf24', '#451a03', 'waves', 28], ['Dragon Hoard', 'flame', '#f97316', '#3f0d0d', 'rivets', 30],
    ['Kingsguard', 'shield', '#e5e7eb', '#1e3a8a', 'rivets', 33], ['Imperial', 'crown', '#facc15', '#4c0519', 'stripes', 36],
    ['Celestial', 'star', '#c4b5fd', '#1e1b4b', 'stars', 39], ['Eclipse', 'moon', '#fb923c', '#0c0a09', 'stars', 42],
    ['Supernova', 'sparkles', '#f472b6', '#2e1065', 'stars', 45], ['Valkyrie', 'feather', '#e0f2fe', '#1e3a8a', 'chevrons', 48],
  ],
  elite: [
    ['Leviathan', 'waves', '#22d3ee', '#083344', 'waves', 55], ['Monarch', 'crown', '#fde68a', '#3b0764', 'stripes', 65],
    ['Diamond Vault', 'gem', '#e0f2fe', '#0c4a6e', 'hex', 80], ['Black Diamond', 'gem', '#e4e4e7', '#000000', 'hex', 95],
    ['Mythic', 'sparkles', '#f0abfc', '#4a044e', 'stars', 115], ['Olympus', 'zap', '#fde047', '#1e3a8a', 'chevrons', 135],
    ['Midas Touch', 'coins', '#facc15', '#422006', 'dots', 160], ['Zenith', 'mountain', '#a5f3fc', '#0f172a', 'chevrons', 200],
    ['Crown Jewel', 'crown', '#fbbf24', '#4c0519', 'rivets', 250], ['Billionaire', 'gem', '#86efac', '#022c22', 'stripes', 320],
  ],
};

function hashCode(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function seeded(list, seed, n) {
  if (list.length <= n) return list;
  const a = [...list];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Pool around a target price: lots of cheaper fillers, some mid, a few big hits. */
function themedPool(name, targetUsd) {
  const p = Math.round(targetUsd * 100);
  const seed = hashCode(name);
  return uniq([
    ...seeded(byPrice(Math.max(1, p * 0.08), p * 0.7), seed, 9),
    ...seeded(byPrice(p * 0.7, p * 2.5), seed + 1, 6),
    ...seeded(byPrice(p * 2.5, p * 12), seed + 2, 4),
    ...seeded(byPrice(p * 12, p * 120), seed + 3, 3),
  ]);
}

const DEFAULT_THEMES = {
  'pocket-change': ['coins', '#38bdf8', '#0c4a6e', 'dots'], starter: ['target', '#4ade80', '#14532d', 'chevrons'],
  'ak-arsenal': ['crosshair', '#f97316', '#431407', 'stripes'], 'awp-scope': ['target', '#a78bfa', '#2e1065', 'grid'],
  'm4-legacy': ['shield', '#60a5fa', '#172554', 'rivets'], sidearm: ['crosshair', '#f43f5e', '#4c0519', 'stripes'],
  'covert-ops': ['skull', '#ef4444', '#1c1917', 'hex'], 'knife-hunt': ['swords', '#fbbf24', '#1e293b', 'chevrons'],
  'glove-room': ['hand', '#2dd4bf', '#042f2e', 'dots'], 'high-roller': ['crown', '#facc15', '#3b0764', 'stars'],
};
const theme = ([emblem, primary, secondary, pattern]) => ({ emblem, primary, secondary, pattern });

const customCases = [
  ...custom.map((c) => {
    const pool = uniq(c.pool());
    const top = [...pool].sort((a, b) => b.priceCents - a.priceCents)[0];
    return { slug: c.slug, name: c.name, kind: 'custom', category: c.category, imageUrl: top.imageUrl, firstSaleDate: null, description: null,
      theme: theme(DEFAULT_THEMES[c.slug]), entries: pool.map((i) => ({ marketHashName: i.marketHashName, tier: i.rarity })) };
  }),
  ...Object.entries(THEMED).flatMap(([category, list]) =>
    list.map(([name, emblem, primary, secondary, pattern, target]) => {
      const pool = themedPool(name, target);
      const top = [...pool].sort((a, b) => b.priceCents - a.priceCents)[0];
      return { slug: slugify(name), name, kind: 'custom', category, imageUrl: top.imageUrl, firstSaleDate: null, description: null,
        theme: theme([emblem, primary, secondary, pattern]), entries: pool.map((i) => ({ marketHashName: i.marketHashName, tier: i.rarity })) };
    }),
  ),
].filter((c) => c.entries.length >= 6);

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
