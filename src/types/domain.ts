export type BaseUnit = 'g' | 'ml' | 'pcs';

export type SourceType = 'voice_suroboyoan' | 'receipt_ocr' | 'manual';

export type MarginZone = 'AMAN' | 'WASPADA' | 'BONCOS';

export type OjolPlatformId = 'gofood' | 'grabfood' | 'shopeefood';

export type BundlingOptionId = 'none' | 'es_sinom' | 'es_teh_jumbo';

export interface OjolPlatformConfig {
  id: OjolPlatformId;
  name: string;
  commissionPct: number;
  fixedFee: number;
  accent: string;
  tintBg: string;
}

export const OJOL_PLATFORMS: Record<OjolPlatformId, OjolPlatformConfig> = {
  gofood: {
    id: 'gofood',
    name: 'GoFood',
    commissionPct: 20,
    fixedFee: 1000,
    accent: '#00AA13',
    tintBg: '#E6F7E8',
  },
  grabfood: {
    id: 'grabfood',
    name: 'GrabFood',
    commissionPct: 20,
    fixedFee: 1500,
    accent: '#00B14F',
    tintBg: '#E6F8EE',
  },
  shopeefood: {
    id: 'shopeefood',
    name: 'ShopeeFood',
    commissionPct: 20,
    fixedFee: 1000,
    accent: '#EE4D2D',
    tintBg: '#FDECE8',
  },
};

export interface BundlingOption {
  id: BundlingOptionId;
  name: string;
  shortName: string;
  description: string;
  extraPrice: number;
  extraHpp: number;
}

export const BUNDLING_OPTIONS: Record<BundlingOptionId, BundlingOption> = {
  none: {
    id: 'none',
    name: 'Tanpa Bundling',
    shortName: 'Tanpa',
    description: 'Jual menu satuan saja',
    extraPrice: 0,
    extraHpp: 0,
  },
  es_sinom: {
    id: 'es_sinom',
    name: '+ Es Sinom Segar',
    shortName: 'Es Sinom',
    description: 'Margin tinggi khas Surabaya',
    extraPrice: 8000,
    extraHpp: 2100,
  },
  es_teh_jumbo: {
    id: 'es_teh_jumbo',
    name: '+ Es Teh Jumbo',
    shortName: 'Es Teh',
    description: 'Penahan subsidi promo ojol',
    extraPrice: 6000,
    extraHpp: 1200,
  },
};

export interface Ingredient {
  id: number;
  canonicalKey: string;
  name: string;
  category: 'Bumbu & Cabai' | 'Protein' | 'Sembako' | 'Minuman' | 'Lainnya';
  baseUnit: BaseUnit;
  displayUnit: string;
  displayMultiplier: number;
  currentPriceDisplay: number;
  lastMarketSource: string;
  updatedAt: string;
}

export interface IngredientPriceHistory {
  id: number;
  ingredientId: number;
  ingredientName: string;
  displayUnit: string;
  priceDisplay: number;
  previousPriceDisplay: number | null;
  marketName: string;
  sourceType: SourceType;
  rawInput: string;
  recordedAt: string;
}

export interface PlatformPrices {
  gofood: number;
  grabfood: number;
  shopeefood: number;
}

export interface Menu {
  id: number;
  name: string;
  category: string;
  imageUri?: string;
  isAvailable?: boolean;
  sellingPriceOffline: number;
  sellingPriceOjol: number;
  sellingPrices?: PlatformPrices;
  overheadPerPortion: number;
  targetMarginPct: number;
  estimatedMonthlyOrders: number;
}

export type PosChannel = 'offline' | 'gofood' | 'grabfood' | 'shopeefood';

export type PaymentMethod = 'tunai' | 'qris' | 'ojol';

export interface PosCartItem {
  menuId: number;
  name: string;
  quantity: number;
  unitPrice: number;
  unitHpp: number;
}

export interface PosTransaction {
  id: number;
  orderNumber: string;
  channel: PosChannel;
  paymentMethod: PaymentMethod;
  items: PosCartItem[];
  subtotal: number;
  platformFee: number;
  netRevenue: number;
  totalHpp: number;
  netProfit: number;
  cashReceived?: number;
  changeAmount?: number;
  recordedAt: string;
}

