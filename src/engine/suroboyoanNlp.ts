/**
 * PasarIndonesiaNLP — Local Spoken Indonesian & Receipt Parser (Rp0 Cost)
 * Supports standard spoken Bahasa Indonesia compound numbers, units, and Surabaya markets
 * (while remaining backward-compatible with common East Java market aliases).
 */

import { type Ingredient, type ParsedPasarItem, type PasarParseResult } from '@/types/domain';

interface AliasSpec {
  canonicalKey: string;
  name: string;
  defaultDisplayUnit: string;
  aliases: string[];
}

export const INGREDIENT_ALIASES: AliasSpec[] = [
  {
    canonicalKey: 'cabai_rawit',
    name: 'Cabai Rawit',
    defaultDisplayUnit: 'kg',
    aliases: ['cabai rawit', 'cabe rawit', 'cabai', 'cabe', 'lombok rawit', 'lombok cilik', 'lombok', 'rawit'],
  },
  {
    canonicalKey: 'bawang_merah',
    name: 'Bawang Merah',
    defaultDisplayUnit: 'kg',
    aliases: ['bawang merah', 'brambang', 'bamer'],
  },
  {
    canonicalKey: 'bawang_putih',
    name: 'Bawang Putih',
    defaultDisplayUnit: 'kg',
    aliases: ['bawang putih', 'baput'],
  },
  {
    canonicalKey: 'bebek_potong',
    name: 'Bebek Potong',
    defaultDisplayUnit: 'ekor',
    aliases: ['bebek potong', 'bebek', 'mentok'],
  },
  {
    canonicalKey: 'ayam_potong',
    name: 'Ayam Potong',
    defaultDisplayUnit: 'kg',
    aliases: ['ayam potong', 'daging ayam', 'ayam', 'pitik'],
  },
  {
    canonicalKey: 'daging_sapi',
    name: 'Daging Sapi',
    defaultDisplayUnit: 'kg',
    aliases: ['daging sapi', 'daging', 'sapi'],
  },
  {
    canonicalKey: 'telur_ayam',
    name: 'Telur Ayam',
    defaultDisplayUnit: 'kg',
    aliases: ['telur ayam', 'telur', 'telor', 'endog', 'endok'],
  },
  {
    canonicalKey: 'minyak_goreng',
    name: 'Minyak Goreng',
    defaultDisplayUnit: 'liter',
    aliases: ['minyak goreng', 'minyak', 'migor', 'lengo'],
  },
  {
    canonicalKey: 'beras_medium',
    name: 'Beras Medium',
    defaultDisplayUnit: 'kg',
    aliases: ['beras medium', 'beras', 'sego'],
  },
  {
    canonicalKey: 'kluwek',
    name: 'Kluwek Rawon',
    defaultDisplayUnit: 'kg',
    aliases: ['kluwek rawon', 'kluwek', 'kluwak', 'pucung'],
  },
  {
    canonicalKey: 'tahu_putih',
    name: 'Tahu Putih',
    defaultDisplayUnit: 'pak',
    aliases: ['tahu putih', 'tahu'],
  },
  {
    canonicalKey: 'tempe_papan',
    name: 'Tempe Papan',
    defaultDisplayUnit: 'pak',
    aliases: ['tempe papan', 'tempe'],
  },
  {
    canonicalKey: 'petis_udang',
    name: 'Petis Udang',
    defaultDisplayUnit: 'kg',
    aliases: ['petis udang', 'petis'],
  },
  {
    canonicalKey: 'gula_merah',
    name: 'Gula Merah',
    defaultDisplayUnit: 'kg',
    aliases: ['gula merah', 'gula aren', 'gula jawa', 'gula'],
  },
  {
    canonicalKey: 'kunyit_sinom',
    name: 'Kunyit & Daun Sinom',
    defaultDisplayUnit: 'kg',
    aliases: ['daun sinom', 'kunyit', 'kunir', 'sinom'],
  },
  {
    canonicalKey: 'teh_seduh',
    name: 'Teh Tubruk',
    defaultDisplayUnit: 'pak',
    aliases: ['teh tubruk', 'teh bubuk', 'teh'],
  },
];

