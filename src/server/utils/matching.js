// The matching engine. Pure functions: no database, easy to read and test.
//
// Each field gets a similarity from 0 to 1 and is multiplied by its weight.
// A field that is empty on either report (brand, colour) is left out of the total.

export const WEIGHTS = { name: 25, category: 15, description: 20, color: 10, brand: 10, location: 10, date: 10 };
export const MIN_SCORE = 40;
export const DUPLICATE_SCORE = 80;

const STOP_WORDS = new Set('a an and are as at be been but by for from has have i in is it its my near of on or some that the this to was were with there had inside outside very lost found item'.split(' '));

const SYNONYMS = [
  ['phone', 'mobile', 'cellphone', 'smartphone'],
  ['bag', 'backpack', 'rucksack', 'handbag'],
  ['wallet', 'purse'],
  ['laptop', 'notebook'],
  ['earphone', 'headphone', 'earbud', 'airpod'],
  ['spectacle', 'eyeglass', 'sunglass', 'glass'],
  ['watch', 'wristwatch'],
  ['grey', 'gray'],
  ['blue', 'navy'],
];

const stem = (word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, word.endsWith('sses') ? -2 : -1) : word);

// All words that mean the same as this one (used by keyword search too)
export function variants(word) {
  const base = stem(word.toLowerCase());
  return SYNONYMS.find((group) => group.includes(base)) || [base];
}

export function tokens(value) {
  const words = String(value || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  return new Set(words.filter((w) => !STOP_WORDS.has(w)).map((w) => variants(w)[0]));
}

// Word overlap: average of the Dice score and "how much of the shorter text is covered"
export function wordSimilarity(a, b) {
  const x = tokens(a);
  const y = tokens(b);
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((t) => y.has(t)).length;
  return ((2 * shared) / (x.size + y.size) + shared / Math.min(x.size, y.size)) / 2;
}

// Letter pairs catch spelling mistakes such as "Samsng" and "Samsung"
function spellingSimilarity(a, b) {
  const pairs = (s) => {
    const clean = s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    return Array.from({ length: Math.max(0, clean.length - 1) }, (_, i) => clean.slice(i, i + 2));
  };
  const x = pairs(a);
  const y = pairs(b);
  if (!x.length || !y.length) return 0;
  const left = [...y];
  let shared = 0;
  for (const pair of x) {
    const at = left.indexOf(pair);
    if (at >= 0) {
      shared++;
      left.splice(at, 1);
    }
  }
  const score = (2 * shared) / (x.length + y.length);
  return score >= 0.5 ? score : 0;
}

const textSimilarity = (a, b) => Math.max(wordSimilarity(a, b), spellingSimilarity(a, b));

const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

function dateSimilarity(lostDate, foundDate, sameType) {
  let gap = days(lostDate, foundDate);
  if (sameType) gap = Math.abs(gap);
  else if (gap < -1) return 0; // found before it was lost (1 day of slack for memory mistakes)
  gap = Math.abs(gap);
  if (gap <= 1) return 1;
  if (gap <= 3) return 0.8;
  if (gap <= 7) return 0.6;
  if (gap <= 30) return 0.3;
  return 0;
}

export const level = (score) => (score >= 75 ? 'High' : score >= 55 ? 'Medium' : 'Low');

// lost and found are report rows. options.description overrides the text score (used by AI matching).
export function compare(lost, found, options = {}) {
  const parts = {
    name: textSimilarity(lost.name, found.name),
    category: lost.category_id === found.category_id ? 1 : 0,
    description: options.description ?? wordSimilarity(lost.description, found.description),
    color: lost.color && found.color ? (wordSimilarity(lost.color, found.color) > 0 ? 1 : 0) : null,
    brand: lost.brand && found.brand ? textSimilarity(lost.brand, found.brand) : null,
    location: textSimilarity(lost.location, found.location),
    date: dateSimilarity(lost.event_date, found.event_date, options.sameType),
  };

  let points = 0;
  let total = 0;
  for (const [field, value] of Object.entries(parts)) {
    if (value === null) continue;
    points += value * WEIGHTS[field];
    total += WEIGHTS[field];
  }
  let score = Math.round((points / total) * 100);

  // Two different things in the same place on the same day must not count as a match
  if (parts.name < 0.3 && (parts.category === 0 || parts.description < 0.3)) score = Math.min(score, MIN_SCORE - 1);

  const percent = Object.fromEntries(Object.entries(parts).filter(([, v]) => v !== null).map(([k, v]) => [k, Math.round(v * 100)]));
  return { score, level: level(score), details: percent };
}
