import {
  collection,
  doc,
  type DocumentData,
  type Firestore,
  getDoc,
  onSnapshot,
  type Unsubscribe,
  writeBatch,
} from 'firebase/firestore';

import type { LabaJagaState } from '@/data/surabayaSeed';
import type {
  Ingredient,
  IngredientPriceHistory,
  Menu,
  MerchantPreferences,
  OjolPlatformId,
  PosTransaction,
  RecipeItem,
  SurabayaMarketBenchmark,
} from '@/types/domain';

const MERCHANTS_COLLECTION = 'merchants';
const BATCH_LIMIT = 450;

const SUBCOLLECTIONS = [
  'ingredients',
  'menus',
  'recipeItems',
  'priceHistory',
  'benchmarks',
  'posTransactions',
] as const;

type SubcollectionName = (typeof SUBCOLLECTIONS)[number];

export type DocHashMap = Record<string, string>;

interface MerchantProfileDoc {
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
  schemaVersion: number;
  updatedAt: string;
}

interface DecomposedState {
  profile: MerchantProfileDoc;
  collections: Record<SubcollectionName, Record<string, DocumentData>>;
}

interface WriteOp {
  type: 'set' | 'delete';
  subcollection?: SubcollectionName;
  docId?: string;
  data?: DocumentData;
}

