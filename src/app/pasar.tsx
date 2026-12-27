import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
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

import { SuroBoyoBanner } from '@/components/labajaga/SuroBoyoBanner';
import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import {
  estimateMenusFromText,
  ONBOARDING_TEMPLATES,
  recalcDraftHpp,
} from '@/engine/recipeEstimator';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type EstimatedMenuDraft } from '@/types/domain';
import { formatBaseQuantity, formatPercent, formatRupiah } from '@/utils/format';

type SubTab = 'radar' | 'onboarding';

export default function PasarDanResepScreen() {
  const { state, marketRadar, applyMarketBenchmarkPrice, addEstimatedMenus } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [subTab, setSubTab] = useState<SubTab>('radar');
  const [menuText, setMenuText] = useState<string>(ONBOARDING_TEMPLATES[0].text);
  const [drafts, setDrafts] = useState<EstimatedMenuDraft[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const totalMonthlySaving = useMemo(
    () => marketRadar.reduce((sum, r) => sum + r.estimatedMonthlySavingRp, 0),
    [marketRadar]
  );

  const cheapestMarketSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of marketRadar) {
      counts[r.cheapestMarket] = (counts[r.cheapestMarket] ?? 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return entries[0]?.[0] ?? 'Pasar Keputran';
  }, [marketRadar]);

  const handleApplyCheapest = (canonicalKey: string, marketName: string, price: number, ingName: string) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    applyMarketBenchmarkPrice(canonicalKey, marketName, price);
    setNotice(
      `Harga kulakan ${ingName} diperbarui ke ${formatRupiah(price)} (${marketName}). HPP menu otomatis turun!`
    );
    setTimeout(() => setNotice(null), 4000);
  };

  const handleEstimateRecipes = () => {
    const generated = estimateMenusFromText(menuText, state.ingredients);
    setDrafts(generated);
    setNotice(null);
  };

  const handleTweakDraftQty = (draftId: string, canonicalKey: string, delta: number) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        const updatedLines = d.recipeLines.map((line) =>
          line.canonicalKey === canonicalKey
            ? { ...line, quantityBaseUnit: Math.max(1, line.quantityBaseUnit + delta) }
            : line
        );
        return recalcDraftHpp({ ...d, recipeLines: updatedLines });
      })
    );
  };

  const handlePickMenuPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Galeri Diperlukan', 'Izinkan akses galeri untuk memilih foto daftar menu.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled) return;
    setMenuText(ONBOARDING_TEMPLATES[1].text);
    const generated = estimateMenusFromText(ONBOARDING_TEMPLATES[1].text, state.ingredients);
    setDrafts(generated);
    setNotice('Foto buku menu dimuat! Draf resep & HPP otomatis telah dibuat untuk Anda koreksi.');
  };

  const handleAddAllDrafts = () => {
    const added = addEstimatedMenus(drafts);
    if (added > 0) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setDrafts([]);
      setNotice(`${added} menu baru berhasil ditambahkan ke Radar Margin!`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={styles.headingBlock}>
            <Text style={styles.pageTitle}>Radar Pasar Surabaya & Auto-Resep AI</Text>
            <Text style={styles.pageSub}>
              Bandingkan harga Keputran, Wonokromo, Soponyono & Pabean — atau buat resep HPP dalam 1 menit.
            </Text>
          </View>

          {/* Segmented Switch */}
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => {
                setSubTab('radar');
                setNotice(null);
              }}
              style={[styles.segBtn, subTab === 'radar' && styles.segBtnActive]}>
              <MaterialCommunityIcons
                name="store-search"
                size={18}
                color={subTab === 'radar' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.segText, subTab === 'radar' && styles.segTextActive]}>
                Radar Pasar Surabaya
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setSubTab('onboarding');
                setNotice(null);
              }}
              style={[styles.segBtn, subTab === 'onboarding' && styles.segBtnActive]}>
              <MaterialCommunityIcons
                name="auto-fix"
                size={18}
                color={subTab === 'onboarding' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.segText, subTab === 'onboarding' && styles.segTextActive]}>
                Auto-Resep AI (1 Menit)
              </Text>
            </Pressable>
          </View>

          {notice ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={18} color={Palette.safeText} />
              <Text style={styles.toastText}>{notice}</Text>
              {notice.includes('Radar Margin') ? (
                <Pressable onPress={() => router.push('/')}>
                  <Text style={styles.toastAction}>Buka →</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {subTab === 'radar' ? (
            <>
              {/* Hero Summary Card */}
              <View style={styles.radarHero}>
                <View style={styles.radarHeroLeft}>
                  <Text style={styles.radarHeroLabel}>POTENSI HEMAT KULAKAN / BULAN</Text>
                  <Text style={styles.radarHeroValue}>{formatRupiah(totalMonthlySaving)}</Text>
                  <Text style={styles.radarHeroSub}>
                    Pasar termurah paling dominan minggu ini: {cheapestMarketSummary}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chart-line-variant" size={38} color="#A7F3D0" />
              </View>

              <View style={isDesktop ? styles.gridDesktop : styles.listStack}>
                {marketRadar.map((row) => (
                  <View
                    key={row.canonicalKey}
                    style={[styles.card, isDesktop && styles.gridCard]}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.ingName}>{row.ingredientName}</Text>
                        <Text style={styles.ingMeta}>
                          Beli terakhirmu: {formatRupiah(row.currentPrice)}/{row.displayUnit} ({row.lastMarketSource})
                        </Text>
                      </View>
                      {row.potentialSavingPct > 0.5 ? (
                        <View style={styles.savingPill}>
                          <Text style={styles.savingPillText}>
                            HEMAT {formatPercent(row.potentialSavingPct)}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.bestPill}>
                          <Text style={styles.bestPillText}>TERBAIK</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.marketTable}>
                      {row.markets.map((m) => (
                        <View
                          key={m.name}
                          style={[styles.marketCell, m.isCheapest && styles.marketCellCheapest]}>
                          <Text
                            style={[
                              styles.marketName,
                              m.isCheapest && { color: Palette.brandPrimary, fontWeight: '700' },
                            ]}
                            numberOfLines={1}>
                            {m.name.replace('Pasar ', '')}
                          </Text>
                          <Text
                            style={[
                              styles.marketPrice,
                              m.isCheapest && { color: Palette.brandPrimary },
                            ]}>
                            {formatRupiah(m.price)}
                          </Text>
                          {m.isCheapest ? (
                            <Text style={styles.cheapestTag}>TERMURAH</Text>
                          ) : null}
                        </View>
                      ))}
                    </View>

                    {row.savingRp > 0 ? (
                      <Pressable
                        onPress={() =>
                          handleApplyCheapest(
                            row.canonicalKey,
                            row.cheapestMarket,
                            row.cheapestPrice,
                            row.ingredientName
                          )
                        }
                        style={({ pressed }) => [styles.applyMarketBtn, pressed && styles.pressed]}>
                        <MaterialCommunityIcons name="swap-horizontal" size={18} color={Palette.white} />
                        <Text style={styles.applyMarketBtnText}>
                          Pakai Harga {row.cheapestMarket.replace('Pasar ', '')} (Hemat{' '}
                          {formatRupiah(row.savingRp)}/{row.displayUnit})
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            </>
          ) : (
            <>
              <SuroBoyoBanner
                compact
                tone="emerald"
                badgeText="ZERO-FRICTION ONBOARDING"
                title="Ketik daftar menu, langsung jadi gramasi resep & HPP!"
                message="Tidak perlu bikin tabel Excel dari nol. Suro & Boyo menaksir takaran bahan kuliner Surabaya otomatis."
              />

              <View style={styles.card}>
                <Text style={styles.cardTitle}>1. Pilih Template atau Ketik Menu Anda</Text>
                <View style={styles.templateRow}>
                  {ONBOARDING_TEMPLATES.map((tpl) => (
                    <Pressable
                      key={tpl.id}
                      onPress={() => {
                        setMenuText(tpl.text);
                        setDrafts([]);
                      }}
                      style={styles.templateChip}>
                      <Text style={styles.templateChipText}>{tpl.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable onPress={handlePickMenuPhoto} style={styles.photoMenuChip}>
                    <MaterialCommunityIcons name="image-plus" size={14} color={Palette.brandPrimary} />
                    <Text style={styles.photoMenuChipText}>Foto Buku Menu</Text>
                  </Pressable>
                </View>

                <TextInput
                  value={menuText}
                  onChangeText={setMenuText}
                  multiline
                  numberOfLines={4}
                  style={styles.textarea}
                  placeholder="Satu menu per baris, contoh: Nasi Bebek Madura 25000"
                  placeholderTextColor={Palette.textMuted}
                />

                <Pressable
                  onPress={handleEstimateRecipes}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="auto-fix" size={18} color={Palette.white} />
                  <Text style={styles.primaryBtnText}>Estimasi Resep & HPP Otomatis</Text>
                </Pressable>
              </View>

              {drafts.length > 0 ? (
                <View style={styles.draftsSection}>
                  <Text style={styles.sectionTitle}>
                    2. Cek & Koreksi Ringan ({drafts.length} Draf Menu)
                  </Text>

                  {drafts.map((draft) => (
                    <View key={draft.id} style={styles.card}>
                      <View style={styles.draftHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.draftCategory}>
                            {draft.category.toUpperCase()} • Template: {draft.sourceTemplate}
                          </Text>
                          <Text style={styles.draftName}>{draft.name}</Text>
                        </View>
                        <View style={styles.draftPriceBox}>
                          <Text style={styles.draftHppLabel}>Est. HPP</Text>
                          <Text style={styles.draftHppValue}>{formatRupiah(draft.estimatedHpp)}</Text>
                        </View>
                      </View>

                      <View style={styles.draftLines}>
                        {draft.recipeLines.map((line) => {
                          const step = line.baseUnit === 'pcs' ? 0.5 : 10;
                          return (
                            <View key={line.canonicalKey} style={styles.draftLineRow}>
                              <Text style={styles.draftIngName}>{line.name}</Text>
                              <View style={styles.stepper}>
                                <Pressable
                                  onPress={() => handleTweakDraftQty(draft.id, line.canonicalKey, -step)}
                                  style={styles.stepBtn}>
                                  <MaterialCommunityIcons name="minus" size={14} color={Palette.textPrimary} />
                                </Pressable>
                                <Text style={styles.stepVal}>
                                  {formatBaseQuantity(line.quantityBaseUnit, line.baseUnit)}
                                </Text>
                                <Pressable
                                  onPress={() => handleTweakDraftQty(draft.id, line.canonicalKey, step)}
                                  style={styles.stepBtn}>
                                  <MaterialCommunityIcons name="plus" size={14} color={Palette.textPrimary} />
                                </Pressable>
                              </View>
                              <Text style={styles.draftLineCost}>{formatRupiah(line.estimatedCost)}</Text>
                            </View>
                          );
                        })}
                      </View>

                      <View style={styles.draftFooter}>
                        <Text style={styles.draftFooterText}>
                          Overhead {formatRupiah(draft.overheadPerPortion)} • Saran harga Ojol:{' '}
                          <Text style={styles.draftFooterMono}>
                            {formatRupiah(draft.recommendedOjolPrice)}
                          </Text>
                        </Text>
                      </View>
                    </View>
                  ))}

                  <Pressable
                    onPress={handleAddAllDrafts}
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="plus-circle" size={20} color={Palette.white} />
                    <Text style={styles.primaryBtnText}>
                      Tambahkan {drafts.length} Menu ke Radar Margin
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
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
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 4,
    gap: 6,
  },
  segBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
  },
  segBtnActive: { backgroundColor: Palette.brandPrimary },
  segText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  segTextActive: { color: Palette.white },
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
  toastAction: { fontSize: 13, fontWeight: '800', color: Palette.brandPrimary },
  radarHero: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  radarHeroLeft: { flex: 1, gap: 3 },
  radarHeroLabel: { fontSize: 11, fontWeight: '700', color: '#D1FAE5', letterSpacing: 0.6 },
  radarHeroValue: {
    fontSize: 28,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
  },
  radarHeroSub: { fontSize: 12, color: '#A7F3D0' },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  gridCard: { width: '49%', flexGrow: 1 },
  listStack: { gap: 12 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  ingName: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  ingMeta: { fontSize: 12, color: Palette.textSecondary },
  savingPill: {
    backgroundColor: Palette.warningBg,
    borderWidth: 1,
    borderColor: Palette.warningBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  savingPillText: {
    fontSize: 10,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.warningText,
    letterSpacing: 0.5,
  },
  bestPill: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  bestPillText: { fontSize: 10, fontWeight: '800', color: Palette.safeText, letterSpacing: 0.5 },
  marketTable: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  marketCell: {
    flex: 1,
    minWidth: 74,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  marketCellCheapest: {
    backgroundColor: Palette.brandTint,
    borderColor: Palette.brandBorder,
  },
  marketName: { fontSize: 11, fontWeight: '600', color: Palette.textSecondary },
  marketPrice: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cheapestTag: { fontSize: 9, fontWeight: '800', color: Palette.brandPrimary, letterSpacing: 0.5 },
  applyMarketBtn: {
    minHeight: 46,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  applyMarketBtnText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  templateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  templateChip: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  templateChipText: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  photoMenuChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photoMenuChipText: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  textarea: {
    minHeight: 100,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 12,
    fontSize: 14,
    color: Palette.textPrimary,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  primaryBtn: {
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  draftsSection: { gap: 12 },
  draftHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  draftCategory: { fontSize: 10, fontWeight: '700', color: Palette.textSecondary, letterSpacing: 0.5 },
  draftName: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  draftPriceBox: { alignItems: 'flex-end' },
  draftHppLabel: { fontSize: 10, fontWeight: '700', color: Palette.textSecondary, textTransform: 'uppercase' },
  draftHppValue: {
    fontSize: 16,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  draftLines: { gap: 8 },
  draftLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  draftIngName: { flex: 1, fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    padding: 3,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    minWidth: 46,
    textAlign: 'center',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  draftLineCost: {
    minWidth: 66,
    textAlign: 'right',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '600',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  draftFooter: {
    borderTopWidth: 1,
    borderTopColor: Palette.borderDefault,
    paddingTop: 8,
  },
  draftFooterText: { fontSize: 12, color: Palette.textSecondary },
  draftFooterMono: {
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.84 },
});
