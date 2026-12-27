import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Radii } from '@/constants/theme';

interface BrandHeaderProps {
  merchantName: string;
  merchantArea: string;
  onOpenSettings: () => void;
}

export function BrandHeader({ merchantName, merchantArea, onOpenSettings }: BrandHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.brandLeft}>
        <View style={styles.logoFrame}>
          <Image
            source={require('@/assets/images/labajaga-logo.png')}
            style={styles.logo}
            contentFit="cover"
            accessibilityLabel="Logo LabaJaga Surabaya"
          />
        </View>
        <View style={styles.textWrap}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>LabaJaga</Text>
            <View style={styles.cityTag}>
              <Text style={styles.cityTagText}>SURABAYA</Text>
            </View>
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {merchantName} • {merchantArea}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={onOpenSettings}
        accessibilityRole="button"
        accessibilityLabel="Pengaturan Warung"
        style={({ pressed }) => [styles.settingsBtn, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="tune-variant" size={20} color={Palette.brandPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logoFrame: {
    width: 46,
    height: 46,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(6, 78, 59, 0.25)',
    backgroundColor: Palette.brandPrimary,
    flexShrink: 0,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.4,
  },
  cityTag: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  cityTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: Palette.brandPrimary,
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 12,
    color: Palette.textSecondary,
    fontWeight: '500',
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.control,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
