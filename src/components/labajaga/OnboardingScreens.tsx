import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image, type ImageProps } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette, Radii } from '@/constants/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface OnboardingSlide {
  id: string;
  title: string;
  description: string;
  badgeIcon: IconName;
  badgeLabel: string;
  image: ImageProps['source'];
  isMascot?: boolean;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'suro-boyo',
    title: 'Jaga Laba UMKM Surabaya',
    description:
      'Platform digital dari Surabaya untuk pelaku UMKM kuliner. Pantau modal HPP, harga pasar, dan laba warung secara praktis.',
    badgeIcon: 'shield-check',
    badgeLabel: 'Suro & Boyo • Pengawal Laba',
    image: require('@/assets/images/suro-boyo-mascot.png'),
    isMascot: true,
  },
  {
    id: 'catat-suara',
    title: 'Catat Belanja Pakai Suara',
    description:
      'Cukup ucapkan belanja subuh dari pasar atau foto nota. AI otomatis menghitung ulang HPP dan memperbarui harga bahan baku.',
    badgeIcon: 'microphone',
    badgeLabel: 'AI Suara & Foto Nota',
    image: require('@/assets/images/story-rungkut.png'),
  },
  {
    id: 'radar-ojol',
    title: 'Lolos Boncos Promo Ojol',
    description:
      'Uji diskon GoFood, GrabFood, dan ShopeeFood sebelum ikut promo. LabaJaga langsung beri peringatan bila margin mulai menipis.',
    badgeIcon: 'calculator-variant',
    badgeLabel: 'GoFood • GrabFood • ShopeeFood',
    image: require('@/assets/images/story-ampel.png'),
  },
  {
    id: 'kasir-pos',
    title: 'Kasir POS & Cetak Struk',
    description:
      'Upload menu dengan harga terpisah per aplikasi, catat transaksi harian warung, dan cetak struk pelanggan dalam satu aplikasi.',
    badgeIcon: 'cash-register',
    badgeLabel: 'Kasir POS & Struk Thermal',
    image: require('@/assets/images/story-wonokromo.png'),
  },
];

interface OnboardingScreensProps {
  onFinish: () => void;
}

export function OnboardingScreens({ onFinish }: OnboardingScreensProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const slide = SLIDES[stepIndex];
  const isLast = stepIndex === SLIDES.length - 1;

  const handleNext = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (isLast) {
      onFinish();
    } else {
      setStepIndex((prev) => prev + 1);
    }
  };

  return (
    <LinearGradient
      colors={['#022C22', '#064E3B', '#047857', '#059669']}
      locations={[0, 0.3, 0.7, 1]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.root}>
      {/* Subtle floating Surabaya emerald background ornaments */}
      <View style={styles.decorLayer} pointerEvents="none">
        <View style={[styles.orb, styles.orbTopRight]} />
        <View style={[styles.orb, styles.orbBottomLeft]} />
        <View style={styles.ribbon} />
        <MaterialCommunityIcons
          name="leaf"
          size={52}
          color="#A7F3D0"
          style={[styles.motif, { top: '12%', right: '8%', transform: [{ rotate: '28deg' }] }]}
        />
        <MaterialCommunityIcons
          name="leaf"
          size={58}
          color="#6EE7B7"
          style={[styles.motif, { bottom: '18%', left: '6%', transform: [{ rotate: '-26deg' }] }]}
        />
        <MaterialCommunityIcons
          name="shield-star-outline"
          size={48}
          color="#FDE68A"
          style={[styles.motif, { bottom: '12%', right: '10%', transform: [{ rotate: '14deg' }] }]}
        />
      </View>

      <SafeAreaView style={styles.safeArea}>
        {/* Top bar: Brand mini chip + Skip */}
        <View style={styles.topRow}>
          <View style={styles.brandMini}>
            <Image
              source={require('@/assets/images/labajaga-logo.png')}
              style={styles.brandMiniLogo}
              contentFit="cover"
            />
            <Text style={styles.brandMiniText}>LabaJaga</Text>
          </View>

          <Pressable
            onPress={onFinish}
            hitSlop={10}
            style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}>
            <Text style={styles.skipBtnText}>Lewati</Text>
          </Pressable>
        </View>

        {/* Center Slide Stage */}
        <View style={styles.stage}>
          <Text style={styles.title}>{slide.title}</Text>

          <View style={styles.heroCardOuter}>
            <View style={[styles.heroCard, slide.isMascot && styles.heroCardMascot]}>
              <Image
                source={slide.image}
                style={styles.heroImage}
                contentFit={slide.isMascot ? 'contain' : 'cover'}
              />
            </View>
            <View style={styles.heroBadge}>
              <MaterialCommunityIcons
                name={slide.badgeIcon}
                size={14}
                color={Palette.brandPrimary}
              />
              <Text style={styles.heroBadgeText}>{slide.badgeLabel}</Text>
            </View>
          </View>

          <Text style={styles.description}>{slide.description}</Text>

          {/* Step Dots */}
          <View style={styles.dotsRow}>
            {SLIDES.map((s, idx) => (
              <Pressable
                key={s.id}
                onPress={() => setStepIndex(idx)}
                hitSlop={8}
                style={[styles.dot, idx === stepIndex ? styles.dotActive : styles.dotIdle]}
              />
            ))}
          </View>
        </View>

        {/* Bottom Luminous CTA Button matching reference design */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [styles.ctaWrap, pressed && styles.pressed]}>
            <LinearGradient
              colors={['#FFFBEB', '#ECFDF5', '#A7F3D0']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.ctaGradient}>
              <Text style={styles.ctaText}>{isLast ? 'Mulai Sekarang' : 'Lanjutkan'}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
  },
  decorLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(167, 243, 208, 0.08)',
  },
  orbTopRight: {
    width: 240,
    height: 240,
    top: -65,
    right: -75,
  },
  orbBottomLeft: {
    width: 280,
    height: 280,
    bottom: -95,
    left: -95,
    backgroundColor: 'rgba(253, 230, 138, 0.07)',
  },
  ribbon: {
    position: 'absolute',
    width: '150%',
    height: 60,
    top: '19%',
    left: '-25%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    transform: [{ rotate: '-18deg' }],
  },
  motif: {
    position: 'absolute',
    opacity: 0.14,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMiniLogo: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.6)',
  },
  brandMiniText: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.white,
    letterSpacing: 0.2,
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  skipBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.white,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  title: {
    fontSize: 25,
    lineHeight: 32,
    fontWeight: '800',
    color: Palette.white,
    textAlign: 'center',
    letterSpacing: -0.3,
    paddingHorizontal: 6,
  },
  heroCardOuter: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 286,
  },
  heroCard: {
    width: 244,
    height: 276,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#064E3B',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.65)',
    shadowColor: '#022C22',
    shadowOpacity: 0.34,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  heroCardMascot: {
    backgroundColor: Palette.bgCanvas,
    padding: 16,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroBadge: {
    marginTop: -16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.bgSurface,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    shadowColor: '#022C22',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.brandPrimary,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    color: '#ECFDF5',
    textAlign: 'center',
    paddingHorizontal: 8,
    maxWidth: 340,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 26,
    backgroundColor: '#FDE68A',
  },
  dotIdle: {
    width: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  footer: {
    width: '100%',
    paddingTop: 8,
  },
  ctaWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#022C22',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  ctaGradient: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#022C22',
    letterSpacing: 0.2,
  },
  pressed: { opacity: 0.85 },
});
