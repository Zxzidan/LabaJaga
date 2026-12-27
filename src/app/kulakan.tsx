import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SuroBoyoBanner } from '@/components/labajaga/SuroBoyoBanner';
import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { evaluateMenuForPlatform } from '@/engine/marginEngine';
import { parseSuroboyoanPasarInput } from '@/engine/suroboyoanNlp';
import { tryRemoteReceiptOcr, tryRemoteTranscribeAudio } from '@/services/localApiBridge';
import { useLabaJaga } from '@/store/LabaJagaContext';
import {
  type IngestSummary,
  type Ingredient,
  OJOL_PLATFORMS,
} from '@/types/domain';
import { formatPercent, formatRelativeTime, formatRupiah } from '@/utils/format';

type InputMode = 'voice' | 'receipt';

const VOICE_PRESETS = [
  {
    label: 'Lombok & Brambang Wonokromo',
    text: 'Tuku lombok rong kilo 180 ewu, brambang sekilo selawe ewu nang Pasar Wonokromo',
  },
  {
    label: 'Pitik & Lengo Keputran',
    text: 'Pitik limang kilo 185 ewu, lengo telung liter 49500 nang Pasar Keputran',
  },
  {
    label: 'Bebek & Kluwek Pabean',
    text: 'Bebek patang ekor 220 ewu, kluwek seprapat 16 ewu nang Pasar Pabean',
  },
];

