/**
 * SuroboyoanPasarNLP — Local Dialect & Handwritten Receipt Parser (Rp0 Cost)
 * Understands East Java / Suroboyoan numerals, commodity aliases, units, and Surabaya markets.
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
    aliases: ['lombok rawit', 'lombok cilik', 'cabai rawit', 'cabe rawit', 'lombok', 'rawit', 'cabe'],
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
    aliases: ['daging ayam', 'ayam potong', 'ayam', 'pitik'],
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

const NUMBER_WORDS: Record<string, number> = {
  setengah: 0.5,
  stengah: 0.5,
  seprapat: 0.25,
  saprapat: 0.25,
  prapat: 0.25,
  sekilo: 1,
  sak: 1,
  se: 1,
  sa: 1,
  satu: 1,
  siji: 1,
  rong: 2,
  loro: 2,
  dua: 2,
  telung: 3,
  telu: 3,
  tiga: 3,
  patang: 4,
  papat: 4,
  empat: 4,
  limang: 5,
  lima: 5,
  enem: 6,
  nem: 6,
  enam: 6,
  pitung: 7,
  pitu: 7,
  tujuh: 7,
  wolung: 8,
  wolu: 8,
  delapan: 8,
  sangang: 9,
  sanga: 9,
  sembilan: 9,
  sepuluh: 10,
  sewelas: 11,
  rolas: 12,
  limolas: 15,
  rongpuluh: 20,
  selawe: 25,
  seket: 50,
  sewidak: 60,
  satus: 100,
  seratus: 100,
};

function detectMarket(text: string): string | null {
  const lower = text.toLowerCase();
  for (const market of SURABAYA_MARKETS) {
    if (market.patterns.some((p) => lower.includes(p))) {
      return market.label;
    }
  }
  return null;
}

function normalizeTextForParsing(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bsekilo\b/g, '1 kg')
    .replace(/\bsakilo\b/g, '1 kg')
    .replace(/\bseliter\b/g, '1 liter')
    .replace(/\bseekor\b/g, '1 ekor')
    .replace(/\bsak\s+kilo\b/g, '1 kg')
    .replace(/\bsetengah\s+kilo\b/g, '0.5 kg')
    .replace(/\bstengah\s+kilo\b/g, '0.5 kg')
    .replace(/\bseprapat\b/g, '0.25 kg')
    .replace(/\bsaprapat\b/g, '0.25 kg')
    .replace(/\bselawe\s+(ewu|rb|ribu|k)\b/g, '25000')
    .replace(/\bseket\s+(ewu|rb|ribu|k)\b/g, '50000')
    .replace(/\bsewidak\s+(ewu|rb|ribu|k)\b/g, '60000')
    .replace(/\bselawe\b/g, '25000')
    .replace(/\bseket\b/g, '50000')
    .replace(/\bsewidak\b/g, '60000')
    .replace(/\bsatus\s+(ewu|rb|ribu|k)\b/g, '100000')
    .replace(/\bseratus\s+(ewu|rb|ribu|k)\b/g, '100000')
    .replace(/rp\.?\s*/g, '')
    .replace(/(\d)\.(\d{3})/g, '$1$2')
    .replace(/(\d)\.(\d{3})/g, '$1$2')
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');
}

function parsePriceFromSegment(segment: string): number | null {
  // Check explicit multiplied format: "180 ewu", "48 rb", "16 ribu", "95k", "1.5 juta"
  const multMatch = segment.match(/(\d+(?:\.\d+)?)\s*(ewu|rb|ribu|k|atus|ratus|juta|jt)\b/i);
  if (multMatch) {
    const num = parseFloat(multMatch[1]);
    const unit = multMatch[2].toLowerCase();
    if (unit === 'juta' || unit === 'jt') return Math.round(num * 1_000_000);
    if (unit === 'atus' || unit === 'ratus') return Math.round(num * 100);
    return Math.round(num * 1000);
  }

  // Check standalone "selawe ewu" already converted to 25000 or raw big numbers >= 1000
  const numberMatches = [...segment.matchAll(/\b(\d{4,7})\b/g)];
  if (numberMatches.length > 0) {
    const last = numberMatches[numberMatches.length - 1][1];
    return parseInt(last, 10);
  }

  // Check trailing number after '@' or 'total' or 'dadi'
  const afterKeyword = segment.match(/(?:@|total|dadi|bayar|harga|regone|reganya)\s*(\d+(?:\.\d+)?)/i);
  if (afterKeyword) {
    const val = parseFloat(afterKeyword[1]);
    return val < 1000 ? Math.round(val * 1000) : Math.round(val);
  }

  return null;
}

function parseQuantityFromSegment(segment: string, defaultUnit: string): number {
  // Prefer explicit number + unit before the price
  const unitRegex =
    /(\d+(?:\.\d+)?)\s*(kg|kilo|g|gr|gram|ons|liter|ltr|l|ekor|pak|bks|bungkus|krat|ikat|papan)\b/i;
  const m = segment.match(unitRegex);
  if (m) {
    const val = parseFloat(m[1]);
    const unit = m[2].toLowerCase();
    if (unit === 'ons') return val * 0.1;
    if (unit === 'g' || unit === 'gr' || unit === 'gram') {
      return defaultUnit === 'kg' ? val / 1000 : val;
    }
    return val;
  }

  // Look for Suroboyoan number word right before unit or standalone
  const tokens = segment.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok in NUMBER_WORDS && NUMBER_WORDS[tok] <= 100) {
      const next = tokens[i + 1] ?? '';
      if (
        ['kg', 'kilo', 'liter', 'ltr', 'l', 'ekor', 'pak', 'bungkus', 'ons', 'ikat', 'papan'].includes(
          next
        )
      ) {
        const v = NUMBER_WORDS[tok];
        return next === 'ons' ? v * 0.1 : v;
      }
      if (NUMBER_WORDS[tok] <= 20 && i < tokens.length - 1) {
        return NUMBER_WORDS[tok];
      }
    }
  }

  // Handle "2 lombok 180000" where small number appears first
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

  // Split by newlines, commas, semicolons, or 'karo' / 'lan' / 'dan'
  const rawSegments = rawText
    .split(/[\n,;]+|\s+\b(?:karo|lan|dan)\b\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const items: ParsedPasarItem[] = [];
  const unrecognizedLines: string[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const segRaw = rawSegments[i];
    // Strip trailing market phrase so numbers/names don't collide
    const segClean = normalizeTextForParsing(segRaw).replace(
      /\b(nang|ning|di|saka|teka|dari)\s+(pasar\s+)?[a-z\s]+$/i,
      ''
    );

    const aliasHit = findMatchingAlias(segClean);
    const price = parsePriceFromSegment(segClean);

    if (!aliasHit || !price || price <= 0) {
      // Ignore pure header/footer lines on receipts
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

    // Heuristic: on receipts like "Cabe rawit 2kg @86000", '@' indicates unit price not total!
    const isUnitPrice = /@|\/kg|\/ltr|\/liter|\/ekor|\/pak|per\s*(kg|liter|ekor|pak)/i.test(segRaw);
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
