import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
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

import { BrandHeader } from '@/components/labajaga/BrandHeader';
import { MenuMarginCard } from '@/components/labajaga/MenuMarginCard';
import { SettingsModal } from '@/components/labajaga/SettingsModal';
import { SuroBoyoBanner } from '@/components/labajaga/SuroBoyoBanner';
import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';
import {
  type MarginZone,
  type MenuMarginReport,
  OJOL_PLATFORMS,
  type OjolPlatformId,
} from '@/types/domain';
import { formatRupiah } from '@/utils/format';

type FilterMode = 'ALL' | MarginZone;

export default function RadarMarginScreen() {
  const {
    state,
    menuReports,
    zoneCounts,
    setSelectedPlatform,
    applyRecommendedOjolPrice,
    updateRecipeQuantity,
  } = useLabaJaga();

  const { width } = useWindowDimensions();
  const isDesktop = width >= 1000;
  const isTablet = width >= 640;

  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const sorted = [...menuReports].sort((a, b) => a.netMarginPct - b.netMarginPct);
    if (filter === 'ALL') return sorted;
    return sorted.filter((r) => r.zone === filter);
  }, [menuReports, filter]);

  const activePlatform = OJOL_PLATFORMS[state.selectedPlatform];

  const handleApplySafePrice = (report: MenuMarginReport) => {
    applyRecommendedOjolPrice(report.menu.id, report.recommendedPrice, report.monthlyImpactIfFixed);
    setToast(
      `Harga ${report.menu.name} diperbarui ke ${formatRupiah(report.recommendedPrice)}. Potensi laba diselamatkan +${formatRupiah(report.monthlyImpactIfFixed)}/bln!`
    );
    setTimeout(() => setToast(null), 4000);
  };

  const mascotBanner = useMemo(() => {
    if (zoneCounts.boncos > 0) {
      return {
        tone: 'danger' as const,
        badge: `PERINGATAN ${zoneCounts.boncos} MENU BONCOS`,
        title: `Waduh Cak! ${zoneCounts.boncos} menu nang ${activePlatform.name} rawan boncos!`,
        message:
          'Suro & Boyo ngelacak kenaikan harga lombok & daging pasar Surabaya hari ini. Klik "Terapkan Harga Aman" di kartu merah biar laba warung tetep utuh!',
      };
    }
    if (zoneCounts.waspada > 0) {
      return {
        tone: 'warning' as const,
        badge: `${zoneCounts.waspada} MENU WASPADA`,
        title: 'Lumayan aman, tapi tetap pantau harga pasar rek!',
        message:
          'Tidak ada menu boncos sekarang. Namun ada menu dengan margin tipis 10%–19,9%. Uji skema promo ojol sebelum ikut kampanye diskon!',
      };
    }
    return {
      tone: 'emerald' as const,
      badge: 'SEMUA MENU AMAN',
      title: 'Mbois rek! Seluruh menu warung masuk Zona Aman!',
      message: `Semua menu di ${activePlatform.name} menghasilkan margin bersih >= 20%. Teruskan rutin catat kulakan subuh biar laba selalu terjaga.`,
    };
  }, [zoneCounts, activePlatform.name]);

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          {/* Mobile Brand Header (Web already has sticky top executive header) */}
          {Platform.OS !== 'web' ? (
            <BrandHeader
              merchantName={state.merchantName}
              merchantArea={state.merchantArea}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          ) : (
            <View style={styles.webIntroRow}>
              <View>
                <Text style={styles.pageTitle}>Radar Margin & HPP Real-Time</Text>
                <Text style={styles.pageSub}>
                  {state.merchantName} • {state.merchantArea}
                </Text>
              </View>
              <Pressable
                onPress={() => setSettingsOpen(true)}
                style={({ pressed }) => [styles.settingsChip, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="tune-variant" size={16} color={Palette.brandPrimary} />
                <Text style={styles.settingsChipText}>Pengaturan Warung</Text>
              </Pressable>
            </View>
          )}

          {/* Toast Feedback Banner */}
          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={18} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {/* Suro & Boyo Cartoon Mascot Guardian Banner */}
          <SuroBoyoBanner
            tone={mascotBanner.tone}
            badgeText={mascotBanner.badge}
            title={mascotBanner.title}
            message={mascotBanner.message}
          />

          {/* 4-Card KPI Hero Strip */}
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, styles.kpiHero]}>
              <View style={styles.kpiLabelRow}>
                <MaterialCommunityIcons name="cash-check" size={15} color={Palette.brandTint} />
                <Text style={[styles.kpiLabel, { color: '#D1FAE5' }]}>Margin Diselamatkan / Bln</Text>
              </View>
              <Text style={[styles.kpiValue, { color: Palette.white }]}>
                {formatRupiah(state.savedMonthlyMarginRp)}
              </Text>
              <Text style={[styles.kpiSub, { color: '#A7F3D0' }]}>North Star Metric LabaJaga</Text>
            </View>

            <View style={[styles.kpiCard, zoneCounts.boncos > 0 && styles.kpiDanger]}>
              <Text style={[styles.kpiLabel, { color: Palette.dangerText }]}>Zona Boncos</Text>
              <Text style={[styles.kpiValue, { color: Palette.dangerText }]}>
                {zoneCounts.boncos} Menu
              </Text>
              <Text style={styles.kpiSub}>{'Margin < 10%'}</Text>
            </View>

            <View style={[styles.kpiCard, zoneCounts.waspada > 0 && styles.kpiWarning]}>
              <Text style={[styles.kpiLabel, { color: Palette.warningText }]}>Zona Waspada</Text>
              <Text style={[styles.kpiValue, { color: Palette.warningText }]}>
                {zoneCounts.waspada} Menu
              </Text>
              <Text style={styles.kpiSub}>Margin 10% – 19,9%</Text>
            </View>

            <View style={styles.kpiCard}>
              <Text style={[styles.kpiLabel, { color: Palette.safeText }]}>Zona Aman</Text>
              <Text style={[styles.kpiValue, { color: Palette.safeText }]}>
                {zoneCounts.aman} Menu
              </Text>
              <Text style={styles.kpiSub}>{'Margin >= 20%'}</Text>
            </View>
          </View>

          {/* Large >= 48px Quick Action Buttons (Field-Friendly) */}
          <View style={[styles.quickRow, !isTablet && styles.quickCol]}>
            <Pressable
              onPress={() => router.push('/kulakan')}
              style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="microphone" size={20} color={Palette.white} />
              <View style={styles.actionTextWrap}>
                <Text style={styles.primaryActionTitle}>Catat Kulakan 10 Detik</Text>
                <Text style={styles.primaryActionSub}>Suara Suroboyoan / Foto Nota Pasar</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#A7F3D0" />
            </Pressable>

            <Pressable
              onPress={() => router.push('/simulator')}
              style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}>
              <MaterialCommunityIcons
                name="calculator-variant"
                size={20}
                color={Palette.brandPrimary}
              />
              <View style={styles.actionTextWrap}>
                <Text style={styles.secondaryActionTitle}>Uji Promo & Bundling Ojol</Text>
                <Text style={styles.secondaryActionSub}>Cek diskon 0%–45% sebelum setuju</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={Palette.textSecondary} />
            </Pressable>
          </View>

          {/* Platform Selector */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Kesehatan Menu per Platform</Text>
            <Text style={styles.feeHint}>
              Komisi {activePlatform.commissionPct}% + Biaya tetap {formatRupiah(activePlatform.fixedFee)}
            </Text>
          </View>

          <View style={styles.platformRow}>
            {(Object.keys(OJOL_PLATFORMS) as OjolPlatformId[]).map((pid) => {
              const p = OJOL_PLATFORMS[pid];
              const active = pid === state.selectedPlatform;
              return (
                <Pressable
                  key={pid}
                  onPress={() => setSelectedPlatform(pid)}
                  style={({ pressed }) => [
                    styles.platformPill,
                    active && styles.platformPillActive,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.dot, { backgroundColor: active ? '#6EE7B7' : p.accent }]} />
                  <Text style={[styles.platformText, active && styles.platformTextActive]}>
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Zone Filters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                { id: 'ALL', label: `Semua (${menuReports.length})` },
                { id: 'BONCOS', label: `Boncos (${zoneCounts.boncos})` },
                { id: 'WASPADA', label: `Waspada (${zoneCounts.waspada})` },
                { id: 'AMAN', label: `Aman (${zoneCounts.aman})` },
              ] as const
            ).map((item) => {
              const selected = filter === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  style={[styles.filterPill, selected && styles.filterPillActive]}>
                  <Text style={[styles.filterText, selected && styles.filterTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Menu Margin Cards Grid */}
          {filteredReports.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="shield-check" size={32} color={Palette.brandAccent} />
              <Text style={styles.emptyTitle}>Tidak ada menu di kategori ini</Text>
              <Text style={styles.emptySub}>
                Ubah filter atau tambah menu baru lewat fitur Auto-Resep AI di tab Pasar & Resep.
              </Text>
            </View>
          ) : (
            <View style={isDesktop ? styles.cardsGridDesktop : styles.cardsList}>
              {filteredReports.map((report) => (
                <View key={report.menu.id} style={isDesktop ? styles.cardColDesktop : undefined}>
                  <MenuMarginCard
                    report={report}
                    onApplySafePrice={handleApplySafePrice}
                    onUpdateRecipeQty={updateRecipeQuantity}
                    onSimulateMenu={(menuId) =>
                      router.push({ pathname: '/simulator', params: { menuId: String(menuId) } })
                    }
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <SettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.bgCanvas,
  },
  scrollContent: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  webIntroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontSize: 13,
    color: Palette.textSecondary,
    marginTop: 2,
  },
  settingsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingHorizontal: 12,
    minHeight: 40,
  },
  settingsChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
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
  toastText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Palette.safeText,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexGrow: 1,
    minWidth: 145,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 4,
  },
  kpiHero: {
    backgroundColor: Palette.brandPrimary,
    borderColor: Palette.brandPrimary,
    minWidth: 210,
  },
  kpiDanger: {
    backgroundColor: Palette.dangerCard,
    borderColor: Palette.dangerBorder,
  },
  kpiWarning: {
    backgroundColor: Palette.warningCard,
    borderColor: Palette.warningBorder,
  },
  kpiLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kpiValue: {
    fontSize: 22,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    fontSize: 11,
    color: Palette.textSecondary,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCol: {
    flexDirection: 'column',
  },
  primaryAction: {
    flex: 1,
    minHeight: 56,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  primaryActionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.white,
  },
  primaryActionSub: {
    fontSize: 11,
    color: '#D1FAE5',
  },
  secondaryAction: {
    flex: 1,
    minHeight: 56,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radii.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  secondaryActionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  secondaryActionSub: {
    fontSize: 11,
    color: Palette.textSecondary,
  },
  actionTextWrap: {
    flex: 1,
    gap: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
  },
  feeHint: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  platformRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  platformPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    minHeight: 42,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  platformPillActive: {
    backgroundColor: Palette.brandPrimary,
    borderColor: Palette.brandPrimary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  platformText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  platformTextActive: {
    color: Palette.white,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  filterPillActive: {
    backgroundColor: Palette.brandTint,
    borderColor: Palette.brandPrimary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  filterTextActive: {
    color: Palette.brandPrimary,
    fontWeight: '700',
  },
  cardsList: {
    gap: 12,
  },
  cardsGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  cardColDesktop: {
    width: '49%',
    flexGrow: 1,
  },
  emptyCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  emptySub: {
    fontSize: 13,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});
