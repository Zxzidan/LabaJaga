import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MarginZonePill } from '@/components/labajaga/MarginZonePill';
import { SuroBoyoBanner } from '@/components/labajaga/SuroBoyoBanner';
import { Fonts, MarginZones, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import {
  calcMenuHpp,
  getMenuPriceForPlatform,
  simulateOjolPromo,
} from '@/engine/marginEngine';
import { useLabaJaga } from '@/store/LabaJagaContext';
import {
  BUNDLING_OPTIONS,
  type BundlingOptionId,
  OJOL_PLATFORMS,
  type OjolPlatformId,
} from '@/types/domain';
import { formatPercent, formatRupiah } from '@/utils/format';

const DISCOUNT_PRESETS = [0, 10, 15, 20, 25, 35, 45];

export default function SimulatorScreen() {
  const { menuId: menuIdParam } = useLocalSearchParams<{ menuId?: string }>();
  const { state, ingredientsById, setSelectedPlatform, applyRecommendedOjolPrice } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [selectedMenuId, setSelectedMenuId] = useState<number>(() => {
    const parsedId = menuIdParam ? Number(menuIdParam) : NaN;
    const match = state.menus.find((m) => m.id === parsedId);
    return match?.id ?? state.menus[0]?.id ?? 1;
  });
  const [sellingPrice, setSellingPrice] = useState<number>(() => {
    const parsedId = menuIdParam ? Number(menuIdParam) : NaN;
    const match = state.menus.find((m) => m.id === parsedId) ?? state.menus[0];
    return match ? getMenuPriceForPlatform(match, state.selectedPlatform) : 21000;
  });
  const [lastRouteMenuId, setLastRouteMenuId] = useState<string | undefined>(menuIdParam);
  const [promoPct, setPromoPct] = useState<number>(20);
  const [bundlingId, setBundlingId] = useState<BundlingOptionId>('none');
  const [appliedToast, setAppliedToast] = useState<string | null>(null);

  // Sync cleanly during render when navigating to a new menuId query param (no cascading effect)
  if (menuIdParam && menuIdParam !== lastRouteMenuId) {
    setLastRouteMenuId(menuIdParam);
    const parsedId = Number(menuIdParam);
    const match = state.menus.find((m) => m.id === parsedId);
    if (match) {
      setSelectedMenuId(match.id);
      setSellingPrice(getMenuPriceForPlatform(match, state.selectedPlatform));
      setAppliedToast(null);
    }
  }

  const activeMenu = useMemo(
    () => state.menus.find((m) => m.id === selectedMenuId) ?? state.menus[0],
    [state.menus, selectedMenuId]
  );

  const platform = OJOL_PLATFORMS[state.selectedPlatform];
  const bundling = BUNDLING_OPTIONS[bundlingId];

  const hppInfo = useMemo(() => {
    if (!activeMenu) return { hppTotal: 0 };
    return calcMenuHpp(activeMenu, state.recipeItems, ingredientsById);
  }, [activeMenu, state.recipeItems, ingredientsById]);

  const simResult = useMemo(
    () =>
      simulateOjolPromo({
        menuName: activeMenu?.name ?? 'Menu',
        hppBase: hppInfo.hppTotal,
        sellingPrice,
        platform,
        promoDiscountPct: promoPct,
        bundling,
        targetMarginPct: activeMenu?.targetMarginPct ?? 22,
      }),
    [activeMenu, hppInfo.hppTotal, sellingPrice, platform, promoPct, bundling]
  );

  const zoneToken = MarginZones[simResult.zone];

  const handleSelectMenu = (id: number) => {
    const m = state.menus.find((x) => x.id === id);
    if (!m) return;
    setSelectedMenuId(m.id);
    setSellingPrice(getMenuPriceForPlatform(m, state.selectedPlatform));
    setAppliedToast(null);
  };

  const handleSelectPlatformSim = (pid: OjolPlatformId) => {
    setSelectedPlatform(pid);
    if (activeMenu) {
      setSellingPrice(getMenuPriceForPlatform(activeMenu, pid));
    }
    setAppliedToast(null);
  };

  const handleApplyRecommended = () => {
    if (!activeMenu) return;
    const newSinglePrice = simResult.recommendedSinglePrice;
    const currentPlatPrice = getMenuPriceForPlatform(activeMenu, state.selectedPlatform);
    const extraProfit = Math.max(0, (newSinglePrice - currentPlatPrice) * 0.6);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    applyRecommendedOjolPrice(
      activeMenu.id,
      newSinglePrice,
      Math.round(extraProfit * (activeMenu.estimatedMonthlyOrders || 100)),
      state.selectedPlatform
    );
    setSellingPrice(newSinglePrice);
    setAppliedToast(
      `Harga ${activeMenu.name} di ${platform.name} diperbarui ke ${formatRupiah(newSinglePrice)}!`
    );
    setTimeout(() => setAppliedToast(null), 4000);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              onPress={() => router.push('/')}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: Palette.bgSurface,
                borderWidth: 1,
                borderColor: Palette.borderDefault,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
            </Pressable>
            <Text style={styles.pageTitle}>Simulator Ojol</Text>
          </View>

          {appliedToast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={18} color={Palette.safeText} />
              <Text style={styles.toastText}>{appliedToast}</Text>
            </View>
          ) : null}

          <View style={isDesktop ? styles.splitDesktop : styles.stackMobile}>
            {/* Left (7 cols): Controls */}
            <View style={[styles.card, isDesktop && styles.col7]}>
              {/* 1. Menu Selector */}
              <View style={styles.group}>
                <Text style={styles.label}>1. Pilih Menu Warung</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}>
                  {state.menus.map((m) => {
                    const active = m.id === activeMenu?.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => handleSelectMenu(m.id)}
                        style={[styles.menuChip, active && styles.menuChipActive]}>
                        <Text style={[styles.menuChipText, active && styles.menuChipTextActive]}>
                          {m.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Text style={styles.helperMono}>
                  HPP dasar hari ini: {formatRupiah(hppInfo.hppTotal)} / porsi
                </Text>
              </View>

              {/* 2. Platform Selector */}
              <View style={styles.group}>
                <Text style={styles.label}>2. Platform Pesan-Antar</Text>
                <View style={styles.platformRow}>
                  {(Object.keys(OJOL_PLATFORMS) as OjolPlatformId[]).map((pid) => {
                    const p = OJOL_PLATFORMS[pid];
                    const active = pid === state.selectedPlatform;
                    return (
                      <Pressable
                        key={pid}
                        onPress={() => handleSelectPlatformSim(pid)}
                        style={[styles.platformBtn, active && styles.platformBtnActive]}>
                        <Text style={[styles.platformBtnText, active && styles.platformBtnTextActive]}>
                          {p.name}
                        </Text>
                        <Text style={[styles.platformFeeSub, active && { color: '#A7F3D0' }]}>
                          {p.commissionPct}% + {formatRupiah(p.fixedFee)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 3. Selling Price Stepper */}
              <View style={styles.group}>
                <Text style={styles.label}>3. Harga Jual Menu di Aplikasi Ojol</Text>
                <View style={styles.priceControlRow}>
                  <Pressable
                    onPress={() => setSellingPrice((p) => Math.max(2000, p - 500))}
                    style={({ pressed }) => [styles.stepBigBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="minus" size={20} color={Palette.textPrimary} />
                  </Pressable>
                  <View style={styles.priceInputWrap}>
                    <Text style={styles.rpPrefix}>Rp</Text>
                    <TextInput
                      value={String(sellingPrice)}
                      onChangeText={(txt) => {
                        const digits = txt.replace(/[^0-9]/g, '');
                        setSellingPrice(digits ? parseInt(digits, 10) : 0);
                      }}
                      keyboardType="number-pad"
                      style={styles.priceInput}
                    />
                  </View>
                  <Pressable
                    onPress={() => setSellingPrice((p) => p + 500)}
                    style={({ pressed }) => [styles.stepBigBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="plus" size={20} color={Palette.textPrimary} />
                  </Pressable>
                </View>
              </View>

              {/* 4. Promo Co-funding Discount */}
              <View style={styles.group}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>4. Subsidi Promo Ditanggung Warung</Text>
                  <Text style={styles.promoValueBadge}>{promoPct}%</Text>
                </View>
                <View style={styles.discountRow}>
                  <Pressable
                    onPress={() => setPromoPct((v) => Math.max(0, v - 5))}
                    style={styles.miniStep}>
                    <Text style={styles.miniStepText}>-5%</Text>
                  </Pressable>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.discountChips}>
                    {DISCOUNT_PRESETS.map((pct) => {
                      const active = promoPct === pct;
                      return (
                        <Pressable
                          key={pct}
                          onPress={() => setPromoPct(pct)}
                          style={[styles.pctChip, active && styles.pctChipActive]}>
                          <Text style={[styles.pctChipText, active && styles.pctChipTextActive]}>
                            {pct}%
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Pressable
                    onPress={() => setPromoPct((v) => Math.min(45, v + 5))}
                    style={styles.miniStep}>
                    <Text style={styles.miniStepText}>+5%</Text>
                  </Pressable>
                </View>
              </View>

              {/* 5. Cross-Subsidy Drink Bundling */}
              <View style={styles.group}>
                <Text style={styles.label}>5. Strategi Subsidi Silang (Wajib Bundling Minuman)</Text>
                <View style={styles.bundlingList}>
                  {(Object.keys(BUNDLING_OPTIONS) as BundlingOptionId[]).map((bid) => {
                    const opt = BUNDLING_OPTIONS[bid];
                    const active = bundlingId === bid;
                    return (
                      <Pressable
                        key={bid}
                        onPress={() => setBundlingId(bid)}
                        style={[styles.bundlingCard, active && styles.bundlingCardActive]}>
                        <MaterialCommunityIcons
                          name={active ? 'radiobox-marked' : 'radiobox-blank'}
                          size={20}
                          color={active ? Palette.brandPrimary : Palette.textMuted}
                        />
                        <View style={styles.bundlingInfo}>
                          <Text style={styles.bundlingTitle}>{opt.name}</Text>
                          <Text style={styles.bundlingSub}>{opt.description}</Text>
                        </View>
                        {opt.extraPrice > 0 ? (
                          <View style={styles.bundlingPriceCol}>
                            <Text style={styles.bundlingExtraPrice}>+{formatRupiah(opt.extraPrice)}</Text>
                            <Text style={styles.bundlingExtraHpp}>HPP {formatRupiah(opt.extraHpp)}</Text>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Right (5 cols): Live Financial Result */}
            <View style={[styles.col5, styles.resultCol]}>
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: zoneToken.cardBg,
                    borderColor: zoneToken.cardBorder,
                  },
                ]}>
                <View style={styles.resultTopRow}>
                  <Text style={styles.resultHeading}>Hasil Bersih / Order</Text>
                  <MarginZonePill zone={simResult.zone} />
                </View>

                <Text
                  style={[
                    styles.heroProfit,
                    {
                      color:
                        simResult.zone === 'BONCOS'
                          ? Palette.dangerText
                          : simResult.zone === 'WASPADA'
                            ? Palette.warningText
                            : Palette.brandAccent,
                    },
                  ]}>
                  {formatRupiah(simResult.netProfit, { showSign: true })}
                </Text>
                <Text
                  style={[
                    styles.heroMarginSub,
                    {
                      color:
                        simResult.zone === 'BONCOS'
                          ? Palette.dangerText
                          : simResult.zone === 'WASPADA'
                            ? Palette.warningText
                            : Palette.brandAccent,
                    },
                  ]}>
                  Margin Bersih: {formatPercent(simResult.netMarginPct)}
                </Text>

                {/* Detailed Financial Waterfall */}
                <View style={styles.waterfall}>
                  <Row label="Harga Tayang Aplikasi" value={formatRupiah(simResult.combinedPrice)} />
                  <Row
                    label={`Subsidi Promo (${promoPct}%)`}
                    value={`-${formatRupiah(simResult.discountAmount)}`}
                    danger={simResult.discountAmount > 0}
                  />
                  <Row
                    label={`Komisi ${platform.name} (${platform.commissionPct}%)`}
                    value={`-${formatRupiah(simResult.commissionAmount)}`}
                    danger
                  />
                  <Row
                    label="Biaya Tetap Platform"
                    value={`-${formatRupiah(simResult.fixedFee)}`}
                    danger
                  />
                  <View style={styles.divider} />
                  <Row label="Uang Bersih Cair (Net Payout)" value={formatRupiah(simResult.netPayout)} bold />
                  <Row
                    label={
                      bundlingId !== 'none'
                        ? `Total HPP (Menu + ${bundling.shortName})`
                        : 'Total HPP Bahan + Overhead'
                    }
                    value={`-${formatRupiah(simResult.combinedHpp)}`}
                  />
                </View>

                <Pressable
                  onPress={handleApplyRecommended}
                  style={({ pressed }) => [styles.applyRecBtn, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="check-decagram" size={18} color={Palette.white} />
                  <Text style={styles.applyRecBtnText}>
                    Terapkan Harga Aman → {formatRupiah(simResult.recommendedSinglePrice)}
                  </Text>
                </Pressable>
              </View>

              <SuroBoyoBanner
                compact
                tone={
                  simResult.zone === 'BONCOS'
                    ? 'danger'
                    : simResult.zone === 'WASPADA'
                      ? 'warning'
                      : 'emerald'
                }
                badgeText="SARAN SURO & BOYO"
                title={simResult.adviceTitle}
                message={simResult.adviceBody}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  label,
  value,
  bold,
  danger,
}: {
  label: string;
  value: string;
  bold?: boolean;
  danger?: boolean;
}) {
  return (
    <View style={styles.wfRow}>
      <Text style={[styles.wfLabel, bold && styles.wfBold]}>{label}</Text>
      <Text
        style={[
          styles.wfValue,
          bold && styles.wfBold,
          danger && { color: Palette.dangerText },
        ]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  scrollContent: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 14 },
  headingBlock: { gap: 2 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.4 },
  pageSub: { fontSize: 13, color: Palette.textSecondary, lineHeight: 19 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 12,
  },
  toastText: { flex: 1, fontSize: 13, fontWeight: '600', color: Palette.safeText },
  splitDesktop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stackMobile: { gap: 14 },
  col7: { flex: 7 },
  col5: { flex: 5 },
  resultCol: { gap: 12 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 16,
    gap: 16,
  },
  group: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  helperMono: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  menuChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  menuChipActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  menuChipText: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  menuChipTextActive: { color: Palette.white, fontWeight: '700' },
  platformRow: { flexDirection: 'row', gap: 8 },
  platformBtn: {
    flex: 1,
    borderRadius: Radii.control,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.bgSubtle,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  platformBtnActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  platformBtnText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  platformBtnTextActive: { color: Palette.white },
  platformFeeSub: {
    fontSize: 10,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  priceControlRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBigBtn: {
    width: 48,
    height: 48,
    borderRadius: Radii.control,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceInputWrap: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radii.control,
    paddingHorizontal: 14,
    gap: 6,
  },
  rpPrefix: { fontSize: 16, fontFamily: Fonts.mono, fontWeight: '700', color: Palette.textSecondary },
  priceInput: {
    flex: 1,
    fontSize: 18,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  promoValueBadge: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    backgroundColor: Palette.brandTint,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    fontVariant: ['tabular-nums'],
  },
  discountRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniStep: {
    paddingHorizontal: 10,
    minHeight: 40,
    borderRadius: Radii.control,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStepText: { fontSize: 12, fontFamily: Fonts.mono, fontWeight: '700', color: Palette.textPrimary },
  discountChips: { gap: 6, alignItems: 'center' },
  pctChip: {
    minWidth: 48,
    minHeight: 40,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  pctChipActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  pctChipText: { fontSize: 12, fontFamily: Fonts.mono, fontWeight: '700', color: Palette.textPrimary },
  pctChipTextActive: { color: Palette.white },
  bundlingList: { gap: 8 },
  bundlingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.bgSubtle,
    borderRadius: Radii.control,
    padding: 12,
  },
  bundlingCardActive: { borderColor: Palette.brandPrimary, backgroundColor: Palette.brandTint },
  bundlingInfo: { flex: 1, gap: 1 },
  bundlingTitle: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  bundlingSub: { fontSize: 11, color: Palette.textSecondary },
  bundlingPriceCol: { alignItems: 'flex-end' },
  bundlingExtraPrice: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  bundlingExtraHpp: {
    fontSize: 10,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: Radii.card,
    padding: 16,
    gap: 10,
  },
  resultTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  resultHeading: { fontSize: 13, fontWeight: '700', color: Palette.textSecondary, textTransform: 'uppercase', letterSpacing: 0.4 },
  heroProfit: {
    fontSize: 30,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  heroMarginSub: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: -6,
  },
  waterfall: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 12,
    gap: 7,
    marginTop: 4,
  },
  wfRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wfLabel: { fontSize: 12, color: Palette.textSecondary, flex: 1 },
  wfValue: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '600',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  wfBold: { fontWeight: '800', color: Palette.textPrimary, fontSize: 13 },
  divider: { height: 1, backgroundColor: Palette.borderDefault, marginVertical: 2 },
  applyRecBtn: {
    marginTop: 4,
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  applyRecBtnText: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.84 },
});
