import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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

import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { evaluateMenuForPlatform } from '@/engine/marginEngine';
import { parsePasarIndonesiaInput } from '@/engine/suroboyoanNlp';
import { extractImageOcrAuto, transcribeRecordedAudioAuto } from '@/services/localApiBridge';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type IngestSummary, type Ingredient, OJOL_PLATFORMS } from '@/types/domain';
import { formatPercent, formatRelativeTime, formatRupiah } from '@/utils/format';

type InputMode = 'voice' | 'receipt';

const VOICE_PRESETS = [
  {
    label: 'Cabai & Bawang',
    text: 'Beli cabai rawit 2 kilo 180 ribu, bawang merah 1 kilo 35 ribu di Pasar Wonokromo',
  },
  {
    label: 'Ayam & Minyak',
    text: 'Ayam potong 5 kilo 185 ribu, minyak goreng 3 liter 51 ribu di Pasar Keputran',
  },
  {
    label: 'Bebek & Kluwek',
    text: 'Bebek potong 4 ekor 220 ribu, kluwek seperempat kilo 16 ribu di Pasar Pabean',
  },
];

const RECEIPT_PRESETS = [
  {
    label: 'Nota Wonokromo',
    text: 'PASAR WONOKROMO\nCabai rawit 2 kg 172.000\nAyam potong 4 kg @39000',
  },
  {
    label: 'Nota Keputran',
    text: 'PASAR KEPUTRAN\nCabai rawit 2 kg 142.000\nBawang merah 2 kg 58.000',
  },
];

interface BrowserSpeechResultEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface BrowserMediaRecorder {
  state: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function RecordedAudioPlayer({ uri, onClear }: { uri: string; onClear: () => void }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const toggle = () => {
    try {
      if (status.playing) {
        player.pause();
      } else {
        if (status.duration > 0 && status.currentTime >= status.duration - 0.15) {
          player.seekTo(0);
        }
        player.play();
      }
    } catch {
      // Ignore
    }
  };

  return (
    <View style={styles.playerBar}>
      <Pressable onPress={toggle} style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}>
        <MaterialCommunityIcons
          name={status.playing ? 'pause' : 'play'}
          size={18}
          color={Palette.white}
        />
      </Pressable>
      <Text style={styles.playerTime}>
        {formatClock(status.currentTime)} / {formatClock(status.duration)}
      </Text>
      <Pressable onPress={onClear} style={styles.trashBtn}>
        <MaterialCommunityIcons name="close" size={16} color={Palette.dangerText} />
      </Pressable>
    </View>
  );
}

