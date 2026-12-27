import { DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { Palette } from '@/constants/theme';
import { LabaJagaProvider } from '@/store/LabaJagaContext';

SplashScreen.preventAutoHideAsync();

const LabaJagaNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Palette.brandPrimary,
    background: Palette.bgCanvas,
    card: Palette.bgSurface,
    text: Palette.textPrimary,
    border: Palette.borderDefault,
    notification: Palette.dangerText,
  },
};

export default function RootLayout() {
  return (
    <LabaJagaProvider>
      <ThemeProvider value={LabaJagaNavTheme}>
        <StatusBar style="dark" />
        <AnimatedSplashOverlay />
        <AppTabs />
      </ThemeProvider>
    </LabaJagaProvider>
  );
}