const RECEIPT_PRESETS = [
  {
    label: 'Nota Pasar Wonokromo Subuh',
    text: 'PASAR WONOKROMO\nLombok rawit 2 kg 172.000\nAyam potong 4 kg @39000\nMinyak goreng 3 liter 54.000',
  },
  {
    label: 'Nota Grosir Pasar Keputran',
    text: 'PASAR KEPUTRAN\nCabe rawit 2 kg 142.000\nBawang merah 2 kg 58.000\nTelur ayam 3 kg 84.000',
  },
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function KulakanScreen() {
  const { state, ingestParsedItems } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [mode, setMode] = useState<InputMode>('voice');
  const [rawText, setRawText] = useState(VOICE_PRESETS[0].text);
  const [marketOverride, setMarketOverride] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [isListeningWeb, setIsListeningWeb] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<IngestSummary | null>(null);

  const webRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);

  const parseResult = useMemo(
    () => parseSuroboyoanPasarInput(rawText, state.ingredients),
    [rawText, state.ingredients]
  );

  const effectiveMarket = marketOverride.trim() || parseResult.detectedMarket || 'Pasar Wonokromo';

  // Preview whether saving this parse will push any menu into ZONA BONCOS
  const previewNewlyBoncos = useMemo(() => {
    if (parseResult.items.length === 0) return [];
    const platform = OJOL_PLATFORMS[state.selectedPlatform];
    const beforeMap: Record<number, Ingredient> = {};
    const afterMap: Record<number, Ingredient> = {};
    for (const ing of state.ingredients) {
      beforeMap[ing.id] = ing;
      afterMap[ing.id] = ing;
    }
    for (const parsed of parseResult.items) {
      if (parsed.ingredientId && afterMap[parsed.ingredientId]) {
        afterMap[parsed.ingredientId] = {
          ...afterMap[parsed.ingredientId],
          currentPriceDisplay: parsed.pricePerDisplayUnit,
        };
      }
    }
    const alerts: string[] = [];
    for (const menu of state.menus) {
      const before = evaluateMenuForPlatform(menu, state.recipeItems, beforeMap, platform);
      const after = evaluateMenuForPlatform(menu, state.recipeItems, afterMap, platform);
      if (after.zone === 'BONCOS' && before.zone !== 'BONCOS') {
        alerts.push(menu.name);
      }
    }
    return alerts;
  }, [parseResult.items, state.ingredients, state.menus, state.recipeItems, state.selectedPlatform]);

  const handleToggleVoiceRecord = async () => {
    setLastSummary(null);
    if (Platform.OS === 'web') {
      if (isListeningWeb && webRecRef.current) {
        webRecRef.current.stop();
        setIsListeningWeb(false);
        return;
      }
      const w = globalThis as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const SpeechCtor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (!SpeechCtor) {
        setStatusMessage(
          'Browser ini belum mendukung Web Speech API. Ketik langsung atau pilih contoh suara Suroboyoan di bawah.'
        );
        return;
      }
      try {
        const rec = new SpeechCtor();
        rec.lang = 'id-ID';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript ?? '';
          if (transcript) {
            setRawText(transcript);
            setStatusMessage(`Suara tertangkap: "${transcript}"`);
          }
        };
        rec.onerror = () => {
          setIsListeningWeb(false);
          setStatusMessage('Gagal menangkap suara. Pastikan izin mikrofon browser aktif.');
        };
        rec.onend = () => setIsListeningWeb(false);
        webRecRef.current = rec;
        rec.start();
        setIsListeningWeb(true);
        setStatusMessage('Mendengarkan Bahasa Indonesia / Suroboyoan... silakan bicara.');
      } catch {
        setIsListeningWeb(false);
        setStatusMessage('Tidak dapat memulai mikrofon browser.');
      }
      return;
    }

    // Native iOS / Android recording using expo-audio SDK 58
    if (recorderState.isRecording) {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      setStatusMessage('Audio tersimpan. Memproses transkripsi lokal...');
      if (uri && state.optionalApiUrl) {
        const transcript = await tryRemoteTranscribeAudio(state.optionalApiUrl, uri);
        if (transcript) {
          setRawText(transcript);
          setStatusMessage('Transkripsi Faster-Whisper lokal berhasil!');
          return;
        }
      }
      setStatusMessage(
        'Rekaman suara tersimpan! Untuk mode offline tanpa server FastAPI, konfirmasi atau pilih cepat contoh Suroboyoan di bawah.'
      );
      return;
    }

    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Izin Mikrofon Diperlukan',
        'Aktifkan izin mikrofon agar Anda bisa mencatat kulakan dengan suara Suroboyoan.'
      );
      return;
    }
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: true,
    });
    await audioRecorder.prepareToRecordAsync();
    audioRecorder.record();
    setStatusMessage('Merekam suara Suroboyoan... tekan lagi untuk berhenti.');
  };

  const handlePickReceipt = async (source: 'camera' | 'library') => {
    setLastSummary(null);
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      Alert.alert(
        'Izin Kamera/Galeri Diperlukan',
        'Izinkan akses untuk mengambil foto nota kertas belanja pasar.'
      );
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

    if (result.canceled || !result.assets?.[0]?.uri) return;
    const uri = result.assets[0].uri;
    setReceiptUri(uri);

    if (state.optionalApiUrl) {
      setStatusMessage('Mengirim foto nota ke EasyOCR lokal...');
      const ocrText = await tryRemoteReceiptOcr(state.optionalApiUrl, uri);
      if (ocrText) {
        setRawText(ocrText);
        setStatusMessage('EasyOCR berhasil membaca nota pasar!');
        return;
      }
    }

    setRawText(RECEIPT_PRESETS[0].text);
    setStatusMessage(
      'Foto nota siap! Mode offline memuat draf OCR yang bisa langsung Anda koreksi sebelum disimpan.'
    );
  };

  const handleCommitIngest = () => {
    if (parseResult.items.length === 0) return;
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    const summary = ingestParsedItems(
      parseResult.items,
      effectiveMarket,
      mode === 'voice' ? 'voice_suroboyoan' : 'receipt_ocr',
      rawText
    );
    setLastSummary(summary);
    setStatusMessage(null);
  };

  const isRecordingActive = Platform.OS === 'web' ? isListeningWeb : recorderState.isRecording;

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <View style={styles.headingBlock}>
            <Text style={styles.pageTitle}>Catat Kulakan AI (10 Detik)</Text>
            <Text style={styles.pageSub}>
              SuroboyoanPasarNLP lokal mengubah suara & foto nota menjadi HPP real-time (Rp0 biaya API).
            </Text>
          </View>

          <SuroBoyoBanner
            compact
            tone="emerald"
            badgeText="SUROBOYOAN PARSER"
            title="Cukup bilang atau foto nota subuhmu!"
            message='Contoh: "Lombok rong kilo 180 ewu, brambang sekilo selawe ewu nang Pasar Wonokromo"'
          />

          {/* Mode Switcher */}
          <View style={styles.modeSwitch}>
            <Pressable
              onPress={() => {
                setMode('voice');
                setStatusMessage(null);
              }}
              style={[styles.modeBtn, mode === 'voice' && styles.modeBtnActive]}>
              <MaterialCommunityIcons
                name="microphone"
                size={18}
                color={mode === 'voice' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.modeText, mode === 'voice' && styles.modeTextActive]}>
                Suara Suroboyoan
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('receipt');
                setStatusMessage(null);
              }}
              style={[styles.modeBtn, mode === 'receipt' && styles.modeBtnActive]}>
              <MaterialCommunityIcons
                name="camera"
                size={18}
                color={mode === 'receipt' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.modeText, mode === 'receipt' && styles.modeTextActive]}>
                Foto Nota Kertas
              </Text>
            </Pressable>
          </View>

          <View style={isDesktop ? styles.splitDesktop : styles.stackMobile}>
            {/* Left / Top: Input Studio */}
            <View style={[styles.card, isDesktop && styles.col7]}>
              {mode === 'voice' ? (
                <>
                  <Pressable
                    onPress={handleToggleVoiceRecord}
                    style={({ pressed }) => [
                      styles.recordCta,
                      isRecordingActive && styles.recordCtaActive,
                      pressed && styles.pressed,
                    ]}>
                    <MaterialCommunityIcons
                      name={isRecordingActive ? 'stop-circle' : 'microphone'}
                      size={26}
                      color={Palette.white}
                    />
                    <Text style={styles.recordCtaText}>
                      {isRecordingActive ? 'Berhenti Rekam' : 'Bicara Suroboyoan Sekarang'}
                    </Text>
                  </Pressable>

                  <Text style={styles.subLabel}>Atau coba cepat contoh suara pasar:</Text>
                  <View style={styles.chipWrap}>
                    {VOICE_PRESETS.map((preset) => (
                      <Pressable
                        key={preset.label}
                        onPress={() => {
                          setRawText(preset.text);
                          setLastSummary(null);
                          setMarketOverride('');
                        }}
                        style={({ pressed }) => [styles.presetChip, pressed && styles.pressed]}>
                        <MaterialCommunityIcons name="waveform" size={14} color={Palette.brandPrimary} />
                        <Text style={styles.presetChipText}>{preset.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.cameraRow}>
                    <Pressable
                      onPress={() => handlePickReceipt('camera')}
                      style={({ pressed }) => [styles.cameraBtn, pressed && styles.pressed]}>
                      <MaterialCommunityIcons name="camera" size={20} color={Palette.white} />
                      <Text style={styles.cameraBtnText}>Foto Nota (Kamera)</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handlePickReceipt('library')}
                      style={({ pressed }) => [styles.galleryBtn, pressed && styles.pressed]}>
                      <MaterialCommunityIcons
                        name="image-outline"
                        size={20}
                        color={Palette.brandPrimary}
                      />
                      <Text style={styles.galleryBtnText}>Pilih Galeri</Text>
                    </Pressable>
                  </View>

                  {receiptUri ? (
                    <View style={styles.receiptPreviewWrap}>
                      <Image
                        source={{ uri: receiptUri }}
                        style={styles.receiptPreview}
                        contentFit="cover"
                      />
                    </View>
                  ) : null}

                  <Text style={styles.subLabel}>Contoh teks OCR nota tulis tangan:</Text>
                  <View style={styles.chipWrap}>
                    {RECEIPT_PRESETS.map((preset) => (
                      <Pressable
                        key={preset.label}
                        onPress={() => {
                          setRawText(preset.text);
                          setLastSummary(null);
                          setMarketOverride('');
                        }}
                        style={({ pressed }) => [styles.presetChip, pressed && styles.pressed]}>
                        <MaterialCommunityIcons
                          name="receipt-text-outline"
                          size={14}
                          color={Palette.brandPrimary}
                        />
                        <Text style={styles.presetChipText}>{preset.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {statusMessage ? (
                <View style={styles.infoBanner}>
                  <MaterialCommunityIcons name="information" size={16} color={Palette.brandPrimary} />
                  <Text style={styles.infoText}>{statusMessage}</Text>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Transkrip / Teks Nota (bisa diedit)</Text>
                <TextInput
                  value={rawText}
                  onChangeText={(txt) => {
                    setRawText(txt);
                    setLastSummary(null);
                  }}
                  multiline
                  numberOfLines={4}
                  style={styles.textarea}
                  placeholder="Contoh: lombok rong kilo 180 ewu, brambang sekilo selawe ewu nang Pasar Wonokromo"
                  placeholderTextColor={Palette.textMuted}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>
                  Sumber Pasar Surabaya (otomatis: {parseResult.detectedMarket ?? 'belum terdeteksi'})
                </Text>
                <TextInput
                  value={marketOverride}
                  onChangeText={setMarketOverride}
                  style={styles.input}
                  placeholder={parseResult.detectedMarket ?? 'Pasar Wonokromo'}
                  placeholderTextColor={Palette.textMuted}
                />
              </View>
            </View>

            {/* Right / Bottom: Live Parse Preview */}
            <View style={[styles.card, isDesktop && styles.col5]}>
              <View style={styles.previewHeader}>
                <Text style={styles.cardTitle}>Hasil Ekstraksi NLP Lokal</Text>
                <View style={styles.marketBadge}>
                  <MaterialCommunityIcons name="map-marker" size={13} color={Palette.brandPrimary} />
                  <Text style={styles.marketBadgeText}>{effectiveMarket}</Text>
                </View>
              </View>

              {previewNewlyBoncos.length > 0 ? (
                <View style={styles.alertBox}>
                  <MaterialCommunityIcons name="alert-octagon" size={18} color={Palette.dangerText} />
                  <Text style={styles.alertBoxText}>
                    Peringatan! Pembaruan ini mendorong {previewNewlyBoncos.join(', ')} masuk ZONA BONCOS.
                  </Text>
                </View>
              ) : null}

              {parseResult.items.length === 0 ? (
                <View style={styles.emptyParse}>
                  <Text style={styles.emptyParseText}>
                    Belum ada bahan dikenali. Sebutkan nama bahan, jumlah, dan harga (contoh:
                    &quot;lombok rong kilo 180 ewu&quot;).
                  </Text>
                </View>
              ) : (
                <View style={styles.parsedList}>
                  {parseResult.items.map((item) => {
                    const isUp = item.priceChangePct !== null && item.priceChangePct > 0.1;
                    const isDown = item.priceChangePct !== null && item.priceChangePct < -0.1;
                    return (
                      <View key={item.id} style={styles.parsedRow}>
                        <View style={styles.parsedLeft}>
                          <Text style={styles.parsedName}>{item.name}</Text>
                          <Text style={styles.parsedMeta}>
                            {item.qtyDisplay} {item.displayUnit} • total {formatRupiah(item.totalPaid)} (
                            &quot;{item.matchedAlias}&quot;)
                          </Text>
                        </View>
                        <View style={styles.parsedRight}>
                          <Text style={styles.parsedUnitPrice}>
                            {formatRupiah(item.pricePerDisplayUnit)}/{item.displayUnit}
                          </Text>
                          {item.priceChangePct !== null ? (
                            <Text
                              style={[
                                styles.deltaTag,
                                {
                                  color: isUp
                                    ? Palette.dangerText
                                    : isDown
                                      ? Palette.safeText
                                      : Palette.textSecondary,
                                },
                              ]}>
                              {formatPercent(item.priceChangePct, { showSign: true })}
                            </Text>
                          ) : (
                            <Text style={[styles.deltaTag, { color: Palette.brandPrimary }]}>Baru</Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              <Pressable
                onPress={handleCommitIngest}
                disabled={parseResult.items.length === 0}
                style={({ pressed }) => [
                  styles.saveBtn,
                  parseResult.items.length === 0 && styles.saveBtnDisabled,
                  pressed && styles.pressed,
                ]}>
                <MaterialCommunityIcons name="check-circle" size={18} color={Palette.white} />
                <Text style={styles.saveBtnText}>
                  Simpan & Hitung Ulang HPP ({parseResult.items.length} bahan)
                </Text>
              </Pressable>

              {lastSummary ? (
                <View style={styles.summaryBox}>
                  <Text style={styles.summaryTitle}>
                    {lastSummary.updatedCount} bahan diperbarui dari {lastSummary.marketName}!
                  </Text>
                  <Text style={styles.summaryBody}>
                    {lastSummary.affectedMenuNames.length > 0
                      ? `HPP dihitung ulang untuk: ${lastSummary.affectedMenuNames.join(', ')}.`
                      : 'Harga tersimpan di histori bahan baku.'}
                  </Text>
                  <Pressable
                    onPress={() => router.push('/')}
                    style={({ pressed }) => [styles.summaryLinkBtn, pressed && styles.pressed]}>
                    <Text style={styles.summaryLinkText}>Lihat Dampak di Radar Margin →</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>

          {/* Riwayat Perubahan Harga Bahan */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Riwayat Update Harga Pasar Terbaru</Text>
            <View style={styles.historyList}>
              {state.priceHistory.slice(0, 6).map((h) => {
                const changePct =
                  h.previousPriceDisplay && h.previousPriceDisplay > 0
                    ? ((h.priceDisplay - h.previousPriceDisplay) / h.previousPriceDisplay) * 100
                    : null;
                const sourceLabel =
                  h.sourceType === 'voice_suroboyoan'
                    ? 'Suara'
                    : h.sourceType === 'receipt_ocr'
                      ? 'Nota OCR'
                      : 'Manual';
                return (
                  <View key={h.id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      <View style={styles.historyTopLine}>
                        <Text style={styles.historyName}>{h.ingredientName}</Text>
                        <View style={styles.sourcePill}>
                          <Text style={styles.sourcePillText}>{sourceLabel}</Text>
                        </View>
                      </View>
                      <Text style={styles.historyMeta}>
                        {h.marketName} • {formatRelativeTime(h.recordedAt)}
                      </Text>
                    </View>
                    <View style={styles.historyRight}>
                      <Text style={styles.historyPrice}>
                        {formatRupiah(h.priceDisplay)}/{h.displayUnit}
                      </Text>
                      {changePct !== null ? (
                        <Text
                          style={[
                            styles.deltaTag,
                            { color: changePct > 0 ? Palette.dangerText : Palette.safeText },
                          ]}>
                          {formatPercent(changePct, { showSign: true })}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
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
    paddingVertical: 16,
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 14 },
  headingBlock: { gap: 2 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.4 },
  pageSub: { fontSize: 13, color: Palette.textSecondary, lineHeight: 19 },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 4,
    gap: 6,
  },
  modeBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modeBtnActive: { backgroundColor: Palette.brandPrimary },
  modeText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  modeTextActive: { color: Palette.white },
  splitDesktop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stackMobile: { gap: 14 },
  col7: { flex: 7 },
  col5: { flex: 5 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  recordCta: {
    minHeight: 60,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  recordCtaActive: { backgroundColor: '#991B1B' },
  recordCtaText: { color: Palette.white, fontSize: 16, fontWeight: '700' },
  cameraRow: { flexDirection: 'row', gap: 10 },
  cameraBtn: {
    flex: 1.4,
    minHeight: 54,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cameraBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  galleryBtn: {
    flex: 1,
    minHeight: 54,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  galleryBtnText: { color: Palette.brandPrimary, fontSize: 13, fontWeight: '700' },
  receiptPreviewWrap: {
    borderRadius: Radii.control,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    height: 160,
  },
  receiptPreview: { width: '100%', height: '100%' },
  subLabel: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  presetChipText: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    padding: 10,
  },
  infoText: { flex: 1, fontSize: 12, color: Palette.brandPrimary, lineHeight: 17 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  textarea: {
    minHeight: 98,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 12,
    fontSize: 14,
    color: Palette.textPrimary,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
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
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  marketBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  marketBadgeText: { fontSize: 11, fontWeight: '700', color: Palette.brandPrimary },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: Radii.control,
    padding: 10,
  },
  alertBoxText: { flex: 1, fontSize: 12, fontWeight: '600', color: Palette.dangerText },
  emptyParse: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 16,
  },
  emptyParseText: { fontSize: 13, color: Palette.textSecondary, lineHeight: 19 },
  parsedList: { gap: 8 },
  parsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 11,
    gap: 8,
  },
  parsedLeft: { flex: 1, gap: 2 },
  parsedName: { fontSize: 14, fontWeight: '700', color: Palette.textPrimary },
  parsedMeta: { fontSize: 11, color: Palette.textSecondary },
  parsedRight: { alignItems: 'flex-end', gap: 2 },
  parsedUnitPrice: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  deltaTag: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  saveBtn: {
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  summaryBox: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 12,
    gap: 6,
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  summaryBody: { fontSize: 12, color: Palette.safeText, lineHeight: 17 },
  summaryLinkBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  summaryLinkText: { fontSize: 13, fontWeight: '800', color: Palette.brandPrimary },
  historyList: { gap: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderDefault,
    gap: 8,
  },
  historyLeft: { flex: 1, gap: 2 },
  historyTopLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  historyName: { fontSize: 14, fontWeight: '600', color: Palette.textPrimary },
  sourcePill: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  sourcePillText: { fontSize: 10, fontWeight: '700', color: Palette.textSecondary },
  historyMeta: { fontSize: 11, color: Palette.textSecondary },
  historyRight: { alignItems: 'flex-end', gap: 1 },
  historyPrice: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.84 },
});
