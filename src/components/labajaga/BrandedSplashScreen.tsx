import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/theme';

export function BrandedSplashScreen() {
  const logoScale = useSharedValue(0.84);
  const logoOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(16);
  const textOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
    logoScale.value = withTiming(1, { duration: 540, easing: Easing.out(Easing.back(1.25)) });

    textOpacity.value = withDelay(
      220,
      withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) })
    );
    textTranslateY.value = withDelay(
      220,
      withTiming(0, { duration: 460, easing: Easing.out(Easing.cubic) })
    );

    pulseScale.value = withDelay(
      500,
      withRepeat(
        withSequence(
          withTiming(1.07, { duration: 950, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 950, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );
  }, [logoOpacity, logoScale, pulseScale, textOpacity, textTranslateY]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const haloAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  return (
    <LinearGradient
      colors={['#022C22', '#064E3B', '#047857', '#059669']}
      locations={[0, 0.34, 0.72, 1]}
      start={{ x: 0.12, y: 0 }}
      end={{ x: 0.88, y: 1 }}
      style={styles.root}>
      {/* Decorative translucent botanical & culinary motifs (Surabaya Emerald theme) */}
      <View style={styles.decorLayer} pointerEvents="none">
        <View style={[styles.orb, styles.orbTopRight]} />
        <View style={[styles.orb, styles.orbBottomLeft]} />
        <View style={styles.ribbon} />

        <MaterialCommunityIcons
          name="leaf"
          size={58}
          color="#A7F3D0"
          style={[styles.motif, { top: '12%', left: '10%', transform: [{ rotate: '-28deg' }] }]}
        />
        <MaterialCommunityIcons
          name="shield-check-outline"
          size={54}
          color="#FDE68A"
          style={[styles.motif, { top: '14%', right: '11%', transform: [{ rotate: '16deg' }] }]}
        />
        <MaterialCommunityIcons
          name="storefront-outline"
          size={46}
          color="#D1FAE5"
          style={[styles.motif, { top: '34%', left: '7%', transform: [{ rotate: '-14deg' }] }]}
        />
        <MaterialCommunityIcons
          name="leaf"
          size={52}
          color="#6EE7B7"
          style={[styles.motif, { top: '33%', right: '8%', transform: [{ rotate: '34deg' }] }]}
        />
        <MaterialCommunityIcons
          name="cash-multiple"
          size={54}
          color="#FDE68A"
          style={[styles.motif, { bottom: '20%', left: '12%', transform: [{ rotate: '-18deg' }] }]}
        />
        <MaterialCommunityIcons
          name="leaf"
          size={62}
          color="#A7F3D0"
          style={[styles.motif, { bottom: '15%', right: '9%', transform: [{ rotate: '24deg' }] }]}
        />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerBlock}>
          <View style={styles.emblemStack}>
            <Animated.View style={[styles.emblemHalo, haloAnimStyle]} />
            <Animated.View style={[styles.logoFrame, logoAnimStyle]}>
              <Image
                source={require('@/assets/images/labajaga-logo.png')}
                style={styles.logoImage}
                contentFit="cover"
              />
            </Animated.View>
          </View>

          <Animated.View style={[styles.brandTextWrap, textAnimStyle]}>
            <Text style={styles.brandWordmark}>LABAJAGA</Text>
            <Text style={styles.brandTagline}>Pelindung Laba UMKM Surabaya</Text>
          </Animated.View>
        </View>

        <View style={styles.bottomBar}>
          <View style={styles.cityChip}>
            <MaterialCommunityIcons name="shield-star-outline" size={14} color="#FDE68A" />
            <Text style={styles.cityChipText}>HPP • Radar Ojol • Kasir POS</Text>
          </View>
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
    width: 260,
    height: 260,
    top: -70,
    right: -80,
  },
  orbBottomLeft: {
    width: 300,
    height: 300,
    bottom: -95,
    left: -100,
    backgroundColor: 'rgba(253, 230, 138, 0.07)',
  },
  ribbon: {
    position: 'absolute',
    width: '150%',
    height: 64,
    top: '21%',
    left: '-25%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    transform: [{ rotate: '-20deg' }],
  },
  motif: {
    position: 'absolute',
    opacity: 0.14,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 28,
  },
  centerBlock: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
  },
  emblemStack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemHalo: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderRadius: 50,
    backgroundColor: 'rgba(253, 230, 138, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.28)',
  },
  logoFrame: {
    width: 146,
    height: 146,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
    borderWidth: 3,
    borderColor: 'rgba(253, 230, 138, 0.72)',
    shadowColor: '#022C22',
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTextWrap: {
    alignItems: 'center',
    gap: 8,
  },
  brandWordmark: {
    fontSize: 34,
    fontWeight: '900',
    color: Palette.white,
    letterSpacing: 3.5,
  },
  brandTagline: {
    fontSize: 15,
    fontWeight: '600',
    color: '#D1FAE5',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  bottomBar: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(2, 44, 34, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.24)',
  },
  cityChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ECFDF5',
    letterSpacing: 0.3,
  },
});
