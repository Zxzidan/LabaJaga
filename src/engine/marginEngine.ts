/**
 * Dynamic HPP & Ojol Layered-Fee Engine
 * Exact formulas from DESIGN.md Section 6.
 */

import {
  type Ingredient,
  type IngredientCostLine,
  type MarginZone,
  type MarketRadarRow,
  type Menu,
  type MenuMarginReport,
  type OjolPlatformConfig,
  type OjolPlatformId,
  type OjolSimulationInput,
  type OjolSimulationResult,
  type PosChannel,
  type RecipeItem,
  type SurabayaMarketBenchmark,
} from '@/types/domain';
import { formatPercent, formatRupiah } from '@/utils/format';

export function getMenuPriceForPlatform(menu: Menu, platformId: OjolPlatformId): number {
  return menu.sellingPrices?.[platformId] ?? menu.sellingPriceOjol;
}

export function getMenuPriceForChannel(menu: Menu, channel: PosChannel): number {
  if (channel === 'offline') return menu.sellingPriceOffline;
  return getMenuPriceForPlatform(menu, channel);
}

/**
 * 1. Cost_base = Harga Beli per Satuan Pasar / Display Multiplier
 *    Example: Cabai Rawit Rp76.000/kg -> Rp76/gram
 */
export function calcCostPerBaseUnit(ingredient: Ingredient): number {
  if (ingredient.displayMultiplier <= 0) return 0;
  return ingredient.currentPriceDisplay / ingredient.displayMultiplier;
}

/**
 * 2. HPP_total = sum(Qty_i,base * Cost_i,base) + Overhead_gas+kemasan
 */
export function calcMenuHpp(
  menu: Menu,
  recipeItems: RecipeItem[],
  ingredientsById: Record<number, Ingredient>
): {
  ingredientCost: number;
  overheadCost: number;
  hppTotal: number;
  breakdown: IngredientCostLine[];
} {
  const menuItems = recipeItems.filter((item) => item.menuId === menu.id);
  const breakdown: IngredientCostLine[] = [];
  let ingredientCost = 0;

  for (const item of menuItems) {
    const ing = ingredientsById[item.ingredientId];
    if (!ing) continue;
    const costPerBaseUnit = calcCostPerBaseUnit(ing);
    const lineCost = item.quantityBaseUnit * costPerBaseUnit;
    ingredientCost += lineCost;
    breakdown.push({
      ingredientId: ing.id,
      canonicalKey: ing.canonicalKey,
      name: ing.name,
      baseUnit: ing.baseUnit,
      quantityBaseUnit: item.quantityBaseUnit,
      costPerBaseUnit,
      lineCost,
    });
  }

  const overheadCost = menu.overheadPerPortion;
  return {
    ingredientCost,
    overheadCost,
    hppTotal: ingredientCost + overheadCost,
    breakdown,
  };
}

/**
 * 3. Net Payout = P * (1 - d) * (1 - c) - F
 */
export function calcNetPayout(
  price: number,
  promoDiscountPct: number,
  commissionPct: number,
  fixedFee: number
): number {
  const d = Math.max(0, Math.min(0.8, promoDiscountPct / 100));
  const c = Math.max(0, Math.min(0.8, commissionPct / 100));
  return price * (1 - d) * (1 - c) - fixedFee;
}

/**
 * 3-Zone Margin Health Classification
 * AMAN >= 20% | WASPADA 10% - 19.9% | BONCOS < 10%
 */
export function classifyMarginZone(marginPct: number): MarginZone {
  if (marginPct >= 20) return 'AMAN';
  if (marginPct >= 10) return 'WASPADA';
  return 'BONCOS';
}

/**
 * 5. Recommended Safe Ojol Price (rounded UP to nearest Rp500)
 *    P_rec = ceil(((HPP_total + F) / ((1 - d)(1 - c) - m_target)) / 500) * 500
 */
