import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Palette, Radii } from '@/constants/theme';

interface SuroBoyoBannerProps {
  title: string;
  message: string;
  badgeText?: string;
  tone?: 'emerald' | 'warning' | 'danger';
  compact?: boolean;
  ctaLabel?: string;
  onPressCta?: () => void;
}

export function SuroBoyoBanner({
  title,
  message,
  badgeText = 'SURO & BOYO GUARDIAN',
  tone = 'emerald',
  compact = false,
  ctaLabel,
  onPressCta,
}: SuroBoyoBannerProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 720;

  const badgeBg =
    tone === 'danger'
      ? Palette.dangerBg
      : tone === 'warning'
        ? Palette.warningBg
        : Palette.safeBg;
  const badgeBorder =
    tone === 'danger'
      ? Palette.dangerBorder
      : tone === 'warning'
        ? Palette.warningBorder
        : Palette.safeBorder;
  const badgeTextColor =
    tone === 'danger'
      ? Palette.dangerText
      : tone === 'warning'
        ? Palette.warningText
        : Palette.safeText;

  return (
    <View
      style={[
        styles.card,
        compact && styles.cardCompact,
        !isWide && !compact && styles.cardStacked,
      ]}>
      <View
        style={[
          styles.imageWrap,
          compact ? styles.imageWrapCompact : isWide ? styles.imageWrapWide : styles.imageWrapMobile,
        ]}>
        <Image
          source={require('@/assets/images/suro-boyo-mascot.png')}
          style={styles.mascotImage}
          contentFit="contain"
          accessibilityLabel="Maskot kartun Suro dan Boyo penjaga laba Surabaya"
        />
      </View>

      <View style={styles.content}>
        <View
          style={[
            styles.badge,
            { backgroundColor: badgeBg, borderColor: badgeBorder },
          ]}>
          <MaterialCommunityIcons
            name={tone === 'danger' ? 'shield-alert' : tone === 'warning' ? 'shield-half-full' : 'shield-check'}
            size={12}
            color={badgeTextColor}
          />
          <Text style={[styles.badgeText, { color: badgeTextColor }]}>{badgeText}</Text>
        </View>

        <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
        <Text style={[styles.message, compact && styles.messageCompact]}>{message}</Text>

        {ctaLabel && onPressCta ? (
          <Pressable
            onPress={onPressCta}
            style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
            <Text style={styles.ctaText}>{ctaLabel}</Text>
            <MaterialCommunityIcons name="arrow-right" size={16} color={Palette.white} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 14,
    shadowColor: '#18181B',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardCompact: {
    padding: 12,
    gap: 12,
  },
  cardStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    padding: 14,
  },
  imageWrap: {
    backgroundColor: Palette.bgCanvas,
    borderRadius: Radii.control,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapWide: {
    width: 248,
    height: 154,
  },
  imageWrapMobile: {
    width: '100%',
    height: 162,
  },
  imageWrapCompact: {
    width: 112,
    height: 76,
    flexShrink: 0,
  },
  mascotImage: {
    width: '100%',
    height: '100%',
  },
  content: {
    flex: 1,
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
    lineHeight: 23,
  },
  titleCompact: {
    fontSize: 14,
    lineHeight: 19,
  },
  message: {
    fontSize: 13,
    color: Palette.textSecondary,
    lineHeight: 19,
  },
  messageCompact: {
    fontSize: 12,
    lineHeight: 17,
  },
  cta: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.brandPrimary,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: Radii.control,
    alignSelf: 'flex-start',
  },
  ctaText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
