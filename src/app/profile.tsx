import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { formatRupiah } from '@/utils/format';

export default function ProfileScreen() {
  const { state, updateMerchantSettings, resetDemoData } = useLabaJaga();

  const [name, setName] = useState(state.merchantName);
  const [area, setArea] = useState(state.merchantArea);
  const [apiUrl, setApiUrl] = useState(state.optionalApiUrl);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = () => {
    updateMerchantSettings({
      merchantName: name.trim() || state.merchantName,
      merchantArea: area.trim() || state.merchantArea,
      optionalApiUrl: apiUrl.trim(),
    });
    setSavedMsg('Profil tersimpan');
    setTimeout(() => setSavedMsg(null), 2500);
  };

  const handleReset = async () => {
    await resetDemoData();
    setSavedMsg('Data demo direset');
    setTimeout(() => setSavedMsg(null), 2500);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <Text style={styles.pageTitle}>Profile</Text>

          {/* Identity Card */}
          <View style={styles.heroCard}>
            <View style={styles.logoFrame}>
              <Image
                source={require('@/assets/images/labajaga-logo.png')}
                style={styles.logo}
                contentFit="cover"
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.merchantName}>{state.merchantName}</Text>
              <Text style={styles.merchantArea}>{state.merchantArea}</Text>
            </View>
            <View style={styles.mascotBadge}>
              <Image
                source={require('@/assets/images/suro-boyo-mascot.png')}
                style={styles.mascotImg}
                contentFit="contain"
              />
            </View>
          </View>

          {/* Mini Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue} numberOfLines={1}>
                {state.menus.length}
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Menu
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue} numberOfLines={1}>
                {state.ingredients.length}
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Bahan
              </Text>
            </View>
            <View style={[styles.statCard, styles.statCardWide]}>
              <Text
                style={[styles.statValue, styles.statValueMoney]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {formatRupiah(state.savedMonthlyMarginRp)}
              </Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                Diselamatkan
              </Text>
            </View>
          </View>

          {/* Settings Form */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pengaturan Usaha</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Nama Warung</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholder="Nama warung"
                placeholderTextColor={Palette.textMuted}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Wilayah</Text>
              <TextInput
                value={area}
                onChangeText={setArea}
                style={styles.input}
                placeholder="Gubeng, Surabaya"
                placeholderTextColor={Palette.textMuted}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Server AI Kustom (Opsional)</Text>
              <TextInput
                value={apiUrl}
                onChangeText={setApiUrl}
                style={[styles.input, styles.mono]}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Kosong = pakai server suara lokal"
                placeholderTextColor={Palette.textMuted}
              />
            </View>

            {savedMsg ? (
              <View style={styles.okBar}>
                <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
                <Text style={styles.okText}>{savedMsg}</Text>
              </View>
            ) : null}

            <Pressable onPress={handleSave} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}>
              <Text style={styles.saveBtnText}>Simpan</Text>
            </Pressable>

            <Pressable onPress={handleReset} style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}>
              <Text style={styles.resetBtnText}>Reset Data Demo</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  container: { width: '100%', maxWidth: 640, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.3 },
  heroCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoFrame: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Palette.brandPrimary,
  },
  logo: { width: '100%', height: '100%' },
  merchantName: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  merchantArea: { fontSize: 12, color: Palette.textSecondary },
  mascotBadge: {
    width: 58,
    height: 40,
    borderRadius: 10,
    backgroundColor: Palette.bgCanvas,
    overflow: 'hidden',
  },
  mascotImg: { width: '100%', height: '100%' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  statCardWide: {
    flex: 2.1,
  },
  statValue: {
    fontSize: 18,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statValueMoney: {
    fontSize: 16,
    letterSpacing: -0.4,
    color: Palette.brandPrimary,
    textAlign: 'center',
  },
  statLabel: { fontSize: 11, fontWeight: '600', color: Palette.textSecondary },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  field: { gap: 5 },
  label: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  input: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  mono: { fontFamily: Fonts.mono, fontSize: 12 },
  okBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 10,
  },
  okText: { fontSize: 12, fontWeight: '700', color: Palette.safeText },
  saveBtn: {
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  resetBtn: {
    minHeight: 46,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: { color: Palette.dangerText, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.84 },
});
