import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useMemo, useState } from 'react';
import {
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

import { MarginZonePill } from '@/components/labajaga/MarginZonePill';
import { Fonts, Palette, Radii } from '@/constants/theme';
import {
  LEGAL_DOCS,
  type LegalDocItem,
  SUPPORT_TOPICS,
  type SupportTopicItem,
} from '@/data/profileSupport';
import { firebaseProjectId } from '@/services/firebase';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type CloudSyncStatus, OJOL_PLATFORMS, type TextSizeOption } from '@/types/domain';
import { formatPercent, formatRupiah } from '@/utils/format';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type ProfileView = 'main' | 'settings' | 'edit' | 'help';

const TEXT_SIZE_CYCLE: TextSizeOption[] = ['Kecil', 'Sedang', 'Besar'];

const CLOUD_STATUS_LABELS: Record<CloudSyncStatus, string> = {
  disabled: 'Lokal',
  connecting: 'Menghubungkan',
  synced: 'Tersinkronisasi',
  syncing: 'Menyinkronkan',
  offline: 'Offline',
  error: 'Error',
};

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Belum pernah';
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

const HEADER_TITLES: Record<ProfileView, string> = {
  main: 'Profile',
  settings: 'Pengaturan',
  edit: 'Edit Profil',
  help: 'Bantuan & Dukungan',
};

