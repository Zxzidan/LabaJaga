import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import {
  Tabs,
  TabList,
  TabSlot,
  TabTrigger,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';

export default function AppTabs() {
  return (
    <Tabs style={styles.root}>
      <TabList asChild>
        <WebTopNav>
          <TabTrigger name="index" href="/" asChild>
            <NavPill icon="shield-alert-outline">Radar Margin</NavPill>
          </TabTrigger>
          <TabTrigger name="kulakan" href="/kulakan" asChild>
            <NavPill icon="microphone-outline">Catat Kulakan AI</NavPill>
          </TabTrigger>
          <TabTrigger name="simulator" href="/simulator" asChild>
            <NavPill icon="calculator-variant-outline">Simulator Ojol</NavPill>
          </TabTrigger>
          <TabTrigger name="pasar" href="/pasar" asChild>
            <NavPill icon="store-search-outline">Pasar & Resep</NavPill>
          </TabTrigger>
        </WebTopNav>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

type NavPillProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  };

function NavPill({ children, isFocused, icon, ...props }: NavPillProps) {
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.pill,
        isFocused ? styles.pillActive : styles.pillIdle,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons
        name={icon}
        size={16}
        color={isFocused ? Palette.white : Palette.textSecondary}
      />
      <Text style={[styles.pillText, isFocused && styles.pillTextActive]}>{children}</Text>
    </Pressable>
  );
}

function WebTopNav(props: TabListProps) {
  const { zoneCounts } = useLabaJaga();

  return (
    <View style={styles.headerOuter}>
      <View {...props} style={styles.headerInner}>
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Image
              source={require('@/assets/images/labajaga-logo.png')}
              style={styles.logo}
              contentFit="cover"
            />
          </View>
          <View>
            <Text style={styles.brandTitle}>LabaJaga Surabaya</Text>
            <Text style={styles.brandSub}>Cockpit Margin Kuliner UMKM</Text>
          </View>
        </View>

        <View style={styles.navLinks}>{props.children}</View>

        <View
          style={[
            styles.statusPill,
            zoneCounts.boncos > 0 ? styles.statusDanger : styles.statusSafe,
          ]}>
          <MaterialCommunityIcons
            name={zoneCounts.boncos > 0 ? 'alert-octagon' : 'shield-check'}
            size={14}
            color={zoneCounts.boncos > 0 ? Palette.dangerText : Palette.safeText}
          />
          <Text
            style={[
              styles.statusText,
              { color: zoneCounts.boncos > 0 ? Palette.dangerText : Palette.safeText },
            ]}>
            {zoneCounts.boncos > 0 ? `${zoneCounts.boncos} BONCOS` : 'SEMUA AMAN'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bgCanvas,
  },
  slot: {
    flex: 1,
  },
  headerOuter: {
    width: '100%',
    backgroundColor: Palette.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderDefault,
    alignItems: 'center',
    zIndex: 50,
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 16,
    flexWrap: 'wrap',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
    borderWidth: 1,
    borderColor: 'rgba(6, 78, 59, 0.25)',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 11,
    color: Palette.textSecondary,
    fontWeight: '500',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: Palette.brandPrimary,
    borderColor: Palette.brandPrimary,
  },
  pillIdle: {
    backgroundColor: Palette.bgSubtle,
    borderColor: Palette.borderDefault,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  pillTextActive: {
    color: Palette.white,
    fontWeight: '700',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  statusDanger: {
    backgroundColor: Palette.dangerBg,
    borderColor: Palette.dangerBorder,
  },
  statusSafe: {
    backgroundColor: Palette.safeBg,
    borderColor: Palette.safeBorder,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  pressed: {
    opacity: 0.82,
  },
});
