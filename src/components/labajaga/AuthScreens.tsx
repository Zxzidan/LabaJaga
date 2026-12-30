import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';

export type AuthStep = 'welcome' | 'login' | 'register';

interface AuthScreensProps {
  step: AuthStep;
  onChangeStep: (next: AuthStep) => void;
  onAuthSuccess?: () => void;
}

export function AuthScreens({ step, onChangeStep, onAuthSuccess }: AuthScreensProps) {
  if (step === 'login') {
    return (
      <LoginView
        onBack={() => onChangeStep('welcome')}
        onGoRegister={() => onChangeStep('register')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }
  if (step === 'register') {
    return (
      <RegisterView
        onBack={() => onChangeStep('welcome')}
        onGoLogin={() => onChangeStep('login')}
        onAuthSuccess={onAuthSuccess}
      />
    );
  }
  return (
    <WelcomeView
      onGoLogin={() => onChangeStep('login')}
      onGoRegister={() => onChangeStep('register')}
      onAuthSuccess={onAuthSuccess}
    />
  );
}

function WelcomeView({
  onGoLogin,
  onGoRegister,
  onAuthSuccess,
}: {
  onGoLogin: () => void;
  onGoRegister: () => void;
  onAuthSuccess?: () => void;
}) {
  const { signInAsGuest } = useLabaJaga();
  const [guestBusy, setGuestBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGuest = async () => {
    setErrorMsg(null);
    setGuestBusy(true);
    const res = await signInAsGuest();
    setGuestBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk Mode Tamu.');
      return;
    }
    onAuthSuccess?.();
  };

  return (
    <LinearGradient
      colors={['#022C22', '#064E3B', '#047857', '#059669']}
      locations={[0, 0.34, 0.72, 1]}
      start={{ x: 0.12, y: 0 }}
      end={{ x: 0.88, y: 1 }}
      style={styles.emeraldRoot}>
      {/* Subtle decorative ornaments matching splash */}
      <View style={styles.decorLayer} pointerEvents="none">
        <View style={[styles.orb, styles.orbTopRight]} />
        <View style={[styles.orb, styles.orbBottomLeft]} />
        <View style={styles.ribbon} />
        <MaterialCommunityIcons
          name="leaf"
          size={58}
          color="#A7F3D0"
          style={[styles.motif, { top: '12%', right: '8%', transform: [{ rotate: '24deg' }] }]}
        />
        <MaterialCommunityIcons
          name="shield-check-outline"
          size={52}
          color="#FDE68A"
          style={[styles.motif, { top: '26%', left: '8%', transform: [{ rotate: '-18deg' }] }]}
        />
        <MaterialCommunityIcons
          name="leaf"
          size={60}
          color="#6EE7B7"
          style={[styles.motif, { bottom: '20%', left: '6%', transform: [{ rotate: '-28deg' }] }]}
        />
      </View>

      <SafeAreaView style={styles.welcomeSafe}>
        <Text style={styles.welcomeTopTag}>Pelindung Laba UMKM Surabaya</Text>

        <View style={styles.welcomeCenter}>
          <View style={styles.welcomeLogoFrame}>
            <Image
              source={require('@/assets/images/labajaga-logo.png')}
              style={styles.fullImg}
              contentFit="cover"
            />
          </View>
          <Text style={styles.welcomeWordmark}>LABAJAGA</Text>
          <Text style={styles.welcomeDesc}>
            Kelola HPP, Radar Margin Ojol &amp; Kasir POS Warung Anda dalam Satu Genggaman
          </Text>
        </View>

        <View style={styles.welcomeActions}>
          {errorMsg ? (
            <View style={styles.welcomeErrorBox}>
              <Text style={styles.welcomeErrorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={onGoRegister}
            style={({ pressed }) => [styles.welcomeOutlineWrap, pressed && styles.pressed]}>
            <LinearGradient
              colors={['#047857', '#065F46']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.welcomeBtnInner}>
              <Text style={styles.welcomeSignUpText}>Daftar Akun</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={onGoLogin}
            style={({ pressed }) => [styles.welcomeLightWrap, pressed && styles.pressed]}>
            <LinearGradient
              colors={['#FFFBEB', '#ECFDF5']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.welcomeBtnInner}>
              <Text style={styles.welcomeSignInText}>Masuk</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={handleGuest}
            disabled={guestBusy}
            hitSlop={10}
            style={({ pressed }) => [styles.guestLinkBtn, pressed && styles.pressed]}>
            {guestBusy ? (
              <ActivityIndicator size="small" color="#D1FAE5" />
            ) : (
              <Text style={styles.guestLinkText}>Masuk sebagai Tamu (Mode Demo)</Text>
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function LoginView({
  onBack,
  onGoRegister,
  onAuthSuccess,
}: {
  onBack: () => void;
  onGoRegister: () => void;
  onAuthSuccess?: () => void;
}) {
  const {
    keepSignedIn,
    setKeepSignedInPreference,
    signInWithEmail,
    signInAsGuest,
    signInWithGoogle,
    sendPasswordReset,
  } = useLabaJaga();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Forgot password modal
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const haptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }
    setBusy(true);
    const res = await signInWithEmail(email, password);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk akun.');
      return;
    }
    haptic();
    onAuthSuccess?.();
  };

  const handleGuest = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await signInAsGuest();
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk Mode Tamu.');
      return;
    }
    onAuthSuccess?.();
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk dengan Google.');
      return;
    }
    onAuthSuccess?.();
  };

  const openResetModal = () => {
    setResetEmail(email.trim());
    setResetFeedback(null);
    setShowResetModal(true);
  };

  const handleSendReset = async () => {
    setResetFeedback(null);
    if (!resetEmail.trim()) {
      setResetFeedback({ ok: false, text: 'Masukkan alamat email yang terdaftar.' });
      return;
    }
    setResetBusy(true);
    const res = await sendPasswordReset(resetEmail);
    setResetBusy(false);
    if (res.ok) {
      setResetFeedback({
        ok: true,
        text: `Tautan reset kata sandi telah dikirim ke ${resetEmail.trim()}. Cek kotak masuk atau folder spam Anda.`,
      });
      setInfoMsg('Tautan reset kata sandi sudah dikirim ke email Anda.');
    } else {
      setResetFeedback({
        ok: false,
        text: res.error ?? 'Gagal mengirim email reset kata sandi.',
      });
    }
  };

  return (
    <SafeAreaView style={styles.lightRoot}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.authScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.authContainer}>
            {/* Top Back Arrow */}
            <View style={styles.topBackRow}>
              <Pressable
                onPress={onBack}
                hitSlop={10}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="arrow-left" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            {/* Centered Greeting + Logo */}
            <View style={styles.loginHeader}>
              <Text style={styles.loginTitle}>Selamat Datang{'\n'}Sobat UMKM Surabaya</Text>
              <Text style={styles.loginSubtitle}>
                Silahkan Masuk untuk Jaga Laba Warung Anda!
              </Text>
              <View style={styles.loginLogoBox}>
                <Image
                  source={require('@/assets/images/labajaga-logo.png')}
                  style={styles.fullImg}
                  contentFit="cover"
                />
              </View>
            </View>

            {/* Form */}
            <View style={styles.formGap}>
              <View style={styles.fieldGroup}>
                <Text style={styles.softFieldLabel}>Silahkan Masukkan Email</Text>
                <View style={styles.softInputBox}>
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={20}
                    color={Palette.brandPrimary}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    style={styles.softInputText}
                    placeholder="Masukkan Email Anda"
                    placeholderTextColor="#A1A1AA"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.softFieldLabel}>Kata Sandi</Text>
                <View style={styles.softInputBox}>
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={20}
                    color={Palette.brandPrimary}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    style={styles.softInputText}
                    placeholder="Masukkan Password"
                    placeholderTextColor="#A1A1AA"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                      size={20}
                      color="#71717A"
                    />
                  </Pressable>
                </View>
              </View>

              {/* Keep me signed in & Forgot Password */}
              <View style={styles.loginOptionsRow}>
                <Pressable
                  onPress={() => {
                    haptic();
                    setKeepSignedInPreference(!keepSignedIn);
                  }}
                  hitSlop={6}
                  style={styles.keepSignedRow}>
                  <MaterialCommunityIcons
                    name={keepSignedIn ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={20}
                    color={keepSignedIn ? Palette.brandPrimary : '#A1A1AA'}
                  />
                  <Text style={styles.keepSignedText}>Ingat saya</Text>
                </Pressable>

                <Pressable onPress={openResetModal} hitSlop={6}>
                  <Text style={styles.forgotText}>Lupa kata sandi?</Text>
                </Pressable>
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={16}
                    color={Palette.dangerText}
                  />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {infoMsg ? (
                <View style={styles.infoBox}>
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={16}
                    color={Palette.safeText}
                  />
                  <Text style={styles.infoText}>{infoMsg}</Text>
                </View>
              ) : null}

              {/* Primary Sign In CTA */}
              <Pressable
                onPress={handleLogin}
                disabled={busy}
                style={({ pressed }) => [styles.primaryCtaWrap, pressed && styles.pressed]}>
                <LinearGradient
                  colors={['#059669', '#064E3B']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.primaryCtaInner}>
                  {busy ? (
                    <ActivityIndicator size="small" color={Palette.white} />
                  ) : (
                    <Text style={styles.primaryCtaText}>Masuk</Text>
                  )}
                </LinearGradient>
              </Pressable>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Atau masuk dengan</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Quick Auth Tiles */}
              <View style={styles.socialRow}>
                <Pressable
                  onPress={handleGoogle}
                  disabled={busy}
                  style={({ pressed }) => [styles.socialTile, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="google" size={22} color="#DB4437" />
                  <Text style={styles.socialLabel}>Google</Text>
                </Pressable>

                <Pressable
                  onPress={handleGuest}
                  disabled={busy}
                  style={({ pressed }) => [styles.socialTile, pressed && styles.pressed]}>
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={22}
                    color={Palette.brandPrimary}
                  />
                  <Text style={styles.socialLabel}>Mode Tamu</Text>
                </Pressable>

                <Pressable
                  onPress={onGoRegister}
                  disabled={busy}
                  style={({ pressed }) => [styles.socialTile, pressed && styles.pressed]}>
                  <MaterialCommunityIcons
                    name="account-plus-outline"
                    size={22}
                    color={Palette.brandGold}
                  />
                  <Text style={styles.socialLabel}>Daftar</Text>
                </Pressable>
              </View>

              {/* Switch to Register */}
              <View style={styles.switchRow}>
                <Text style={styles.switchPrompt}>Belum punya akun? </Text>
                <Pressable onPress={onGoRegister} hitSlop={8}>
                  <Text style={styles.switchLink}>Daftar Sekarang</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Firebase Password Reset Modal */}
      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Kata Sandi</Text>
              <Pressable onPress={() => setShowResetModal(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalDesc}>
              Masukkan email akun LabaJaga Anda. Firebase akan mengirimkan tautan resmi untuk
              membuat kata sandi baru.
            </Text>

            <View style={styles.borderedInputBox}>
              <TextInput
                value={resetEmail}
                onChangeText={setResetEmail}
                style={styles.borderedInputText}
                placeholder="nama@warung.id"
                placeholderTextColor="#A1A1AA"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {resetFeedback ? (
              <View style={resetFeedback.ok ? styles.infoBox : styles.errorBox}>
                <Text style={resetFeedback.ok ? styles.infoText : styles.errorText}>
                  {resetFeedback.text}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleSendReset}
              disabled={resetBusy}
              style={({ pressed }) => [styles.primaryCtaWrap, pressed && styles.pressed]}>
              <LinearGradient
                colors={['#059669', '#064E3B']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.primaryCtaInner}>
                {resetBusy ? (
                  <ActivityIndicator size="small" color={Palette.white} />
                ) : (
                  <Text style={styles.primaryCtaText}>Kirim Tautan Reset</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function RegisterView({
  onBack,
  onGoLogin,
  onAuthSuccess,
}: {
  onBack: () => void;
  onGoLogin: () => void;
  onAuthSuccess?: () => void;
}) {
  const { registerWithEmail } = useLabaJaga();

  const [firstName, setFirstName] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRegister = async () => {
    setErrorMsg(null);
    if (!firstName.trim()) {
      setErrorMsg('Nama depan wajib diisi.');
      return;
    }
    if (!merchantName.trim()) {
      setErrorMsg('Nama warung atau usaha wajib diisi.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak sama dengan password.');
      return;
    }

    setBusy(true);
    const res = await registerWithEmail(email, password, {
      firstName: firstName.trim(),
      merchantName: merchantName.trim(),
    });
    setBusy(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal membuat akun baru.');
      return;
    }

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    onAuthSuccess?.();
  };

  return (
    <SafeAreaView style={styles.lightRoot}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.authScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.authContainer}>
            <View style={styles.topBackRow}>
              <Pressable
                onPress={onBack}
                hitSlop={10}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="arrow-left" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            {/* Centered Heading matching reference Buat Akun Pengguna */}
            <View style={styles.regHeader}>
              <Text style={styles.regTitle}>Buat Akun Warung</Text>
              <Text style={styles.loginSubtitle}>
                Mari Jaga Laba &amp; Margin UMKM Bersama LabaJaga
              </Text>
            </View>

            {/* 5 Crisp Bordered Form Fields */}
            <View style={styles.formGap}>
              <View style={styles.fieldGroup}>
                <Text style={styles.borderedLabel}>Nama Depan</Text>
                <View style={styles.borderedInputBox}>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    style={styles.borderedInputText}
                    placeholder="Contoh: Hendra"
                    placeholderTextColor="#A1A1AA"
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.borderedLabel}>Nama Warung / Usaha</Text>
                <View style={styles.borderedInputBox}>
                  <TextInput
                    value={merchantName}
                    onChangeText={setMerchantName}
                    style={styles.borderedInputText}
                    placeholder="Contoh: Depot Bebek Gubeng"
                    placeholderTextColor="#A1A1AA"
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.borderedLabel}>Email</Text>
                <View style={styles.borderedInputBox}>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    style={styles.borderedInputText}
                    placeholder="nama@warung.id"
                    placeholderTextColor="#A1A1AA"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.borderedLabel}>Password</Text>
                <View style={styles.borderedInputBox}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    style={styles.borderedInputText}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor="#A1A1AA"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                      size={20}
                      color="#71717A"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.borderedLabel}>Konfirmasi Password</Text>
                <View style={styles.borderedInputBox}>
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    style={styles.borderedInputText}
                    placeholder="Ulangi password"
                    placeholderTextColor="#A1A1AA"
                    secureTextEntry={!showConfirm}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable onPress={() => setShowConfirm((v) => !v)} hitSlop={8}>
                    <MaterialCommunityIcons
                      name={showConfirm ? 'eye-outline' : 'eye-off-outline'}
                      size={20}
                      color="#71717A"
                    />
                  </Pressable>
                </View>
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={16}
                    color={Palette.dangerText}
                  />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleRegister}
                disabled={busy}
                style={({ pressed }) => [
                  styles.primaryCtaWrap,
                  styles.regBtnSpacing,
                  pressed && styles.pressed,
                ]}>
                <LinearGradient
                  colors={['#059669', '#064E3B']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.primaryCtaInner}>
                  {busy ? (
                    <ActivityIndicator size="small" color={Palette.white} />
                  ) : (
                    <Text style={styles.primaryCtaText}>Lanjutkan</Text>
                  )}
                </LinearGradient>
              </Pressable>

              <View style={styles.switchRow}>
                <Text style={styles.switchPrompt}>Sudah punya akun? </Text>
                <Pressable onPress={onGoLogin} hitSlop={8}>
                  <Text style={styles.switchLink}>Masuk</Text>
                </Pressable>
              </View>
            </View>

            <TermsFooter />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function RegistrationSuccessScreen() {
  const { completeRegistrationSuccess, state } = useLabaJaga();

  const handleContinue = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    completeRegistrationSuccess();
  };

  return (
    <SafeAreaView style={styles.lightRoot}>
      <View style={styles.successRoot}>
        <View style={styles.successCenter}>
          {/* 4-Petal Emerald Clover Checkmark Badge (zero purple) */}
          <View style={styles.cloverWrap}>
            <View style={[styles.cloverPetal, styles.petalTL]} />
            <View style={[styles.cloverPetal, styles.petalTR]} />
            <View style={[styles.cloverPetal, styles.petalBL]} />
            <View style={[styles.cloverPetal, styles.petalBR]} />
            <MaterialCommunityIcons name="check" size={34} color={Palette.brandPrimary} />
          </View>

          <Text style={styles.successTitle}>Akun Berhasil Dibuat!</Text>
          <Text style={styles.successSubtitle}>
            Selamat datang, {state.merchantName}. Silahkan menuju halaman utama untuk mulai menjaga
            laba warung Anda.
          </Text>

          <Pressable
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.primaryCtaWrap,
              styles.successBtn,
              pressed && styles.pressed,
            ]}>
            <LinearGradient
              colors={['#059669', '#064E3B']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.primaryCtaInner}>
              <Text style={styles.primaryCtaText}>Masuk ke Beranda</Text>
            </LinearGradient>
          </Pressable>
        </View>

        <TermsFooter />
      </View>
    </SafeAreaView>
  );
}

function TermsFooter() {
  return (
    <Text style={styles.termsText}>
      Dengan menggunakan LabaJaga, Anda menyetujui{'\n'}
      <Text style={styles.termsBold}>Syarat &amp; Ketentuan</Text> dan{' '}
      <Text style={styles.termsBold}>Kebijakan Privasi</Text>.
    </Text>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  emeraldRoot: {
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
    bottom: -90,
    left: -100,
    backgroundColor: 'rgba(253, 230, 138, 0.07)',
  },
  ribbon: {
    position: 'absolute',
    width: '150%',
    height: 62,
    top: '20%',
    left: '-25%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    transform: [{ rotate: '-18deg' }],
  },
  motif: {
    position: 'absolute',
    opacity: 0.14,
  },
  welcomeSafe: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 26,
    paddingTop: 28,
    paddingBottom: 32,
  },
  welcomeTopTag: {
    fontSize: 15,
    fontWeight: '600',
    color: '#D1FAE5',
    letterSpacing: 0.3,
  },
  welcomeCenter: {
    alignItems: 'center',
    gap: 16,
  },
  welcomeLogoFrame: {
    width: 138,
    height: 138,
    borderRadius: 34,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
    borderWidth: 3,
    borderColor: 'rgba(253, 230, 138, 0.72)',
    shadowColor: '#022C22',
    shadowOpacity: 0.38,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  fullImg: { width: '100%', height: '100%' },
  welcomeWordmark: {
    fontSize: 36,
    fontWeight: '900',
    color: Palette.white,
    letterSpacing: 3.2,
  },
  welcomeDesc: {
    fontSize: 14,
    lineHeight: 22,
    color: '#ECFDF5',
    textAlign: 'center',
    maxWidth: 310,
  },
  welcomeActions: {
    width: '100%',
    gap: 14,
  },
  welcomeOutlineWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  welcomeLightWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#022C22',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  welcomeBtnInner: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeSignUpText: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.white,
  },
  welcomeSignInText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#022C22',
  },
  guestLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  guestLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D1FAE5',
    textDecorationLine: 'underline',
  },
  welcomeErrorBox: {
    backgroundColor: 'rgba(153, 27, 27, 0.85)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.5)',
  },
  welcomeErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.white,
    textAlign: 'center',
  },
  lightRoot: {
    flex: 1,
    backgroundColor: Palette.bgSurface,
  },
  authScroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 32,
  },
  authContainer: {
    width: '100%',
    maxWidth: 440,
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 18,
  },
  topBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgCanvas,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginHeader: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  loginTitle: {
    fontSize: 25,
    lineHeight: 33,
    fontWeight: '800',
    color: Palette.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  loginSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: Palette.textMuted,
    textAlign: 'center',
  },
  loginLogoBox: {
    width: 96,
    height: 96,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
    borderWidth: 2,
    borderColor: Palette.brandBorder,
    marginTop: 8,
    marginBottom: 4,
  },
  regHeader: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  regTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: Palette.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  formGap: {
    gap: 14,
  },
  fieldGroup: {
    gap: 7,
  },
  softFieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  softInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4F4F5',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 54,
  },
  softInputText: {
    flex: 1,
    fontSize: 15,
    color: Palette.textPrimary,
    paddingVertical: 12,
  },
  borderedLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  borderedInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: '#D4D4D8',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  borderedInputText: {
    flex: 1,
    fontSize: 15,
    color: Palette.textPrimary,
    paddingVertical: 11,
  },
  loginOptionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  keepSignedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  keepSignedText: {
    fontSize: 13,
    color: Palette.textSecondary,
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: Palette.dangerText,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: Palette.safeText,
  },
  primaryCtaWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#064E3B',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  regBtnSpacing: {
    marginTop: 4,
  },
  primaryCtaInner: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryCtaText: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.white,
    letterSpacing: 0.2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Palette.borderDefault,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textMuted,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialTile: {
    flex: 1,
    minHeight: 60,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  socialLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.textSecondary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  switchPrompt: {
    fontSize: 13,
    color: Palette.textSecondary,
  },
  switchLink: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.brandPrimary,
  },
  termsText: {
    fontSize: 12,
    lineHeight: 18,
    color: Palette.textMuted,
    textAlign: 'center',
    marginTop: 14,
  },
  termsBold: {
    fontWeight: '700',
    color: Palette.textSecondary,
  },
  successRoot: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    paddingVertical: 32,
  },
  successCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  cloverWrap: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 8,
  },
  cloverPetal: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#D1FAE5',
  },
  petalTL: { top: 4, left: 4 },
  petalTR: { top: 4, right: 4 },
  petalBL: { bottom: 4, left: 4 },
  petalBR: { bottom: 4, right: 4 },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.textPrimary,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: Palette.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  successBtn: {
    width: '100%',
    marginTop: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.textPrimary,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 20,
    color: Palette.textSecondary,
  },
  pressed: { opacity: 0.85 },
});
