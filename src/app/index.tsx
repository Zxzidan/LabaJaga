import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ComponentProps, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MarginZonePill } from '@/components/labajaga/MarginZonePill';
import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { SURABAYA_NEWS, type SurabayaNewsItem } from '@/data/surabayaNews';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type MenuMarginReport } from '@/types/domain';
import { formatPercent, formatRupiah } from '@/utils/format';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface FeatureTile {
  key: string;
  label: string;
  icon: IconName;
  bg: string;
  color: string;
  badge?: number;
  onPress: () => void;
}

export default function HomeScreen() {
  const { state, menuReports, zoneCounts, applyRecommendedOjolPrice } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const [toast, setToast] = useState<string | null>(null);
  const [selectedNews, setSelectedNews] = useState<SurabayaNewsItem | null>(null);
  const [showAllNews, setShowAllNews] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  const storyCardWidth = Math.min(180, Math.floor((width - 44) / 2));
  const storyCardHeight = Math.round(storyCardWidth * 1.48);

  const toggleLike = (id: string) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setLikedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const urgentMenus = useMemo(
    () =>
      menuReports
        .filter((r) => r.zone !== 'AMAN' && r.priceDelta > 0)
        .sort((a, b) => a.netMarginPct - b.netMarginPct)
        .slice(0, 2),
    [menuReports]
  );

  const features: FeatureTile[] = [
    {
      key: 'pos',
      label: 'Kasir POS',
      icon: 'cash-register',
      bg: '#D1FAE5',
      color: '#064E3B',
      onPress: () => router.push('/pos'),
    },
    {
      key: 'produk',
      label: 'Upload Menu',
      icon: 'plus-box-outline',
      bg: '#DCFCE7',
      color: '#166534',
      onPress: () => router.push('/produk'),
    },
    {
      key: 'radar',
      label: 'Radar Margin',
      icon: 'shield-alert',
      bg: zoneCounts.boncos > 0 ? '#FEE2E2' : '#E0F2FE',
      color: zoneCounts.boncos > 0 ? '#991B1B' : '#064E3B',
      badge: zoneCounts.boncos > 0 ? zoneCounts.boncos : undefined,
      onPress: () => router.push('/radar'),
    },
    {
      key: 'simulator',
      label: 'Simulator',
      icon: 'calculator-variant',
      bg: '#ECFDF5',
      color: '#065F46',
      onPress: () => router.push('/simulator'),
    },
    {
      key: 'pasar',
      label: 'Harga Pasar',
      icon: 'storefront',
      bg: '#FEF9C3',
      color: '#854D0E',
      onPress: () => router.push('/pasar'),
    },
    {
      key: 'resep',
      label: 'Auto-Resep',
      icon: 'auto-fix',
      bg: '#F0FDF4',
      color: '#166534',
      onPress: () => router.push('/resep'),
    },
  ];

  const handleQuickFix = (report: MenuMarginReport) => {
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
          {/* Compact Top Header (Mobile only; Web uses sticky navbar) */}
          {Platform.OS !== 'web' ? (
            <View style={styles.topHeader}>
              <View style={styles.brandRow}>
                <View style={styles.logoFrame}>
                  <Image
                    source={require('@/assets/images/labajaga-logo.png')}
                    style={styles.logo}
                    contentFit="cover"
                  />
                </View>
                <View style={styles.brandTextBlock}>
                  <View style={styles.nameRow}>
                    <Text style={styles.brandName}>LabaJaga</Text>
                    <View style={styles.cityPill}>
                      <Text style={styles.cityText}>SURABAYA</Text>
                    </View>
                  </View>
                  <Text style={styles.merchantSub} numberOfLines={1}>
                    {state.merchantName}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => router.push('/profile')}
                style={({ pressed }) => [styles.avatarBtn, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="account-outline" size={20} color={Palette.brandPrimary} />
              </Pressable>
            </View>
          ) : null}

          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {/* GoPay-Style Emerald Summary Card with Full-Width Status Bar */}
          <Pressable
            onPress={() => router.push('/radar')}
            style={({ pressed }) => [styles.walletCard, pressed && styles.pressed]}>
            <View style={styles.walletLeft}>
              <Text style={styles.walletLabel}>Laba Diselamatkan / bln</Text>
              <Text style={styles.walletValue}>{formatRupiah(state.savedMonthlyMarginRp)}</Text>
            </View>

            <View style={styles.statusStrip}>
              <View style={styles.statMini}>
                <Text style={[styles.statNum, { color: '#FCA5A5' }]}>{zoneCounts.boncos}</Text>
                <Text style={styles.statLbl}>Boncos</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statMini}>
                <Text style={[styles.statNum, { color: '#FDE68A' }]}>{zoneCounts.waspada}</Text>
                <Text style={styles.statLbl}>Waspada</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statMini}>
                <Text style={[styles.statNum, { color: '#A7F3D0' }]}>{zoneCounts.aman}</Text>
                <Text style={styles.statLbl}>Aman</Text>
              </View>
            </View>
          </Pressable>

          {/* Gojek-Style Feature Grid */}
          <View style={styles.gridCard}>
            <View style={[styles.featureGrid, isWide && styles.featureGridWide]}>
              {features.map((item) => (
                <Pressable
                  key={item.key}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.featureItem,
                    isWide ? styles.featureItemWide : styles.featureItemMobile,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.iconSquircle, { backgroundColor: item.bg }]}>
                    <MaterialCommunityIcons name={item.icon} size={26} color={item.color} />
                    {item.badge ? (
                      <View style={styles.tileBadge}>
                        <Text style={styles.tileBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.featureLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Compact Suro & Boyo Companion Strip */}
          <Pressable
            onPress={() => router.push('/radar')}
            style={({ pressed }) => [styles.mascotStrip, pressed && styles.pressed]}>
            <View style={styles.mascotThumb}>
              <Image
                source={require('@/assets/images/suro-boyo-mascot.png')}
                style={styles.mascotImg}
                contentFit="contain"
              />
            </View>
            <View style={styles.mascotBody}>
              <Text style={styles.mascotTitle}>
                {zoneCounts.boncos > 0
                  ? `${zoneCounts.boncos} menu boncos hari ini`
                  : zoneCounts.waspada > 0
                    ? `${zoneCounts.waspada} menu margin tipis`
                    : 'Semua menu aman!'}
              </Text>
              <Text style={styles.mascotSub}>Suro & Boyo siap jaga laba</Text>
            </View>
            <View style={styles.mascotCta}>
              <Text style={styles.mascotCtaText}>Cek</Text>
            </View>
          </Pressable>

          {/* Perlu Tindakan — Max 2 compact cards */}
          {urgentMenus.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Perlu Tindakan</Text>
                <Pressable onPress={() => router.push('/radar')}>
                  <Text style={styles.seeAll}>Lihat Semua →</Text>
                </Pressable>
              </View>

              <View style={styles.urgentList}>
                {urgentMenus.map((report) => (
                  <View
                    key={report.menu.id}
                    style={[
                      styles.urgentCard,
                      report.zone === 'BONCOS' && styles.urgentCardDanger,
                    ]}>
                    <View style={styles.urgentTop}>
                      <View style={styles.urgentTextWrap}>
                        <Text style={styles.urgentName} numberOfLines={1}>
                          {report.menu.name}
                        </Text>
                        <Text style={styles.urgentNumbers}>
                          HPP {formatRupiah(report.hppTotal)} • {formatPercent(report.netMarginPct)}
                        </Text>
                      </View>
                      <MarginZonePill zone={report.zone} compact />
                    </View>

                    <Pressable
                      onPress={() => handleQuickFix(report)}
                      style={({ pressed }) => [
                        styles.fixBtn,
                        report.zone === 'BONCOS' ? styles.fixBtnDanger : styles.fixBtnSafe,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={styles.fixBtnText}>
                        Naikkan → {formatRupiah(report.recommendedPrice)}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Momen UMKM — Portrait Story Cards */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={styles.momenTitleGroup}>
                <Text style={styles.momenSectionTitle}>Momen UMKM</Text>
                <View style={styles.baruBadge}>
                  <Text style={styles.baruBadgeText}>BARU</Text>
                </View>
              </View>
              <Pressable
                onPress={() => setShowAllNews(true)}
                hitSlop={8}
                style={({ pressed }) => pressed && styles.pressed}>
                <Text style={styles.momenSeeAll}>Lihat Semua</Text>
              </Pressable>
            </View>

            {isWide ? (
              <View style={styles.storyRowWide}>
                {SURABAYA_NEWS.map((item) => (
                  <StoryCard
                    key={item.id}
                    item={item}
                    liked={Boolean(likedIds[item.id])}
                    onPress={() => setSelectedNews(item)}
                    style={styles.storyCardWide}
                  />
                ))}
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storyRowScroll}>
                {SURABAYA_NEWS.map((item) => (
                  <StoryCard
                    key={item.id}
                    item={item}
                    liked={Boolean(likedIds[item.id])}
                    onPress={() => setSelectedNews(item)}
                    style={{ width: storyCardWidth, height: storyCardHeight }}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Semua Momen UMKM — 2-Column Grid Modal */}
      <Modal
        visible={showAllNews}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAllNews(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.allNewsModalCard}>
            <View style={styles.allNewsHeader}>
              <View style={styles.momenTitleGroup}>
                <Text style={styles.momenSectionTitle}>Momen UMKM</Text>
                <View style={styles.baruBadge}>
                  <Text style={styles.baruBadgeText}>BARU</Text>
                </View>
              </View>
              <Pressable
                onPress={() => setShowAllNews(false)}
                hitSlop={8}
                style={({ pressed }) => [styles.modalIconClose, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="close" size={20} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.allNewsGrid}
              showsVerticalScrollIndicator={false}>
              {SURABAYA_NEWS.map((item) => (
                <StoryCard
                  key={item.id}
                  item={item}
                  liked={Boolean(likedIds[item.id])}
                  onPress={() => {
                    setShowAllNews(false);
                    setSelectedNews(item);
                  }}
                  style={styles.allNewsGridItem}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Story Reader Modal */}
      <Modal
        visible={selectedNews !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedNews(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedNews ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeroWrap}>
                  <Image
                    source={selectedNews.image}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  <View style={[StyleSheet.absoluteFill, styles.modalHeroScrim]} />
                  <Pressable
                    onPress={() => setSelectedNews(null)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.modalHeroCloseBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="close" size={20} color={Palette.white} />
                  </Pressable>
                  <View style={styles.modalHeroAuthor}>
                    <View
                      style={[
                        styles.storyAvatar,
                        { backgroundColor: selectedNews.avatarBg },
                      ]}>
                      <Text style={styles.storyAvatarText}>{selectedNews.avatarInitials}</Text>
                    </View>
                    <Text style={styles.modalHeroHandle}>{selectedNews.handle}</Text>
                  </View>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.modalTopRow}>
                    <View style={styles.newsAreaRow}>
                      <View
                        style={[
                          styles.newsIconChip,
                          { backgroundColor: selectedNews.accentBg },
                        ]}>
                        <MaterialCommunityIcons
                          name={selectedNews.icon}
                          size={16}
                          color={selectedNews.accentColor}
                        />
                      </View>
                      <Text style={styles.newsAreaText}>
                        {selectedNews.tag} • {selectedNews.area}
                      </Text>
                    </View>
                    <View style={styles.metricPill}>
                      <Text style={styles.metricPillText}>{selectedNews.metricBadge}</Text>
                    </View>
                  </View>

                  <Text style={styles.modalTitle}>{selectedNews.title}</Text>

                  <View style={styles.modalMetaRow}>
                    <Text style={styles.modalMeta}>
                      Surabaya • {selectedNews.publishedLabel}
                    </Text>
                    <Pressable
                      onPress={() => toggleLike(selectedNews.id)}
                      style={({ pressed }) => [
                        styles.likeToggleBtn,
                        likedIds[selectedNews.id] && styles.likeToggleBtnActive,
                        pressed && styles.pressed,
                      ]}>
                      <MaterialCommunityIcons
                        name={likedIds[selectedNews.id] ? 'heart' : 'heart-outline'}
                        size={16}
                        color={likedIds[selectedNews.id] ? '#E11D48' : Palette.textSecondary}
                      />
                      <Text
                        style={[
                          styles.likeToggleText,
                          likedIds[selectedNews.id] && styles.likeToggleTextActive,
                        ]}>
                        {formatStoryLikes(selectedNews, Boolean(likedIds[selectedNews.id]))}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.modalParagraphs}>
                    {selectedNews.content.map((paragraph, idx) => (
                      <Text key={idx} style={styles.modalParagraph}>
                        {paragraph}
                      </Text>
                    ))}
                  </View>

                  <Pressable
                    onPress={() => setSelectedNews(null)}
                    style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed]}>
                    <Text style={styles.modalCloseText}>Tutup</Text>
                  </Pressable>
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function formatStoryLikes(item: SurabayaNewsItem, liked: boolean): string {
  if (!liked) return item.likesLabel;
  const next = item.likesCount + 1;
  if (next >= 1000) {
    const k = next / 1000;
    const rounded = k >= 10 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '');
    return `${rounded}k`;
  }
  return String(next);
}

function StoryCard({
  item,
  liked,
  onPress,
  style,
}: {
  item: SurabayaNewsItem;
  liked: boolean;
  onPress: () => void;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.storyCard, style, pressed && styles.pressed]}>
      <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" />

      {/* Soft top & bottom scrim layers for crisp white typography */}
      <View style={styles.storyTopScrim} pointerEvents="none" />
      <View style={styles.storyBottomScrimSoft} pointerEvents="none" />
      <View style={styles.storyBottomScrimDeep} pointerEvents="none" />

      {/* Top author pill */}
      <View style={styles.storyTopRow}>
        <View style={[styles.storyAvatar, { backgroundColor: item.avatarBg }]}>
          <Text style={styles.storyAvatarText}>{item.avatarInitials}</Text>
        </View>
        <Text style={styles.storyHandle} numberOfLines={1}>
          {item.handle}
        </Text>
      </View>

      {/* Bottom caption + social stats */}
      <View style={styles.storyBottom}>
        <Text style={styles.storyTitle} numberOfLines={2}>
          {item.shortTitle}
        </Text>
        <View style={styles.storyStatsRow}>
          <View style={styles.storyStat}>
            <MaterialCommunityIcons
              name="heart"
              size={13}
              color={liked ? '#FB7185' : Palette.white}
            />
            <Text style={styles.storyStatText}>{formatStoryLikes(item, liked)}</Text>
          </View>
          <View style={styles.storyStat}>
            <MaterialCommunityIcons name="eye-outline" size={13} color={Palette.white} />
            <Text style={styles.storyStatText}>{item.viewsLabel}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 36,
  },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 18 },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  brandTextBlock: { flex: 1, gap: 4 },
  logoFrame: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
  },
  logo: { width: '100%', height: '100%' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: {
    fontSize: 19,
    lineHeight: 22,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.3,
  },
  cityPill: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  cityText: { fontSize: 9, fontWeight: '800', color: Palette.brandPrimary, letterSpacing: 0.6 },
  merchantSub: { fontSize: 12, lineHeight: 18, color: Palette.textSecondary },
  avatarBtn: {
    width: 42,
    height: 42,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  toastText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: Palette.safeText },
  walletCard: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    padding: 18,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 16,
  },
  walletLeft: { gap: 6 },
  walletLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: '#D1FAE5' },
  walletValue: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  statusStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radii.control,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  statMini: { flex: 1, alignItems: 'center', gap: 3 },
  statNum: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statLbl: { fontSize: 11, lineHeight: 15, fontWeight: '600', color: '#F4F4F5' },
  statDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)' },
  gridCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    paddingVertical: 20,
    paddingHorizontal: 10,
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 20,
  },
  featureGridWide: {
    justifyContent: 'space-around',
  },
  featureItem: { alignItems: 'center', gap: 9 },
  featureItemMobile: { width: '33.333%' },
  featureItemWide: { width: '16.666%' },
  iconSquircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tileBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.dangerText,
    borderWidth: 2,
    borderColor: Palette.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tileBadgeText: { fontSize: 10, fontWeight: '800', color: Palette.white },
  featureLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
    textAlign: 'center',
  },
  mascotStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 14,
  },
  mascotThumb: {
    width: 86,
    height: 58,
    borderRadius: 10,
    backgroundColor: Palette.bgCanvas,
    overflow: 'hidden',
  },
  mascotImg: { width: '100%', height: '100%' },
  mascotBody: { flex: 1, gap: 4 },
  mascotTitle: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: Palette.textPrimary },
  mascotSub: { fontSize: 12, lineHeight: 18, color: Palette.textSecondary },
  mascotCta: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  mascotCtaText: { fontSize: 12, fontWeight: '800', color: Palette.brandPrimary },
  section: { gap: 12 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: Palette.textPrimary },
  seeAll: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  newsTagSub: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  urgentList: { gap: 12 },
  urgentCard: {
    backgroundColor: Palette.warningCard,
    borderWidth: 1,
    borderColor: Palette.warningBorder,
    borderRadius: Radii.card,
    padding: 16,
    gap: 12,
  },
  urgentCardDanger: {
    backgroundColor: Palette.dangerCard,
    borderColor: Palette.dangerBorder,
  },
  urgentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  urgentTextWrap: { flex: 1, gap: 5 },
  urgentName: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: Palette.textPrimary },
  urgentNumbers: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  fixBtn: {
    minHeight: 46,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fixBtnDanger: { backgroundColor: '#991B1B' },
  fixBtnSafe: { backgroundColor: Palette.brandPrimary },
  fixBtnText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  momenTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  momenSectionTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
  },
  baruBadge: {
    backgroundColor: '#EA580C',
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  baruBadgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    color: Palette.white,
    letterSpacing: 0.4,
  },
  momenSeeAll: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  storyRowScroll: {
    gap: 12,
    paddingRight: 4,
  },
  storyRowWide: {
    flexDirection: 'row',
    gap: 14,
  },
  storyCard: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
    justifyContent: 'space-between',
    position: 'relative',
  },
  storyCardWide: {
    flex: 1,
    aspectRatio: 540 / 800,
  },
  storyTopScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 62,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  storyBottomScrimSoft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '38%',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  storyBottomScrimDeep: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '24%',
    backgroundColor: 'rgba(0,0,0,0.44)',
  },
  storyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingTop: 10,
    zIndex: 2,
  },
  storyAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyAvatarText: {
    fontSize: 9,
    fontWeight: '800',
    color: Palette.white,
    letterSpacing: 0.2,
  },
  storyHandle: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: Palette.white,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  storyBottom: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 6,
    zIndex: 2,
  },
  storyTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '800',
    color: Palette.white,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  storyStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  storyStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storyStatText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  allNewsModalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '86%',
    backgroundColor: Palette.bgSurface,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    padding: 18,
    gap: 14,
  },
  allNewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalIconClose: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allNewsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    paddingBottom: 6,
  },
  allNewsGridItem: {
    width: '48.2%',
    aspectRatio: 540 / 800,
    borderRadius: 18,
  },
  newsAreaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  newsIconChip: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newsAreaText: { fontSize: 12, fontWeight: '700', color: Palette.textSecondary, flexShrink: 1 },
  metricPill: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  metricPillText: {
    fontSize: 10,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '86%',
    backgroundColor: Palette.bgSurface,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    overflow: 'hidden',
  },
  modalHeroWrap: {
    width: '100%',
    height: 220,
    position: 'relative',
    justifyContent: 'flex-end',
    backgroundColor: Palette.brandPrimary,
  },
  modalHeroScrim: {
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  modalHeroCloseBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeroAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
  },
  modalHeroHandle: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.white,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  modalBody: { padding: 20, gap: 14 },
  modalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalTitle: { fontSize: 18, lineHeight: 25, fontWeight: '800', color: Palette.textPrimary },
  modalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: -4,
  },
  modalMeta: { fontSize: 12, color: Palette.textMuted },
  likeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  likeToggleBtnActive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  likeToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  likeToggleTextActive: {
    color: '#E11D48',
  },
  modalParagraphs: { gap: 12 },
  modalParagraph: { fontSize: 14, lineHeight: 22, color: Palette.textSecondary },
  modalCloseBtn: {
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  modalCloseText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.84 },
});