export interface ProductInput {
  id?: number;
  name: string;
  category: string;
  imageUri?: string;
  sellingPriceOffline: number;
  sellingPriceGoFood: number;
  sellingPriceGrabFood: number;
  sellingPriceShopeeFood: number;
  overheadPerPortion: number;
  targetMarginPct: number;
  isAvailable?: boolean;
  manualRecipe?: { ingredientId: number; quantityBaseUnit: number }[];
}

export interface TodayPosSummary {
  orderCount: number;
  grossSales: number;
  netRevenue: number;
  totalHpp: number;
  netProfit: number;
}

export interface RecipeItem {
  id: number;
  menuId: number;
  ingredientId: number;
  quantityBaseUnit: number;
}

export interface SurabayaMarketBenchmark {
  canonicalKey: string;
  ingredientName: string;
  displayUnit: string;
  pasarKeputran: number;
  pasarWonokromo: number;
  pasarSoponyono: number;
  pasarPabean: number;
  updatedAt: string;
}

export interface IngredientCostLine {
  ingredientId: number;
  canonicalKey: string;
  name: string;
  baseUnit: BaseUnit;
  quantityBaseUnit: number;
  costPerBaseUnit: number;
  lineCost: number;
}

export interface MenuMarginReport {
  menu: Menu;
  platform: OjolPlatformConfig;
  ingredientCost: number;
  overheadCost: number;
  hppTotal: number;
  sellingPrice: number;
  promoDiscountPct: number;
  netPayout: number;
  netProfit: number;
  netMarginPct: number;
  zone: MarginZone;
  recommendedPrice: number;
  priceDelta: number;
  monthlyImpactIfFixed: number;
  ingredientBreakdown: IngredientCostLine[];
}

export interface OjolSimulationInput {
  menuName: string;
  hppBase: number;
  sellingPrice: number;
  platform: OjolPlatformConfig;
  promoDiscountPct: number;
  bundling: BundlingOption;
  targetMarginPct: number;
}

export interface OjolSimulationResult {
  combinedPrice: number;
  combinedHpp: number;
  discountAmount: number;
  commissionAmount: number;
  fixedFee: number;
  netPayout: number;
  netProfit: number;
  netMarginPct: number;
  zone: MarginZone;
  recommendedSinglePrice: number;
  recommendedCombinedPrice: number;
  adviceTitle: string;
  adviceBody: string;
}

export interface ParsedPasarItem {
  id: string;
  canonicalKey: string;
  ingredientId: number | null;
  name: string;
  displayUnit: string;
  qtyDisplay: number;
  totalPaid: number;
  pricePerDisplayUnit: number;
  previousPriceDisplay: number | null;
  priceChangePct: number | null;
  matchedAlias: string;
  isNewIngredient: boolean;
}

export interface PasarParseResult {
  rawText: string;
  detectedMarket: string | null;
  items: ParsedPasarItem[];
  unrecognizedLines: string[];
}

export interface EstimatedRecipeLine {
  canonicalKey: string;
  name: string;
  baseUnit: BaseUnit;
  displayUnit: string;
  displayMultiplier: number;
  defaultPriceDisplay: number;
  quantityBaseUnit: number;
  estimatedCost: number;
}

export interface EstimatedMenuDraft {
  id: string;
  name: string;
  category: string;
  sellingPriceOffline: number;
  sellingPriceOjol: number;
  overheadPerPortion: number;
  targetMarginPct: number;
  recipeLines: EstimatedRecipeLine[];
  estimatedHpp: number;
  recommendedOjolPrice: number;
  sourceTemplate: string;
}

export interface MarketRadarRow {
  canonicalKey: string;
  ingredientName: string;
  displayUnit: string;
  currentPrice: number;
  lastMarketSource: string;
  markets: {
    name: string;
    price: number;
    isCheapest: boolean;
  }[];
  cheapestMarket: string;
  cheapestPrice: number;
  savingRp: number;
  potentialSavingPct: number;
  estimatedMonthlySavingRp: number;
}

export interface IngestSummary {
  updatedCount: number;
  marketName: string;
  affectedMenuNames: string[];
  newlyBoncosMenus: string[];
}

export type TextSizeOption = 'Kecil' | 'Sedang' | 'Besar';

export interface MerchantPreferences {
  boncosAlert: boolean;
  pasarDigest: boolean;
  compactMode: boolean;
  textSize: TextSizeOption;
  pinLock: boolean;
}

export type CloudSyncStatus =
  | 'disabled'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'error';

export interface CloudSyncState {
  configured: boolean;
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  errorMessage: string | null;
  uid: string | null;
  email: string | null;
  isAnonymous: boolean;
}
