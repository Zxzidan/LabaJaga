import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Fonts, Palette, Radii } from '@/constants/theme';
import { useLabaJaga } from '@/store/LabaJagaContext';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function SettingsModal({ visible, onClose }: SettingsModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Pengaturan Warung</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color={Palette.textSecondary} />
            </Pressable>
          </View>
          {visible ? <SettingsForm onClose={onClose} /> : null}
        </View>
      </View>
    </Modal>
  );
}

function SettingsForm({ onClose }: { onClose: () => void }) {
  const { state, updateMerchantSettings, resetDemoData } = useLabaJaga();
  const [name, setName] = useState(state.merchantName);
  const [area, setArea] = useState(state.merchantArea);
  const [apiUrl, setApiUrl] = useState(state.optionalApiUrl);
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = () => {
    updateMerchantSettings({
      merchantName: name.trim() || state.merchantName,
      merchantArea: area.trim() || state.merchantArea,
      optionalApiUrl: apiUrl.trim(),
    });
    setSavedNotice('Pengaturan warung tersimpan!');
    setTimeout(onClose, 500);
  };

  const handleReset = async () => {
    await resetDemoData();
    setSavedNotice('Data demo Surabaya berhasil direset.');
    setTimeout(onClose, 600);
  };

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={styles.field}>
        <Text style={styles.label}>Nama Warung / Outlet</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Contoh: Depot Bebek Cak Hendra"
          placeholderTextColor={Palette.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Wilayah Surabaya</Text>
        <TextInput
          value={area}
          onChangeText={setArea}
          style={styles.input}
          placeholder="Contoh: Gubeng, Surabaya"
          placeholderTextColor={Palette.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>URL Backend AI Lokal (Opsional)</Text>
        <TextInput
          value={apiUrl}
          onChangeText={setApiUrl}
          style={[styles.input, styles.monoInput]}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://localhost:8000 (FastAPI Faster-Whisper/EasyOCR)"
          placeholderTextColor={Palette.textMuted}
        />
        <Text style={styles.helper}>
          Kosongkan untuk berjalan 100% offline dengan AI parser Bahasa Indonesia & database lokal
          di perangkat Anda (biaya API Rp0).
        </Text>
      </View>

      {savedNotice ? (
        <View style={styles.notice}>
          <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
          <Text style={styles.noticeText}>{savedNotice}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={handleSave}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
        <Text style={styles.primaryBtnText}>Simpan Pengaturan</Text>
      </Pressable>

      <Pressable
        onPress={handleReset}
        style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="restore" size={18} color={Palette.dangerText} />
        <Text style={styles.resetBtnText}>Reset ke Data Demo Surabaya</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '85%',
    backgroundColor: Palette.bgSurface,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderDefault,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  input: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    color: Palette.textPrimary,
  },
  monoInput: {
    fontFamily: Fonts.mono,
    fontSize: 12,
  },
  helper: {
    fontSize: 11,
    color: Palette.textSecondary,
    lineHeight: 16,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 10,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.safeText,
  },
  primaryBtn: {
    minHeight: 48,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '700',
  },
  resetBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    borderRadius: Radii.control,
  },
  resetBtnText: {
    color: Palette.dangerText,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