export function calcRecommendedPrice(
  hppTotal: number,
  promoDiscountPct: number,
  commissionPct: number,
  fixedFee: number,
  targetMarginPct: number
): number {
  const d = Math.max(0, Math.min(0.6, promoDiscountPct / 100));
  const c = Math.max(0, Math.min(0.6, commissionPct / 100));
  const retentionRate = (1 - d) * (1 - c);

  let mTarget = Math.max(0, targetMarginPct / 100);
  if (retentionRate - mTarget <= 0.08) {
    mTarget = Math.max(0.05, retentionRate - 0.12);
  }

  const denom = retentionRate - mTarget;
  if (denom <= 0.01) {
    return Math.ceil((hppTotal + fixedFee + 5000) / 500) * 500;
  }

  const rawPrice = (hppTotal + fixedFee) / denom;
  return Math.ceil(rawPrice / 500) * 500;
}

export function evaluateMenuForPlatform(
  menu: Menu,
  recipeItems: RecipeItem[],
  ingredientsById: Record<number, Ingredient>,
  platform: OjolPlatformConfig,
  promoDiscountPct = 0
): MenuMarginReport {
  const { ingredientCost, overheadCost, hppTotal, breakdown } = calcMenuHpp(
    menu,
    recipeItems,
    ingredientsById
  );
  const sellingPrice = getMenuPriceForPlatform(menu, platform.id);
  const netPayout = calcNetPayout(
    sellingPrice,
    promoDiscountPct,
    platform.commissionPct,
    platform.fixedFee
  );
  const netProfit = netPayout - hppTotal;
  const netMarginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : -100;
  const zone = classifyMarginZone(netMarginPct);

  const recommendedPrice = calcRecommendedPrice(
    hppTotal,
    promoDiscountPct,
    platform.commissionPct,
    platform.fixedFee,
    menu.targetMarginPct || 22
  );
  const priceDelta = Math.max(0, recommendedPrice - sellingPrice);

  const projectedPayoutAtRec = calcNetPayout(
    recommendedPrice,
    promoDiscountPct,
    platform.commissionPct,
    platform.fixedFee
  );
  const extraProfitPerOrder = Math.max(0, projectedPayoutAtRec - netPayout);
  const monthlyImpactIfFixed = extraProfitPerOrder * Math.max(1, menu.estimatedMonthlyOrders || 100);

  return {
    menu,
    platform,
    ingredientCost,
    overheadCost,
    hppTotal,
    sellingPrice,
    promoDiscountPct,
    netPayout,
    netProfit,
    netMarginPct,
    zone,
    recommendedPrice,
    priceDelta,
    monthlyImpactIfFixed,
    ingredientBreakdown: breakdown,
  };
}

export function simulateOjolPromo(input: OjolSimulationInput): OjolSimulationResult {
  const combinedPrice = input.sellingPrice + input.bundling.extraPrice;
  const combinedHpp = input.hppBase + input.bundling.extraHpp;

  const d = Math.max(0, Math.min(0.45, input.promoDiscountPct / 100));
  const c = input.platform.commissionPct / 100;

  const discountAmount = combinedPrice * d;
  const afterDiscount = combinedPrice - discountAmount;
  const commissionAmount = afterDiscount * c;
  const netPayout = afterDiscount - commissionAmount - input.platform.fixedFee;
  const netProfit = netPayout - combinedHpp;
  const netMarginPct = combinedPrice > 0 ? (netProfit / combinedPrice) * 100 : -100;
  const zone = classifyMarginZone(netMarginPct);

  const recommendedSinglePrice = calcRecommendedPrice(
    input.hppBase,
    input.promoDiscountPct,
    input.platform.commissionPct,
    input.platform.fixedFee,
    input.targetMarginPct
  );

  const recommendedCombinedPrice = calcRecommendedPrice(
    combinedHpp,
    input.promoDiscountPct,
    input.platform.commissionPct,
    input.platform.fixedFee,
    input.targetMarginPct
  );

  let adviceTitle = '';
  let adviceBody = '';

  if (zone === 'BONCOS') {
    adviceTitle =
      netProfit < 0
        ? `Rugi ${formatRupiah(Math.abs(netProfit))} tiap order!`
        : `Bahaya! Margin cuma ${formatPercent(netMarginPct)}`;
    adviceBody =
      input.promoDiscountPct >= 20 && input.bundling.id === 'none'
        ? `Diskon ${input.promoDiscountPct}% memakan laba di ${input.platform.name}. Wajibkan bundling Es Sinom Segar (+Rp 8.000) atau naikkan harga menu ke ${formatRupiah(recommendedSinglePrice)}.`
        : `Setujui promo hanya jika harga jual dinaikkan ke ${formatRupiah(recommendedCombinedPrice)} agar tetap masuk Zona Aman (${input.targetMarginPct}%).`;
  } else if (zone === 'WASPADA') {
    adviceTitle = `Margin tipis (${formatPercent(netMarginPct)}) — rawan boncos`;
    adviceBody = `Jika harga cabai atau ayam naik 10% minggu ini, ${input.menuName} langsung jatuh ke Zona Boncos. Idealnya pasang harga ${formatRupiah(recommendedCombinedPrice)} atau kurangi subsidi promo.`;
  } else {
    adviceTitle = `Aman ikut promo ${input.platform.name}!`;
    adviceBody =
      input.bundling.id !== 'none'
        ? `Subsidi silang ${input.bundling.shortName} berhasil mengunci laba bersih ${formatRupiah(netProfit)}/porsi (${formatPercent(netMarginPct)}).`
        : `Dengan skema ini, tiap order menyumbang laba bersih ${formatRupiah(netProfit)}/porsi (${formatPercent(netMarginPct)}).`;
  }

  return {
    combinedPrice,
    combinedHpp,
    discountAmount,
    commissionAmount,
    fixedFee: input.platform.fixedFee,
    netPayout,
    netProfit,
    netMarginPct,
    zone,
    recommendedSinglePrice,
    recommendedCombinedPrice,
    adviceTitle,
    adviceBody,
  };
}

