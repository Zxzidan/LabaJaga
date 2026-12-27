import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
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

import { MenuMarginCard } from '@/components/labajaga/MenuMarginCard';
import { MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';
import {
  type MarginZone,
  type MenuMarginReport,
  OJOL_PLATFORMS,
  type OjolPlatformId,
} from '@/types/domain';
import { formatRupiah } from '@/utils/format';

type FilterMode = 'ALL' | MarginZone;

export default function RadarScreen() {
  const {
    state,
    menuReports,
    zoneCounts,
    setSelectedPlatform,
    applyRecommendedOjolPrice,
    updateRecipeQuantity,
  } = useLabaJaga();

  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const sorted = [...menuReports].sort((a, b) => a.netMarginPct - b.netMarginPct);
    if (filter === 'ALL') return sorted;
    return sorted.filter((r) => r.zone === filter);
  }, [menuReports, filter]);

  const handleApply = (report: MenuMarginReport) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    applyRecommendedOjolPrice(
      report.menu.id,
      report.recommendedPrice,
      report.monthlyImpactIfFixed,
      report.platform.id
    );
    setToast(`${report.menu.name} → ${formatRupiah(report.recommendedPrice)}`);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable onPress={() => router.push('/')} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
            </Pressable>
            <Text style={styles.pageTitle}>Radar Margin</Text>
          </View>

          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          <View style={styles.platformRow}>
            {(Object.keys(OJOL_PLATFORMS) as OjolPlatformId[]).map((pid) => {
              const p = OJOL_PLATFORMS[pid];
              const active = pid === state.selectedPlatform;
              return (
                <Pressable
                  key={pid}
                  onPress={() => setSelectedPlatform(pid)}
                  style={[styles.pPill, active && styles.pPillActive]}>
                  <Text style={[styles.pText, active && styles.pTextActive]}>{p.name}</Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                { id: 'ALL', label: `Semua (${menuReports.length})` },
                { id: 'BONCOS', label: `Boncos (${zoneCounts.boncos})` },
                { id: 'WASPADA', label: `Waspada (${zoneCounts.waspada})` },
                { id: 'AMAN', label: `Aman (${zoneCounts.aman})` },
              ] as const
            ).map((item) => {
              const active = filter === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  style={[styles.fPill, active && styles.fPillActive]}>
                  <Text style={[styles.fText, active && styles.fTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={isDesktop ? styles.gridDesktop : styles.listStack}>
            {filteredReports.map((report) => (
              <View key={report.menu.id} style={isDesktop ? styles.gridCol : undefined}>
                <MenuMarginCard
                  report={report}
                  onApplySafePrice={handleApply}
                  onUpdateRecipeQty={updateRecipeQuantity}
                  onSimulateMenu={(menuId) =>
                    router.push({ pathname: '/simulator', params: { menuId: String(menuId) } })
                  }
                />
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontSize: 20, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.3 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 10,
  },
  toastText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  platformRow: { flexDirection: 'row', gap: 8 },
  pPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pPillActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  pText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  pTextActive: { color: Palette.white },
  filterRow: { gap: 8 },
  fPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  fPillActive: { backgroundColor: Palette.brandTint, borderColor: Palette.brandPrimary },
  fText: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  fTextActive: { color: Palette.brandPrimary, fontWeight: '700' },
  listStack: { gap: 12 },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCol: { width: '49%', flexGrow: 1 },
});
