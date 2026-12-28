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
import { firebaseProjectId } from '@/services/firebase';
import { useLabaJaga } from '@/store/LabaJagaContext';
import type { CloudSyncStatus } from '@/types/domain';

const SYNC_STATUS_LABEL: Record<CloudSyncStatus, string> = {
  disabled: 'Lokal Saja',
  connecting: 'Menghubungkan...',
  synced: 'Tersinkronisasi',
  syncing: 'Menyinkronkan...',
  offline: 'Mode Offline',
  error: 'Perlu Dicek',
};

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
  const { state, cloudSync, updateMerchantSettings, resetDemoData, forceSyncNow } = useLabaJaga();
  const [name, setName] = useState(state.merchantName);
  const [area, setArea] = useState(state.merchantArea);
  const [apiUrl, setApiUrl] = useState(state.optionalApiUrl);
  const [savedNotice, setSavedNotice] = useState('');
  const [syncingNow, setSyncingNow] = useState(false);

  const handleForceSync = async () => {
    setSyncingNow(true);
    await forceSyncNow();
    setSyncingNow(false);
    setSavedNotice('Permintaan sinkronisasi Firestore selesai.');
  };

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
          Kosongkan untuk memakai parser Bahasa Indonesia bawaan. Data warung disimpan offline-first
          di perangkat dan disinkronkan otomatis ke Firebase Cloud Firestore saat terhubung.
        </Text>
      </View>

      <View style={styles.cloudCard}>
        <View style={styles.cloudCardHeader}>
          <View style={styles.cloudTitleRow}>
            <MaterialCommunityIcons
              name={cloudSync.status === 'synced' ? 'cloud-check-outline' : 'cloud-outline'}
              size={18}
              color={
                cloudSync.status === 'error'
                  ? Palette.dangerText
                  : cloudSync.status === 'synced'
                    ? Palette.safeText
                    : Palette.brandPrimary
              }
            />
            <Text style={styles.cloudTitle}>Firebase Cloud Firestore</Text>
          </View>
          <View
            style={[
              styles.cloudBadge,
              cloudSync.status === 'synced' && styles.cloudBadgeSafe,
              cloudSync.status === 'error' && styles.cloudBadgeDanger,
            ]}>
            <Text
              style={[
                styles.cloudBadgeText,
                cloudSync.status === 'synced' && styles.cloudBadgeTextSafe,
                cloudSync.status === 'error' && styles.cloudBadgeTextDanger,
              ]}>
              {SYNC_STATUS_LABEL[cloudSync.status]}
            </Text>
          </View>
        </View>
        <Text style={styles.cloudMeta}>
          Project: {firebaseProjectId ?? 'Belum diatur'} • Akun:{' '}
          {cloudSync.email ?? (cloudSync.uid ? 'Mode Tamu (Anonim)' : 'Belum masuk')}
        </Text>
        {cloudSync.errorMessage ? (
          <Text style={styles.cloudError}>{cloudSync.errorMessage}</Text>
        ) : null}
        {cloudSync.configured ? (
          <Pressable
            onPress={handleForceSync}
            disabled={syncingNow || cloudSync.status === 'syncing'}
            style={({ pressed }) => [styles.syncBtn, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="sync" size={16} color={Palette.brandPrimary} />
            <Text style={styles.syncBtnText}>
              {syncingNow || cloudSync.status === 'syncing'
                ? 'Menyinkronkan...'
                : 'Sinkronkan Sekarang'}
            </Text>
          </Pressable>
        ) : null}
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
  cloudCard: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 12,
    gap: 8,
  },
  cloudCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cloudTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  cloudTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  cloudBadge: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  cloudBadgeSafe: {
    backgroundColor: Palette.safeBg,
    borderColor: Palette.safeBorder,
  },
  cloudBadgeDanger: {
    backgroundColor: Palette.dangerCard,
    borderColor: Palette.dangerBorder,
  },
  cloudBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  cloudBadgeTextSafe: {
    color: Palette.safeText,
  },
  cloudBadgeTextDanger: {
    color: Palette.dangerText,
  },
  cloudMeta: {
    fontSize: 11,
    color: Palette.textSecondary,
    lineHeight: 16,
  },
  cloudError: {
    fontSize: 11,
    color: Palette.dangerText,
    lineHeight: 15,
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
  },
  syncBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
