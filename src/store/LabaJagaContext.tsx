import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { INITIAL_SEED_STATE, type LabaJagaState } from '@/data/surabayaSeed';
import {
  buildMarketRadar,
  calcMenuHpp,
  calcRecommendedPrice,
  evaluateMenuForPlatform,
  getMenuPriceForChannel,
} from '@/engine/marginEngine';
import { estimateMenusFromText } from '@/engine/recipeEstimator';
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '@/services/firebase';
import {
  type DocHashMap,
  isOfflineError,
  mapFirebaseAuthError,
  subscribeMerchantState,
  syncStateDiff,
  uploadFullState,
} from '@/services/firestoreSync';
import {
  type CloudSyncState,
  type EstimatedMenuDraft,
  type IngestSummary,
  type Ingredient,
  type IngredientPriceHistory,
  type MarketRadarRow,
  type Menu,
  type MenuMarginReport,
  type MerchantPreferences,
  OJOL_PLATFORMS,
  type OjolPlatformId,
  type ParsedPasarItem,
  type PaymentMethod,
  type PosCartItem,
  type PosChannel,
  type PosTransaction,
  type ProductInput,
  type RecipeItem,
  type SourceType,
  type TodayPosSummary,
} from '@/types/domain';

const STORAGE_KEY = '@labajaga/state/v1';
const ONBOARDING_KEY = '@labajaga/onboarding_done/v1';
const KEEP_SIGNED_IN_KEY = '@labajaga/keep_signed_in/v1';

