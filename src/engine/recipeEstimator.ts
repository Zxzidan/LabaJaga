/**
 * Local Surabaya Culinary Menu-to-Recipe Estimator (Zero-Friction 1-Minute Onboarding)
 */

import { calcRecommendedPrice } from '@/engine/marginEngine';
import {
  type BaseUnit,
  type EstimatedMenuDraft,
  type EstimatedRecipeLine,
  type Ingredient,
  OJOL_PLATFORMS,
} from '@/types/domain';

interface RecipeTemplateSpec {
  id: string;
  keywords: string[];
  defaultName: string;
  category: string;
  defaultOfflinePrice: number;
  overhead: number;
  targetMarginPct: number;
  ingredients: {
    canonicalKey: string;
    name: string;
    baseUnit: BaseUnit;
    displayUnit: string;
    displayMultiplier: number;
    defaultPriceDisplay: number;
    quantityBaseUnit: number;
  }[];
}

const SURABAYA_RECIPE_TEMPLATES: RecipeTemplateSpec[] = [
  {
    id: 'nasi_bebek',
    keywords: ['bebek', 'madura', 'sinjay', 'hitam'],
    defaultName: 'Nasi Bebek Madura',
    category: 'Makanan Berat',
    defaultOfflinePrice: 25000,
    overhead: 2800,
    targetMarginPct: 22,
    ingredients: [
      {
        canonicalKey: 'bebek_potong',
        name: 'Bebek Potong',
        baseUnit: 'pcs',
        displayUnit: 'ekor',
        displayMultiplier: 4,
        defaultPriceDisplay: 56000,
        quantityBaseUnit: 1,
      },
      {
        canonicalKey: 'beras_medium',
        name: 'Beras Medium',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 15000,
        quantityBaseUnit: 120,
      },
      {
        canonicalKey: 'cabai_rawit',
        name: 'Cabai Rawit',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 86000,
        quantityBaseUnit: 25,
      },
      {
        canonicalKey: 'bawang_merah',
        name: 'Bawang Merah',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 34000,
        quantityBaseUnit: 20,
      },
      {
        canonicalKey: 'minyak_goreng',
        name: 'Minyak Goreng',
        baseUnit: 'ml',
        displayUnit: 'liter',
        displayMultiplier: 1000,
        defaultPriceDisplay: 17500,
        quantityBaseUnit: 60,
      },
    ],
  },
  {
    id: 'ayam_penyet',
    keywords: ['penyet', 'geprek', 'ayam', 'sambal'],
    defaultName: 'Ayam Penyet Sambal Bawang',
    category: 'Penyetan',
    defaultOfflinePrice: 19000,
    overhead: 2500,
    targetMarginPct: 22,
    ingredients: [
      {
        canonicalKey: 'ayam_potong',
        name: 'Ayam Potong',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 41000,
        quantityBaseUnit: 170,
      },
      {
        canonicalKey: 'beras_medium',
        name: 'Beras Medium',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 15000,
        quantityBaseUnit: 120,
      },
      {
        canonicalKey: 'cabai_rawit',
        name: 'Cabai Rawit',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 86000,
        quantityBaseUnit: 35,
      },
      {
        canonicalKey: 'bawang_putih',
        name: 'Bawang Putih',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 40000,
        quantityBaseUnit: 15,
      },
      {
        canonicalKey: 'minyak_goreng',
        name: 'Minyak Goreng',
        baseUnit: 'ml',
        displayUnit: 'liter',
        displayMultiplier: 1000,
        defaultPriceDisplay: 17500,
        quantityBaseUnit: 50,
      },
    ],
  },
  {
    id: 'rawon',
    keywords: ['rawon', 'setan', 'sapi', 'kluwek'],
    defaultName: 'Rawon Daging Surabaya',
    category: 'Berkuah',
    defaultOfflinePrice: 28000,
    overhead: 3000,
    targetMarginPct: 22,
    ingredients: [
      {
        canonicalKey: 'daging_sapi',
        name: 'Daging Sapi',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 128000,
        quantityBaseUnit: 80,
      },
      {
        canonicalKey: 'kluwek',
        name: 'Kluwek Rawon',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 68000,
        quantityBaseUnit: 18,
      },
      {
        canonicalKey: 'beras_medium',
        name: 'Beras Medium',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 15000,
        quantityBaseUnit: 120,
      },
      {
        canonicalKey: 'bawang_merah',
        name: 'Bawang Merah',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 34000,
        quantityBaseUnit: 15,
      },
    ],
  },
  {
    id: 'tahu_tek',
    keywords: ['tahu tek', 'tahu', 'petis', 'lontong', 'telor'],
    defaultName: 'Tahu Tek Petis',
    category: 'Khas Surabaya',
    defaultOfflinePrice: 15000,
    overhead: 2000,
    targetMarginPct: 24,
    ingredients: [
      {
        canonicalKey: 'tahu_putih',
        name: 'Tahu Putih',
        baseUnit: 'pcs',
        displayUnit: 'pak',
        displayMultiplier: 10,
        defaultPriceDisplay: 8000,
        quantityBaseUnit: 2,
      },
      {
        canonicalKey: 'telur_ayam',
        name: 'Telur Ayam',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 29000,
        quantityBaseUnit: 60,
      },
      {
        canonicalKey: 'petis_udang',
        name: 'Petis Udang',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 54000,
        quantityBaseUnit: 25,
      },
      {
        canonicalKey: 'cabai_rawit',
        name: 'Cabai Rawit',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 86000,
        quantityBaseUnit: 10,
      },
    ],
  },
  {
    id: 'es_sinom',
    keywords: ['sinom', 'kunyit', 'jamu'],
    defaultName: 'Es Sinom Segar',
    category: 'Minuman',
    defaultOfflinePrice: 7000,
    overhead: 900,
    targetMarginPct: 35,
    ingredients: [
      {
        canonicalKey: 'kunyit_sinom',
        name: 'Kunyit & Daun Sinom',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 22000,
        quantityBaseUnit: 20,
      },
      {
        canonicalKey: 'gula_merah',
        name: 'Gula Merah',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 24000,
        quantityBaseUnit: 30,
      },
    ],
  },
  {
    id: 'es_teh',
    keywords: ['teh', 'es teh', 'jumbo', 'minuman'],
    defaultName: 'Es Teh Jumbo',
    category: 'Minuman',
    defaultOfflinePrice: 5000,
    overhead: 700,
    targetMarginPct: 40,
    ingredients: [
      {
        canonicalKey: 'teh_seduh',
        name: 'Teh Tubruk',
        baseUnit: 'g',
        displayUnit: 'pak',
        displayMultiplier: 50,
        defaultPriceDisplay: 7000,
        quantityBaseUnit: 4,
      },
      {
        canonicalKey: 'gula_merah',
        name: 'Gula Merah',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 24000,
        quantityBaseUnit: 25,
      },
    ],
  },
  {
    id: 'soto_nasi_goreng',
    keywords: ['soto', 'nasi goreng', 'nasgor', 'pecel', 'lele', 'bakso', 'mie'],
    defaultName: 'Soto Ayam Lamongan',
    category: 'Makanan Berat',
    defaultOfflinePrice: 18000,
    overhead: 2300,
    targetMarginPct: 22,
    ingredients: [
      {
        canonicalKey: 'ayam_potong',
        name: 'Ayam Potong',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 41000,
        quantityBaseUnit: 110,
      },
      {
        canonicalKey: 'beras_medium',
        name: 'Beras Medium',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 15000,
        quantityBaseUnit: 110,
      },
      {
        canonicalKey: 'bawang_merah',
        name: 'Bawang Merah',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 34000,
        quantityBaseUnit: 15,
      },
      {
        canonicalKey: 'bawang_putih',
        name: 'Bawang Putih',
        baseUnit: 'g',
        displayUnit: 'kg',
        displayMultiplier: 1000,
        defaultPriceDisplay: 40000,
        quantityBaseUnit: 10,
      },
    ],
  },
];

