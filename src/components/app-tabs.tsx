import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Palette } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';

export default function AppTabs() {
  const { zoneCounts } = useLabaJaga();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.brandPrimary,
        tabBarInactiveTintColor: Palette.textSecondary,
        tabBarStyle: {
          backgroundColor: Palette.bgSurface,
          borderTopWidth: 1,
          borderTopColor: Palette.borderDefault,
          height: Platform.OS === 'ios' ? 84 : 66,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarBadgeStyle: {
          backgroundColor: Palette.dangerText,
          color: Palette.white,
          fontSize: 10,
          fontWeight: '800',
          minWidth: 18,
          height: 18,
          lineHeight: 16,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Radar Margin',
          tabBarBadge: zoneCounts.boncos > 0 ? zoneCounts.boncos : undefined,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="shield-alert-outline"
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="kulakan"
        options={{
          title: 'Kulakan AI',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="microphone-outline"
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="simulator"
        options={{
          title: 'Simulator',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="calculator-variant-outline"
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="pasar"
        options={{
          title: 'Pasar & Resep',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="store-search-outline"
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