const SURABAYA_MARKETS: { label: string; patterns: string[] }[] = [
  { label: 'Pasar Keputran', patterns: ['keputran'] },
  { label: 'Pasar Wonokromo', patterns: ['wonokromo', 'dtc'] },
  { label: 'Pasar Soponyono', patterns: ['soponyono', 'rungkut'] },
  { label: 'Pasar Pabean', patterns: ['pabean'] },
  { label: 'Pasar Tambahrejo', patterns: ['tambahrejo'] },
  { label: 'Pasar Genteng', patterns: ['genteng'] },
  { label: 'Pasar Pucang Anom', patterns: ['pucang anom', 'pucang'] },
];

const INDONESIAN_ONES: Record<string, number> = {
  nol: 0,
  satu: 1,
  siji: 1,
  dua: 2,
  rong: 2,
  loro: 2,
  tiga: 3,
  telung: 3,
  telu: 3,
  empat: 4,
  patang: 4,
  papat: 4,
  lima: 5,
  limang: 5,
  enam: 6,
  enem: 6,
  nem: 6,
  tujuh: 7,
  pitung: 7,
  pitu: 7,
  delapan: 8,
  wolung: 8,
  wolu: 8,
  sembilan: 9,
  sangang: 9,
  sanga: 9,
};

const SPOKEN_NUMBER_TOKENS = new Set<string>([
  ...Object.keys(INDONESIAN_ONES),
  'sepuluh',
  'sebelas',
  'belas',
  'puluh',
  'seratus',
  'ratus',
  'seribu',
  'ribu',
  'rb',
  'ewu',
  'sejuta',
  'juta',
  'jt',
  'setengah',
  'stengah',
  'seperempat',
  'seprapat',
  'saprapat',
  'selawe',
  'seket',
  'sewidak',
]);

function detectMarket(text: string): string | null {
  const lower = text.toLowerCase();
  for (const market of SURABAYA_MARKETS) {
    if (market.patterns.some((p) => lower.includes(p))) {
      return market.label;
    }
  }
  return null;
}

/**
 * Converts spoken Bahasa Indonesia compound numbers into numeric digits.
 * Examples:
 * - "seratus delapan puluh ribu" -> "180000"
 * - "dua ratus dua puluh ribu" -> "220000"
 * - "lima puluh satu ribu" -> "51000"
 * - "seperempat kilo" -> "0.25 kg"
 * - "satu setengah kilo" -> "1.5 kg"
 * - "dua kilogram" -> "2 kg"
 */