function extractMenuNameAndPrice(rawLine: string): { name: string; price: number | null } {
  const cleaned = rawLine
    .replace(/^[-•*\d.)\s]+/, '')
    .replace(/rp\.?\s*/gi, '')
    .trim();

  // Match trailing price like "25000", "25.000", "25k", "25rb"
  const priceMatch = cleaned.match(/(\d+(?:[.,]\d{3})*)\s*(k|rb|ribu|ewu)?$/i);
  if (priceMatch) {
    const rawNum = priceMatch[1].replace(/\./g, '').replace(',', '.');
    let parsedPrice = parseFloat(rawNum);
    const mult = priceMatch[2]?.toLowerCase();
    if (mult) {
      parsedPrice *= 1000;
    } else if (parsedPrice < 1000) {
      parsedPrice *= 1000;
    }
    const namePart = cleaned.slice(0, priceMatch.index).replace(/[-:@]+$/, '').trim();
    return {
      name: namePart || cleaned,
      price: Math.round(parsedPrice),
    };
  }

  return { name: cleaned, price: null };
}

export function recalcDraftHpp(draft: EstimatedMenuDraft): EstimatedMenuDraft {
  let ingTotal = 0;
  const updatedLines = draft.recipeLines.map((line) => {
    const unitCost = line.displayMultiplier > 0 ? line.defaultPriceDisplay / line.displayMultiplier : 0;
    const estimatedCost = unitCost * line.quantityBaseUnit;
    ingTotal += estimatedCost;
    return { ...line, estimatedCost };
  });
  const estimatedHpp = ingTotal + draft.overheadPerPortion;
  const recommendedOjolPrice = calcRecommendedPrice(
    estimatedHpp,
    0,
    OJOL_PLATFORMS.gofood.commissionPct,
    OJOL_PLATFORMS.gofood.fixedFee,
    draft.targetMarginPct
  );
  return {
    ...draft,
    recipeLines: updatedLines,
    estimatedHpp,
    recommendedOjolPrice,
  };
}