interface ZoneCounts {
  boncos: number;
  waspada: number;
  aman: number;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface RegisterProfileOptions {
  firstName?: string;
  merchantName?: string;
}

interface LabaJagaContextValue {
  state: LabaJagaState;
  hydrated: boolean;
  authInitialized: boolean;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  keepSignedIn: boolean;
  pendingRegistrationSuccess: boolean;
  cloudSync: CloudSyncState;
  ingredientsById: Record<number, Ingredient>;
  menuReports: MenuMarginReport[];
  zoneCounts: ZoneCounts;
  marketRadar: MarketRadarRow[];
  todayPosSummary: TodayPosSummary;
  setSelectedPlatform: (platform: OjolPlatformId) => void;
  applyRecommendedOjolPrice: (
    menuId: number,
    newPrice: number,
    extraMonthlySaving?: number,
    platformId?: OjolPlatformId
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
  saveProduct: (input: ProductInput) => number;
  deleteMenu: (menuId: number) => void;
  toggleMenuAvailability: (menuId: number) => void;
  recordPosTransaction: (input: {
    channel: PosChannel;
    paymentMethod: PaymentMethod;
    items: { menuId: number; quantity: number }[];
    cashReceived?: number;
  }) => PosTransaction | null;
  applyMarketBenchmarkPrice: (canonicalKey: string, marketName: string, price: number) => void;
  updateMerchantSettings: (patch: {
    merchantName?: string;
    merchantArea?: string;
    merchantBio?: string;
    merchantPhone?: string;
    merchantEmail?: string;
    merchantPhotoUri?: string;
    optionalApiUrl?: string;
    preferences?: Partial<MerchantPreferences>;
  }) => void;
  resetDemoData: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  setKeepSignedInPreference: (keep: boolean) => Promise<void>;
  completeRegistrationSuccess: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  registerWithEmail: (
    email: string,
    password: string,
    options?: RegisterProfileOptions
  ) => Promise<AuthActionResult>;
  signInAsGuest: () => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  signOutCloudAccount: () => Promise<void>;
  forceSyncNow: () => Promise<void>;
}

const LabaJagaContext = createContext<LabaJagaContextValue | null>(null);

function cloneSeed(): LabaJagaState {
  return JSON.parse(JSON.stringify(INITIAL_SEED_STATE)) as LabaJagaState;
}

export function LabaJagaProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LabaJagaState>(() => cloneSeed());
  const [hydrated, setHydrated] = useState(false);
  const [authInitialized, setAuthInitialized] = useState(!isFirebaseConfigured);
  const [localGuestAuthenticated, setLocalGuestAuthenticated] = useState(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [pendingRegistrationSuccess, setPendingRegistrationSuccess] = useState(false);
  const [cloudSync, setCloudSync] = useState<CloudSyncState>(() => ({
    configured: isFirebaseConfigured,
    status: isFirebaseConfigured ? 'connecting' : 'disabled',
    lastSyncedAt: null,
    errorMessage: null,
    uid: null,
    email: null,
    isAnonymous: true,
  }));

  const stateRef = useRef<LabaJagaState>(state);
  const lastSyncedHashesRef = useRef<DocHashMap>({});
  const cloudReadyForPushRef = useRef(false);
  const activeUidRef = useRef<string | null>(null);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepSignedInRef = useRef(true);
  const coldStartCheckedRef = useRef(false);
  const pendingRegistrationProfileRef = useRef<{
    merchantName?: string;
    merchantEmail?: string;
  } | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(ONBOARDING_KEY),
      AsyncStorage.getItem(KEEP_SIGNED_IN_KEY),
    ])
      .then(([raw, onboardingFlag, keepFlag]) => {
        if (!active) return;
        if (onboardingFlag === 'true') {
          setHasSeenOnboarding(true);
        }
        if (keepFlag === 'false') {
          setKeepSignedIn(false);
          keepSignedInRef.current = false;
        }
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<LabaJagaState>;
        if (parsed && Array.isArray(parsed.menus) && Array.isArray(parsed.ingredients)) {
          const migratedMenus = parsed.menus.map((m) => ({
            ...m,
            sellingPrices: m.sellingPrices ?? {
              gofood: m.sellingPriceOjol,
              grabfood: m.sellingPriceOjol + 1500,
              shopeefood: m.sellingPriceOjol + 500,
            },
          }));
          setState((prev) => ({
            ...prev,
            ...parsed,
            merchantBio: parsed.merchantBio ?? prev.merchantBio,
            merchantPhone: parsed.merchantPhone ?? prev.merchantPhone,
            merchantEmail: parsed.merchantEmail ?? prev.merchantEmail,
            merchantPhotoUri: parsed.merchantPhotoUri ?? prev.merchantPhotoUri,
            preferences: {
              ...prev.preferences,
              ...(parsed.preferences ?? {}),
            },
            menus: migratedMenus,
            posTransactions: Array.isArray(parsed.posTransactions)
              ? parsed.posTransactions
              : prev.posTransactions,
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

  // Firebase Auth + Live Firestore subscription (runs after AsyncStorage hydration)
  useEffect(() => {
    if (!hydrated) return;
    if (!isFirebaseConfigured) {
      setAuthInitialized(true);
      return;
    }
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    if (!auth || !db) {
      setAuthInitialized(true);
      return;
    }

    let unsubFirestore: (() => void) | null = null;
    let mounted = true;

    const clearFirestore = () => {
      if (unsubFirestore) {
        unsubFirestore();
        unsubFirestore = null;
      }
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      cloudReadyForPushRef.current = false;
      lastSyncedHashesRef.current = {};
      activeUidRef.current = null;
    };

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!mounted) return;
      clearFirestore();

      if (!user) {
        coldStartCheckedRef.current = true;
        setCloudSync((prev) => ({
          ...prev,
          configured: true,
          status: 'disabled',
          uid: null,
          email: null,
          isAnonymous: true,
          errorMessage: null,
        }));
        setAuthInitialized(true);
        return;
      }

      if (!coldStartCheckedRef.current && !keepSignedInRef.current) {
        coldStartCheckedRef.current = true;
        signOut(auth).catch(() => {
          if (mounted) setAuthInitialized(true);
        });
        return;
      }
      coldStartCheckedRef.current = true;

      let initialStateForUser = stateRef.current;
      const regProfile = pendingRegistrationProfileRef.current;
      if (regProfile) {
        pendingRegistrationProfileRef.current = null;
        const fresh = cloneSeed();
        initialStateForUser = {
          ...fresh,
          merchantName: regProfile.merchantName || fresh.merchantName,
          merchantEmail: regProfile.merchantEmail || user.email || fresh.merchantEmail,
        };
        stateRef.current = initialStateForUser;
        setState(initialStateForUser);
      }

      activeUidRef.current = user.uid;
      setCloudSync((prev) => ({
        ...prev,
        configured: true,
        status: 'connecting',
        uid: user.uid,
        email: user.email ?? null,
        isAnonymous: user.isAnonymous,
        errorMessage: null,
      }));
      setAuthInitialized(true);

      unsubFirestore = subscribeMerchantState(db, user.uid, initialStateForUser, {
        onRemoteState: (remoteState, hashes) => {
          if (!mounted) return;
          lastSyncedHashesRef.current = hashes;
          cloudReadyForPushRef.current = true;
          setState(remoteState);
        },
        onStatusChange: (status, errorMessage) => {
          if (!mounted) return;
          setCloudSync((prev) => ({
            ...prev,
            status,
            lastSyncedAt: status === 'synced' ? new Date().toISOString() : prev.lastSyncedAt,
            errorMessage: errorMessage ?? null,
          }));
        },
        onError: (err) => {
          if (!mounted) return;
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'Gagal menyinkronkan data dengan Firestore.';
          setCloudSync((prev) => ({
            ...prev,
            status: isOfflineError(err) ? 'offline' : 'error',
            errorMessage: msg,
          }));
        },
      });
    });

    return () => {
      mounted = false;
      clearFirestore();
      unsubAuth();
    };
  }, [hydrated]);

  // Debounced diff sync from local state changes to Cloud Firestore
  useEffect(() => {
    if (!hydrated || !isFirebaseConfigured) return;
    const uid = activeUidRef.current;
    if (!uid || !cloudReadyForPushRef.current) return;
    const db = getFirebaseDb();
    if (!db) return;

    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
    }

    pushTimerRef.current = setTimeout(() => {
      const currentUid = activeUidRef.current;
      if (!currentUid || !cloudReadyForPushRef.current) return;
      const snapshotState = stateRef.current;
      const prevHashes = lastSyncedHashesRef.current;

      syncStateDiff(db, currentUid, snapshotState, prevHashes)
        .then(({ hashes, writeCount }) => {
          if (writeCount === 0) return;
          lastSyncedHashesRef.current = hashes;
          setCloudSync((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            errorMessage: null,
          }));
        })
        .catch((err) => {
          setCloudSync((prev) => ({
            ...prev,
            status: isOfflineError(err) ? 'offline' : 'error',
            errorMessage: isOfflineError(err)
              ? 'Perangkat offline. Perubahan disimpan lokal.'
              : err instanceof Error
                ? err.message
                : 'Gagal menyimpan ke Firestore.',
          }));
        });
    }, 400);

    return () => {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
    };
  }, [state, hydrated, cloudSync.uid]);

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

  const todayPosSummary = useMemo<TodayPosSummary>(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    let orderCount = 0;
    let grossSales = 0;
    let netRevenue = 0;
    let totalHpp = 0;
    let netProfit = 0;

    for (const tx of state.posTransactions ?? []) {
      if (tx.recordedAt.slice(0, 10) !== todayKey) continue;
      orderCount++;
      grossSales += tx.subtotal;
      netRevenue += tx.netRevenue;
      totalHpp += tx.totalHpp;
      netProfit += tx.netProfit;
    }

    return { orderCount, grossSales, netRevenue, totalHpp, netProfit };
  }, [state.posTransactions]);

