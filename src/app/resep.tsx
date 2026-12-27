import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import {
  estimateMenusFromText,
  ONBOARDING_TEMPLATES,
  recalcDraftHpp,
} from '@/engine/recipeEstimator';
import { extractImageOcrAuto } from '@/services/localApiBridge';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type EstimatedMenuDraft } from '@/types/domain';
import { formatBaseQuantity, formatRupiah } from '@/utils/format';

export default function ResepScreen() {
  const { state, addEstimatedMenus } = useLabaJaga();
  const [menuText, setMenuText] = useState<string>(ONBOARDING_TEMPLATES[0].text);
  const [drafts, setDrafts] = useState<EstimatedMenuDraft[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const handleEstimate = () => {
    setDrafts(estimateMenusFromText(menuText, state.ingredients));
    setNotice(null);
  };

  const handleTweak = (draftId: string, key: string, delta: number) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== draftId) return d;
        const lines = d.recipeLines.map((l) =>
          l.canonicalKey === key ? { ...l, quantityBaseUnit: Math.max(1, l.quantityBaseUnit + delta) } : l
        );
        return recalcDraftHpp({ ...d, recipeLines: lines });
      })
    );
  };

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Galeri', 'Izinkan galeri untuk memilih foto daftar menu.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    setNotice('Membaca foto menu...');
    const ocr = await extractImageOcrAuto(res.assets[0].uri, 'menu', state.optionalApiUrl);
    if (ocr.text) {
      setMenuText(ocr.text);
      setDrafts(estimateMenusFromText(ocr.text, state.ingredients));
      setNotice('Menu berhasil dibaca dari foto!');
      return;
    }
    setMenuText(ONBOARDING_TEMPLATES[1].text);
    setDrafts(estimateMenusFromText(ONBOARDING_TEMPLATES[1].text, state.ingredients));
    setNotice('Draf resep dari foto dimuat.');
  };

  const handleSaveAll = () => {
    const count = addEstimatedMenus(drafts);
    if (count > 0) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setDrafts([]);
      setNotice(`${count} menu ditambahkan`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable onPress={() => router.push('/')} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
            </Pressable>
            <Text style={styles.pageTitle}>Auto-Resep AI</Text>
          </View>

          {notice ? (
            <Pressable onPress={() => router.push('/radar')} style={styles.okBar}>
              <Text style={styles.okText}>{notice} • Lihat Radar →</Text>
            </Pressable>
          ) : null}

          <View style={styles.card}>
            <View style={styles.chipRow}>
              {ONBOARDING_TEMPLATES.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    setMenuText(t.text);
                    setDrafts([]);
                  }}
                  style={styles.chip}>
                  <Text style={styles.chipText}>{t.label}</Text>
                </Pressable>
              ))}
              <Pressable onPress={handlePickPhoto} style={styles.photoChip}>
                <MaterialCommunityIcons name="image-plus" size={14} color={Palette.brandPrimary} />
                <Text style={styles.photoChipText}>Foto Menu</Text>
              </Pressable>
            </View>

            <TextInput
              value={menuText}
              onChangeText={setMenuText}
              multiline
              numberOfLines={4}
              style={styles.textarea}
              placeholder="Contoh: Nasi Bebek Madura 25000"
              placeholderTextColor={Palette.textMuted}
            />

            <Pressable onPress={handleEstimate} style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="auto-fix" size={18} color={Palette.white} />
              <Text style={styles.primaryBtnText}>Buat Resep</Text>
            </Pressable>
          </View>

          {drafts.map((draft) => (
            <View key={draft.id} style={styles.card}>
              <View style={styles.draftTop}>
                <Text style={styles.draftName}>{draft.name}</Text>
                <Text style={styles.draftHpp}>HPP {formatRupiah(draft.estimatedHpp)}</Text>
              </View>

              {draft.recipeLines.map((line) => {
                const step = line.baseUnit === 'pcs' ? 0.5 : 10;
                return (
                  <View key={line.canonicalKey} style={styles.lineRow}>
                    <Text style={styles.lineName}>{line.name}</Text>
                    <View style={styles.stepper}>
                      <Pressable onPress={() => handleTweak(draft.id, line.canonicalKey, -step)} style={styles.stepBtn}>
                        <MaterialCommunityIcons name="minus" size={13} color={Palette.textPrimary} />
                      </Pressable>
                      <Text style={styles.stepVal}>{formatBaseQuantity(line.quantityBaseUnit, line.baseUnit)}</Text>
                      <Pressable onPress={() => handleTweak(draft.id, line.canonicalKey, step)} style={styles.stepBtn}>
                        <MaterialCommunityIcons name="plus" size={13} color={Palette.textPrimary} />
                      </Pressable>
                    </View>
                    <Text style={styles.lineCost}>{formatRupiah(line.estimatedCost)}</Text>
                  </View>
                );
              })}

              <Text style={styles.recText}>
                Saran Ojol: <Text style={styles.recVal}>{formatRupiah(draft.recommendedOjolPrice)}</Text>
              </Text>
            </View>
          ))}

          {drafts.length > 0 ? (
            <Pressable onPress={handleSaveAll} style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <Text style={styles.primaryBtnText}>Simpan {drafts.length} Menu</Text>
            </Pressable>
          ) : null}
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
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontSize: 20, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.3 },
  okBar: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 11,
    alignItems: 'center',
  },
  okText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 15,
    gap: 11,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  photoChipText: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  textarea: {
    minHeight: 92,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 11,
    fontSize: 14,
    color: Palette.textPrimary,
    textAlignVertical: 'top',
  },
  primaryBtn: {
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  draftTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  draftName: { flex: 1, fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  draftHpp: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  lineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineName: { flex: 1, fontSize: 13, color: Palette.textPrimary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    padding: 2,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Palette.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    minWidth: 44,
    textAlign: 'center',
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  lineCost: {
    minWidth: 62,
    textAlign: 'right',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  recText: { fontSize: 12, color: Palette.textSecondary },
  recVal: { fontFamily: Fonts.mono, fontWeight: '700', color: Palette.brandPrimary },
  pressed: { opacity: 0.84 },
});