export function estimateMenusFromText(
  input: string,
  existingIngredients: Ingredient[]
): EstimatedMenuDraft[] {
  const ingByKey: Record<string, Ingredient> = {};
  for (const ing of existingIngredients) {
    ingByKey[ing.canonicalKey] = ing;
  }

  const lines = input
    .split(/[\n,;]+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const drafts: EstimatedMenuDraft[] = [];

  for (let i = 0; i < lines.length; i++) {
    const { name, price } = extractMenuNameAndPrice(lines[i]);
    if (name.length < 2) continue;

    const lower = name.toLowerCase();
    const matchedTemplate =
      SURABAYA_RECIPE_TEMPLATES.find((tpl) => tpl.keywords.some((kw) => lower.includes(kw))) ??
      SURABAYA_RECIPE_TEMPLATES[1]; // Safe Ayam Penyet / Indonesian food fallback

    const recipeLines: EstimatedRecipeLine[] = matchedTemplate.ingredients.map((item) => {
      const existing = ingByKey[item.canonicalKey];
      const defaultPriceDisplay = existing ? existing.currentPriceDisplay : item.defaultPriceDisplay;
      const displayMultiplier = existing ? existing.displayMultiplier : item.displayMultiplier;
      const estimatedCost = (defaultPriceDisplay / displayMultiplier) * item.quantityBaseUnit;

      return {
        canonicalKey: item.canonicalKey,
        name: existing?.name ?? item.name,
        baseUnit: existing?.baseUnit ?? item.baseUnit,
        displayUnit: existing?.displayUnit ?? item.displayUnit,
        displayMultiplier,
        defaultPriceDisplay,
        quantityBaseUnit: item.quantityBaseUnit,
        estimatedCost,
      };
    });

    const offlinePrice = price ?? matchedTemplate.defaultOfflinePrice;
    const rawDraft: EstimatedMenuDraft = {
      id: `draft-${Date.now()}-${i}`,
      name,
      category: matchedTemplate.category,
      sellingPriceOffline: offlinePrice,
      sellingPriceOjol: offlinePrice,
      overheadPerPortion: matchedTemplate.overhead,
      targetMarginPct: matchedTemplate.targetMarginPct,
      recipeLines,
      estimatedHpp: 0,
      recommendedOjolPrice: offlinePrice,
      sourceTemplate: matchedTemplate.defaultName,
    };

    const calculated = recalcDraftHpp(rawDraft);
    drafts.push(calculated);
  }

  return drafts;
}

export const ONBOARDING_TEMPLATES = [
  {
    id: 'depot_bebek',
    label: 'Depot Bebek',
    text: 'Nasi Bebek Madura 26000\nNasi Bebek Sambal Mangga 28000\nEs Sinom Segar 8000',
  },
  {
    id: 'warung_penyetan',
    label: 'Warung Penyetan',
    text: 'Ayam Penyet Sambal Korek 18000\nTahu Tek Telor 16000\nEs Teh Jumbo 6000',
  },
  {
    id: 'katering_rawon',
    label: 'Katering Rawon',
    text: 'Rawon Daging Setan 29000\nSoto Ayam Lamongan 19000\nEs Sinom Segar 8000',
  },
] as const;