export function buildMarketRadar(
  ingredients: Ingredient[],
  benchmarks: SurabayaMarketBenchmark[]
): MarketRadarRow[] {
  const ingByKey: Record<string, Ingredient> = {};
  for (const ing of ingredients) {
    ingByKey[ing.canonicalKey] = ing;
  }

  const rows: MarketRadarRow[] = benchmarks.map((bm) => {
    const matchedIng = ingByKey[bm.canonicalKey];
    const currentPrice = matchedIng ? matchedIng.currentPriceDisplay : bm.pasarWonokromo;
    const lastMarketSource = matchedIng ? matchedIng.lastMarketSource : 'Belum tercatat';

    const marketPrices = [
      { name: 'Pasar Keputran', price: bm.pasarKeputran },
      { name: 'Pasar Wonokromo', price: bm.pasarWonokromo },
      { name: 'Pasar Soponyono', price: bm.pasarSoponyono },
      { name: 'Pasar Pabean', price: bm.pasarPabean },
    ];

    const cheapest = marketPrices.reduce((min, cur) => (cur.price < min.price ? cur : min));
    const savingRp = Math.max(0, currentPrice - cheapest.price);
    const potentialSavingPct = currentPrice > 0 ? (savingRp / currentPrice) * 100 : 0;

    // Conservative monthly usage multiplier per commodity for realistic UMKM saving insight
    const monthlyUnits =
      bm.canonicalKey === 'cabai_rawit'
        ? 18
        : bm.canonicalKey === 'ayam_potong'
          ? 65
          : bm.canonicalKey === 'bebek_potong'
            ? 45
            : bm.canonicalKey === 'minyak_goreng'
              ? 30
              : bm.canonicalKey === 'beras_medium'
                ? 50
                : bm.canonicalKey === 'daging_sapi'
                  ? 22
                  : 20;

    return {
      canonicalKey: bm.canonicalKey,
      ingredientName: bm.ingredientName,
      displayUnit: bm.displayUnit,
      currentPrice,
      lastMarketSource,
      markets: marketPrices.map((m) => ({
        ...m,
        isCheapest: m.name === cheapest.name,
      })),
      cheapestMarket: cheapest.name,
      cheapestPrice: cheapest.price,
      savingRp,
      potentialSavingPct,
      estimatedMonthlySavingRp: savingRp * monthlyUnits,
    };
  });

  return rows.sort((a, b) => b.potentialSavingPct - a.potentialSavingPct);
}
