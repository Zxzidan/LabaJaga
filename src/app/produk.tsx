import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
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

import { MarginZonePill } from '@/components/labajaga/MarginZonePill';
import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import {
  calcCostPerBaseUnit,
  calcRecommendedPrice,
  getMenuPriceForPlatform,
} from '@/engine/marginEngine';
import { estimateMenusFromText } from '@/engine/recipeEstimator';
import { useLabaJaga } from '@/store/LabaJagaContext';
import { type Menu, OJOL_PLATFORMS } from '@/types/domain';
import { formatBaseQuantity, formatRupiah } from '@/utils/format';

const CATEGORIES = [
  'Makanan Berat',
  'Penyetan',
  'Berkuah',
  'Khas Surabaya',
  'Minuman',
  'Camilan',
] as const;

type RecipeMode = 'auto' | 'manual';

export default function ProdukScreen() {
  const {
    state,
    menuReports,
    ingredientsById,
    saveProduct,
    deleteMenu,
    toggleMenuAvailability,
  } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const visibleReports = useMemo(() => {
    if (catFilter === 'Semua') return menuReports;
    return menuReports.filter((r) => r.menu.category === catFilter);
  }, [menuReports, catFilter]);

  const openCreate = () => {
    setEditingMenu(null);
    setModalOpen(true);
  };

  const openEdit = (menu: Menu) => {
    setEditingMenu(menu);
    setModalOpen(true);
  };

  const confirmDelete = (menu: Menu) => {
    if (Platform.OS === 'web') {
      deleteMenu(menu.id);
      setToast(`${menu.name} dihapus`);
      setTimeout(() => setToast(null), 2500);
      return;
    }
    Alert.alert('Hapus Menu?', `"${menu.name}" akan dihapus dari kasir POS & Radar Margin.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          deleteMenu(menu.id);
          setToast(`${menu.name} dihapus`);
          setTimeout(() => setToast(null), 2500);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Pressable onPress={() => router.push('/')} style={styles.backBtn}>
                <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
              </Pressable>
              <Text style={styles.pageTitle}>Menu & Produk</Text>
            </View>

            <Pressable onPress={openCreate} style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={18} color={Palette.white} />
              <Text style={styles.addBtnText}>Upload</Text>
            </Pressable>
          </View>

          {toast ? (
            <View style={styles.toast}>
              <MaterialCommunityIcons name="check-circle" size={16} color={Palette.safeText} />
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {/* Category Filter Pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {['Semua', ...CATEGORIES].map((cat) => {
              const active = catFilter === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCatFilter(cat)}
                  style={[styles.filterPill, active && styles.filterPillActive]}>
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Product List */}
          {visibleReports.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="silverware-fork-knife" size={30} color={Palette.textMuted} />
              <Text style={styles.emptyTitle}>Belum ada produk</Text>
              <Pressable onPress={openCreate} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>+ Upload Menu Pertama</Text>
              </Pressable>
            </View>
          ) : (
            <View style={isDesktop ? styles.gridDesktop : styles.listStack}>
              {visibleReports.map((report) => {
                const isAvailable = report.menu.isAvailable ?? true;
                return (
                  <View
                    key={report.menu.id}
                    style={[
                      styles.card,
                      isDesktop && styles.gridCol,
                      !isAvailable && styles.cardDimmed,
                    ]}>
                    <View style={styles.cardTop}>
                      <View style={styles.thumbWrap}>
                        {report.menu.imageUri ? (
                          <Image
                            source={{ uri: report.menu.imageUri }}
                            style={styles.thumbImg}
                            contentFit="cover"
                          />
                        ) : (
                          <MaterialCommunityIcons
                            name={report.menu.category === 'Minuman' ? 'cup' : 'food'}
                            size={24}
                            color={Palette.brandPrimary}
                          />
                        )}
                      </View>

                      <View style={styles.infoCol}>
                        <Text style={styles.catLabel}>{report.menu.category}</Text>
                        <Text style={styles.menuName} numberOfLines={1}>
                          {report.menu.name}
                        </Text>
                        <MarginZonePill zone={report.zone} compact />
                      </View>
                    </View>

                    <View style={styles.priceRow}>
                      <View style={styles.priceCell}>
                        <Text style={styles.priceLbl}>Warung</Text>
                        <Text style={styles.priceVal}>
                          {formatRupiah(report.menu.sellingPriceOffline)}
                        </Text>
                      </View>
                      <View style={styles.priceCell}>
                        <Text style={styles.priceLbl}>GoFood</Text>
                        <Text style={styles.priceVal}>
                          {formatRupiah(getMenuPriceForPlatform(report.menu, 'gofood'))}
                        </Text>
                      </View>
                      <View style={styles.priceCell}>
                        <Text style={styles.priceLbl}>GrabFood</Text>
                        <Text style={styles.priceVal}>
                          {formatRupiah(getMenuPriceForPlatform(report.menu, 'grabfood'))}
                        </Text>
                      </View>
                      <View style={styles.priceCell}>
                        <Text style={styles.priceLbl}>Shopee</Text>
                        <Text style={styles.priceVal}>
                          {formatRupiah(getMenuPriceForPlatform(report.menu, 'shopeefood'))}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.hppInline}>
                      HPP: <Text style={styles.hppInlineVal}>{formatRupiah(report.hppTotal)}</Text>
                    </Text>

                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => toggleMenuAvailability(report.menu.id)}
                        style={[
                          styles.statusToggle,
                          isAvailable ? styles.statusOn : styles.statusOff,
                        ]}>
                        <Text
                          style={[
                            styles.statusToggleText,
                            { color: isAvailable ? Palette.safeText : Palette.dangerText },
                          ]}>
                          {isAvailable ? 'Tersedia' : 'Habis'}
                        </Text>
                      </Pressable>

                      <View style={styles.rightBtns}>
                        <Pressable
                          onPress={() => openEdit(report.menu)}
                          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                          <MaterialCommunityIcons name="pencil-outline" size={16} color={Palette.brandPrimary} />
                          <Text style={styles.editBtnText}>Edit</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => confirmDelete(report.menu)}
                          style={({ pressed }) => [styles.delBtn, pressed && styles.pressed]}>
                          <MaterialCommunityIcons name="trash-can-outline" size={16} color={Palette.dangerText} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                {editingMenu ? 'Edit Produk' : 'Upload Menu Baru'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color={Palette.textSecondary} />
              </Pressable>
            </View>

            {modalOpen ? (
              <ProductForm
                key={editingMenu?.id ?? 'new'}
                initialMenu={editingMenu}
                initialRecipe={
                  editingMenu
                    ? state.recipeItems
                        .filter((r) => r.menuId === editingMenu.id)
                        .map((r) => ({ ingredientId: r.ingredientId, quantityBaseUnit: r.quantityBaseUnit }))
                    : []
                }
                ingredients={state.ingredients}
                ingredientsById={ingredientsById}
                onSave={(payload) => {
                  saveProduct(payload);
                  setModalOpen(false);
                  if (Platform.OS !== 'web') {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                  }
                  setToast(
                    editingMenu
                      ? `${payload.name} diperbarui`
                      : `${payload.name} siap dijual di Kasir POS!`
                  );
                  setTimeout(() => setToast(null), 3000);
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ProductForm({
  initialMenu,
  initialRecipe,
  ingredients,
  ingredientsById,
  onSave,
}: {
  initialMenu: Menu | null;
  initialRecipe: { ingredientId: number; quantityBaseUnit: number }[];
  ingredients: ReturnType<typeof useLabaJaga>['state']['ingredients'];
  ingredientsById: ReturnType<typeof useLabaJaga>['ingredientsById'];
  onSave: (input: Parameters<ReturnType<typeof useLabaJaga>['saveProduct']>[0]) => void;
}) {
  const [name, setName] = useState(initialMenu?.name ?? '');
  const [category, setCategory] = useState(initialMenu?.category ?? 'Makanan Berat');
  const [imageUri, setImageUri] = useState<string | undefined>(initialMenu?.imageUri);
  const [offlineStr, setOfflineStr] = useState(
    initialMenu ? String(initialMenu.sellingPriceOffline) : '18000'
  );
  const [gofoodStr, setGofoodStr] = useState(
    initialMenu ? String(getMenuPriceForPlatform(initialMenu, 'gofood')) : '22000'
  );
  const [grabfoodStr, setGrabfoodStr] = useState(
    initialMenu ? String(getMenuPriceForPlatform(initialMenu, 'grabfood')) : '24000'
  );
  const [shopeefoodStr, setShopeefoodStr] = useState(
    initialMenu ? String(getMenuPriceForPlatform(initialMenu, 'shopeefood')) : '23000'
  );
  const [overheadStr, setOverheadStr] = useState(
    initialMenu ? String(initialMenu.overheadPerPortion) : '2500'
  );
  const [recipeMode, setRecipeMode] = useState<RecipeMode>(
    initialRecipe.length > 0 ? 'manual' : 'auto'
  );
  const [manualRecipe, setManualRecipe] =
    useState<{ ingredientId: number; quantityBaseUnit: number }[]>(initialRecipe);
  const [err, setErr] = useState<string | null>(null);

  const overheadNum = parseInt(overheadStr.replace(/[^0-9]/g, ''), 10) || 0;
  const offlineNum = parseInt(offlineStr.replace(/[^0-9]/g, ''), 10) || 0;
  const gofoodNum = parseInt(gofoodStr.replace(/[^0-9]/g, ''), 10) || 0;
  const grabfoodNum = parseInt(grabfoodStr.replace(/[^0-9]/g, ''), 10) || 0;
  const shopeefoodNum = parseInt(shopeefoodStr.replace(/[^0-9]/g, ''), 10) || 0;

  const estimatedHpp = useMemo(() => {
    if (recipeMode === 'manual' && manualRecipe.length > 0) {
      let sum = overheadNum;
      for (const line of manualRecipe) {
        const ing = ingredientsById[line.ingredientId];
        if (!ing) continue;
        sum += calcCostPerBaseUnit(ing) * line.quantityBaseUnit;
      }
      return sum;
    }
    if (name.trim().length >= 3) {
      const draft = estimateMenusFromText(name, ingredients)[0];
      if (draft) {
        return draft.estimatedHpp - draft.overheadPerPortion + overheadNum;
      }
    }
    return overheadNum + 6000;
  }, [recipeMode, manualRecipe, overheadNum, ingredientsById, name, ingredients]);

  const recommendedGoFood = calcRecommendedPrice(
    estimatedHpp,
    0,
    OJOL_PLATFORMS.gofood.commissionPct,
    OJOL_PLATFORMS.gofood.fixedFee,
    22
  );
  const recommendedGrabFood =
    calcRecommendedPrice(
      estimatedHpp,
      0,
      OJOL_PLATFORMS.grabfood.commissionPct,
      OJOL_PLATFORMS.grabfood.fixedFee,
      22
    ) + 500;
  const recommendedShopeeFood = recommendedGoFood + 500;

  const pickPhoto = async (source: 'camera' | 'library') => {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Diperlukan', 'Izinkan akses kamera atau galeri untuk foto produk.');
      return;
    }
    const res =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setImageUri(res.assets[0].uri);
    }
  };

  const toggleManualIng = (ingredientId: number) => {
    const ing = ingredientsById[ingredientId];
    if (!ing) return;
    setManualRecipe((prev) => {
      const exists = prev.find((l) => l.ingredientId === ingredientId);
      if (exists) return prev.filter((l) => l.ingredientId !== ingredientId);
      const defaultQty = ing.baseUnit === 'pcs' ? 1 : 50;
      return [...prev, { ingredientId, quantityBaseUnit: defaultQty }];
    });
  };

  const stepManualIng = (ingredientId: number, delta: number) => {
    setManualRecipe((prev) =>
      prev.map((l) =>
        l.ingredientId === ingredientId
          ? { ...l, quantityBaseUnit: Math.max(0.5, Math.round((l.quantityBaseUnit + delta) * 10) / 10) }
          : l
      )
    );
  };

  const handleSubmit = () => {
    if (name.trim().length < 2) {
      setErr('Isi nama menu terlebih dahulu.');
      return;
    }
    if (offlineNum < 500 || gofoodNum < 500 || grabfoodNum < 500 || shopeefoodNum < 500) {
      setErr('Isi semua harga jual (Warung, GoFood, GrabFood, ShopeeFood).');
      return;
    }
    setErr(null);
    onSave({
      id: initialMenu?.id,
      name: name.trim(),
      category,
      imageUri,
      sellingPriceOffline: offlineNum,
      sellingPriceGoFood: gofoodNum,
      sellingPriceGrabFood: grabfoodNum,
      sellingPriceShopeeFood: shopeefoodNum,
      overheadPerPortion: overheadNum,
      targetMarginPct: initialMenu?.targetMarginPct ?? 22,
      isAvailable: initialMenu?.isAvailable ?? true,
      manualRecipe: recipeMode === 'manual' ? manualRecipe : undefined,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.formBody} showsVerticalScrollIndicator={false}>
      {/* Photo Upload */}
      <View style={styles.photoRow}>
        <View style={styles.photoPreview}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photoImg} contentFit="cover" />
          ) : (
            <MaterialCommunityIcons name="image-outline" size={28} color={Palette.textMuted} />
          )}
        </View>
        <View style={styles.photoBtns}>
          <Pressable onPress={() => pickPhoto('camera')} style={styles.photoBtn}>
            <MaterialCommunityIcons name="camera" size={16} color={Palette.white} />
            <Text style={styles.photoBtnText}>Kamera</Text>
          </Pressable>
          <Pressable onPress={() => pickPhoto('library')} style={styles.photoBtnAlt}>
            <MaterialCommunityIcons name="image-plus" size={16} color={Palette.brandPrimary} />
            <Text style={styles.photoBtnAltText}>Galeri</Text>
          </Pressable>
          {imageUri ? (
            <Pressable onPress={() => setImageUri(undefined)} style={styles.removePhotoBtn}>
              <Text style={styles.removePhotoText}>Hapus</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Nama Produk</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Contoh: Nasi Goreng Jawa"
          placeholderTextColor={Palette.textMuted}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Kategori</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catChip, active && styles.catChipActive]}>
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.row2}>
        <View style={styles.col}>
          <Text style={styles.label}>Harga Warung</Text>
          <TextInput
            value={offlineStr}
            onChangeText={setOfflineStr}
            keyboardType="number-pad"
            style={[styles.input, styles.mono]}
          />
        </View>
        <View style={styles.col}>
          <Text style={styles.label}>Harga GoFood</Text>
          <TextInput
            value={gofoodStr}
            onChangeText={setGofoodStr}
            keyboardType="number-pad"
            style={[styles.input, styles.mono]}
          />
        </View>
      </View>

      <View style={styles.row2}>
        <View style={styles.col}>
          <Text style={styles.label}>Harga GrabFood</Text>
          <TextInput
            value={grabfoodStr}
            onChangeText={setGrabfoodStr}
            keyboardType="number-pad"
            style={[styles.input, styles.mono]}
          />
        </View>
        <View style={styles.col}>
          <Text style={styles.label}>Harga ShopeeFood</Text>
          <TextInput
            value={shopeefoodStr}
            onChangeText={setShopeefoodStr}
            keyboardType="number-pad"
            style={[styles.input, styles.mono]}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Overhead (Gas & Kemasan)</Text>
        <TextInput
          value={overheadStr}
          onChangeText={setOverheadStr}
          keyboardType="number-pad"
          style={[styles.input, styles.mono]}
        />
      </View>

      {/* Live HPP & Safe Price Preview */}
      <View style={styles.hppPreview}>
        <View>
          <Text style={styles.hppPreviewLbl}>Estimasi HPP</Text>
          <Text style={styles.hppPreviewVal}>{formatRupiah(estimatedHpp)}</Text>
        </View>
        <Pressable
          onPress={() => {
            setGofoodStr(String(recommendedGoFood));
            setGrabfoodStr(String(recommendedGrabFood));
            setShopeefoodStr(String(recommendedShopeeFood));
          }}
          style={styles.recChip}>
          <Text style={styles.recChipText}>Isi Saran Aman</Text>
        </Pressable>
      </View>

      {/* Recipe Mode */}
      <View style={styles.field}>
        <Text style={styles.label}>Resep Bahan</Text>
        <View style={styles.modeSwitch}>
          <Pressable
            onPress={() => setRecipeMode('auto')}
            style={[styles.modeBtn, recipeMode === 'auto' && styles.modeBtnActive]}>
            <Text style={[styles.modeText, recipeMode === 'auto' && styles.modeTextActive]}>
              Otomatis AI
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setRecipeMode('manual')}
            style={[styles.modeBtn, recipeMode === 'manual' && styles.modeBtnActive]}>
            <Text style={[styles.modeText, recipeMode === 'manual' && styles.modeTextActive]}>
              Pilih Bahan
            </Text>
          </Pressable>
        </View>

        {recipeMode === 'manual' ? (
          <View style={styles.ingPicker}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {ingredients.map((ing) => {
                const picked = manualRecipe.some((r) => r.ingredientId === ing.id);
                return (
                  <Pressable
                    key={ing.id}
                    onPress={() => toggleManualIng(ing.id)}
                    style={[styles.ingChip, picked && styles.ingChipActive]}>
                    <Text style={[styles.ingChipText, picked && { color: Palette.white }]}>
                      {ing.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {manualRecipe.map((line) => {
              const ing = ingredientsById[line.ingredientId];
              if (!ing) return null;
              const step = ing.baseUnit === 'pcs' ? 0.5 : 10;
              return (
                <View key={line.ingredientId} style={styles.ingRow}>
                  <Text style={styles.ingRowName}>{ing.name}</Text>
                  <View style={styles.stepper}>
                    <Pressable onPress={() => stepManualIng(line.ingredientId, -step)} style={styles.stepBtn}>
                      <MaterialCommunityIcons name="minus" size={13} color={Palette.textPrimary} />
                    </Pressable>
                    <Text style={styles.stepVal}>
                      {formatBaseQuantity(line.quantityBaseUnit, ing.baseUnit)}
                    </Text>
                    <Pressable onPress={() => stepManualIng(line.ingredientId, step)} style={styles.stepBtn}>
                      <MaterialCommunityIcons name="plus" size={13} color={Palette.textPrimary} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      {err ? <Text style={styles.errText}>{err}</Text> : null}

      <Pressable onPress={handleSubmit} style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}>
        <Text style={styles.submitBtnText}>
          {initialMenu ? 'Simpan Perubahan' : 'Simpan Produk'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
  },
  container: { width: '100%', maxWidth: MaxContentWidth, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    minHeight: 40,
  },
  addBtnText: { color: Palette.white, fontSize: 13, fontWeight: '700' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 11,
  },
  toastText: { fontSize: 13, fontWeight: '700', color: Palette.safeText },
  filterRow: { gap: 8 },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  filterPillActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  filterText: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  filterTextActive: { color: Palette.white, fontWeight: '700' },
  emptyCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  emptyBtn: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyBtnText: { color: Palette.white, fontSize: 13, fontWeight: '700' },
  listStack: { gap: 12 },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCol: { width: '49%', flexGrow: 1 },
  card: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 12,
  },
  cardDimmed: { opacity: 0.68 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumbWrap: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  infoCol: { flex: 1, gap: 4 },
  catLabel: { fontSize: 10, fontWeight: '700', color: Palette.textSecondary, textTransform: 'uppercase' },
  menuName: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 10,
  },
  priceCell: { width: '48%', flexGrow: 1, gap: 2 },
  hppInline: { fontSize: 12, color: Palette.textSecondary },
  hppInlineVal: {
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  priceLbl: { fontSize: 10, fontWeight: '600', color: Palette.textSecondary },
  priceVal: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusToggle: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  statusOn: { backgroundColor: Palette.safeBg, borderColor: Palette.safeBorder },
  statusOff: { backgroundColor: Palette.dangerBg, borderColor: Palette.dangerBorder },
  statusToggleText: { fontSize: 11, fontWeight: '700' },
  rightBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editBtnText: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  delBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.control,
    backgroundColor: Palette.dangerCard,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    backgroundColor: Palette.bgSurface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderDefault,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Palette.textPrimary },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formBody: { padding: 18, gap: 14, paddingBottom: 32 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photoPreview: {
    width: 82,
    height: 82,
    borderRadius: 16,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: '100%', height: '100%' },
  photoBtns: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    paddingHorizontal: 13,
    minHeight: 40,
  },
  photoBtnText: { color: Palette.white, fontSize: 13, fontWeight: '700' },
  photoBtnAlt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 13,
    minHeight: 40,
  },
  photoBtnAltText: { color: Palette.brandPrimary, fontSize: 13, fontWeight: '700' },
  removePhotoBtn: { justifyContent: 'center', paddingHorizontal: 8 },
  removePhotoText: { fontSize: 12, fontWeight: '700', color: Palette.dangerText },
  field: { gap: 6 },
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
  mono: { fontFamily: Fonts.mono, fontWeight: '700', fontVariant: ['tabular-nums'] },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  catChipActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  catChipText: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  catChipTextActive: { color: Palette.white, fontWeight: '700' },
  hppPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    padding: 12,
  },
  hppPreviewLbl: { fontSize: 11, fontWeight: '600', color: Palette.brandPrimary },
  hppPreviewVal: {
    fontSize: 18,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  recChip: {
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recChipText: { color: Palette.white, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 3,
    gap: 4,
  },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  modeBtnActive: { backgroundColor: Palette.brandPrimary },
  modeText: { fontSize: 12, fontWeight: '700', color: Palette.textSecondary },
  modeTextActive: { color: Palette.white },
  ingPicker: { gap: 8 },
  ingChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  ingChipActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  ingChipText: { fontSize: 11, fontWeight: '600', color: Palette.textPrimary },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.bgSubtle,
    borderRadius: Radii.control,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  ingRowName: { fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    minWidth: 46,
    textAlign: 'center',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  errText: { fontSize: 12, fontWeight: '700', color: Palette.dangerText },
  submitBtn: {
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { color: Palette.white, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.84 },
});
