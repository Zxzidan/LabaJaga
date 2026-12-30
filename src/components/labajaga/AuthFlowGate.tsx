import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useState } from 'react';

import { AuthScreens, type AuthStep, RegistrationSuccessScreen } from '@/components/labajaga/AuthScreens';
import { BrandedSplashScreen } from '@/components/labajaga/BrandedSplashScreen';
import { OnboardingScreens } from '@/components/labajaga/OnboardingScreens';
import { useLabaJaga } from '@/store/LabaJagaContext';

const MIN_SPLASH_MS = 1450;

export function AuthFlowGate({ children }: { children: ReactNode }) {
  const {
    hydrated,
    authInitialized,
    isAuthenticated,
    hasSeenOnboarding,
    pendingRegistrationSuccess,
    completeOnboarding,
  } = useLabaJaga();

  const [minDelayDone, setMinDelayDone] = useState(false);
  const [authStep, setAuthStep] = useState<AuthStep>('welcome');

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  const showSplash = !hydrated || !authInitialized || !minDelayDone;
  const showSuccess = !showSplash && pendingRegistrationSuccess;
  const showApp = !showSplash && !showSuccess && isAuthenticated;
  const showOnboarding = !showSplash && !showSuccess && !showApp && !hasSeenOnboarding;
  const isEmeraldFullScreen =
    showSplash || showOnboarding || (!showSuccess && !showApp && authStep === 'welcome');

  return (
    <>
      <StatusBar style={isEmeraldFullScreen ? 'light' : 'dark'} />
      {showSplash ? (
        <BrandedSplashScreen />
      ) : showSuccess ? (
        <RegistrationSuccessScreen />
      ) : showApp ? (
        children
      ) : showOnboarding ? (
        <OnboardingScreens
          onFinish={() => {
            completeOnboarding();
            setAuthStep('welcome');
          }}
        />
      ) : (
        <AuthScreens
          step={authStep}
          onChangeStep={setAuthStep}
          onAuthSuccess={() => setAuthStep('welcome')}
        />
      )}
    </>
  );
}