export default function CatatanScreen() {
  const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
  const { state, ingestParsedItems } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [mode, setMode] = useState<InputMode>(modeParam === 'receipt' ? 'receipt' : 'voice');
  const [lastModeParam, setLastModeParam] = useState<string | undefined>(modeParam);
  const [rawText, setRawText] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [recordedAudioUri, setRecordedAudioUri] = useState<string | null>(null);

  const [isListeningWeb, setIsListeningWeb] = useState(false);
  const [isRecordingWebAudio, setIsRecordingWebAudio] = useState(false);
  const [isRecordingNative, setIsRecordingNative] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' | 'success' } | null>(
    null
  );
  const [lastSummary, setLastSummary] = useState<IngestSummary | null>(null);

  const webRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalTranscriptRef = useRef('');
  const mediaRecorderRef = useRef<BrowserMediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder, 200);

  if (modeParam && modeParam !== lastModeParam) {
    setLastModeParam(modeParam);
    setMode(modeParam === 'receipt' ? 'receipt' : 'voice');
  }

  const isRecordingActive =
    Platform.OS === 'web'
      ? isListeningWeb || isRecordingWebAudio
      : isRecordingNative || recorderState.isRecording;

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    clearTimer();
    setRecordingSeconds(0);
    timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (webRecRef.current) {
        try {
          webRecRef.current.stop();
        } catch {
          // Ignore
        }
        webRecRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    };
  }, []);

  const parseResult = useMemo(
    () => parsePasarIndonesiaInput(rawText, state.ingredients),
    [rawText, state.ingredients]
  );

  const effectiveMarket = parseResult.detectedMarket || 'Pasar Wonokromo';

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
      if (after.zone === 'BONCOS' && before.zone !== 'BONCOS') alerts.push(menu.name);
    }
    return alerts;
  }, [parseResult.items, state.ingredients, state.menus, state.recipeItems, state.selectedPlatform]);

  const runAutoTranscribe = async (audioUri: string) => {
    setIsTranscribing(true);
    setNotice({ text: 'Mengubah suara ke teks...', tone: 'info' });
    const res = await transcribeRecordedAudioAuto(audioUri, state.optionalApiUrl);
    setIsTranscribing(false);

    if (res.text) {
      setRawText(res.text);
      setNotice({ text: 'Suara berhasil diubah ke teks!', tone: 'success' });
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } else {
      setNotice({
        text: res.error ?? 'Suara belum terbaca jelas. Coba rekam ulang.',
        tone: 'error',
      });
    }
  };

  const handleToggleVoice = async () => {
    if (isTranscribing) return;
    setLastSummary(null);

    if (Platform.OS === 'web') {
      // Stop Web SpeechRecognition
      if (isListeningWeb && webRecRef.current) {
        try {
          webRecRef.current.stop();
        } catch {
          // Ignore
        }
        clearTimer();
        setIsListeningWeb(false);
        if (finalTranscriptRef.current.trim()) {
          setNotice({ text: 'Suara berhasil diubah ke teks!', tone: 'success' });
        }
        return;
      }

      // Stop Web MediaRecorder -> immediately convert to text via /api/transcribe!
      if (isRecordingWebAudio && mediaRecorderRef.current) {
        clearTimer();
        setIsRecordingWebAudio(false);
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
        return;
      }

      const w = globalThis as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        MediaRecorder?: new (stream: MediaStream) => BrowserMediaRecorder;
      };
      const SpeechCtor = w.SpeechRecognition ?? w.webkitSpeechRecognition;

      if (SpeechCtor) {
        try {
          finalTranscriptRef.current = '';
          setRawText('');
          const rec = new SpeechCtor();
          rec.lang = 'id-ID';
          rec.continuous = true;
          rec.interimResults = true;
          rec.maxAlternatives = 1;

          rec.onresult = (event) => {
            let interim = '';
            const startIdx = event.resultIndex ?? 0;
            for (let i = startIdx; i < event.results.length; i++) {
              const res = event.results[i];
              const chunk = res?.[0]?.transcript?.trim() ?? '';
              if (!chunk) continue;
              if (res.isFinal) {
                finalTranscriptRef.current = [finalTranscriptRef.current, chunk]
                  .filter(Boolean)
                  .join(' ');
              } else {
                interim = [interim, chunk].filter(Boolean).join(' ');
              }
            }
            const combined = [finalTranscriptRef.current, interim].filter(Boolean).join(' ');
            if (combined) setRawText(combined);
          };

          rec.onerror = (event) => {
            clearTimer();
            setIsListeningWeb(false);
            setNotice({
              text:
                event.error === 'not-allowed'
                  ? 'Izin mikrofon ditolak browser.'
                  : 'Gagal menangkap suara. Coba ulangi.',
              tone: 'error',
            });
          };

          rec.onend = () => {
            clearTimer();
            setIsListeningWeb(false);
          };

          webRecRef.current = rec;
          rec.start();
          setIsListeningWeb(true);
          startTimer();
          setNotice({ text: 'Mendengarkan... silakan bicara.', tone: 'info' });
        } catch {
          clearTimer();
          setIsListeningWeb(false);
          setNotice({ text: 'Mikrofon browser gagal dimulai.', tone: 'error' });
        }
        return;
      }

      // Fallback Web MediaRecorder -> /api/transcribe
      const nav = globalThis.navigator;
      if (nav?.mediaDevices?.getUserMedia && w.MediaRecorder) {
        try {
          const stream = await nav.mediaDevices.getUserMedia({ audio: true });
          mediaStreamRef.current = stream;
          audioChunksRef.current = [];
          const mr = new w.MediaRecorder(stream);
          mr.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
          };
          mr.onstop = () => {
            const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            setRecordedAudioUri(url);
            if (mediaStreamRef.current) {
              mediaStreamRef.current.getTracks().forEach((t) => t.stop());
              mediaStreamRef.current = null;
            }
            void runAutoTranscribe(url);
          };
          mediaRecorderRef.current = mr;
          mr.start();
          setIsRecordingWebAudio(true);
          startTimer();
          setNotice({ text: 'Merekam suara...', tone: 'info' });
        } catch {
          clearTimer();
          setIsRecordingWebAudio(false);
          setNotice({ text: 'Izin mikrofon ditolak browser.', tone: 'error' });
        }
        return;
      }

      setNotice({ text: 'Browser tidak mendukung mikrofon.', tone: 'error' });
      return;
    }

    // Native iOS / Android (Expo Go) -> Stop & immediately convert to Bahasa Indonesia text!
    if (isRecordingNative || recorderState.isRecording) {
      try {
        clearTimer();
        setIsRecordingNative(false);
        await audioRecorder.stop();
        const uri = audioRecorder.uri ?? recorderState.url ?? null;
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

        if (!uri) {
          setNotice({ text: 'File audio gagal dibuat. Coba lagi.', tone: 'error' });
          return;
        }
        setRecordedAudioUri(uri);
        await runAutoTranscribe(uri);
      } catch (err) {
        clearTimer();
        setIsRecordingNative(false);
        setNotice({
          text: err instanceof Error ? err.message : 'Gagal menghentikan rekaman.',
          tone: 'error',
        });
      }
      return;
    }

    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Izin Mikrofon', 'Aktifkan izin mikrofon untuk merekam suara.');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordedAudioUri(null);
      setRawText('');
      setIsRecordingNative(true);
      startTimer();
      setNotice({ text: 'Merekam... tekan Berhenti setelah selesai bicara.', tone: 'info' });
    } catch (err) {
      clearTimer();
      setIsRecordingNative(false);
      setNotice({
        text: err instanceof Error ? err.message : 'Rekaman gagal dimulai.',
        tone: 'error',
      });
    }
  };

  const handlePickReceipt = async (source: 'camera' | 'library') => {
    setLastSummary(null);
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Izin Diperlukan', 'Izinkan kamera atau galeri untuk foto nota.');
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      setReceiptUri(uri);
      setNotice({ text: 'Membaca nota dengan AI...', tone: 'info' });
      const ocrRes = await extractImageOcrAuto(uri, 'receipt', state.optionalApiUrl);
      if (ocrRes.text) {
        setRawText(ocrRes.text);
        setNotice({ text: 'Nota berhasil dibaca!', tone: 'success' });
        return;
      }
      setRawText(RECEIPT_PRESETS[0].text);
      setNotice({
        text: ocrRes.error
          ? `${ocrRes.error} (draf dimuat)`
          : 'Draf nota dimuat, silakan koreksi bila perlu.',
        tone: 'info',
      });
    } catch {
      setNotice({ text: 'Gagal membuka kamera/galeri.', tone: 'error' });
    }
  };

  const handleSave = () => {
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
    setNotice(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          <Text style={styles.pageTitle}>Catatan Belanja</Text>

          {/* Compact 2-Pill Mode Switcher */}
          <View style={styles.modeSwitch}>
            <Pressable
              onPress={() => setMode('voice')}
              style={[styles.modeBtn, mode === 'voice' && styles.modeBtnActive]}>
              <MaterialCommunityIcons
                name="microphone"
                size={18}
                color={mode === 'voice' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.modeText, mode === 'voice' && styles.modeTextActive]}>Suara</Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('receipt')}
              style={[styles.modeBtn, mode === 'receipt' && styles.modeBtnActive]}>
              <MaterialCommunityIcons
                name="camera"
                size={18}
                color={mode === 'receipt' ? Palette.white : Palette.textPrimary}
              />
              <Text style={[styles.modeText, mode === 'receipt' && styles.modeTextActive]}>
                Foto Nota
              </Text>
            </Pressable>
          </View>

          <View style={isDesktop ? styles.splitDesktop : styles.stackMobile}>
            {/* Input Card */}
            <View style={[styles.card, isDesktop && styles.col6]}>
              {mode === 'voice' ? (
                <>
                  <Pressable
                    onPress={handleToggleVoice}
                    disabled={isTranscribing}
                    style={({ pressed }) => [
                      styles.recordBtn,
                      isRecordingActive && styles.recordBtnActive,
                      isTranscribing && styles.recordBtnBusy,
                      pressed && styles.pressed,
                    ]}>
                    {isTranscribing ? (
                      <ActivityIndicator color={Palette.white} size="small" />
                    ) : (
                      <MaterialCommunityIcons
                        name={isRecordingActive ? 'stop-circle' : 'microphone'}
                        size={28}
                        color={Palette.white}
                      />
                    )}
                    <Text style={styles.recordBtnText}>
                      {isTranscribing
                        ? 'Mengubah ke teks...'
                        : isRecordingActive
                          ? `Berhenti • ${formatClock(recordingSeconds)}`
                          : 'Rekam Suara'}
                    </Text>
                  </Pressable>

                  {recordedAudioUri ? (
                    <RecordedAudioPlayer
                      uri={recordedAudioUri}
                      onClear={() => setRecordedAudioUri(null)}
                    />
                  ) : null}

                  <View style={styles.chipRow}>
                    {VOICE_PRESETS.map((p) => (
                      <Pressable
                        key={p.label}
                        onPress={() => {
                          setRawText(p.text);
                          setLastSummary(null);
                          setNotice(null);
                        }}
                        style={styles.chip}>
                        <Text style={styles.chipText}>{p.label}</Text>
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
                      <Text style={styles.cameraBtnText}>Kamera</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handlePickReceipt('library')}
                      style={({ pressed }) => [styles.galleryBtn, pressed && styles.pressed]}>
                      <MaterialCommunityIcons
                        name="image-outline"
                        size={20}
                        color={Palette.brandPrimary}
                      />
                      <Text style={styles.galleryBtnText}>Galeri</Text>
                    </Pressable>
                  </View>

                  {receiptUri ? (
                    <View style={styles.receiptWrap}>
                      <Image source={{ uri: receiptUri }} style={styles.receiptImg} contentFit="cover" />
                    </View>
                  ) : null}

                  <View style={styles.chipRow}>
                    {RECEIPT_PRESETS.map((p) => (
                      <Pressable
                        key={p.label}
                        onPress={() => {
                          setRawText(p.text);
                          setLastSummary(null);
                          setNotice(null);
                        }}
                        style={styles.chip}>
                        <Text style={styles.chipText}>{p.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {notice ? (
                <View
                  style={[
                    styles.noticeBar,
                    notice.tone === 'error' && styles.noticeErr,
                    notice.tone === 'success' && styles.noticeOk,
                  ]}>
                  <MaterialCommunityIcons
                    name={
                      notice.tone === 'error'
                        ? 'alert-circle'
                        : notice.tone === 'success'
                          ? 'check-circle'
                          : 'information'
                    }
                    size={16}
                    color={
                      notice.tone === 'error'
                        ? Palette.dangerText
                        : notice.tone === 'success'
                          ? Palette.safeText
                          : Palette.brandPrimary
                    }
                  />
                  <Text
                    style={[
                      styles.noticeText,
                      notice.tone === 'error' && { color: Palette.dangerText },
                      notice.tone === 'success' && { color: Palette.safeText },
                    ]}>
                    {notice.text}
                  </Text>
                </View>
              ) : null}

              <TextInput
                value={rawText}
                onChangeText={(t) => {
                  setRawText(t);
                  setLastSummary(null);
                }}
                multiline
                numberOfLines={3}
                style={styles.textarea}
                placeholder='Contoh: "Cabai rawit 2 kilo 180 ribu di Pasar Wonokromo"'
                placeholderTextColor={Palette.textMuted}
              />
            </View>

            {/* Instant Results Card */}
            <View style={[styles.card, isDesktop && styles.col6]}>
              <View style={styles.resHeader}>
                <Text style={styles.cardTitle}>Hasil Catatan</Text>
                <View style={styles.marketPill}>
                  <MaterialCommunityIcons name="map-marker" size={12} color={Palette.brandPrimary} />
                  <Text style={styles.marketText}>{effectiveMarket}</Text>
                </View>
              </View>

              {previewNewlyBoncos.length > 0 ? (
                <View style={styles.alertRow}>
                  <MaterialCommunityIcons name="alert-octagon" size={16} color={Palette.dangerText} />
                  <Text style={styles.alertText}>{previewNewlyBoncos.join(', ')} jadi Boncos</Text>
                </View>
              ) : null}

              {parseResult.items.length === 0 ? (
                <Text style={styles.emptyText}>Belum ada item terdeteksi.</Text>
              ) : (
                <View style={styles.itemList}>
                  {parseResult.items.map((item) => {
                    const isUp = item.priceChangePct !== null && item.priceChangePct > 0.1;
                    return (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemMeta}>
                            {item.qtyDisplay} {item.displayUnit} • {formatRupiah(item.totalPaid)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.itemPrice}>
                            {formatRupiah(item.pricePerDisplayUnit)}/{item.displayUnit}
                          </Text>
                          {item.priceChangePct !== null ? (
                            <Text
                              style={[
                                styles.itemDelta,
                                { color: isUp ? Palette.dangerText : Palette.safeText },
                              ]}>
                              {formatPercent(item.priceChangePct, { showSign: true })}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              <Pressable
                onPress={handleSave}
                disabled={parseResult.items.length === 0}
                style={({ pressed }) => [
                  styles.saveBtn,
                  parseResult.items.length === 0 && { opacity: 0.45 },
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.saveBtnText}>
                  Simpan Harga ({parseResult.items.length})
                </Text>
              </Pressable>

              {lastSummary ? (
                <Pressable onPress={() => router.push('/radar')} style={styles.doneBanner}>
                  <Text style={styles.doneText}>
                    {lastSummary.updatedCount} bahan disimpan • Cek Radar →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Compact Recent History */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Riwayat Terbaru</Text>
            {state.priceHistory.slice(0, 5).map((h) => (
              <View key={h.id} style={styles.histRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.histName}>{h.ingredientName}</Text>
                  <Text style={styles.histMeta}>
                    {h.marketName} • {formatRelativeTime(h.recordedAt)}
                  </Text>
                </View>
                <Text style={styles.histPrice}>
                  {formatRupiah(h.priceDisplay)}/{h.displayUnit}
                </Text>
              </View>
            ))}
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
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.3 },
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
    minHeight: 44,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  modeBtnActive: { backgroundColor: Palette.brandPrimary },
  modeText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  modeTextActive: { color: Palette.white },
  splitDesktop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stackMobile: { gap: 12 },
  col6: { flex: 1 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 15,
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  recordBtn: {
    minHeight: 68,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  recordBtnActive: { backgroundColor: '#991B1B' },
  recordBtnBusy: { backgroundColor: Palette.brandAccent },
  recordBtnText: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    padding: 8,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerTime: {
    flex: 1,
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  trashBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraRow: { flexDirection: 'row', gap: 10 },
  cameraBtn: {
    flex: 1,
    minHeight: 52,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  cameraBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  galleryBtn: {
    flex: 1,
    minHeight: 52,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  galleryBtnText: { color: Palette.brandPrimary, fontSize: 14, fontWeight: '700' },
  receiptWrap: {
    height: 140,
    borderRadius: Radii.control,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  receiptImg: { width: '100%', height: '100%' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  noticeErr: { backgroundColor: Palette.dangerCard, borderColor: Palette.dangerBorder },
  noticeOk: { backgroundColor: Palette.safeBg, borderColor: Palette.safeBorder },
  noticeText: { flex: 1, fontSize: 12, fontWeight: '600', color: Palette.brandPrimary },
  textarea: {
    minHeight: 78,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 11,
    fontSize: 14,
    color: Palette.textPrimary,
    textAlignVertical: 'top',
  },
  resHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  marketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.brandTint,
    borderRadius: Radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  marketText: { fontSize: 11, fontWeight: '700', color: Palette.brandPrimary },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: Radii.control,
    padding: 9,
  },
  alertText: { flex: 1, fontSize: 12, fontWeight: '700', color: Palette.dangerText },
  emptyText: { fontSize: 13, color: Palette.textMuted, paddingVertical: 8 },
  itemList: { gap: 8 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 10,
    gap: 8,
  },
  itemName: { fontSize: 14, fontWeight: '700', color: Palette.textPrimary },
  itemMeta: { fontSize: 11, color: Palette.textSecondary },
  itemPrice: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  itemDelta: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  saveBtn: {
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  doneBanner: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 10,
    alignItems: 'center',
  },
  doneText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderDefault,
  },
  histName: { fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  histMeta: { fontSize: 11, color: Palette.textSecondary },
  histPrice: {
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.84 },
});
