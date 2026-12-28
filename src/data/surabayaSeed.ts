/**
 * Realistic Surabaya F&B Seed Data
 * Demonstrates 2 ZONA BONCOS, 1 ZONA WASPADA, and 2 ZONA AMAN menus out-of-the-box.
 */

import {
  type Ingredient,
  type IngredientPriceHistory,
  type Menu,
  type MerchantPreferences,
  type OjolPlatformId,
  type PosTransaction,
  type RecipeItem,
  type SurabayaMarketBenchmark,
} from '@/types/domain';

export interface LabaJagaState {
  merchantName: string;
  merchantArea: string;
  merchantBio: string;
  merchantPhone: string;
  merchantEmail: string;
  merchantPhotoUri: string;
  selectedPlatform: OjolPlatformId;
  savedMonthlyMarginRp: number;
  optionalApiUrl: string;
  preferences: MerchantPreferences;
  ingredients: Ingredient[];
  menus: Menu[];
  recipeItems: RecipeItem[];
  priceHistory: IngredientPriceHistory[];
  benchmarks: SurabayaMarketBenchmark[];
  posTransactions: PosTransaction[];
}

const nowIso = () => new Date().toISOString();
const minsAgoIso = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();

export const INITIAL_SEED_STATE: LabaJagaState = {
  merchantName: 'Depot Bebek & Penyetan Cak Hendra',
  merchantArea: 'Gubeng, Surabaya',
  merchantBio:
    'Depot bebek & penyetan khas Surabaya. Jaga margin warung & ojol tetap aman.',
  merchantPhone: '0812-3456-7890',
  merchantEmail: 'cakhendra@labajaga.id',
  merchantPhotoUri: '',
  selectedPlatform: 'gofood',
  savedMonthlyMarginRp: 420000,
  optionalApiUrl: '',
  preferences: {
    boncosAlert: true,
    pasarDigest: true,
    compactMode: false,
    textSize: 'Sedang',
    pinLock: false,
  },
  ingredients: [
    {
      id: 1,
      canonicalKey: 'cabai_rawit',
      name: 'Cabai Rawit',
      category: 'Bumbu & Cabai',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 88000,
      lastMarketSource: 'Pasar Wonokromo',
      updatedAt: minsAgoIso(25),
    },
    {
      id: 2,
      canonicalKey: 'bawang_merah',
      name: 'Bawang Merah',
      category: 'Bumbu & Cabai',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 36000,
      lastMarketSource: 'Pasar Wonokromo',
      updatedAt: minsAgoIso(25),
    },
    {
      id: 3,
      canonicalKey: 'bawang_putih',
      name: 'Bawang Putih',
      category: 'Bumbu & Cabai',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 42000,
      lastMarketSource: 'Pasar Soponyono',
      updatedAt: minsAgoIso(180),
    },
    {
      id: 4,
      canonicalKey: 'ayam_potong',
      name: 'Ayam Potong',
      category: 'Protein',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 42000,
      lastMarketSource: 'Pasar Wonokromo',
      updatedAt: minsAgoIso(120),
    },
    {
      id: 5,
      canonicalKey: 'bebek_potong',
      name: 'Bebek Potong',
      category: 'Protein',
      baseUnit: 'pcs',
      displayUnit: 'ekor',
      displayMultiplier: 4,
      currentPriceDisplay: 64000,
      lastMarketSource: 'Pasar Wonokromo',
      updatedAt: minsAgoIso(190),
    },
    {
      id: 6,
      canonicalKey: 'daging_sapi',
      name: 'Daging Sapi',
      category: 'Protein',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 132000,
      lastMarketSource: 'Pasar Soponyono',
      updatedAt: minsAgoIso(400),
    },
    {
      id: 7,
      canonicalKey: 'telur_ayam',
      name: 'Telur Ayam',
      category: 'Protein',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 29000,
      lastMarketSource: 'Pasar Keputran',
      updatedAt: minsAgoIso(520),
    },
    {
      id: 8,
      canonicalKey: 'minyak_goreng',
      name: 'Minyak Goreng',
      category: 'Sembako',
      baseUnit: 'ml',
      displayUnit: 'liter',
      displayMultiplier: 1000,
      currentPriceDisplay: 18500,
      lastMarketSource: 'Pasar Soponyono',
      updatedAt: minsAgoIso(560),
    },
    {
      id: 9,
      canonicalKey: 'beras_medium',
      name: 'Beras Medium',
      category: 'Sembako',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 15500,
      lastMarketSource: 'Pasar Pabean',
      updatedAt: minsAgoIso(720),
    },
    {
      id: 10,
      canonicalKey: 'kluwek',
      name: 'Kluwek Rawon',
      category: 'Bumbu & Cabai',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 68000,
      lastMarketSource: 'Pasar Pabean',
      updatedAt: minsAgoIso(760),
    },
    {
      id: 11,
      canonicalKey: 'tahu_putih',
      name: 'Tahu Putih',
      category: 'Lainnya',
      baseUnit: 'pcs',
      displayUnit: 'pak',
      displayMultiplier: 10,
      currentPriceDisplay: 7500,
      lastMarketSource: 'Pasar Keputran',
      updatedAt: minsAgoIso(840),
    },
    {
      id: 12,
      canonicalKey: 'petis_udang',
      name: 'Petis Udang',
      category: 'Bumbu & Cabai',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 52000,
      lastMarketSource: 'Pasar Pabean',
      updatedAt: minsAgoIso(860),
    },
    {
      id: 13,
      canonicalKey: 'kunyit_sinom',
      name: 'Kunyit & Daun Sinom',
      category: 'Minuman',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 22000,
      lastMarketSource: 'Pasar Keputran',
      updatedAt: minsAgoIso(920),
    },
    {
      id: 14,
      canonicalKey: 'gula_merah',
      name: 'Gula Merah',
      category: 'Minuman',
      baseUnit: 'g',
      displayUnit: 'kg',
      displayMultiplier: 1000,
      currentPriceDisplay: 24000,
      lastMarketSource: 'Pasar Pabean',
      updatedAt: minsAgoIso(950),
    },
  ],
  menus: [
    {
      id: 1,
      name: 'Ayam Penyet Sambal Bawang',
      category: 'Penyetan',
      sellingPriceOffline: 18000,
      sellingPriceOjol: 21000,
      sellingPrices: {
        gofood: 21000,
        grabfood: 22500,
        shopeefood: 21500,
      },
      overheadPerPortion: 2500,
      targetMarginPct: 22,
      estimatedMonthlyOrders: 240,
    },
    {
      id: 2,
      name: 'Nasi Bebek Madura Hitam',
      category: 'Makanan Berat',
      sellingPriceOffline: 25000,
      sellingPriceOjol: 29000,
      sellingPrices: {
        gofood: 29000,
        grabfood: 31000,
        shopeefood: 30000,
      },
      overheadPerPortion: 2800,
      targetMarginPct: 22,
      estimatedMonthlyOrders: 180,
    },
    {
      id: 3,
      name: 'Rawon Daging Rungkut',
      category: 'Berkuah',
      sellingPriceOffline: 26000,
      sellingPriceOjol: 30000,
      sellingPrices: {
        gofood: 30000,
        grabfood: 32000,
        shopeefood: 31000,
      },
      overheadPerPortion: 3000,
      targetMarginPct: 22,
      estimatedMonthlyOrders: 130,
    },
    {
      id: 4,
      name: 'Tahu Tek Petis Surabaya',
      category: 'Khas Surabaya',
      sellingPriceOffline: 15000,
      sellingPriceOjol: 19000,
      sellingPrices: {
        gofood: 19000,
        grabfood: 20500,
        shopeefood: 19500,
      },
      overheadPerPortion: 2000,
      targetMarginPct: 24,
      estimatedMonthlyOrders: 160,
    },
    {
      id: 5,
      name: 'Es Sinom Segar',
      category: 'Minuman',
      sellingPriceOffline: 7000,
      sellingPriceOjol: 9000,
      sellingPrices: {
        gofood: 9000,
        grabfood: 10000,
        shopeefood: 9500,
      },
      overheadPerPortion: 900,
      targetMarginPct: 35,
      estimatedMonthlyOrders: 280,
    },
  ],
  recipeItems: [
    // Ayam Penyet Sambal Bawang (HPP ~ Rp16.588 -> GoFood @21k payout 15.800 -> BONCOS!)
    { id: 1, menuId: 1, ingredientId: 4, quantityBaseUnit: 170 }, // Ayam 170g (7.140)
    { id: 2, menuId: 1, ingredientId: 9, quantityBaseUnit: 120 }, // Beras 120g (1.860)
    { id: 3, menuId: 1, ingredientId: 1, quantityBaseUnit: 40 }, // Cabai Rawit 40g (3.520)
    { id: 4, menuId: 1, ingredientId: 3, quantityBaseUnit: 15 }, // Bawang Putih 15g (630)
    { id: 5, menuId: 1, ingredientId: 8, quantityBaseUnit: 50 }, // Minyak 50ml (925)

    // Nasi Bebek Madura Hitam (HPP ~ Rp24.280 -> GoFood @29k payout 22.200 -> BONCOS!)
    { id: 6, menuId: 2, ingredientId: 5, quantityBaseUnit: 1 }, // Bebek 1 potong (16.000)
    { id: 7, menuId: 2, ingredientId: 9, quantityBaseUnit: 120 }, // Beras 120g (1.860)
    { id: 8, menuId: 2, ingredientId: 1, quantityBaseUnit: 25 }, // Cabai 25g (2.200)
    { id: 9, menuId: 2, ingredientId: 2, quantityBaseUnit: 20 }, // Brambang 20g (720)
    { id: 10, menuId: 2, ingredientId: 8, quantityBaseUnit: 55 }, // Minyak 55ml (1.018)

    // Rawon Daging Rungkut (HPP ~ Rp18.300 -> GoFood @30k payout 23.000 -> ~15.7% WASPADA)
    { id: 11, menuId: 3, ingredientId: 6, quantityBaseUnit: 85 }, // Daging 85g (11.220)
    { id: 12, menuId: 3, ingredientId: 10, quantityBaseUnit: 22 }, // Kluwek 22g (1.496)
    { id: 13, menuId: 3, ingredientId: 9, quantityBaseUnit: 120 }, // Beras 120g (1.860)
    { id: 14, menuId: 3, ingredientId: 2, quantityBaseUnit: 20 }, // Brambang 20g (720)

    // Tahu Tek Petis (HPP ~ Rp7.420 -> GoFood @19k payout 14.200 -> ~35.7% AMAN)
    { id: 15, menuId: 4, ingredientId: 11, quantityBaseUnit: 2 }, // Tahu 2 pcs (1.500)
    { id: 16, menuId: 4, ingredientId: 7, quantityBaseUnit: 60 }, // Telur 60g (1.740)
    { id: 17, menuId: 4, ingredientId: 12, quantityBaseUnit: 25 }, // Petis 25g (1.300)
    { id: 18, menuId: 4, ingredientId: 1, quantityBaseUnit: 10 }, // Cabai 10g (880)

    // Es Sinom Segar (HPP ~ Rp2.180 -> GoFood @9k payout 6.200 -> ~44.7% AMAN)
    { id: 19, menuId: 5, ingredientId: 13, quantityBaseUnit: 25 }, // Sinom 25g (550)
    { id: 20, menuId: 5, ingredientId: 14, quantityBaseUnit: 30 }, // Gula merah 30g (720)
  ],
  priceHistory: [
    {
      id: 1,
      ingredientId: 1,
      ingredientName: 'Cabai Rawit',
      displayUnit: 'kg',
      priceDisplay: 88000,
      previousPriceDisplay: 68000,
      marketName: 'Pasar Wonokromo',
      sourceType: 'voice_suroboyoan',
      rawInput: 'Beli cabai rawit 2 kilo 176 ribu di Pasar Wonokromo',
      recordedAt: minsAgoIso(25),
    },
    {
      id: 2,
      ingredientId: 2,
      ingredientName: 'Bawang Merah',
      displayUnit: 'kg',
      priceDisplay: 36000,
      previousPriceDisplay: 31000,
      marketName: 'Pasar Wonokromo',
      sourceType: 'voice_suroboyoan',
      rawInput: 'Beli bawang merah 1 kilo 36 ribu di Pasar Wonokromo',
      recordedAt: minsAgoIso(25),
    },
    {
      id: 3,
      ingredientId: 4,
      ingredientName: 'Ayam Potong',
      displayUnit: 'kg',
      priceDisplay: 42000,
      previousPriceDisplay: 37000,
      marketName: 'Pasar Wonokromo',
      sourceType: 'receipt_ocr',
      rawInput: 'Nota kertas subuh: Ayam potong 5kg @42.000',
      recordedAt: minsAgoIso(120),
    },
    {
      id: 4,
      ingredientId: 5,
      ingredientName: 'Bebek Potong',
      displayUnit: 'ekor',
      priceDisplay: 64000,
      previousPriceDisplay: 56000,
      marketName: 'Pasar Wonokromo',
      sourceType: 'receipt_ocr',
      rawInput: 'Nota kertas subuh: Bebek potong 4 ekor 256.000',
      recordedAt: minsAgoIso(190),
    },
  ],
  benchmarks: [
    {
      canonicalKey: 'cabai_rawit',
      ingredientName: 'Cabai Rawit',
      displayUnit: 'kg',
      pasarKeputran: 71000,
      pasarWonokromo: 86000,
      pasarSoponyono: 82000,
      pasarPabean: 76000,
      updatedAt: nowIso(),
    },
    {
      canonicalKey: 'bebek_potong',
      ingredientName: 'Bebek Potong',
      displayUnit: 'ekor',
      pasarKeputran: 56000,
      pasarWonokromo: 63000,
      pasarSoponyono: 60000,
      pasarPabean: 53000,
      updatedAt: nowIso(),
    },
    {
      canonicalKey: 'ayam_potong',
      ingredientName: 'Ayam Potong',
      displayUnit: 'kg',
      pasarKeputran: 36000,
      pasarWonokromo: 41000,
      pasarSoponyono: 39000,
      pasarPabean: 37500,
      updatedAt: nowIso(),
    },
    {
      canonicalKey: 'bawang_merah',
      ingredientName: 'Bawang Merah',
      displayUnit: 'kg',
      pasarKeputran: 29000,
      pasarWonokromo: 35000,
      pasarSoponyono: 33000,
      pasarPabean: 31000,
      updatedAt: nowIso(),
    },
    {
      canonicalKey: 'minyak_goreng',
      ingredientName: 'Minyak Goreng',
      displayUnit: 'liter',
      pasarKeputran: 16500,
      pasarWonokromo: 18500,
      pasarSoponyono: 17500,
      pasarPabean: 16000,
      updatedAt: nowIso(),
    },
    {
      canonicalKey: 'daging_sapi',
      ingredientName: 'Daging Sapi',
      displayUnit: 'kg',
      pasarKeputran: 121000,
      pasarWonokromo: 129000,
      pasarSoponyono: 131000,
      pasarPabean: 118000,
      updatedAt: nowIso(),
    },
  ],
  posTransactions: [
    {
      id: 1,
      orderNumber: 'LJ-1001',
      channel: 'offline',
      paymentMethod: 'qris',
      items: [
        { menuId: 4, name: 'Tahu Tek Petis Surabaya', quantity: 2, unitPrice: 15000, unitHpp: 7420 },
        { menuId: 5, name: 'Es Sinom Segar', quantity: 2, unitPrice: 7000, unitHpp: 2170 },
      ],
      subtotal: 44000,
      platformFee: 0,
      netRevenue: 44000,
      totalHpp: 19180,
      netProfit: 24820,
      recordedAt: minsAgoIso(45),
    },
    {
      id: 2,
      orderNumber: 'LJ-1002',
      channel: 'gofood',
      paymentMethod: 'ojol',
      items: [
        { menuId: 3, name: 'Rawon Daging Rungkut', quantity: 1, unitPrice: 30000, unitHpp: 18296 },
        { menuId: 5, name: 'Es Sinom Segar', quantity: 1, unitPrice: 9000, unitHpp: 2170 },
      ],
      subtotal: 39000,
      platformFee: 8800,
      netRevenue: 30200,
      totalHpp: 20466,
      netProfit: 9734,
      recordedAt: minsAgoIso(15),
    },
  ],
};
