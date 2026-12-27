import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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

import { Fonts, MaxContentWidth, Palette, Radii } from '@/constants/theme';
import { calcMenuHpp, getMenuPriceForChannel } from '@/engine/marginEngine';
import { useLabaJaga } from '@/store/LabaJagaContext';
import {
  OJOL_PLATFORMS,
  type PaymentMethod,
  type PosChannel,
  type PosTransaction,
} from '@/types/domain';
import { formatRelativeTime, formatRupiah } from '@/utils/format';
import { printPosReceipt, sharePosReceiptText } from '@/utils/receiptPrinter';

type PosTab = 'kasir' | 'riwayat';

const CHANNELS: { id: PosChannel; label: string }[] = [
  { id: 'offline', label: 'Warung' },
  { id: 'gofood', label: 'GoFood' },
  { id: 'grabfood', label: 'GrabFood' },
  { id: 'shopeefood', label: 'ShopeeFood' },
];

export default function PosScreen() {
  const { state, ingredientsById, todayPosSummary, recordPosTransaction } = useLabaJaga();
  const { width } = useWindowDimensions();
  const isWide = width >= 840;

  const [tab, setTab] = useState<PosTab>('kasir');
  const [channel, setChannel] = useState<PosChannel>('offline');
  const [cart, setCart] = useState<Record<number, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashInput, setCashInput] = useState('');
  const [receipt, setReceipt] = useState<PosTransaction | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const handlePrintReceipt = async (tx: PosTransaction) => {
    if (isPrinting) return;
    setIsPrinting(true);
    try {
      await printPosReceipt(tx, state.merchantName, state.merchantArea);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuka dialog cetak.';
      Alert.alert('Cetak Struk Gagal', msg);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleShareReceipt = async (tx: PosTransaction) => {
    try {
      await sharePosReceiptText(tx, state.merchantName, state.merchantArea);
    } catch {
      // Ignore cancel
    }
  };

  const openHistoryReceipt = (tx: PosTransaction) => {
    setReceipt(tx);
    setCheckoutOpen(true);
  };

  const handleSelectChannel = (next: PosChannel) => {
    setChannel(next);
    setPaymentMethod(next === 'offline' ? 'tunai' : 'ojol');
  };

  const changeQty = (menuId: number, delta: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setCart((prev) => {
      const next = (prev[menuId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: next };
    });
  };

  const cartSummary = useMemo(() => {
    let itemCount = 0;
    let subtotal = 0;
    let totalHpp = 0;
    const lines: { menuId: number; name: string; qty: number; unitPrice: number; unitHpp: number }[] = [];

    for (const m of state.menus) {
      const qty = cart[m.id] ?? 0;
      if (qty <= 0) continue;
      const unitPrice = getMenuPriceForChannel(m, channel);
      const unitHpp = Math.round(calcMenuHpp(m, state.recipeItems, ingredientsById).hppTotal);
      itemCount += qty;
      subtotal += unitPrice * qty;
      totalHpp += unitHpp * qty;
      lines.push({ menuId: m.id, name: m.name, qty, unitPrice, unitHpp });
    }

    const platformFee =
      channel === 'offline' || subtotal === 0
        ? 0
        : Math.round(
            subtotal * (OJOL_PLATFORMS[channel].commissionPct / 100) + OJOL_PLATFORMS[channel].fixedFee
          );
    const netRevenue = subtotal - platformFee;
    const netProfit = netRevenue - totalHpp;

    return { itemCount, subtotal, platformFee, netRevenue, totalHpp, netProfit, lines };
  }, [cart, state.menus, state.recipeItems, ingredientsById, channel]);

  const parsedCash = parseInt(cashInput.replace(/[^0-9]/g, ''), 10) || 0;
  const effectiveCash = parsedCash > 0 ? parsedCash : cartSummary.subtotal;
  const changeAmount = Math.max(0, effectiveCash - cartSummary.subtotal);

  const openCheckout = () => {
    setReceipt(null);
    setCashInput(String(cartSummary.subtotal));
    setPaymentMethod(channel === 'offline' ? 'tunai' : 'ojol');
    setCheckoutOpen(true);
  };

  const handleCompleteSale = () => {
    const tx = recordPosTransaction({
      channel,
      paymentMethod,
      items: cartSummary.lines.map((l) => ({ menuId: l.menuId, quantity: l.qty })),
      cashReceived: paymentMethod === 'tunai' ? effectiveCash : undefined,
    });
    if (!tx) return;
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setReceipt(tx);
    setCart({});
  };

  const closeModal = () => {
    setCheckoutOpen(false);
    setReceipt(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={Platform.OS === 'web' ? [] : ['top']}>
      <View style={styles.screenWrap}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Pressable onPress={() => router.push('/')} style={styles.backBtn}>
                  <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
                </Pressable>
                <Text style={styles.pageTitle}>Kasir POS</Text>
              </View>

              <Pressable
                onPress={() => router.push('/produk')}
                style={({ pressed }) => [styles.manageBtn, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="plus-box-outline" size={16} color={Palette.brandPrimary} />
                <Text style={styles.manageBtnText}>Menu</Text>
              </Pressable>
            </View>

            {/* Today Summary Bar */}
            <View style={styles.summaryCard}>
              <View style={styles.sumCell}>
                <Text style={styles.sumLbl}>Omzet Hari Ini</Text>
                <Text style={styles.sumVal}>{formatRupiah(todayPosSummary.grossSales)}</Text>
              </View>
              <View style={styles.sumDiv} />
              <View style={styles.sumCell}>
                <Text style={styles.sumLbl}>Laba Bersih</Text>
                <Text style={[styles.sumVal, { color: '#A7F3D0' }]}>
                  {formatRupiah(todayPosSummary.netProfit)}
                </Text>
              </View>
              <View style={styles.sumDiv} />
              <View style={[styles.sumCell, { flex: 0.65 }]}>
                <Text style={styles.sumLbl}>Order</Text>
                <Text style={styles.sumVal}>{todayPosSummary.orderCount}</Text>
              </View>
            </View>

            {/* Switcher: Kasir | Riwayat */}
            <View style={styles.tabSwitch}>
              <Pressable
                onPress={() => setTab('kasir')}
                style={[styles.tabBtn, tab === 'kasir' && styles.tabBtnActive]}>
                <Text style={[styles.tabText, tab === 'kasir' && styles.tabTextActive]}>Kasir</Text>
              </Pressable>
              <Pressable
                onPress={() => setTab('riwayat')}
                style={[styles.tabBtn, tab === 'riwayat' && styles.tabBtnActive]}>
                <Text style={[styles.tabText, tab === 'riwayat' && styles.tabTextActive]}>
                  Riwayat ({state.posTransactions?.length ?? 0})
                </Text>
              </Pressable>
            </View>

            {tab === 'kasir' ? (
              <>
                {/* Sales Channel Selector */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.channelRow}>
                  {CHANNELS.map((ch) => {
                    const active = channel === ch.id;
                    return (
                      <Pressable
                        key={ch.id}
                        onPress={() => handleSelectChannel(ch.id)}
                        style={[styles.chPill, active && styles.chPillActive]}>
                        <Text style={[styles.chText, active && styles.chTextActive]}>{ch.label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Product Grid */}
                <View style={styles.grid}>
                  {state.menus.map((menu) => {
                    const qty = cart[menu.id] ?? 0;
                    const price = getMenuPriceForChannel(menu, channel);
                    const available = menu.isAvailable ?? true;

                    return (
                      <Pressable
                        key={menu.id}
                        disabled={!available}
                        onPress={() => changeQty(menu.id, 1)}
                        style={({ pressed }) => [
                          styles.productCard,
                          isWide ? styles.productWide : styles.productMobile,
                          qty > 0 && styles.productSelected,
                          !available && styles.productDisabled,
                          pressed && styles.pressed,
                        ]}>
                        <View style={styles.pThumb}>
                          {menu.imageUri ? (
                            <Image source={{ uri: menu.imageUri }} style={styles.pImg} contentFit="cover" />
                          ) : (
                            <MaterialCommunityIcons
                              name={menu.category === 'Minuman' ? 'cup' : 'food'}
                              size={26}
                              color={Palette.brandPrimary}
                            />
                          )}
                          {!available ? (
                            <View style={styles.habisOverlay}>
                              <Text style={styles.habisText}>Habis</Text>
                            </View>
                          ) : null}
                        </View>

                        <Text style={styles.pName} numberOfLines={2}>
                          {menu.name}
                        </Text>
                        <Text style={styles.pPrice}>{formatRupiah(price)}</Text>

                        {qty > 0 ? (
                          <View style={styles.qtyRow}>
                            <Pressable onPress={() => changeQty(menu.id, -1)} style={styles.qBtn}>
                              <MaterialCommunityIcons name="minus" size={14} color={Palette.textPrimary} />
                            </Pressable>
                            <Text style={styles.qVal}>{qty}</Text>
                            <Pressable onPress={() => changeQty(menu.id, 1)} style={[styles.qBtn, styles.qBtnAdd]}>
                              <MaterialCommunityIcons name="plus" size={14} color={Palette.white} />
                            </Pressable>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.histList}>
                {(state.posTransactions ?? []).length === 0 ? (
                  <Text style={styles.emptyHist}>Belum ada transaksi kasir.</Text>
                ) : (
                  (state.posTransactions ?? []).map((tx) => (
                    <Pressable
                      key={tx.id}
                      onPress={() => openHistoryReceipt(tx)}
                      style={({ pressed }) => [styles.histCard, pressed && styles.pressed]}>
                      <View style={styles.histTop}>
                        <View style={{ gap: 2 }}>
                          <Text style={styles.histOrder}>{tx.orderNumber}</Text>
                          <Text style={styles.histMeta}>
                            {CHANNELS.find((c) => c.id === tx.channel)?.label ?? tx.channel} •{' '}
                            {tx.paymentMethod.toUpperCase()} • {formatRelativeTime(tx.recordedAt)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 2 }}>
                          <Text style={styles.histTotal}>{formatRupiah(tx.subtotal)}</Text>
                          <Text style={styles.histProfit}>
                            Laba {formatRupiah(tx.netProfit, { showSign: true })}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.histItems} numberOfLines={2}>
                        {tx.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </Text>
                      <View style={styles.histFooter}>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handlePrintReceipt(tx);
                          }}
                          style={({ pressed }) => [styles.histPrintBtn, pressed && styles.pressed]}>
                          <MaterialCommunityIcons
                            name="printer-outline"
                            size={15}
                            color={Palette.brandPrimary}
                          />
                          <Text style={styles.histPrintText}>Cetak Struk</Text>
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void handleShareReceipt(tx);
                          }}
                          style={({ pressed }) => [styles.histShareBtn, pressed && styles.pressed]}>
                          <MaterialCommunityIcons
                            name="share-variant-outline"
                            size={15}
                            color={Palette.textSecondary}
                          />
                          <Text style={styles.histShareText}>Bagikan</Text>
                        </Pressable>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Sticky Bottom Checkout Bar */}
        {tab === 'kasir' && cartSummary.itemCount > 0 ? (
          <View style={styles.checkoutBarWrap}>
            <Pressable onPress={openCheckout} style={({ pressed }) => [styles.checkoutBar, pressed && styles.pressed]}>
              <View style={styles.checkoutLeft}>
                <Text style={styles.checkoutCount}>{cartSummary.itemCount} item</Text>
                <Text style={styles.checkoutTotal}>{formatRupiah(cartSummary.subtotal)}</Text>
              </View>
              <View style={styles.checkoutCta}>
                <Text style={styles.checkoutCtaText}>Bayar →</Text>
              </View>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Checkout & Digital Receipt Modal */}
      <Modal visible={checkoutOpen} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{receipt ? 'Struk Digital' : 'Pembayaran'}</Text>
              <Pressable onPress={closeModal} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color={Palette.textSecondary} />
              </Pressable>
            </View>

            {receipt ? (
              <ScrollView contentContainerStyle={styles.modalBody}>
                <View style={styles.receiptHead}>
                  <MaterialCommunityIcons name="check-circle" size={40} color={Palette.brandAccent} />
                  <Text style={styles.receiptOrder}>{receipt.orderNumber}</Text>
                  <Text style={styles.receiptMerchant}>{state.merchantName}</Text>
                </View>

                <View style={styles.receiptBox}>
                  {receipt.items.map((it) => (
                    <View key={it.menuId} style={styles.wfRow}>
                      <Text style={styles.wfLabel}>
                        {it.quantity}× {it.name}
                      </Text>
                      <Text style={styles.wfVal}>{formatRupiah(it.unitPrice * it.quantity)}</Text>
                    </View>
                  ))}
                  <View style={styles.divider} />
                  <View style={styles.wfRow}>
                    <Text style={styles.wfBold}>Total</Text>
                    <Text style={styles.wfBoldVal}>{formatRupiah(receipt.subtotal)}</Text>
                  </View>
                  {receipt.platformFee > 0 ? (
                    <View style={styles.wfRow}>
                      <Text style={styles.wfLabel}>Potongan Ojol</Text>
                      <Text style={[styles.wfVal, { color: Palette.dangerText }]}>
                        -{formatRupiah(receipt.platformFee)}
                      </Text>
                    </View>
                  ) : null}
                  {receipt.changeAmount !== undefined ? (
                    <View style={styles.wfRow}>
                      <Text style={styles.wfLabel}>Kembalian</Text>
                      <Text style={styles.wfVal}>{formatRupiah(receipt.changeAmount)}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.profitBadge}>
                  <Text style={styles.profitBadgeText}>
                    Laba Bersih Transaksi: {formatRupiah(receipt.netProfit, { showSign: true })}
                  </Text>
                </View>

                <View style={styles.receiptActionRow}>
                  <Pressable
                    onPress={() => void handlePrintReceipt(receipt)}
                    disabled={isPrinting}
                    style={({ pressed }) => [
                      styles.printBtn,
                      isPrinting && { opacity: 0.7 },
                      pressed && styles.pressed,
                    ]}>
                    {isPrinting ? (
                      <ActivityIndicator color={Palette.white} size="small" />
                    ) : (
                      <MaterialCommunityIcons name="printer" size={18} color={Palette.white} />
                    )}
                    <Text style={styles.printBtnText}>
                      {isPrinting ? 'Menyiapkan...' : 'Cetak Struk'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleShareReceipt(receipt)}
                    style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons
                      name="share-variant-outline"
                      size={18}
                      color={Palette.brandPrimary}
                    />
                    <Text style={styles.shareBtnText}>Bagikan</Text>
                  </Pressable>
                </View>

                <Pressable onPress={closeModal} style={styles.secondaryCloseBtn}>
                  <Text style={styles.secondaryCloseText}>Transaksi Baru</Text>
                </Pressable>
              </ScrollView>
            ) : (
              <ScrollView contentContainerStyle={styles.modalBody}>
                <View style={styles.receiptBox}>
                  {cartSummary.lines.map((l) => (
                    <View key={l.menuId} style={styles.wfRow}>
                      <Text style={styles.wfLabel}>
                        {l.qty}× {l.name}
                      </Text>
                      <Text style={styles.wfVal}>{formatRupiah(l.unitPrice * l.qty)}</Text>
                    </View>
                  ))}
                  <View style={styles.divider} />
                  <View style={styles.wfRow}>
                    <Text style={styles.wfBold}>Total Bayar</Text>
                    <Text style={styles.wfBoldVal}>{formatRupiah(cartSummary.subtotal)}</Text>
                  </View>
                  {cartSummary.platformFee > 0 ? (
                    <View style={styles.wfRow}>
                      <Text style={styles.wfLabel}>Biaya Platform Ojol</Text>
                      <Text style={[styles.wfVal, { color: Palette.dangerText }]}>
                        -{formatRupiah(cartSummary.platformFee)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.wfRow}>
                    <Text style={styles.wfLabel}>Estimasi Laba Bersih</Text>
                    <Text
                      style={[
                        styles.wfVal,
                        { color: cartSummary.netProfit >= 0 ? Palette.brandAccent : Palette.dangerText },
                      ]}>
                      {formatRupiah(cartSummary.netProfit, { showSign: true })}
                    </Text>
                  </View>
                </View>

                {/* Payment Method */}
                <View style={styles.payMethodRow}>
                  {channel === 'offline' ? (
                    <>
                      <Pressable
                        onPress={() => setPaymentMethod('tunai')}
                        style={[styles.pmBtn, paymentMethod === 'tunai' && styles.pmBtnActive]}>
                        <Text style={[styles.pmText, paymentMethod === 'tunai' && styles.pmTextActive]}>
                          Tunai
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setPaymentMethod('qris')}
                        style={[styles.pmBtn, paymentMethod === 'qris' && styles.pmBtnActive]}>
                        <Text style={[styles.pmText, paymentMethod === 'qris' && styles.pmTextActive]}>
                          QRIS
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <View style={[styles.pmBtn, styles.pmBtnActive]}>
                      <Text style={[styles.pmText, styles.pmTextActive]}>
                        Otomatis {CHANNELS.find((c) => c.id === channel)?.label}
                      </Text>
                    </View>
                  )}
                </View>

                {paymentMethod === 'tunai' ? (
                  <View style={{ gap: 8 }}>
                    <View style={styles.quickCashRow}>
                      {[cartSummary.subtotal, 20000, 50000, 100000].map((amt, idx) => (
                        <Pressable
                          key={`${amt}-${idx}`}
                          onPress={() => setCashInput(String(amt))}
                          style={styles.cashChip}>
                          <Text style={styles.cashChipText}>
                            {idx === 0 ? 'Uang Pas' : formatRupiah(amt)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={cashInput}
                      onChangeText={setCashInput}
                      keyboardType="number-pad"
                      style={styles.cashInput}
                      placeholder="Uang diterima"
                    />
                    <Text style={styles.changeText}>
                      Kembalian: <Text style={styles.changeVal}>{formatRupiah(changeAmount)}</Text>
                    </Text>
                  </View>
                ) : null}

                <Pressable onPress={handleCompleteSale} style={({ pressed }) => [styles.payBtn, pressed && styles.pressed]}>
                  <Text style={styles.payBtnText}>Selesaikan Transaksi</Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bgCanvas },
  screenWrap: { flex: 1, position: 'relative' },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 108,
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
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    minHeight: 38,
  },
  manageBtnText: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  sumCell: { flex: 1, alignItems: 'center', gap: 3 },
  sumLbl: { fontSize: 10, fontWeight: '600', color: '#D1FAE5' },
  sumVal: {
    fontSize: 15,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
  },
  sumDiv: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.18)' },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 4,
    gap: 6,
  },
  tabBtn: { flex: 1, minHeight: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabBtnActive: { backgroundColor: Palette.brandPrimary },
  tabText: { fontSize: 13, fontWeight: '700', color: Palette.textSecondary },
  tabTextActive: { color: Palette.white },
  channelRow: { gap: 8 },
  chPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
  },
  chPillActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  chText: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  chTextActive: { color: Palette.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  productCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 12,
    gap: 8,
  },
  productMobile: { width: '48.4%' },
  productWide: { width: '23.8%', flexGrow: 1 },
  productSelected: { borderColor: Palette.brandPrimary, backgroundColor: Palette.brandTint },
  productDisabled: { opacity: 0.5 },
  pThumb: {
    width: '100%',
    height: 82,
    borderRadius: 12,
    backgroundColor: Palette.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  pImg: { width: '100%', height: '100%' },
  habisOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(24,24,27,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habisText: { color: Palette.white, fontSize: 12, fontWeight: '800' },
  pName: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: Palette.textPrimary },
  pPrice: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  qBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qBtnAdd: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  qVal: { fontSize: 14, fontFamily: Fonts.mono, fontWeight: '800', color: Palette.textPrimary },
  checkoutBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    alignItems: 'center',
  },
  checkoutBar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    minHeight: 58,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.card,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkoutLeft: { gap: 1 },
  checkoutCount: { fontSize: 11, fontWeight: '600', color: '#D1FAE5' },
  checkoutTotal: {
    fontSize: 18,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.white,
    fontVariant: ['tabular-nums'],
  },
  checkoutCta: {
    backgroundColor: Palette.white,
    borderRadius: Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  checkoutCtaText: { fontSize: 13, fontWeight: '800', color: Palette.brandPrimary },
  histList: { gap: 10 },
  emptyHist: { fontSize: 13, color: Palette.textMuted, textAlign: 'center', padding: 24 },
  histCard: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.card,
    padding: 14,
    gap: 6,
  },
  histTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  histOrder: { fontSize: 14, fontFamily: Fonts.mono, fontWeight: '800', color: Palette.textPrimary },
  histMeta: { fontSize: 11, color: Palette.textSecondary },
  histTotal: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  histProfit: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandAccent,
    fontVariant: ['tabular-nums'],
  },
  histItems: { fontSize: 12, color: Palette.textSecondary },
  histFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: Palette.borderDefault,
  },
  histPrintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  histPrintText: { fontSize: 12, fontWeight: '700', color: Palette.brandPrimary },
  histShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  histShareText: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  receiptActionRow: { flexDirection: 'row', gap: 10 },
  printBtn: {
    flex: 1.4,
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  printBtnText: { color: Palette.white, fontSize: 14, fontWeight: '700' },
  shareBtn: {
    flex: 1,
    minHeight: 50,
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  shareBtnText: { color: Palette.brandPrimary, fontSize: 14, fontWeight: '700' },
  secondaryCloseBtn: {
    minHeight: 46,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryCloseText: { color: Palette.textPrimary, fontSize: 14, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,24,27,0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '88%',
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
  modalBody: { padding: 18, gap: 14, paddingBottom: 32 },
  receiptHead: { alignItems: 'center', gap: 4 },
  receiptOrder: { fontSize: 18, fontFamily: Fonts.mono, fontWeight: '800', color: Palette.textPrimary },
  receiptMerchant: { fontSize: 13, color: Palette.textSecondary },
  receiptBox: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 14,
    gap: 8,
  },
  wfRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  wfLabel: { fontSize: 13, color: Palette.textSecondary, flex: 1 },
  wfVal: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '600',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  wfBold: { fontSize: 14, fontWeight: '800', color: Palette.textPrimary },
  wfBoldVal: {
    fontSize: 15,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  divider: { height: 1, backgroundColor: Palette.borderDefault, marginVertical: 2 },
  profitBadge: {
    backgroundColor: Palette.safeBg,
    borderWidth: 1,
    borderColor: Palette.safeBorder,
    borderRadius: Radii.control,
    padding: 12,
    alignItems: 'center',
  },
  profitBadgeText: {
    fontSize: 13,
    fontFamily: Fonts.mono,
    fontWeight: '800',
    color: Palette.safeText,
    fontVariant: ['tabular-nums'],
  },
  payMethodRow: { flexDirection: 'row', gap: 8 },
  pmBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.control,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    backgroundColor: Palette.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pmBtnActive: { backgroundColor: Palette.brandPrimary, borderColor: Palette.brandPrimary },
  pmText: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  pmTextActive: { color: Palette.white },
  quickCashRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cashChip: {
    backgroundColor: Palette.brandTint,
    borderWidth: 1,
    borderColor: Palette.brandBorder,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  cashChipText: { fontSize: 12, fontFamily: Fonts.mono, fontWeight: '700', color: Palette.brandPrimary },
  cashInput: {
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radii.control,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  changeText: { fontSize: 13, color: Palette.textSecondary },
  changeVal: { fontFamily: Fonts.mono, fontWeight: '800', color: Palette.brandPrimary },
  payBtn: {
    minHeight: 50,
    backgroundColor: Palette.brandPrimary,
    borderRadius: Radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: { color: Palette.white, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.84 },
});