/**
 * Recursively strips keys with `undefined` values while preserving `null`.
 * Prevents Firestore invalid-data exceptions on optional domain fields.
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefined(val);
      }
    }
    return out as T;
  }
  return value;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

function profileHash(profile: MerchantProfileDoc): string {
  const { updatedAt: _ignored, ...rest } = profile;
  void _ignored;
  return stableStringify(rest);
}

export function stateToDocMap(state: LabaJagaState): DecomposedState {
  const profile: MerchantProfileDoc = stripUndefined({
    merchantName: state.merchantName || '',
    merchantArea: state.merchantArea || '',
    merchantBio: state.merchantBio || '',
    merchantPhone: state.merchantPhone || '',
    merchantEmail: state.merchantEmail || '',
    merchantPhotoUri: state.merchantPhotoUri || '',
    selectedPlatform: state.selectedPlatform,
    savedMonthlyMarginRp: Math.max(0, Number(state.savedMonthlyMarginRp) || 0),
    optionalApiUrl: state.optionalApiUrl || '',
    preferences: {
      boncosAlert: Boolean(state.preferences.boncosAlert),
      pasarDigest: Boolean(state.preferences.pasarDigest),
      compactMode: Boolean(state.preferences.compactMode),
      pinLock: Boolean(state.preferences.pinLock),
      textSize: state.preferences.textSize,
    },
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
  });

  const ingredients: Record<string, DocumentData> = {};
  for (const item of state.ingredients) {
    ingredients[String(item.id)] = stripUndefined(item) as unknown as DocumentData;
  }

  const menus: Record<string, DocumentData> = {};
  for (const item of state.menus) {
    menus[String(item.id)] = stripUndefined(item) as unknown as DocumentData;
  }

  const recipeItems: Record<string, DocumentData> = {};
  for (const item of state.recipeItems) {
    recipeItems[String(item.id)] = stripUndefined(item) as unknown as DocumentData;
  }

  const priceHistory: Record<string, DocumentData> = {};
  for (const item of state.priceHistory) {
    priceHistory[String(item.id)] = stripUndefined(item) as unknown as DocumentData;
  }

  const benchmarks: Record<string, DocumentData> = {};
  for (const item of state.benchmarks) {
    if (!item.canonicalKey) continue;
    benchmarks[item.canonicalKey] = stripUndefined(item) as unknown as DocumentData;
  }

  const posTransactions: Record<string, DocumentData> = {};
  for (const item of state.posTransactions) {
    posTransactions[String(item.id)] = stripUndefined(item) as unknown as DocumentData;
  }

  return {
    profile,
    collections: {
      ingredients,
      menus,
      recipeItems,
      priceHistory,
      benchmarks,
      posTransactions,
    },
  };
}

export function buildDocHashes(decomposed: DecomposedState): DocHashMap {
  const hashes: DocHashMap = {
    profile: profileHash(decomposed.profile),
  };
  for (const sub of SUBCOLLECTIONS) {
    const docs = decomposed.collections[sub];
    for (const [docId, data] of Object.entries(docs)) {
      hashes[`${sub}/${docId}`] = stableStringify(data);
    }
  }
  return hashes;
}

async function commitOpsInChunks(db: Firestore, uid: string, ops: WriteOp[]): Promise<void> {
  if (ops.length === 0) return;
  const merchantRef = doc(db, MERCHANTS_COLLECTION, uid);

  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (!op.subcollection || !op.docId) {
        if (op.type === 'set' && op.data) {
          batch.set(merchantRef, op.data);
        }
      } else {
        const ref = doc(db, MERCHANTS_COLLECTION, uid, op.subcollection, op.docId);
        if (op.type === 'delete') {
          batch.delete(ref);
        } else if (op.data) {
          batch.set(ref, op.data);
        }
      }
    }
    await batch.commit();
  }
}

export async function uploadFullState(
  db: Firestore,
  uid: string,
  state: LabaJagaState
): Promise<DocHashMap> {
  const decomposed = stateToDocMap(state);
  const ops: WriteOp[] = [
    {
      type: 'set',
      data: decomposed.profile as unknown as DocumentData,
    },
  ];

  for (const sub of SUBCOLLECTIONS) {
    for (const [docId, data] of Object.entries(decomposed.collections[sub])) {
      ops.push({ type: 'set', subcollection: sub, docId, data });
    }
  }

  await commitOpsInChunks(db, uid, ops);
  return buildDocHashes(decomposed);
}

export async function syncStateDiff(
  db: Firestore,
  uid: string,
  state: LabaJagaState,
  prevHashes: DocHashMap
): Promise<{ hashes: DocHashMap; writeCount: number }> {
  const decomposed = stateToDocMap(state);
  const nextHashes = buildDocHashes(decomposed);
  const ops: WriteOp[] = [];

  if (nextHashes.profile !== prevHashes.profile) {
    ops.push({
      type: 'set',
      data: decomposed.profile as unknown as DocumentData,
    });
  }

  for (const sub of SUBCOLLECTIONS) {
    const docs = decomposed.collections[sub];
    for (const [docId, data] of Object.entries(docs)) {
      const key = `${sub}/${docId}`;
      if (nextHashes[key] !== prevHashes[key]) {
        ops.push({ type: 'set', subcollection: sub, docId, data });
      }
    }
  }

  for (const oldKey of Object.keys(prevHashes)) {
    if (oldKey === 'profile') continue;
    if (!(oldKey in nextHashes)) {
      const slashIdx = oldKey.indexOf('/');
      if (slashIdx <= 0) continue;
      const sub = oldKey.slice(0, slashIdx) as SubcollectionName;
      const docId = oldKey.slice(slashIdx + 1);
      ops.push({ type: 'delete', subcollection: sub, docId });
    }
  }

  if (ops.length === 0) {
    return { hashes: prevHashes, writeCount: 0 };
  }

  await commitOpsInChunks(db, uid, ops);
  return { hashes: nextHashes, writeCount: ops.length };
}

function hashesEqual(a: DocHashMap, b: DocHashMap): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

export interface SubscribeCallbacks {
  onRemoteState: (state: LabaJagaState, hashes: DocHashMap) => void;
  onStatusChange: (status: 'synced' | 'offline' | 'error', errorMessage?: string | null) => void;
  onError: (err: unknown) => void;
}

export function isOfflineError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  return code === 'unavailable' || code === 'failed-precondition';
}

export function subscribeMerchantState(
  db: Firestore,
  uid: string,
  fallbackState: LabaJagaState,
  callbacks: SubscribeCallbacks
): () => void {
  let cancelled = false;
  const unsubs: Unsubscribe[] = [];

  let latestProfile: Partial<MerchantProfileDoc> | null = null;
  const latestCollections: Record<SubcollectionName, DocumentData[]> = {
    ingredients: [],
    menus: [],
    recipeItems: [],
    priceHistory: [],
    benchmarks: [],
    posTransactions: [],
  };
  const loadedParts = new Set<'profile' | SubcollectionName>();
  let hasEmittedInitial = false;
  let lastEmittedHashes: DocHashMap | null = null;

  const assembleAndEmit = (allowEmit: boolean) => {
    if (cancelled || !allowEmit) return;
    if (loadedParts.size < 1 + SUBCOLLECTIONS.length) return;

    const merged: LabaJagaState = {
      merchantName: latestProfile?.merchantName ?? fallbackState.merchantName,
      merchantArea: latestProfile?.merchantArea ?? fallbackState.merchantArea,
      merchantBio: latestProfile?.merchantBio ?? fallbackState.merchantBio,
      merchantPhone: latestProfile?.merchantPhone ?? fallbackState.merchantPhone,
      merchantEmail: latestProfile?.merchantEmail ?? fallbackState.merchantEmail,
      merchantPhotoUri: latestProfile?.merchantPhotoUri ?? fallbackState.merchantPhotoUri,
      selectedPlatform: latestProfile?.selectedPlatform ?? fallbackState.selectedPlatform,
      savedMonthlyMarginRp:
        latestProfile?.savedMonthlyMarginRp ?? fallbackState.savedMonthlyMarginRp,
      optionalApiUrl: latestProfile?.optionalApiUrl ?? fallbackState.optionalApiUrl,
      preferences: {
        ...fallbackState.preferences,
        ...(latestProfile?.preferences ?? {}),
      },
      ingredients: (latestCollections.ingredients as unknown as Ingredient[]).sort(
        (a, b) => a.id - b.id
      ),
      menus: (latestCollections.menus as unknown as Menu[]).sort((a, b) => a.id - b.id),
      recipeItems: (latestCollections.recipeItems as unknown as RecipeItem[]).sort(
        (a, b) => a.id - b.id
      ),
      priceHistory: (latestCollections.priceHistory as unknown as IngredientPriceHistory[]).sort(
        (a, b) => {
          const cmp = b.recordedAt.localeCompare(a.recordedAt);
          return cmp !== 0 ? cmp : b.id - a.id;
        }
      ),
      benchmarks: (latestCollections.benchmarks as unknown as SurabayaMarketBenchmark[]).sort(
        (a, b) => a.canonicalKey.localeCompare(b.canonicalKey)
      ),
      posTransactions: (latestCollections.posTransactions as unknown as PosTransaction[]).sort(
        (a, b) => {
          const cmp = b.recordedAt.localeCompare(a.recordedAt);
          return cmp !== 0 ? cmp : b.id - a.id;
        }
      ),
    };

    const hashes = buildDocHashes(stateToDocMap(merged));
    if (hasEmittedInitial && lastEmittedHashes && hashesEqual(hashes, lastEmittedHashes)) {
      return;
    }

    hasEmittedInitial = true;
    lastEmittedHashes = hashes;
    callbacks.onRemoteState(merged, hashes);
    callbacks.onStatusChange('synced', null);
  };

  const handleListenerError = (err: unknown) => {
    if (cancelled) return;
    if (isOfflineError(err)) {
      callbacks.onStatusChange('offline', 'Perangkat sedang offline. Perubahan disimpan lokal.');
    } else {
      callbacks.onError(err);
    }
  };

  const attachListeners = () => {
    if (cancelled) return;
    const merchantRef = doc(db, MERCHANTS_COLLECTION, uid);

    unsubs.push(
      onSnapshot(
        merchantRef,
        (snap) => {
          if (cancelled) return;
          if (hasEmittedInitial && snap.metadata.hasPendingWrites) return;
          latestProfile = snap.exists() ? (snap.data() as Partial<MerchantProfileDoc>) : null;
          loadedParts.add('profile');
          assembleAndEmit(true);
        },
        handleListenerError
      )
    );

    for (const sub of SUBCOLLECTIONS) {
      const colRef = collection(db, MERCHANTS_COLLECTION, uid, sub);
      unsubs.push(
        onSnapshot(
          colRef,
          (snap) => {
            if (cancelled) return;
            if (hasEmittedInitial && snap.metadata.hasPendingWrites) return;
            latestCollections[sub] = snap.docs.map((d) => d.data());
            loadedParts.add(sub);
            assembleAndEmit(true);
          },
          handleListenerError
        )
      );
    }
  };

  (async () => {
    try {
      const merchantRef = doc(db, MERCHANTS_COLLECTION, uid);
      const snap = await getDoc(merchantRef);
      if (cancelled) return;

      if (!snap.exists()) {
        const seededHashes = await uploadFullState(db, uid, fallbackState);
        if (cancelled) return;
        lastEmittedHashes = seededHashes;
      }

      attachListeners();
    } catch (err) {
      if (cancelled) return;
      if (isOfflineError(err)) {
        callbacks.onStatusChange('offline', 'Koneksi ke Firestore sedang terputus.');
        // Attach listeners so Firestore resumes automatically when back online
        attachListeners();
      } else {
        callbacks.onError(err);
      }
    }
  })();

  return () => {
    cancelled = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Format email tidak valid.';
    case 'auth/missing-email':
      return 'Masukkan alamat email Anda terlebih dahulu.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk dengan akun Anda.';
    case 'auth/credential-already-in-use':
      return 'Email ini sudah terhubung dengan akun lain. Silakan Masuk Akun.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/network-request-failed':
      return 'Tidak ada koneksi internet. Periksa jaringan lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode login ini belum diaktifkan di Firebase Console.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login ditutup sebelum selesai.';
    case 'auth/unauthorized-domain':
      return 'Domain aplikasi belum diizinkan di Firebase Console (Authorized domains).';
    default:
      return 'Gagal memproses akun Firebase. Silakan coba lagi.';
  }
}