export function normalizeIndonesianNumbers(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/rp\.?\s*/g, '')
    .replace(/\brupiah\b/g, ' ')
    .replace(/(\d)\.(\d{3})/g, '$1$2')
    .replace(/(\d)\.(\d{3})/g, '$1$2')
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/\bkilogram\b/g, 'kg')
    .replace(/\bkilo\b/g, 'kg')
    .replace(/\bgram\b/g, 'g')
    .replace(/\bsekilo\b/g, '1 kg')
    .replace(/\bsakilo\b/g, '1 kg')
    .replace(/\bseliter\b/g, '1 liter')
    .replace(/\bseekor\b/g, '1 ekor')
    .replace(/\bsepak\b/g, '1 pak')
    .replace(/\bsatu\s+setengah\b/g, '1.5')
    .replace(/\bdua\s+setengah\b/g, '2.5')
    .replace(/\btiga\s+setengah\b/g, '3.5')
    .replace(/\bempat\s+setengah\b/g, '4.5')
    .replace(/\blima\s+setengah\b/g, '5.5')
    .replace(/\bsetengah\b/g, '0.5')
    .replace(/\bstengah\b/g, '0.5')
    .replace(/\bseperempat\b/g, '0.25')
    .replace(/\bseprapat\b/g, '0.25')
    .replace(/\bsaprapat\b/g, '0.25')
    .replace(/\bsak\b/g, '1')
    .replace(/\bselawe\s+(ewu|rb|ribu|k)\b/g, '25000')
    .replace(/\bseket\s+(ewu|rb|ribu|k)\b/g, '50000')
    .replace(/\bsewidak\s+(ewu|rb|ribu|k)\b/g, '60000')
    .replace(/\bselawe\b/g, '25000')
    .replace(/\bseket\b/g, '50000')
    .replace(/\bsewidak\b/g, '60000')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = s.split(' ');
  const out: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    const isNumericLiteral = /^\d+(?:\.\d+)?$/.test(tok);
    const isSpoken = SPOKEN_NUMBER_TOKENS.has(tok);

    if (!isNumericLiteral && !isSpoken) {
      out.push(tok);
      i++;
      continue;
    }

    // Consume a contiguous spoken-number phrase and evaluate with proper Indonesian place values
    let total = 0;
    let group = 0;
    let pending = 0;
    let consumed = 0;

    while (i + consumed < tokens.length) {
      const t = tokens[i + consumed];
      if (/^\d+(?:\.\d+)?$/.test(t)) {
        // Avoid merging two separate raw numbers like "2 180000"
        if (consumed > 0 && (pending > 0 || group > 0)) break;
        pending = parseFloat(t);
        consumed++;
      } else if (t in INDONESIAN_ONES) {
        if (consumed > 0 && pending > 0 && pending < 10) break;
        pending += INDONESIAN_ONES[t];
        consumed++;
      } else if (t === 'sepuluh') {
        pending += 10;
        consumed++;
      } else if (t === 'sebelas') {
        pending += 11;
        consumed++;
      } else if (t === 'belas') {
        pending = (pending === 0 ? 1 : pending) + 10;
        consumed++;
      } else if (t === 'puluh') {
        group += (pending === 0 ? 1 : pending) * 10;
        pending = 0;
        consumed++;
      } else if (t === 'seratus') {
        group += 100;
        consumed++;
      } else if (t === 'ratus') {
        group += (pending === 0 ? 1 : pending) * 100;
        pending = 0;
        consumed++;
      } else if (t === 'seribu') {
        total += 1000;
        group = 0;
        pending = 0;
        consumed++;
      } else if (t === 'ribu' || t === 'rb' || t === 'ewu') {
        const chunk = group + pending;
        total += (chunk === 0 ? 1 : chunk) * 1000;
        group = 0;
        pending = 0;
        consumed++;
      } else if (t === 'sejuta') {
        total += 1_000_000;
        group = 0;
        pending = 0;
        consumed++;
      } else if (t === 'juta' || t === 'jt') {
        const chunk = group + pending;
        total += (chunk === 0 ? 1 : chunk) * 1_000_000;
        group = 0;
        pending = 0;
        consumed++;
      } else if (/^(\d+(?:\.\d+)?)k$/i.test(t)) {
        const km = t.match(/^(\d+(?:\.\d+)?)k$/i);
        total += km ? parseFloat(km[1]) * 1000 : 0;
        group = 0;
        pending = 0;
        consumed++;
      } else {
        break;
      }
    }

    if (consumed > 0) {
      const value = total + group + pending;
      out.push(Number.isInteger(value) ? String(value) : String(value));
      i += consumed;
    } else {
      out.push(tok);
      i++;
    }
  }

  s = out.join(' ');
  // Normalize compact "95k" or "180k" if attached directly
  s = s.replace(/\b(\d+(?:\.\d+)?)k\b/gi, (_, num: string) => String(Math.round(parseFloat(num) * 1000)));
  return s;
}

function parsePriceFromSegment(segment: string): number | null {
  // Handle explicit big numbers >= 1000 (spoken numbers already normalized to digits)
  const numberMatches = [...segment.matchAll(/\b(\d{4,8})\b/g)];
  if (numberMatches.length > 0) {
    const last = numberMatches[numberMatches.length - 1][1];
    return parseInt(last, 10);
  }

  // Handle trailing number after '@', 'total', 'harga', 'bayar', 'seharga'
  const afterKeyword = segment.match(
    /(?:@|total|harga|bayar|seharga|dadi|regone|reganya)\s*(\d+(?:\.\d+)?)/i
  );
  if (afterKeyword) {
    const val = parseFloat(afterKeyword[1]);
    return val < 1000 ? Math.round(val * 1000) : Math.round(val);
  }

  return null;
}

