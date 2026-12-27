import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { INITIAL_SEED_STATE, type LabaJagaState } from '@/data/surabayaSeed';
import { buildMarketRadar, evaluateMenuForPlatform } from '@/engine/marginEngine';
import {
  type EstimatedMenuDraft,
  type IngestSummary,
  type Ingredient,
  type IngredientPriceHistory,
  type MarketRadarRow,
  type Menu,
  type MenuMarginReport,
  OJOL_PLATFORMS,
  type OjolPlatformId,
  type ParsedPasarItem,
  type RecipeItem,
  type SourceType,
} from '@/types/domain';

const STORAGE_KEY = '@labajaga/state/v1';

interface ZoneCounts {
  boncos: number;
  waspada: number;
  aman: number;
}

interface LabaJagaContextValue {
  state: LabaJagaState;
  hydrated: boolean;
  ingredientsById: Record<number, Ingredient>;
  menuReports: MenuMarginReport[];
  zoneCounts: ZoneCounts;
  marketRadar: MarketRadarRow[];
  setSelectedPlatform: (platform: OjolPlatformId) => void;
  applyRecommendedOjolPrice: (
    menuId: number,
    newPrice: number,
    extraMonthlySaving?: number
  ) => void;
  updateMenuPrices: (menuId: number, offlinePrice: number, ojolPrice: number) => void;
  updateRecipeQuantity: (menuId: number, ingredientId: number, newQtyBase: number) => void;
  ingestParsedItems: (
    items: ParsedPasarItem[],
    marketName: string,
    sourceType: SourceType,
    rawInput: string
  ) => IngestSummary;
  addEstimatedMenus: (drafts: EstimatedMenuDraft[]) => number;
  applyMarketBenchmarkPrice: (canonicalKey: string, marketName: string, price: number) => void;
  updateMerchantSettings: (patch: {
    merchantName?: string;
    merchantArea?: string;
    optionalApiUrl?: string;
  }) => void;
  resetDemoData: () => Promise<void>;
}

const LabaJagaContext = createContext<LabaJagaContextValue | null>(null);

function cloneSeed(): LabaJagaState {
  return JSON.parse(JSON.stringify(INITIAL_SEED_STATE)) as LabaJagaState;
}

