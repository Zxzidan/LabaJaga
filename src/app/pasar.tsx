import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { formatPercent, formatRupiah } from '@/utils/format';

export default function PasarScreen() {
  const { marketRadar, applyMarketBenchmarkPrice } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const [toast, setToast] = useState<string | null>(null);

  const totalSaving = useMemo(
    () => marketRadar.reduce((sum, r) => sum + r.estimatedMonthlySavingRp, 0),
    [marketRadar]
  );

  const cheapestMarket = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of marketRadar) {
      counts[r.cheapestMarket] = (counts[r.cheapestMarket] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Pasar Keputran';
  }, [marketRadar]);

  const handleUseMarket = (key: string, market: string, price: number, name: string) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    applyMarketBenchmarkPrice(key, market, price);
    setToast(`${name} → ${formatRupiah(price)} (${market.replace('Pasar ', '')})`);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <Text style={styles.pageTitle}>Harga Pasar Surabaya</Text>

          {/* Compact Saving Summary */}
          <View style={styles.heroCard}>
            <View style={{ gap: 2 }}>
              <Text style={styles.heroLabel}>Potensi Hemat / bln</Text>
              <Text style={styles.heroValue}>{formatRupiah(totalSaving)}</Text>
            </View>
            <View style={styles.bestMarketBadge}>
              <MaterialCommunityIcons name="map-marker-check" size={14} color={Palette.brandPrimary} />
              <Text style={styles.bestMarketText}>{cheapestMarket.replace('Pasar ', '')}</Text>
            </View>
          </View>

          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          <View style={isDesktop ? styles.gridDesktop : styles.listStack}>
            {marketRadar.map((row) => (
              <View key={row.canonicalKey} style={[styles.card, isDesktop && styles.gridCard]}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ingName}>{row.ingredientName}</Text>
                    <Text style={styles.ingSub}>
                      Saat ini: {formatRupiah(row.currentPrice)}/{row.displayUnit}
                    </Text>
                  </View>
                  {row.potentialSavingPct > 0.5 ? (
                    <View style={styles.saveBadge}>
                      <Text style={styles.saveBadgeText}>
                        -{formatPercent(row.potentialSavingPct, { decimals: 0 })}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.okBadge}>
                      <Text style={styles.okBadgeText}>Termurah</Text>
                    </View>
                  )}
                </View>

                <View style={styles.marketRow}>
                  {row.markets.map((m) => (
                    <View key={m.name} style={[styles.mCell, m.isCheapest && styles.mCellBest]}>
                      <Text
                        style={[styles.mName, m.isCheapest && { color: Palette.brandPrimary }]}
                        numberOfLines={1}>
                        {m.name.replace('Pasar ', '')}
                      </Text>
                      <Text style={[styles.mPrice, m.isCheapest && { color: Palette.brandPrimary }]}>
                        {formatRupiah(m.price)}
                      </Text>
                    </View>
                  ))}
                </View>

                {row.savingRp > 0 ? (
                  <Pressable
                    onPress={() =>
                      handleUseMarket(
                        row.canonicalKey,
                        row.cheapestMarket,
                        row.cheapestPrice,
                        row.ingredientName
                      )
                    }
                    style={({ pressed }) => [styles.useBtn, pressed && styles.pressed]}>
                    <Text style={styles.useBtnText}>
                      Pakai {row.cheapestMarket.replace('Pasar ', '')} • Hemat{' '}
                      {formatRupiah(row.savingRp)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.3 },
  heroCard: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLabel: { fontSize: 11, fontWeight: '600', color: '#D1FAE5' },
  heroValue: {
    fontSize: 24,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
  },
  bestMarketBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bestMarketText: { fontSize: 12, fontWeight: '800', color: Palette.brandPrimary },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  toastText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCard: { width: '49%', flexGrow: 1 },
  listStack: { gap: 10 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ingName: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  ingSub: { fontSize: 12, color: Palette.textSecondary },
  saveBadge: {
    backgroundColor: Palette.warningBg,
    borderWidth: 1,
    borderColor: Palette.warningBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  saveBadgeText: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.warningText,
  },
  okBadge: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  okBadgeText: { fontSize: 11, fontWeight: '700', color: Palette.safeText },
  marketRow: { flexDirection: 'row', gap: 6 },
  mCell: {
    flex: 1,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  mCellBest: { backgroundColor: Palette.brandTint, borderColor: Palette.brandBorder },
  mName: { fontSize: 10, fontWeight: '600', color: Palette.textSecondary },
  mPrice: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  useBtn: {
    minHeight: 44,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useBtnText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.84 },
});