export default function ProfileScreen() {
  const {
    state,
    cloudSync,
    menuReports,
    zoneCounts,
    updateMerchantSettings,
    resetDemoData,
    signInWithEmail,
    registerWithEmail,
    signOutCloudAccount,
    forceSyncNow,
  } = useLabaJaga();

  const [view, setView] = useState<ProfileView>('main');
  const [toast, setToast] = useState<string | null>(null);

  // Edit profile draft fields (populated in openEditView, avoiding effect-based setState)
  const [draftName, setDraftName] = useState(state.merchantName);
  const [draftBio, setDraftBio] = useState(state.merchantBio);
  const [draftPhone, setDraftPhone] = useState(state.merchantPhone);
  const [draftArea, setDraftArea] = useState(state.merchantArea);
  const [draftEmail, setDraftEmail] = useState(state.merchantEmail);
  const [draftApiUrl, setDraftApiUrl] = useState(state.optionalApiUrl);
  const [draftPhotoUri, setDraftPhotoUri] = useState(state.merchantPhotoUri);

  // Help search
  const [helpQuery, setHelpQuery] = useState('');

  // Modals
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPayments, setShowPayments] = useState(false);
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverUrlDraft, setServerUrlDraft] = useState(state.optionalApiUrl);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportMode, setReportMode] = useState<'bug' | 'support'>('support');
  const [selectedTopic, setSelectedTopic] = useState<SupportTopicItem | null>(null);
  const [selectedLegal, setSelectedLegal] = useState<LegalDocItem | null>(null);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const cloudRowStatusText = useMemo(() => {
    if (!cloudSync.configured) return 'Lokal';
    if (cloudSync.status === 'synced') {
      return cloudSync.isAnonymous ? 'Mode Tamu' : 'Tersinkronisasi';
    }
    return CLOUD_STATUS_LABELS[cloudSync.status];
  }, [cloudSync.configured, cloudSync.status, cloudSync.isAnonymous]);

  const openCloudModal = () => {
    setAuthError(null);
    setAuthEmail(
      cloudSync.email ?? (state.merchantEmail !== 'cakhendra@labajaga.id' ? state.merchantEmail : '')
    );
    setAuthPassword('');
    setShowCloudModal(true);
  };

  const handleCloudAuthSubmit = async () => {
    setAuthError(null);
    if (!authEmail.trim() || !authPassword) {
      setAuthError('Email dan kata sandi wajib diisi.');
      return;
    }
    if (authMode === 'register' && authPassword.length < 6) {
      setAuthError('Kata sandi minimal 6 karakter.');
      return;
    }
    setAuthBusy(true);
    const result =
      authMode === 'register'
        ? await registerWithEmail(authEmail, authPassword)
        : await signInWithEmail(authEmail, authPassword);
    setAuthBusy(false);

    if (!result.ok) {
      setAuthError(result.error ?? 'Gagal memproses akun.');
      return;
    }

    setAuthPassword('');
    triggerHaptic();
    showToast(
      authMode === 'register'
        ? 'Akun berhasil dihubungkan ke cloud!'
        : 'Berhasil masuk akun cloud!'
    );
  };

  const handleCloudSignOut = async () => {
    setAuthBusy(true);
    await signOutCloudAccount();
    setAuthBusy(false);
    setAuthPassword('');
    setAuthError(null);
    triggerHaptic();
    showToast('Keluar dari akun email (kembali ke Mode Tamu)');
  };

  const handleCloudForceSync = async () => {
    setSyncBusy(true);
    await forceSyncNow();
    setSyncBusy(false);
    triggerHaptic();
    showToast('Sinkronisasi Firestore selesai');
  };

  const alertMenus = useMemo(
    () =>
      menuReports
        .filter((r) => r.zone !== 'AMAN')
        .sort((a, b) => a.netMarginPct - b.netMarginPct),
    [menuReports]
  );

  const filteredSupportTopics = useMemo(() => {
    const q = helpQuery.trim().toLowerCase();
    if (!q) return SUPPORT_TOPICS;
    return SUPPORT_TOPICS.filter(
      (topic) =>
        topic.title.toLowerCase().includes(q) ||
        topic.subtitle.toLowerCase().includes(q) ||
        topic.keywords.some((kw) => kw.includes(q))
    );
  }, [helpQuery]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const openEditView = () => {
    setDraftName(state.merchantName);
    setDraftBio(state.merchantBio);
    setDraftPhone(state.merchantPhone);
    setDraftArea(state.merchantArea);
    setDraftEmail(state.merchantEmail);
    setDraftApiUrl(state.optionalApiUrl);
    setDraftPhotoUri(state.merchantPhotoUri);
    setView('edit');
  };

  const openServerModal = () => {
    setServerUrlDraft(state.optionalApiUrl);
    setShowServerModal(true);
  };

  const openReportModal = (mode: 'bug' | 'support') => {
    setReportMode(mode);
    setReportText('');
    setShowReportModal(true);
  };

  const handleBack = () => {
    if (view !== 'main') {
      setView('main');
    } else {
      router.push('/');
    }
  };

  const handlePickPhoto = async (saveImmediately: boolean) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      if (saveImmediately) {
        updateMerchantSettings({ merchantPhotoUri: uri });
        triggerHaptic();
        showToast('Foto profil diperbarui');
      } else {
        setDraftPhotoUri(uri);
      }
    } catch {
      showToast('Gagal membuka galeri foto');
    }
  };

  const handleSaveEdit = () => {
    updateMerchantSettings({
      merchantName: draftName.trim() || state.merchantName,
      merchantBio: draftBio.trim(),
      merchantPhone: draftPhone.trim(),
      merchantArea: draftArea.trim() || state.merchantArea,
      merchantEmail: draftEmail.trim() || state.merchantEmail,
      merchantPhotoUri: draftPhotoUri,
      optionalApiUrl: draftApiUrl.trim(),
    });
    triggerHaptic();
    showToast('Profil warung tersimpan');
    setView('main');
  };

  const handleTogglePref = (
    key: 'boncosAlert' | 'pasarDigest' | 'compactMode' | 'pinLock'
  ) => {
    triggerHaptic();
    updateMerchantSettings({
      preferences: { [key]: !state.preferences[key] },
    });
  };

  const handleCycleTextSize = () => {
    triggerHaptic();
    const currentIdx = TEXT_SIZE_CYCLE.indexOf(state.preferences.textSize);
    const next = TEXT_SIZE_CYCLE[(currentIdx + 1) % TEXT_SIZE_CYCLE.length];
    updateMerchantSettings({ preferences: { textSize: next } });
    showToast(`Ukuran teks: ${next}`);
  };

  const handleSaveServerUrl = () => {
    updateMerchantSettings({ optionalApiUrl: serverUrlDraft.trim() });
    setShowServerModal(false);
    triggerHaptic();
    showToast(
      serverUrlDraft.trim() ? 'Server AI kustom disimpan' : 'Kembali ke server AI bawaan'
    );
  };

  const handleConfirmReset = async () => {
    setShowResetModal(false);
    await resetDemoData();
    triggerHaptic();
    showToast('Data demo berhasil direset');
    setView('main');
  };

  const handleSubmitReport = () => {
    setShowReportModal(false);
    setReportText('');
    triggerHaptic();
    showToast(
      reportMode === 'bug'
        ? 'Laporan kendala dicatat'
        : 'Pesan dukungan terkirim'
    );
  };

  const activePhotoUri = view === 'edit' ? draftPhotoUri : state.merchantPhotoUri;

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      {/* Shared Top Bar matching Figma Profile & Settings */}
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          hitSlop={10}
          style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={Palette.textPrimary} />
        </Pressable>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {HEADER_TITLES[view]}
        </Text>

        <Pressable
          onPress={() => setShowNotifications(true)}
          hitSlop={10}
          style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="bell" size={21} color={Palette.textPrimary} />
          {zoneCounts.boncos > 0 ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {/* VIEW 1: MAIN PROFILE (Figma Screen 1) */}
          {view === 'main' ? (
            <View style={styles.sectionStack}>
              <View style={styles.heroCenter}>
                <AvatarHero
                  photoUri={activePhotoUri}
                  onPressCamera={() => handlePickPhoto(true)}
                />

                <Text style={styles.heroName} numberOfLines={2}>
                  {state.merchantName}
                </Text>
                <Text style={styles.heroSub} numberOfLines={1}>
                  {state.merchantArea} • {state.merchantEmail}
                </Text>

                {/* Compact single-line summary pill so Rupiah never wraps */}
                <View style={styles.summaryPill}>
                  <Text
                    style={styles.summaryPillText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}>
                    {state.menus.length} Menu • {state.ingredients.length} Bahan •{' '}
                    {formatRupiah(state.savedMonthlyMarginRp)}
                  </Text>
                </View>

                <Pressable
                  onPress={openEditView}
                  style={({ pressed }) => [styles.softPillBtn, pressed && styles.pressed]}>
                  <Text style={styles.softPillBtnText}>Edit Profil</Text>
                </Pressable>
              </View>

              {/* Card Group 1: Activity, Catalog, Payments, Cloud */}
              <View style={styles.menuCard}>
                <MenuRow
                  icon="clock-outline"
                  label="Aktivitas & Kasir POS"
                  onPress={() => router.push('/pos')}
                />
                <MenuRow
                  icon="bookmark-outline"
                  label="Menu & Katalog Warung"
                  onPress={() => router.push('/produk')}
                />
                <MenuRow
                  icon="cloud-check-outline"
                  label="Database Cloud & Akun"
                  valueText={cloudRowStatusText}
                  onPress={openCloudModal}
                />
                <MenuRow
                  icon="credit-card-outline"
                  label="Kanal Bayar & Komisi Ojol"
                  onPress={() => setShowPayments(true)}
                  isLast
                />
              </View>

              {/* Card Group 2: Settings, Help & Support */}
              <View style={styles.menuCard}>
                <MenuRow
                  icon="cog-outline"
                  label="Pengaturan"
                  onPress={() => setView('settings')}
                />
                <MenuRow
                  icon="shield-check-outline"
                  label="Bantuan & Dukungan"
                  onPress={() => setView('help')}
                  isLast
                />
              </View>

              {/* Card Group 3: Reset Demo Data */}
              <View style={styles.menuCard}>
                <MenuRow
                  icon="logout"
                  label="Reset Data Demo"
                  onPress={() => setShowResetModal(true)}
                  isLast
                />
              </View>
            </View>
          ) : null}

          {/* VIEW 2: SETTINGS (Figma Screen 2) */}
          {view === 'settings' ? (
            <View style={styles.settingsStack}>
              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>AKUN USAHA</Text>
                <View style={styles.menuCard}>
                  <MenuRow
                    icon="clock-outline"
                    label="Edit Profil Warung"
                    onPress={openEditView}
                  />
                  <MenuRow
                    icon="cloud-check-outline"
                    label="Database Cloud & Akun"
                    valueText={cloudRowStatusText}
                    onPress={openCloudModal}
                  />
                  <MenuRow
                    icon="calculator-variant-outline"
                    label="Komisi Ojol & Simulator"
                    onPress={() => router.push('/simulator')}
                    isLast
                  />
                </View>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>NOTIFIKASI</Text>
                <View style={styles.menuCard}>
                  <MenuRow
                    icon="bell-alert-outline"
                    label="Peringatan Zona Boncos"
                    onPress={() => handleTogglePref('boncosAlert')}
                    rightElement={
                      <EmeraldToggle
                        value={state.preferences.boncosAlert}
                        onToggle={() => handleTogglePref('boncosAlert')}
                      />
                    }
                  />
                  <MenuRow
                    icon="storefront-outline"
                    label="Ringkasan Harga Pasar"
                    onPress={() => handleTogglePref('pasarDigest')}
                    rightElement={
                      <EmeraldToggle
                        value={state.preferences.pasarDigest}
                        onToggle={() => handleTogglePref('pasarDigest')}
                      />
                    }
                    isLast
                  />
                </View>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>TAMPILAN</Text>
                <View style={styles.menuCard}>
                  <MenuRow
                    icon="view-compact-outline"
                    label="Mode Ringkas Dapur"
                    onPress={() => handleTogglePref('compactMode')}
                    rightElement={
                      <EmeraldToggle
                        value={state.preferences.compactMode}
                        onToggle={() => handleTogglePref('compactMode')}
                      />
                    }
                  />
                  <MenuRow
                    icon="format-size"
                    label="Ukuran Teks"
                    valueText={state.preferences.textSize}
                    onPress={handleCycleTextSize}
                    isLast
                  />
                </View>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>PRIVASI & SERVER AI</Text>
                <View style={styles.menuCard}>
                  <MenuRow
                    icon="lock-outline"
                    label="Kunci Pengaturan (PIN)"
                    onPress={() => handleTogglePref('pinLock')}
                    rightElement={
                      <EmeraldToggle
                        value={state.preferences.pinLock}
                        onToggle={() => handleTogglePref('pinLock')}
                      />
                    }
                  />
                  <MenuRow
                    icon="shield-check-outline"
                    label="Server AI & Kebijakan Data"
                    rightIcon="link-variant"
                    onPress={openServerModal}
                    isLast
                  />
                </View>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>DUKUNGAN</Text>
                <View style={styles.menuCard}>
                  <MenuRow
                    icon="help-circle-outline"
                    label="Pusat Bantuan"
                    onPress={() => setView('help')}
                  />
                  <MenuRow
                    icon="bug-outline"
                    label="Laporkan Kendala"
                    onPress={() => openReportModal('bug')}
                    isLast
                  />
                </View>
              </View>

              <EmeraldActionCard
                icon="logout"
                label="Reset Data Demo"
                onPress={() => setShowResetModal(true)}
              />
            </View>
          ) : null}

          {/* VIEW 3: EDIT PROFILE (Figma Screen 3) */}
          {view === 'edit' ? (
            <View style={styles.sectionStack}>
              <View style={styles.heroCenter}>
                <AvatarHero
                  photoUri={activePhotoUri}
                  onPressCamera={() => handlePickPhoto(false)}
                />
                <Pressable
                  onPress={() => handlePickPhoto(false)}
                  style={({ pressed }) => [styles.softPillBtn, pressed && styles.pressed]}>
                  <Text style={styles.softPillBtnText}>Ganti Foto</Text>
                </Pressable>
              </View>

              <View style={styles.formStack}>
                <LabeledField
                  label="Nama Warung"
                  value={draftName}
                  onChangeText={setDraftName}
                  icon="account"
                  placeholder="Nama depot atau warung"
                />

                <View style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel}>Bio Usaha</Text>
                  <View style={styles.textareaCard}>
                    <TextInput
                      value={draftBio}
                      onChangeText={setDraftBio}
                      style={styles.textareaInput}
                      multiline
                      maxLength={150}
                      placeholder="Ceritakan menu andalan & layanan warung..."
                      placeholderTextColor={Palette.textMuted}
                      textAlignVertical="top"
                    />
                  </View>
                  <Text style={styles.charCounter}>{draftBio.length}/150 karakter</Text>
                </View>

                <LabeledField
                  label="Nomor Telepon / WhatsApp"
                  value={draftPhone}
                  onChangeText={setDraftPhone}
                  icon="phone"
                  placeholder="0812-3456-7890"
                  keyboardType="phone-pad"
                />

                <LabeledField
                  label="Wilayah Surabaya"
                  value={draftArea}
                  onChangeText={setDraftArea}
                  icon="map-marker"
                  placeholder="Gubeng, Surabaya"
                />

                <LabeledField
                  label="Email Usaha"
                  value={draftEmail}
                  onChangeText={setDraftEmail}
                  icon="email"
                  placeholder="nama@warung.id"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <LabeledField
                  label="Server AI Kustom (Opsional)"
                  value={draftApiUrl}
                  onChangeText={setDraftApiUrl}
                  icon="server-network"
                  placeholder="Kosong = pakai server AI bawaan"
                  autoCapitalize="none"
                  mono
                />
              </View>

              <Pressable
                onPress={handleSaveEdit}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                <Text style={styles.primaryBtnText}>Simpan Perubahan</Text>
              </Pressable>
            </View>
          ) : null}

          {/* VIEW 4: HELP & SUPPORT (Figma Screen 6) */}
          {view === 'help' ? (
            <View style={styles.settingsStack}>
              <View style={styles.helpIntro}>
                <Text style={styles.helpHeading}>Ada yang bisa kami bantu?</Text>
                <View style={styles.searchPill}>
                  <MaterialCommunityIcons name="magnify" size={20} color={Palette.textMuted} />
                  <TextInput
                    value={helpQuery}
                    onChangeText={setHelpQuery}
                    style={styles.searchInput}
                    placeholder="Cari panduan HPP, kasir POS, ojol..."
                    placeholderTextColor={Palette.textMuted}
                  />
                  {helpQuery ? (
                    <Pressable onPress={() => setHelpQuery('')} hitSlop={8}>
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={18}
                        color={Palette.textMuted}
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>BANTUAN</Text>
                {filteredSupportTopics.length === 0 ? (
                  <View style={styles.emptySearchCard}>
                    <Text style={styles.emptySearchText}>
                      Tidak ada topik cocok untuk &quot;{helpQuery}&quot;.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.helpGrid}>
                    {filteredSupportTopics.map((topic) => (
                      <Pressable
                        key={topic.id}
                        onPress={() => setSelectedTopic(topic)}
                        style={({ pressed }) => [styles.helpGridCard, pressed && styles.pressed]}>
                        <View style={styles.iconBadge}>
                          <MaterialCommunityIcons
                            name={topic.icon}
                            size={20}
                            color={Palette.textPrimary}
                          />
                        </View>
                        <Text style={styles.helpCardTitle}>{topic.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              {/* Deep Emerald Support CTA Card */}
              <View style={styles.supportCtaCard}>
                <View style={styles.supportCtaTop}>
                  <View style={styles.supportHeadsetCircle}>
                    <MaterialCommunityIcons
                      name="headset"
                      size={22}
                      color={Palette.brandPrimary}
                    />
                  </View>
                  <View style={styles.supportCtaTextWrap}>
                    <Text style={styles.supportCtaTitle}>Masih butuh bantuan?</Text>
                    <Text style={styles.supportCtaSub}>
                      Tim komunitas UMKM Surabaya siap membantu.
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => openReportModal('support')}
                  style={({ pressed }) => [styles.supportWhiteBtn, pressed && styles.pressed]}>
                  <MaterialCommunityIcons
                    name="chat-processing-outline"
                    size={18}
                    color={Palette.textPrimary}
                  />
                  <Text style={styles.supportWhiteBtnText}>Hubungi Dukungan</Text>
                </Pressable>
              </View>

              <View style={styles.groupBlock}>
                <Text style={styles.groupLabel}>LEGAL & KEBIJAKAN</Text>
                <View style={styles.menuCard}>
                  {LEGAL_DOCS.map((doc, idx) => (
                    <MenuRow
                      key={doc.id}
                      icon={doc.icon}
                      label={doc.title}
                      onPress={() => setSelectedLegal(doc)}
                      isLast={idx === LEGAL_DOCS.length - 1}
                    />
                  ))}
                </View>
              </View>

              <EmeraldActionCard
                icon="logout"
                label="Reset Data Demo"
                onPress={() => setShowResetModal(true)}
              />
            </View>
          ) : null}

          <Text style={styles.versionFooter}>LabaJaga Surabaya v1.0.0 (Build 104)</Text>
        </View>
      </ScrollView>

      {/* Modal: Notifikasi Margin */}
      <Modal
        visible={showNotifications}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotifications(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifikasi Margin</Text>
              <Pressable onPress={() => setShowNotifications(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            {alertMenus.length === 0 ? (
              <View style={styles.modalEmptyBox}>
                <MaterialCommunityIcons name="shield-check" size={32} color={Palette.safeText} />
                <Text style={styles.modalEmptyTitle}>Semua menu aman!</Text>
                <Text style={styles.modalEmptySub}>
                  Tidak ada menu yang masuk Zona Boncos atau Waspada saat ini.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalList}>
                {alertMenus.map((report) => (
                  <View key={report.menu.id} style={styles.notifRow}>
                    <View style={styles.notifTextWrap}>
                      <Text style={styles.notifName} numberOfLines={1}>
                        {report.menu.name}
                      </Text>
                      <Text style={styles.notifMeta}>
                        {report.platform.name} • {formatPercent(report.netMarginPct)} • Saran{' '}
                        {formatRupiah(report.recommendedPrice)}
                      </Text>
                    </View>
                    <MarginZonePill zone={report.zone} compact />
                  </View>
                ))}
              </ScrollView>
            )}

            <Pressable
              onPress={() => {
                setShowNotifications(false);
                router.push('/radar');
              }}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <Text style={styles.primaryBtnText}>Buka Radar Margin</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Kanal Pembayaran & Komisi Ojol */}
      <Modal
        visible={showPayments}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPayments(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Kanal Bayar & Komisi Ojol</Text>
              <Pressable onPress={() => setShowPayments(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.modalList}>
              <ChannelRateRow icon="cash" name="Tunai (Warung)" rate="Potongan 0%" />
              <ChannelRateRow icon="qrcode" name="QRIS Warung" rate="Potongan 0,7%" />
              {Object.values(OJOL_PLATFORMS).map((plat) => (
                <ChannelRateRow
                  key={plat.id}
                  icon="moped"
                  name={plat.name}
                  rate={`${plat.commissionPct}% + ${formatRupiah(plat.fixedFee)}`}
                />
              ))}
            </View>

            <Pressable
              onPress={() => {
                setShowPayments(false);
                router.push('/simulator');
              }}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <Text style={styles.primaryBtnText}>Buka Simulator Ojol</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Server AI Kustom & Kebijakan Data */}
      <Modal
        visible={showServerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowServerModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Server AI & Kebijakan Data</Text>
              <Pressable onPress={() => setShowServerModal(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalParagraph}>
              Seluruh resep, harga bahan, dan riwayat kasir tersimpan lokal di perangkat Anda.
              Kosongkan URL di bawah bila ingin tetap memakai server AI bawaan LabaJaga.
            </Text>

            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>URL Server AI Kustom</Text>
              <View style={styles.inputCard}>
                <TextInput
                  value={serverUrlDraft}
                  onChangeText={setServerUrlDraft}
                  style={[styles.inputField, styles.mono]}
                  placeholder="https://server-anda.id"
                  placeholderTextColor={Palette.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <MaterialCommunityIcons
                  name="server-network"
                  size={18}
                  color={Palette.textPrimary}
                />
              </View>
            </View>

            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setShowServerModal(false)}
                style={({ pressed }) => [styles.secondaryModalBtn, pressed && styles.pressed]}>
                <Text style={styles.secondaryModalBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleSaveServerUrl}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  styles.flexOne,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.primaryBtnText}>Simpan</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Reset Data Demo Confirmation */}
      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Data Demo?</Text>
              <Pressable onPress={() => setShowResetModal(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalParagraph}>
              Semua perubahan profil, menu tambahan, catatan belanja, dan riwayat kasir lokal
              akan dikembalikan ke data awal contoh Depot Cak Hendra Surabaya.
            </Text>

            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setShowResetModal(false)}
                style={({ pressed }) => [styles.secondaryModalBtn, pressed && styles.pressed]}>
                <Text style={styles.secondaryModalBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmReset}
                style={({ pressed }) => [styles.dangerModalBtn, pressed && styles.pressed]}>
                <Text style={styles.dangerModalBtnText}>Ya, Reset</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Laporkan Kendala / Hubungi Dukungan */}
      <Modal
        visible={showReportModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowReportModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {reportMode === 'bug' ? 'Laporkan Kendala' : 'Hubungi Dukungan'}
              </Text>
              <Pressable onPress={() => setShowReportModal(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
              </Pressable>
            </View>

            <Text style={styles.modalParagraph}>
              {reportMode === 'bug'
                ? 'Ceritakan kendala yang muncul saat mencatat suara, foto nota, atau memakai kasir POS.'
                : 'Tulis pertanyaan seputar HPP, komisi ojol, atau pengaturan warung Anda.'}
            </Text>

            <View style={styles.textareaCard}>
              <TextInput
                value={reportText}
                onChangeText={setReportText}
                style={styles.textareaInput}
                multiline
                maxLength={240}
                placeholder="Tulis pesan singkat Anda di sini..."
                placeholderTextColor={Palette.textMuted}
                textAlignVertical="top"
              />
            </View>

            <Pressable
              onPress={handleSubmitReport}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <Text style={styles.primaryBtnText}>Kirim Pesan</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal: Detail Topik Bantuan */}
      <Modal
        visible={selectedTopic !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTopic(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedTopic ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleWithIcon}>
                    <View style={styles.iconBadge}>
                      <MaterialCommunityIcons
                        name={selectedTopic.icon}
                        size={20}
                        color={Palette.textPrimary}
                      />
                    </View>
                    <Text style={[styles.modalTitle, styles.flexOne]}>
                      {selectedTopic.title}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedTopic(null)} hitSlop={8}>
                    <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
                  </Pressable>
                </View>

                <View style={styles.modalList}>
                  {selectedTopic.paragraphs.map((p, idx) => (
                    <Text key={idx} style={styles.modalParagraph}>
                      {p}
                    </Text>
                  ))}
                </View>

                <Pressable
                  onPress={() => setSelectedTopic(null)}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                  <Text style={styles.primaryBtnText}>Mengerti</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Modal: Database Cloud Firebase & Akun */}
      <Modal
        visible={showCloudModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCloudModal(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView
            style={styles.modalScrollOuter}
            contentContainerStyle={styles.modalScrollOuterContent}
            keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Database Cloud & Akun</Text>
                <Pressable onPress={() => setShowCloudModal(false)} hitSlop={8}>
                  <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
                </Pressable>
              </View>

              <View style={styles.cloudInfoCard}>
                <View style={styles.cloudInfoTop}>
                  <View style={styles.cloudInfoTitleWrap}>
                    <MaterialCommunityIcons
                      name={
                        cloudSync.status === 'synced'
                          ? 'cloud-check'
                          : cloudSync.status === 'error'
                            ? 'cloud-alert'
                            : 'cloud-outline'
                      }
                      size={20}
                      color={
                        cloudSync.status === 'error'
                          ? Palette.dangerText
                          : Palette.brandPrimary
                      }
                    />
                    <Text style={styles.cloudInfoTitle}>
                      {CLOUD_STATUS_LABELS[cloudSync.status]}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.cloudPill,
                      cloudSync.status === 'synced' && styles.cloudPillSafe,
                      cloudSync.status === 'error' && styles.cloudPillDanger,
                    ]}>
                    <Text
                      style={[
                        styles.cloudPillText,
                        cloudSync.status === 'synced' && styles.cloudPillTextSafe,
                        cloudSync.status === 'error' && styles.cloudPillTextDanger,
                      ]}>
                      {cloudSync.isAnonymous ? 'Mode Tamu' : 'Akun Email'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.cloudMetaLine}>
                  Project Firebase:{' '}
                  <Text style={styles.cloudMetaStrong}>
                    {firebaseProjectId ?? 'Belum diatur'}
                  </Text>
                </Text>
                <Text style={styles.cloudMetaLine}>
                  Akun Aktif:{' '}
                  <Text style={styles.cloudMetaStrong}>
                    {cloudSync.email ?? (cloudSync.uid ? 'Tamu (Anonim)' : 'Belum terhubung')}
                  </Text>
                </Text>
                <Text style={styles.cloudMetaLine}>
                  Sinkron Terakhir:{' '}
                  <Text style={styles.cloudMetaStrong}>
                    {formatSyncTime(cloudSync.lastSyncedAt)}
                  </Text>
                </Text>

                {cloudSync.errorMessage ? (
                  <View style={styles.cloudErrorBox}>
                    <Text style={styles.cloudErrorText}>{cloudSync.errorMessage}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleCloudForceSync}
                  disabled={syncBusy || cloudSync.status === 'syncing' || !cloudSync.configured}
                  style={({ pressed }) => [styles.syncNowBtn, pressed && styles.pressed]}>
                  <MaterialCommunityIcons name="sync" size={18} color={Palette.brandPrimary} />
                  <Text style={styles.syncNowBtnText}>
                    {syncBusy || cloudSync.status === 'syncing'
                      ? 'Menyinkronkan...'
                      : 'Sinkronkan Sekarang'}
                  </Text>
                </Pressable>
              </View>

              {cloudSync.isAnonymous ? (
                <View style={styles.authBlock}>
                  <Text style={styles.modalParagraph}>
                    Hubungkan email & kata sandi untuk mengamankan data warung dan sinkronisasi
                    antar perangkat HP.
                  </Text>

                  <View style={styles.segmentedRow}>
                    <Pressable
                      onPress={() => {
                        setAuthMode('register');
                        setAuthError(null);
                      }}
                      style={[
                        styles.segmentedBtn,
                        authMode === 'register' && styles.segmentedBtnActive,
                      ]}>
                      <Text
                        style={[
                          styles.segmentedBtnText,
                          authMode === 'register' && styles.segmentedBtnTextActive,
                        ]}>
                        Daftar & Hubungkan
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setAuthMode('login');
                        setAuthError(null);
                      }}
                      style={[
                        styles.segmentedBtn,
                        authMode === 'login' && styles.segmentedBtnActive,
                      ]}>
                      <Text
                        style={[
                          styles.segmentedBtnText,
                          authMode === 'login' && styles.segmentedBtnTextActive,
                        ]}>
                        Masuk Akun
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.fieldWrap}>
                    <Text style={styles.fieldLabel}>Email</Text>
                    <View style={styles.inputCard}>
                      <TextInput
                        value={authEmail}
                        onChangeText={setAuthEmail}
                        style={styles.inputField}
                        placeholder="nama@warung.id"
                        placeholderTextColor={Palette.textMuted}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <MaterialCommunityIcons name="email-outline" size={18} color={Palette.textPrimary} />
                    </View>
                  </View>

                  <View style={styles.fieldWrap}>
                    <Text style={styles.fieldLabel}>Kata Sandi</Text>
                    <View style={styles.inputCard}>
                      <TextInput
                        value={authPassword}
                        onChangeText={setAuthPassword}
                        style={styles.inputField}
                        placeholder="Minimal 6 karakter"
                        placeholderTextColor={Palette.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <MaterialCommunityIcons name="lock-outline" size={18} color={Palette.textPrimary} />
                    </View>
                  </View>

                  {authError ? (
                    <View style={styles.cloudErrorBox}>
                      <Text style={styles.cloudErrorText}>{authError}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    onPress={handleCloudAuthSubmit}
                    disabled={authBusy}
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                    <Text style={styles.primaryBtnText}>
                      {authBusy
                        ? 'Memproses...'
                        : authMode === 'register'
                          ? 'Daftar & Hubungkan Akun'
                          : 'Masuk Akun Cloud'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.authBlock}>
                  <Text style={styles.modalParagraph}>
                    Data warung Anda sudah terhubung ke akun{' '}
                    <Text style={styles.cloudMetaStrong}>{cloudSync.email}</Text>. Masuk dengan
                    email yang sama di HP lain untuk langsung menyinkronkan menu, resep, & kasir.
                  </Text>
                  <Pressable
                    onPress={handleCloudSignOut}
                    disabled={authBusy}
                    style={({ pressed }) => [styles.dangerModalBtn, pressed && styles.pressed]}>
                    <Text style={styles.dangerModalBtnText}>
                      {authBusy ? 'Memproses...' : 'Keluar Akun Email'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal: Legal Reader */}
      <Modal
        visible={selectedLegal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedLegal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedLegal ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.flexOne}>
                    <Text style={styles.modalTitle}>{selectedLegal.title}</Text>
                    <Text style={styles.legalUpdated}>{selectedLegal.updatedLabel}</Text>
                  </View>
                  <Pressable onPress={() => setSelectedLegal(null)} hitSlop={8}>
                    <MaterialCommunityIcons name="close" size={22} color={Palette.textPrimary} />
                  </Pressable>
                </View>

                <View style={styles.modalList}>
                  {selectedLegal.paragraphs.map((p, idx) => (
                    <Text key={idx} style={styles.modalParagraph}>
                      {p}
                    </Text>
                  ))}
                </View>

                <Pressable
                  onPress={() => setSelectedLegal(null)}
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
                  <Text style={styles.primaryBtnText}>Tutup</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function AvatarHero({
  photoUri,
  onPressCamera,
}: {
  photoUri: string;
  onPressCamera: () => void;
}) {
  return (
    <Pressable
      onPress={onPressCamera}
      style={({ pressed }) => [styles.avatarWrap, pressed && styles.pressed]}>
      <View style={styles.avatarRing}>
        <Image
          source={
            photoUri
              ? { uri: photoUri }
              : require('@/assets/images/labajaga-logo.png')
          }
          style={styles.avatarImage}
          contentFit="cover"
        />
      </View>
      <View style={styles.cameraBadge}>
        <MaterialCommunityIcons name="camera" size={16} color={Palette.white} />
      </View>
    </Pressable>
  );
}

function EmeraldToggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[
        styles.toggleTrack,
        value ? styles.toggleTrackOn : styles.toggleTrackOff,
      ]}>
      <View style={styles.toggleThumb} />
    </Pressable>
  );
}

function MenuRow({
  icon,
  label,
  valueText,
  rightIcon = 'chevron-right',
  rightElement,
  onPress,
  isLast = false,
}: {
  icon: IconName;
  label: string;
  valueText?: string;
  rightIcon?: IconName;
  rightElement?: ReactNode;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuRow,
        !isLast && styles.menuRowBorder,
        pressed && styles.rowPressed,
      ]}>
      <View style={styles.iconBadge}>
        <MaterialCommunityIcons name={icon} size={20} color={Palette.textPrimary} />
      </View>

      <Text style={styles.menuRowLabel} numberOfLines={1}>
        {label}
      </Text>

      {rightElement ? (
        rightElement
      ) : (
        <View style={styles.menuRowRight}>
          {valueText ? <Text style={styles.menuRowValue}>{valueText}</Text> : null}
          <MaterialCommunityIcons name={rightIcon} size={20} color={Palette.textSecondary} />
        </View>
      )}
    </Pressable>
  );
}

function EmeraldActionCard({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.emeraldActionCard, pressed && styles.pressed]}>
      <View style={styles.emeraldActionIconBadge}>
        <MaterialCommunityIcons name={icon} size={20} color={Palette.brandPrimary} />
      </View>
      <Text style={styles.emeraldActionLabel}>{label}</Text>
      <MaterialCommunityIcons name="chevron-right" size={22} color={Palette.white} />
    </Pressable>
  );
}

function LabeledField({
  label,
  value,
  onChangeText,
  icon,
  placeholder,
  keyboardType,
  autoCapitalize,
  mono = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  icon: IconName;
  placeholder: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences';
  mono?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputCard}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          style={[styles.inputField, mono && styles.mono]}
          placeholder={placeholder}
          placeholderTextColor={Palette.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCapitalize !== 'none'}
        />
        <MaterialCommunityIcons name={icon} size={18} color={Palette.textPrimary} />
      </View>
    </View>
  );
}

function ChannelRateRow({
  icon,
  name,
  rate,
}: {
  icon: IconName;
  name: string;
  rate: string;
}) {
  return (
    <View style={styles.channelRow}>
      <View style={styles.iconBadge}>
        <MaterialCommunityIcons name={icon} size={18} color={Palette.brandPrimary} />
      </View>
      <Text style={styles.channelName}>{name}</Text>
      <Text style={styles.channelRate}>{rate}</Text>
    </View>
  );
}

const cardShadow = {
  shadowColor: '#18181B',
  shadowOpacity: 0.05,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  topBar: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: Palette.bgCanvas,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: Palette.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 34,
  },
  container: {
    width: '100%',
    maxWidth: 580,
    gap: 20,
  },
  sectionStack: { gap: 18 },
  settingsStack: { gap: 18 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  toastText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  heroCenter: {
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 6,
  },
  avatarWrap: {
    width: 118,
    height: 118,
    position: 'relative',
    marginBottom: 4,
  },
  avatarRing: {
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 4,
    borderColor: Palette.brandPrimary,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.brandPrimary,
    borderWidth: 2.5,
    borderColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    color: Palette.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
    paddingHorizontal: 12,
  },
  heroSub: {
    fontSize: 13,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  summaryPill: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    maxWidth: '100%',
    marginTop: 2,
  },
  summaryPillText: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  softPillBtn: {
    marginTop: 6,
    backgroundColor: '#E7E5E4',
    borderRadius: Radii.pill,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  softPillBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  groupBlock: { gap: 8 },
  groupLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textSecondary,
    letterSpacing: 0.7,
    paddingLeft: 4,
  },
  menuCard: {
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    overflow: 'hidden',
    ...cardShadow,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
    backgroundColor: Palette.bgSurface,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0EFEA',
  },
  rowPressed: { backgroundColor: '#FAF9F6' },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFEFED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: Palette.textPrimary,
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuRowValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  toggleTrack: {
    width: 50,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center',
  },
  toggleTrackOn: {
    backgroundColor: Palette.brandPrimary,
    alignItems: 'flex-end',
  },
  toggleTrackOff: {
    backgroundColor: '#D4D4D8',
    alignItems: 'flex-start',
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Palette.white,
  },
  emeraldActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Palette.brandPrimary,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...cardShadow,
  },
  emeraldActionIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emeraldActionLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Palette.white,
  },
  formStack: { gap: 14 },
  fieldWrap: { gap: 6 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
    paddingLeft: 4,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: '#E4E4E7',
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 52,
    ...cardShadow,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    color: Palette.textPrimary,
    paddingVertical: 12,
  },
  textareaCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: '#E4E4E7',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 112,
    ...cardShadow,
  },
  textareaInput: {
    fontSize: 14,
    lineHeight: 21,
    color: Palette.textPrimary,
    minHeight: 88,
  },
  charCounter: {
    fontSize: 11,
    color: Palette.textMuted,
    textAlign: 'right',
    paddingRight: 4,
  },
  mono: { fontFamily: Fonts.mono, fontSize: 13 },
  primaryBtn: {
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '700',
  },
  helpIntro: { gap: 12 },
  helpHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.3,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.bgSurface,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
    ...cardShadow,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Palette.textPrimary,
    paddingVertical: 10,
  },
  helpGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  helpGridCard: {
    width: '48.2%',
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    minHeight: 124,
    justifyContent: 'space-between',
    ...cardShadow,
  },
  helpCardTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  emptySearchCard: {
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    ...cardShadow,
  },
  emptySearchText: { fontSize: 13, color: Palette.textSecondary },
  supportCtaCard: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: 20,
    padding: 18,
    gap: 14,
    ...cardShadow,
  },
  supportCtaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  supportHeadsetCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportCtaTextWrap: { flex: 1, gap: 2 },
  supportCtaTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.white,
  },
  supportCtaSub: {
    fontSize: 12,
    lineHeight: 17,
    color: '#D1FAE5',
  },
  supportWhiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Palette.white,
    borderRadius: 14,
    minHeight: 46,
  },
  supportWhiteBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  versionFooter: {
    fontSize: 12,
    color: Palette.textSecondary,
    textAlign: 'center',
    marginTop: 6,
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
    maxWidth: 460,
    maxHeight: '82%',
    backgroundColor: Palette.bgSurface,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitleWithIcon: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.textPrimary,
  },
  legalUpdated: {
    fontSize: 11,
    color: Palette.textMuted,
    marginTop: 2,
  },
  modalParagraph: {
    fontSize: 14,
    lineHeight: 21,
    color: Palette.textSecondary,
  },
  modalScroll: { maxHeight: 280 },
  modalList: { gap: 10 },
  modalEmptyBox: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 16,
  },
  modalEmptyTitle: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  modalEmptySub: { fontSize: 13, color: Palette.textSecondary, textAlign: 'center' },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Palette.bgSubtle,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EFEFED',
  },
  notifTextWrap: { flex: 1, gap: 2 },
  notifName: { fontSize: 14, fontWeight: '700', color: Palette.textPrimary },
  notifMeta: { fontSize: 12, color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F0EFEA',
  },
  channelName: { flex: 1, fontSize: 14, fontWeight: '600', color: Palette.textPrimary },
  channelRate: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  secondaryModalBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#EFEFED',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryModalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  dangerModalBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#991B1B',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerModalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.white,
  },
  flexOne: { flex: 1 },
  modalScrollOuter: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
  },
  modalScrollOuterContent: {
    justifyContent: 'center',
    flexGrow: 1,
  },
  cloudInfoCard: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  cloudInfoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  cloudInfoTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cloudInfoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.textPrimary,
  },
  cloudPill: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  cloudPillSafe: {
    backgroundColor: Palette.safeBg,
    borderColor: Palette.safeBorder,
  },
  cloudPillDanger: {
    backgroundColor: Palette.dangerCard,
    borderColor: Palette.dangerBorder,
  },
  cloudPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  cloudPillTextSafe: {
    color: Palette.safeText,
  },
  cloudPillTextDanger: {
    color: Palette.dangerText,
  },
  cloudMetaLine: {
    fontSize: 12,
    color: Palette.textSecondary,
    lineHeight: 18,
  },
  cloudMetaStrong: {
    color: Palette.textPrimary,
    fontWeight: '700',
  },
  cloudErrorBox: {
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  cloudErrorText: {
    fontSize: 12,
    color: Palette.dangerText,
    lineHeight: 17,
  },
  syncNowBtn: {
    marginTop: 6,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: 12,
  },
  syncNowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  authBlock: {
    gap: 12,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: '#EFEFED',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentedBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentedBtnActive: {
    backgroundColor: Palette.bgSurface,
  },
  segmentedBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textSecondary,
  },
  segmentedBtnTextActive: {
    color: Palette.brandPrimary,
  },
  pressed: { opacity: 0.84 },
});