export function LabaJagaProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LabaJagaState>(() => cloneSeed());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<LabaJagaState>;
        if (parsed && Array.isArray(parsed.menus) && Array.isArray(parsed.ingredients)) {
          setState((prev) => ({
            ...prev,
            ...parsed,
          }));
        }
      })
      .catch(() => {
        // Keep seed state if storage unavailable
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {
      // Ignore quota errors gracefully
    });
  }, [state, hydrated]);

  const ingredientsById = useMemo(() => {
    const map: Record<number, Ingredient> = {};
    for (const ing of state.ingredients) {
      map[ing.id] = ing;
    }
    return map;
  }, [state.ingredients]);

  const menuReports = useMemo(() => {
    const platform = OJOL_PLATFORMS[state.selectedPlatform];
    return state.menus.map((menu) =>
      evaluateMenuForPlatform(menu, state.recipeItems, ingredientsById, platform, 0)
    );
  }, [state.menus, state.recipeItems, state.selectedPlatform, ingredientsById]);

  const zoneCounts = useMemo<ZoneCounts>(() => {
    let boncos = 0;
    let waspada = 0;
    let aman = 0;
    for (const r of menuReports) {
      if (r.zone === 'BONCOS') boncos++;
      else if (r.zone === 'WASPADA') waspada++;
      else aman++;
    }
    return { boncos, waspada, aman };
  }, [menuReports]);

  const marketRadar = useMemo(
    () => buildMarketRadar(state.ingredients, state.benchmarks),
    [state.ingredients, state.benchmarks]
  );

  const setSelectedPlatform = useCallback((platform: OjolPlatformId) => {
    setState((prev) => ({ ...prev, selectedPlatform: platform }));
  }, []);

  const applyRecommendedOjolPrice = useCallback(
    (menuId: number, newPrice: number, extraMonthlySaving = 0) => {
      setState((prev) => ({
        ...prev,
        savedMonthlyMarginRp: prev.savedMonthlyMarginRp + Math.max(0, Math.round(extraMonthlySaving)),
        menus: prev.menus.map((m) =>
          m.id === menuId ? { ...m, sellingPriceOjol: Math.round(newPrice) } : m
        ),
      }));
    },
    []
  );

  const updateMenuPrices = useCallback((menuId: number, offlinePrice: number, ojolPrice: number) => {
    setState((prev) => ({
      ...prev,
      menus: prev.menus.map((m) =>
        m.id === menuId
          ? {
              ...m,
              sellingPriceOffline: Math.max(1000, Math.round(offlinePrice)),
              sellingPriceOjol: Math.max(1000, Math.round(ojolPrice)),
            }
          : m
      ),
    }));
  }, []);

  const updateRecipeQuantity = useCallback(
    (menuId: number, ingredientId: number, newQtyBase: number) => {
      const clamped = Math.max(1, Math.round(newQtyBase * 10) / 10);
      setState((prev) => ({
        ...prev,
        recipeItems: prev.recipeItems.map((ri) =>
          ri.menuId === menuId && ri.ingredientId === ingredientId
            ? { ...ri, quantityBaseUnit: clamped }
            : ri
        ),
      }));
    },
    []
  );

  const ingestParsedItems = useCallback(
    (
      items: ParsedPasarItem[],
      marketName: string,
      sourceType: SourceType,
      rawInput: string
    ): IngestSummary => {
      const now = new Date().toISOString();
      const platform = OJOL_PLATFORMS[state.selectedPlatform];

      // Compute before zones
      const beforeMap: Record<number, Ingredient> = {};
      for (const ing of state.ingredients) beforeMap[ing.id] = ing;
      const beforeZoneByMenu: Record<number, string> = {};
      for (const m of state.menus) {
        beforeZoneByMenu[m.id] = evaluateMenuForPlatform(
          m,
          state.recipeItems,
          beforeMap,
          platform
        ).zone;
      }

      const nextIngredients = state.ingredients.map((i) => ({ ...i }));
      const newHistory: IngredientPriceHistory[] = [];
      let nextIngId = nextIngredients.reduce((mx, i) => Math.max(mx, i.id), 0) + 1;
      let nextHistId = state.priceHistory.reduce((mx, h) => Math.max(mx, h.id), 0) + 1;
      const updatedIngredientIds = new Set<number>();

      for (const parsed of items) {
        const idx = nextIngredients.findIndex((i) => i.canonicalKey === parsed.canonicalKey);
        if (idx >= 0) {
          const existing = nextIngredients[idx];
          const prevPrice = existing.currentPriceDisplay;
          nextIngredients[idx] = {
            ...existing,
            currentPriceDisplay: parsed.pricePerDisplayUnit,
            lastMarketSource: marketName,
            updatedAt: now,
          };
          updatedIngredientIds.add(existing.id);
          newHistory.push({
            id: nextHistId++,
            ingredientId: existing.id,
            ingredientName: existing.name,
            displayUnit: existing.displayUnit,
            priceDisplay: parsed.pricePerDisplayUnit,
            previousPriceDisplay: prevPrice,
            marketName,
            sourceType,
            rawInput,
            recordedAt: now,
          });
        } else {
          const newId = nextIngId++;
          const isCount = parsed.displayUnit === 'ekor' || parsed.displayUnit === 'pak';
          const newIng: Ingredient = {
            id: newId,
            canonicalKey: parsed.canonicalKey,
            name: parsed.name,
            category: 'Lainnya',
            baseUnit: isCount ? 'pcs' : parsed.displayUnit === 'liter' ? 'ml' : 'g',
            displayUnit: parsed.displayUnit,
            displayMultiplier: isCount ? (parsed.displayUnit === 'ekor' ? 4 : 10) : 1000,
            currentPriceDisplay: parsed.pricePerDisplayUnit,
            lastMarketSource: marketName,
            updatedAt: now,
          };
          nextIngredients.push(newIng);
          updatedIngredientIds.add(newId);
          newHistory.push({
            id: nextHistId++,
            ingredientId: newId,
            ingredientName: newIng.name,
            displayUnit: newIng.displayUnit,
            priceDisplay: parsed.pricePerDisplayUnit,
            previousPriceDisplay: null,
            marketName,
            sourceType,
            rawInput,
            recordedAt: now,
          });
        }
      }

      const afterMap: Record<number, Ingredient> = {};
      for (const ing of nextIngredients) afterMap[ing.id] = ing;

      const affectedMenuNames: string[] = [];
      const newlyBoncosMenus: string[] = [];

      for (const m of state.menus) {
        const usesUpdated = state.recipeItems.some(
          (ri) => ri.menuId === m.id && updatedIngredientIds.has(ri.ingredientId)
        );
        if (!usesUpdated) continue;
        affectedMenuNames.push(m.name);
        const afterZone = evaluateMenuForPlatform(m, state.recipeItems, afterMap, platform).zone;
        if (afterZone === 'BONCOS' && beforeZoneByMenu[m.id] !== 'BONCOS') {
          newlyBoncosMenus.push(m.name);
        }
      }

      setState((prev) => ({
        ...prev,
        ingredients: nextIngredients,
        priceHistory: [...newHistory.reverse(), ...prev.priceHistory].slice(0, 40),
      }));

      return {
        updatedCount: items.length,
        marketName,
        affectedMenuNames,
        newlyBoncosMenus,
      };
    },
    [state.ingredients, state.menus, state.recipeItems, state.priceHistory, state.selectedPlatform]
  );

  const addEstimatedMenus = useCallback((drafts: EstimatedMenuDraft[]): number => {
    if (drafts.length === 0) return 0;
    const now = new Date().toISOString();

    setState((prev) => {
      const nextIngredients = [...prev.ingredients];
      const nextMenus = [...prev.menus];
      const nextRecipeItems = [...prev.recipeItems];

      let nextIngId = nextIngredients.reduce((mx, i) => Math.max(mx, i.id), 0) + 1;
      let nextMenuId = nextMenus.reduce((mx, m) => Math.max(mx, m.id), 0) + 1;
      let nextRiId = nextRecipeItems.reduce((mx, r) => Math.max(mx, r.id), 0) + 1;

      for (const draft of drafts) {
        const newMenuId = nextMenuId++;
        const newMenu: Menu = {
          id: newMenuId,
          name: draft.name,
          category: draft.category,
          sellingPriceOffline: draft.sellingPriceOffline,
          sellingPriceOjol: draft.sellingPriceOjol,
          overheadPerPortion: draft.overheadPerPortion,
          targetMarginPct: draft.targetMarginPct,
          estimatedMonthlyOrders: 120,
        };
        nextMenus.unshift(newMenu);

        for (const line of draft.recipeLines) {
          let ing = nextIngredients.find((i) => i.canonicalKey === line.canonicalKey);
          if (!ing) {
            ing = {
              id: nextIngId++,
              canonicalKey: line.canonicalKey,
              name: line.name,
              category: draft.category === 'Minuman' ? 'Minuman' : 'Lainnya',
              baseUnit: line.baseUnit,
              displayUnit: line.displayUnit,
              displayMultiplier: line.displayMultiplier,
              currentPriceDisplay: line.defaultPriceDisplay,
              lastMarketSource: 'Estimasi Auto-Resep',
              updatedAt: now,
            };
            nextIngredients.push(ing);
          }

          const ri: RecipeItem = {
            id: nextRiId++,
            menuId: newMenuId,
            ingredientId: ing.id,
            quantityBaseUnit: line.quantityBaseUnit,
          };
          nextRecipeItems.push(ri);
        }
      }

      return {
        ...prev,
        ingredients: nextIngredients,
        menus: nextMenus,
        recipeItems: nextRecipeItems,
      };
    });

    return drafts.length;
  }, []);

  const applyMarketBenchmarkPrice = useCallback(
    (canonicalKey: string, marketName: string, price: number) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.ingredients.find((i) => i.canonicalKey === canonicalKey);
        if (!target) return prev;
        const savingPerUnit = Math.max(0, target.currentPriceDisplay - price);
        const nextHistId = prev.priceHistory.reduce((mx, h) => Math.max(mx, h.id), 0) + 1;
        return {
          ...prev,
          savedMonthlyMarginRp: prev.savedMonthlyMarginRp + Math.round(savingPerUnit * 15),
          ingredients: prev.ingredients.map((i) =>
            i.canonicalKey === canonicalKey
              ? {
                  ...i,
                  currentPriceDisplay: price,
                  lastMarketSource: marketName,
                  updatedAt: now,
                }
              : i
          ),
          priceHistory: [
            {
              id: nextHistId,
              ingredientId: target.id,
              ingredientName: target.name,
              displayUnit: target.displayUnit,
              priceDisplay: price,
              previousPriceDisplay: target.currentPriceDisplay,
              marketName,
              sourceType: 'manual' as const,
              rawInput: `Pindah kulakan ke ${marketName} (${price})`,
              recordedAt: now,
            },
            ...prev.priceHistory,
          ].slice(0, 40),
        };
      });
    },
    []
  );

  const updateMerchantSettings = useCallback(
    (patch: { merchantName?: string; merchantArea?: string; optionalApiUrl?: string }) => {
      setState((prev) => ({
        ...prev,
        merchantName: patch.merchantName ?? prev.merchantName,
        merchantArea: patch.merchantArea ?? prev.merchantArea,
        optionalApiUrl: patch.optionalApiUrl ?? prev.optionalApiUrl,
      }));
    },
    []
  );

  const resetDemoData = useCallback(async () => {
    const fresh = cloneSeed();
    setState(fresh);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<LabaJagaContextValue>(
    () => ({
      state,
      hydrated,
      ingredientsById,
      menuReports,
      zoneCounts,
      marketRadar,
      setSelectedPlatform,
      applyRecommendedOjolPrice,
      updateMenuPrices,
      updateRecipeQuantity,
      ingestParsedItems,
      addEstimatedMenus,
      applyMarketBenchmarkPrice,
      updateMerchantSettings,
      resetDemoData,
    }),
    [
      state,
      hydrated,
      ingredientsById,
      menuReports,
      zoneCounts,
      marketRadar,
      setSelectedPlatform,
      applyRecommendedOjolPrice,
      updateMenuPrices,
      updateRecipeQuantity,
      ingestParsedItems,
      addEstimatedMenus,
      applyMarketBenchmarkPrice,
      updateMerchantSettings,
      resetDemoData,
    ]
  );

  return <LabaJagaContext.Provider value={value}>{children}</LabaJagaContext.Provider>;
}

export function useLabaJaga() {
  const ctx = useContext(LabaJagaContext);
  if (!ctx) {
    throw new Error('useLabaJaga must be used within a LabaJagaProvider');
  }
  return ctx;
}