function parseQuantityFromSegment(segment: string, defaultUnit: string): number {
  const unitRegex =
    /(\d+(?:\.\d+)?)\s*(kg|g|gr|ons|liter|ltr|l|ekor|pak|bks|bungkus|krat|ikat|papan)\b/i;
  const m = segment.match(unitRegex);
  if (m) {
    const val = parseFloat(m[1]);
    const unit = m[2].toLowerCase();
    if (unit === 'ons') return val * 0.1;
    if (unit === 'g' || unit === 'gr') {
      return defaultUnit === 'kg' ? val / 1000 : val;
    }
    return val;
  }

  // Handle "2 cabai rawit 180000" where small quantity appears before ingredient
  const leadingSmall = segment.match(/(?:^|\s)(\d{1,2}(?:\.\d+)?)\s+(?=[a-z])/);
  if (leadingSmall) {
    const v = parseFloat(leadingSmall[1]);
    if (v > 0 && v <= 50) return v;
  }

  return 1;
}

function findMatchingAlias(segment: string): { spec: AliasSpec; matchedAlias: string } | null {
  for (const spec of INGREDIENT_ALIASES) {
    for (const alias of spec.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(segment)) {
        return { spec, matchedAlias: alias };
      }
    }
  }
  return null;
}

export function parseSuroboyoanPasarInput(
  rawText: string,
  existingIngredients: Ingredient[]
): PasarParseResult {
  const detectedMarket = detectMarket(rawText);
  const ingByKey: Record<string, Ingredient> = {};
  for (const ing of existingIngredients) {
    ingByKey[ing.canonicalKey] = ing;
  }

  // Split by newlines, commas, semicolons, or Indonesian/Javanese conjunctions
  const rawSegments = rawText
    .split(/[\n,;]+|\s+\b(?:dan|sama|serta|karo|lan)\b\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const items: ParsedPasarItem[] = [];
  const unrecognizedLines: string[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const segRaw = rawSegments[i];
    // Strip trailing market phrase so market names/words don't interfere with parsing
    const withoutMarket = segRaw.replace(
      /\s*\b(di|dari|ke|nang|ning|saka|teka)\s+(pasar\s+)?[a-z\s]+$/i,
      ''
    );
    const segClean = normalizeIndonesianNumbers(withoutMarket);

    const aliasHit = findMatchingAlias(segClean);
    const price = parsePriceFromSegment(segClean);

    if (!aliasHit || !price || price <= 0) {
      if (
        !/^(pasar|nota|tgl|tanggal|total|kasir|terima|suwun|belanja)/i.test(segRaw.trim()) &&
        segRaw.trim().length > 4
      ) {
        unrecognizedLines.push(segRaw);
      }
      continue;
    }

    const existing = ingByKey[aliasHit.spec.canonicalKey] ?? null;
    const displayUnit = existing?.displayUnit ?? aliasHit.spec.defaultDisplayUnit;
    const qtyDisplay = Math.max(0.1, parseQuantityFromSegment(segClean, displayUnit));

    const isUnitPrice = /@|\/kg|\/ltr|\/liter|\/ekor|\/pak|per\s*(kg|kilo|liter|ekor|pak)/i.test(
      segRaw
    );
    const pricePerDisplayUnit = isUnitPrice ? price : Math.round(price / qtyDisplay);
    const totalPaid = isUnitPrice ? Math.round(price * qtyDisplay) : price;

    const previousPriceDisplay = existing ? existing.currentPriceDisplay : null;
    const priceChangePct =
      previousPriceDisplay && previousPriceDisplay > 0
        ? ((pricePerDisplayUnit - previousPriceDisplay) / previousPriceDisplay) * 100
        : null;

    items.push({
      id: `${aliasHit.spec.canonicalKey}-${i}-${Date.now()}`,
      canonicalKey: aliasHit.spec.canonicalKey,
      ingredientId: existing?.id ?? null,
      name: existing?.name ?? aliasHit.spec.name,
      displayUnit,
      qtyDisplay,
      totalPaid,
      pricePerDisplayUnit,
      previousPriceDisplay,
      priceChangePct,
      matchedAlias: aliasHit.matchedAlias,
      isNewIngredient: !existing,
    });
  }

  return {
    rawText,
    detectedMarket,
    items,
    unrecognizedLines,
  };
}

export const parsePasarIndonesiaInput = parseSuroboyoanPasarInput;