  const setSelectedPlatform = useCallback((platform: OjolPlatformId) => {
    setState((prev) => ({ ...prev, selectedPlatform: platform }));
  }, []);

  const applyRecommendedOjolPrice = useCallback(
    (
      menuId: number,
      newPrice: number,
      extraMonthlySaving = 0,
      platformId?: OjolPlatformId
    ) => {
      const rounded = Math.round(newPrice);
      setState((prev) => {
        const targetPlatform = platformId ?? prev.selectedPlatform;
        return {
          ...prev,
          savedMonthlyMarginRp:
            prev.savedMonthlyMarginRp + Math.max(0, Math.round(extraMonthlySaving)),
          menus: prev.menus.map((m) => {
            if (m.id !== menuId) return m;
            const currentPrices = m.sellingPrices ?? {
              gofood: m.sellingPriceOjol,
              grabfood: m.sellingPriceOjol + 1500,
              shopeefood: m.sellingPriceOjol + 500,
            };
            const nextPrices = { ...currentPrices, [targetPlatform]: rounded };
            return {
              ...m,
              sellingPriceOjol: targetPlatform === 'gofood' ? rounded : nextPrices.gofood,
              sellingPrices: nextPrices,
            };
          }),
        };
      });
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
        const gofoodPrice = calcRecommendedPrice(
          draft.estimatedHpp,
          0,
          OJOL_PLATFORMS.gofood.commissionPct,
          OJOL_PLATFORMS.gofood.fixedFee,
          draft.targetMarginPct
        );
        const grabfoodPrice = calcRecommendedPrice(
          draft.estimatedHpp,
          0,
          OJOL_PLATFORMS.grabfood.commissionPct,
          OJOL_PLATFORMS.grabfood.fixedFee,
          draft.targetMarginPct
        ) + 500;
        const shopeefoodPrice = gofoodPrice + 500;
        const newMenu: Menu = {
          id: newMenuId,
          name: draft.name,
          category: draft.category,
          sellingPriceOffline: draft.sellingPriceOffline,
          sellingPriceOjol: gofoodPrice,
          sellingPrices: {
            gofood: gofoodPrice,
            grabfood: grabfoodPrice,
            shopeefood: shopeefoodPrice,
          },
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

  const saveProduct = useCallback((input: ProductInput): number => {
    const isEdit = typeof input.id === 'number';
    let savedId = input.id ?? 0;

    setState((prev) => {
      const now = new Date().toISOString();
      const nextIngredients = [...prev.ingredients];
      const nextMenus = [...prev.menus];
      let nextRecipeItems = [...prev.recipeItems];

      let nextIngId = nextIngredients.reduce((mx, i) => Math.max(mx, i.id), 0) + 1;
      let nextMenuId = nextMenus.reduce((mx, m) => Math.max(mx, m.id), 0) + 1;
      let nextRiId = nextRecipeItems.reduce((mx, r) => Math.max(mx, r.id), 0) + 1;

      if (isEdit && input.id !== undefined) {
        savedId = input.id;
        const idx = nextMenus.findIndex((m) => m.id === input.id);
        if (idx >= 0) {
          nextMenus[idx] = {
            ...nextMenus[idx],
            name: input.name.trim(),
            category: input.category,
            imageUri: input.imageUri,
            isAvailable: input.isAvailable ?? nextMenus[idx].isAvailable ?? true,
            sellingPriceOffline: Math.max(500, Math.round(input.sellingPriceOffline)),
            sellingPriceOjol: Math.max(500, Math.round(input.sellingPriceGoFood)),
            sellingPrices: {
              gofood: Math.max(500, Math.round(input.sellingPriceGoFood)),
              grabfood: Math.max(500, Math.round(input.sellingPriceGrabFood)),
              shopeefood: Math.max(500, Math.round(input.sellingPriceShopeeFood)),
            },
            overheadPerPortion: Math.max(0, Math.round(input.overheadPerPortion)),
            targetMarginPct: input.targetMarginPct || 22,
          };
        }

        if (input.manualRecipe) {
          nextRecipeItems = nextRecipeItems.filter((ri) => ri.menuId !== input.id);
          for (const line of input.manualRecipe) {
            if (line.quantityBaseUnit <= 0) continue;
            nextRecipeItems.push({
              id: nextRiId++,
              menuId: input.id,
              ingredientId: line.ingredientId,
              quantityBaseUnit: line.quantityBaseUnit,
            });
          }
        }
      } else {
        savedId = nextMenuId++;
        const newMenu: Menu = {
          id: savedId,
          name: input.name.trim(),
          category: input.category,
          imageUri: input.imageUri,
          isAvailable: input.isAvailable ?? true,
          sellingPriceOffline: Math.max(500, Math.round(input.sellingPriceOffline)),
          sellingPriceOjol: Math.max(500, Math.round(input.sellingPriceGoFood)),
          sellingPrices: {
            gofood: Math.max(500, Math.round(input.sellingPriceGoFood)),
            grabfood: Math.max(500, Math.round(input.sellingPriceGrabFood)),
            shopeefood: Math.max(500, Math.round(input.sellingPriceShopeeFood)),
          },
          overheadPerPortion: Math.max(0, Math.round(input.overheadPerPortion)),
          targetMarginPct: input.targetMarginPct || 22,
          estimatedMonthlyOrders: 120,
        };
        nextMenus.unshift(newMenu);

        if (input.manualRecipe && input.manualRecipe.length > 0) {
          for (const line of input.manualRecipe) {
            if (line.quantityBaseUnit <= 0) continue;
            nextRecipeItems.push({
              id: nextRiId++,
              menuId: savedId,
              ingredientId: line.ingredientId,
              quantityBaseUnit: line.quantityBaseUnit,
            });
          }
        } else {
          const drafts = estimateMenusFromText(input.name, nextIngredients);
          const draft = drafts[0];
          if (draft) {
            for (const line of draft.recipeLines) {
              let ing = nextIngredients.find((i) => i.canonicalKey === line.canonicalKey);
              if (!ing) {
                ing = {
                  id: nextIngId++,
                  canonicalKey: line.canonicalKey,
                  name: line.name,
                  category: input.category === 'Minuman' ? 'Minuman' : 'Lainnya',
                  baseUnit: line.baseUnit,
                  displayUnit: line.displayUnit,
                  displayMultiplier: line.displayMultiplier,
                  currentPriceDisplay: line.defaultPriceDisplay,
                  lastMarketSource: 'Estimasi Auto-Resep',
                  updatedAt: now,
                };
                nextIngredients.push(ing);
              }
              nextRecipeItems.push({
                id: nextRiId++,
                menuId: savedId,
                ingredientId: ing.id,
                quantityBaseUnit: line.quantityBaseUnit,
              });
            }
          }
        }
      }

      return {
        ...prev,
        ingredients: nextIngredients,
        menus: nextMenus,
        recipeItems: nextRecipeItems,
      };
    });

    return savedId;
  }, []);

  const deleteMenu = useCallback((menuId: number) => {
    setState((prev) => ({
      ...prev,
      menus: prev.menus.filter((m) => m.id !== menuId),
      recipeItems: prev.recipeItems.filter((ri) => ri.menuId !== menuId),
    }));
  }, []);

  const toggleMenuAvailability = useCallback((menuId: number) => {
    setState((prev) => ({
      ...prev,
      menus: prev.menus.map((m) =>
        m.id === menuId ? { ...m, isAvailable: !(m.isAvailable ?? true) } : m
      ),
    }));
  }, []);

  const recordPosTransaction = useCallback(
    (input: {
      channel: PosChannel;
      paymentMethod: PaymentMethod;
      items: { menuId: number; quantity: number }[];
      cashReceived?: number;
    }): PosTransaction | null => {
      const cartItems: PosCartItem[] = [];
      let subtotal = 0;
      let totalHpp = 0;

      for (const line of input.items) {
        if (line.quantity <= 0) continue;
        const menu = state.menus.find((m) => m.id === line.menuId);
        if (!menu) continue;
        const unitPrice = getMenuPriceForChannel(menu, input.channel);
        const unitHpp = Math.round(
          calcMenuHpp(menu, state.recipeItems, ingredientsById).hppTotal
        );
        subtotal += unitPrice * line.quantity;
        totalHpp += unitHpp * line.quantity;
        cartItems.push({
          menuId: menu.id,
          name: menu.name,
          quantity: line.quantity,
          unitPrice,
          unitHpp,
        });
      }

      if (cartItems.length === 0) return null;

      let platformFee = 0;
      if (input.channel !== 'offline') {
        const plat = OJOL_PLATFORMS[input.channel];
        platformFee = Math.round(subtotal * (plat.commissionPct / 100) + plat.fixedFee);
      }

      const netRevenue = subtotal - platformFee;
      const netProfit = netRevenue - totalHpp;
      const nextId =
        (state.posTransactions ?? []).reduce((mx, tx) => Math.max(mx, tx.id), 0) + 1;
      const orderNumber = `LJ-${String(1000 + nextId)}`;

      const cashReceived =
        input.paymentMethod === 'tunai' ? Math.max(subtotal, input.cashReceived ?? subtotal) : undefined;
      const changeAmount =
        cashReceived !== undefined ? Math.max(0, cashReceived - subtotal) : undefined;

      const tx: PosTransaction = {
        id: nextId,
        orderNumber,
        channel: input.channel,
        paymentMethod: input.paymentMethod,
        items: cartItems,
        subtotal,
        platformFee,
        netRevenue,
        totalHpp,
        netProfit,
        cashReceived,
        changeAmount,
        recordedAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        posTransactions: [tx, ...(prev.posTransactions ?? [])].slice(0, 120),
      }));

      return tx;
    },
    [state.menus, state.recipeItems, state.posTransactions, ingredientsById]
  );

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
    (patch: {
      merchantName?: string;
      merchantArea?: string;
      merchantBio?: string;
      merchantPhone?: string;
      merchantEmail?: string;
      merchantPhotoUri?: string;
      optionalApiUrl?: string;
      preferences?: Partial<MerchantPreferences>;
    }) => {
      setState((prev) => ({
        ...prev,
        merchantName: patch.merchantName ?? prev.merchantName,
        merchantArea: patch.merchantArea ?? prev.merchantArea,
        merchantBio: patch.merchantBio ?? prev.merchantBio,
        merchantPhone: patch.merchantPhone ?? prev.merchantPhone,
        merchantEmail: patch.merchantEmail ?? prev.merchantEmail,
        merchantPhotoUri: patch.merchantPhotoUri ?? prev.merchantPhotoUri,
        optionalApiUrl: patch.optionalApiUrl ?? prev.optionalApiUrl,
        preferences: patch.preferences
          ? { ...prev.preferences, ...patch.preferences }
          : prev.preferences,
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
    const db = getFirebaseDb();
    const uid = activeUidRef.current;
    if (db && uid) {
      try {
        setCloudSync((prev) => ({ ...prev, status: 'syncing', errorMessage: null }));
        if (Object.keys(lastSyncedHashesRef.current).length > 0) {
          const { hashes } = await syncStateDiff(db, uid, fresh, lastSyncedHashesRef.current);
          lastSyncedHashesRef.current = hashes;
        } else {
          lastSyncedHashesRef.current = await uploadFullState(db, uid, fresh);
        }
        setCloudSync((prev) => ({
          ...prev,
          status: 'synced',
          lastSyncedAt: new Date().toISOString(),
          errorMessage: null,
        }));
      } catch (err) {
        setCloudSync((prev) => ({
          ...prev,
          status: isOfflineError(err) ? 'offline' : 'error',
          errorMessage: isOfflineError(err)
            ? 'Data lokal direset. Menunggu koneksi untuk sinkronisasi.'
            : 'Gagal mereset data di Firestore.',
        }));
      }
    }
  }, []);

  const completeOnboarding = useCallback(async () => {
    setHasSeenOnboarding(true);
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // Ignore storage error
    }
  }, []);

  const setKeepSignedInPreference = useCallback(async (keep: boolean) => {
    setKeepSignedIn(keep);
    keepSignedInRef.current = keep;
    try {
      await AsyncStorage.setItem(KEEP_SIGNED_IN_KEY, keep ? 'true' : 'false');
    } catch {
      // Ignore storage error
    }
  }, []);

  const completeRegistrationSuccess = useCallback(() => {
    setPendingRegistrationSuccess(false);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const auth = getFirebaseAuth();
      if (!auth) {
        return { ok: false, error: 'Firebase belum dikonfigurasi.' };
      }
      const cleanEmail = email.trim();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
      }
      try {
        setCloudSync((prev) => ({ ...prev, status: 'connecting', errorMessage: null }));
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        return { ok: true };
      } catch (err) {
        const message = mapFirebaseAuthError(err);
        setCloudSync((prev) => ({
          ...prev,
          status: isOfflineError(err) ? 'offline' : 'error',
          errorMessage: message,
        }));
        return { ok: false, error: message };
      }
    },
    []
  );

  const registerWithEmail = useCallback(
    async (
      email: string,
      password: string,
      options?: RegisterProfileOptions
    ): Promise<AuthActionResult> => {
      const auth = getFirebaseAuth();
      if (!auth) {
        return { ok: false, error: 'Firebase belum dikonfigurasi.' };
      }
      const cleanEmail = email.trim();
      if (!cleanEmail || password.length < 6) {
        return { ok: false, error: 'Masukkan email valid dan kata sandi minimal 6 karakter.' };
      }
      const firstName = options?.firstName?.trim() ?? '';
      const warungName = options?.merchantName?.trim() ?? '';
      const combinedMerchant =
        warungName || (firstName ? `Warung ${firstName}` : INITIAL_SEED_STATE.merchantName);
      const displayName = [firstName, warungName].filter(Boolean).join(' - ') || combinedMerchant;

      try {
        setCloudSync((prev) => ({ ...prev, status: 'connecting', errorMessage: null }));
        pendingRegistrationProfileRef.current = {
          merchantName: combinedMerchant,
          merchantEmail: cleanEmail,
        };
        setPendingRegistrationSuccess(true);

        const currentUser = auth.currentUser;
        if (currentUser?.isAnonymous) {
          const cred = EmailAuthProvider.credential(cleanEmail, password);
          const linked = await linkWithCredential(currentUser, cred);
          if (displayName) {
            await updateProfile(linked.user, { displayName }).catch(() => {});
          }
          setCloudSync((prev) => ({
            ...prev,
            status: 'synced',
            uid: linked.user.uid,
            email: linked.user.email ?? cleanEmail,
            isAnonymous: false,
            errorMessage: null,
          }));
          setState((prev) => ({
            ...prev,
            merchantName: combinedMerchant,
            merchantEmail: cleanEmail,
          }));
        } else {
          const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          if (displayName) {
            await updateProfile(result.user, { displayName }).catch(() => {});
          }
        }
        return { ok: true };
      } catch (err) {
        pendingRegistrationProfileRef.current = null;
        setPendingRegistrationSuccess(false);
        const message = mapFirebaseAuthError(err);
        setCloudSync((prev) => ({
          ...prev,
          status: isOfflineError(err) ? 'offline' : 'error',
          errorMessage: message,
        }));
        return { ok: false, error: message };
      }
    },
    []
  );

  const signInAsGuest = useCallback(async (): Promise<AuthActionResult> => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLocalGuestAuthenticated(true);
      return { ok: true };
    }
    try {
      setCloudSync((prev) => ({ ...prev, status: 'connecting', errorMessage: null }));
      await signInAnonymously(auth);
      return { ok: true };
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setCloudSync((prev) => ({
        ...prev,
        status: isOfflineError(err) ? 'offline' : 'error',
        errorMessage: message,
      }));
      return { ok: false, error: message };
    }
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, error: 'Firebase belum dikonfigurasi.' };
    }
    if (Platform.OS !== 'web') {
      return {
        ok: false,
        error:
          'Login Google cepat tersedia di Web. Untuk perangkat HP, silakan masuk dengan Email & Kata Sandi atau Mode Tamu.',
      };
    }
    try {
      setCloudSync((prev) => ({ ...prev, status: 'connecting', errorMessage: null }));
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      return { ok: true };
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setCloudSync((prev) => ({
        ...prev,
        status: isOfflineError(err) ? 'offline' : 'error',
        errorMessage: message,
      }));
      return { ok: false, error: message };
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, error: 'Firebase belum dikonfigurasi.' };
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { ok: false, error: 'Masukkan alamat email terlebih dahulu.' };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err) };
    }
  }, []);

  const signOutCloudAccount = useCallback(async () => {
    setPendingRegistrationSuccess(false);
    setLocalGuestAuthenticated(false);
    const fresh = cloneSeed();
    setState(fresh);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth);
    }
  }, []);

  const forceSyncNow = useCallback(async () => {
    const db = getFirebaseDb();
    const uid = activeUidRef.current;
    if (!db || !uid) {
      setCloudSync((prev) => ({
        ...prev,
        status: isFirebaseConfigured ? 'offline' : 'disabled',
        errorMessage: isFirebaseConfigured
          ? 'Belum terhubung ke sesi Firebase.'
          : 'Firebase belum dikonfigurasi.',
      }));
      return;
    }
    try {
      setCloudSync((prev) => ({ ...prev, status: 'syncing', errorMessage: null }));
      const hashes = await uploadFullState(db, uid, stateRef.current);
      lastSyncedHashesRef.current = hashes;
      cloudReadyForPushRef.current = true;
      setCloudSync((prev) => ({
        ...prev,
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        errorMessage: null,
      }));
    } catch (err) {
      setCloudSync((prev) => ({
        ...prev,
        status: isOfflineError(err) ? 'offline' : 'error',
        errorMessage: isOfflineError(err)
          ? 'Tidak ada koneksi internet. Data tetap tersimpan lokal.'
          : err instanceof Error
            ? err.message
            : 'Gagal menyinkronkan ke Firestore.',
      }));
    }
  }, []);

  const isAuthenticated = Boolean(cloudSync.uid) || localGuestAuthenticated;

  const value = useMemo<LabaJagaContextValue>(
    () => ({
      state,
      hydrated,
      authInitialized,
      isAuthenticated,
      hasSeenOnboarding,
      keepSignedIn,
      pendingRegistrationSuccess,
      cloudSync,
      ingredientsById,
      menuReports,
      zoneCounts,
      marketRadar,
      todayPosSummary,
      setSelectedPlatform,
      applyRecommendedOjolPrice,
      updateMenuPrices,
      updateRecipeQuantity,
      ingestParsedItems,
      addEstimatedMenus,
      saveProduct,
      deleteMenu,
      toggleMenuAvailability,
      recordPosTransaction,
      applyMarketBenchmarkPrice,
      updateMerchantSettings,
      resetDemoData,
      completeOnboarding,
      setKeepSignedInPreference,
      completeRegistrationSuccess,
      signInWithEmail,
      registerWithEmail,
      signInAsGuest,
      signInWithGoogle,
      sendPasswordReset,
      signOutCloudAccount,
      forceSyncNow,
    }),
    [
      state,
      hydrated,
      authInitialized,
      isAuthenticated,
      hasSeenOnboarding,
      keepSignedIn,
      pendingRegistrationSuccess,
      cloudSync,
      ingredientsById,
      menuReports,
      zoneCounts,
      marketRadar,
      todayPosSummary,
      setSelectedPlatform,
      applyRecommendedOjolPrice,
      updateMenuPrices,
      updateRecipeQuantity,
      ingestParsedItems,
      addEstimatedMenus,
      saveProduct,
      deleteMenu,
      toggleMenuAvailability,
      recordPosTransaction,
      applyMarketBenchmarkPrice,
      updateMerchantSettings,
      resetDemoData,
      completeOnboarding,
      setKeepSignedInPreference,
      completeRegistrationSuccess,
      signInWithEmail,
      registerWithEmail,
      signInAsGuest,
      signInWithGoogle,
      sendPasswordReset,
      signOutCloudAccount,
      forceSyncNow,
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
