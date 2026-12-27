import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Palette } from '@/constants/theme';

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.brandPrimary,
        tabBarInactiveTintColor: Palette.textMuted,
        tabBarStyle: {
          backgroundColor: Palette.bgSurface,
          borderTopWidth: 1,
          borderTopColor: Palette.borderDefault,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons
              name={focused ? 'home-variant' : 'home-variant-outline'}
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="catatan"
        options={{
          title: 'Catatan',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons
              name={focused ? 'microphone' : 'microphone-outline'}
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="pasar"
        options={{
          title: 'Pasar',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons
              name={focused ? 'storefront' : 'storefront-outline'}
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <MaterialCommunityIcons
              name={focused ? 'account-circle' : 'account-circle-outline'}
              size={size}
              color={typeof color === 'string' ? color : Palette.brandPrimary}
            />
          ),
        }}
      />

      {/* Hidden feature routes navigated from Home grid */}
      <Tabs.Screen name="pos" options={{ href: null }} />
      <Tabs.Screen name="produk" options={{ href: null }} />
      <Tabs.Screen name="radar" options={{ href: null }} />
      <Tabs.Screen name="simulator" options={{ href: null }} />
      <Tabs.Screen name="resep" options={{ href: null }} />
    </Tabs>
  );
}
