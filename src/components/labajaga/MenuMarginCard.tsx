import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { MarginZonePill } from '@/components/labajaga/MarginZonePill';
import { Fonts, MarginZones, Palette, Radii } from '@/constants/theme';
import { type MenuMarginReport } from '@/types/domain';
import { formatBaseQuantity, formatPercent, formatRupiah } from '@/utils/format';

interface MenuMarginCardProps {
  report: MenuMarginReport;
  onApplySafePrice: (report: MenuMarginReport) => void;
  onUpdateRecipeQty: (menuId: number, ingredientId: number, newQty: number) => void;
  onSimulateMenu: (menuId: number) => void;
}

export function MenuMarginCard({
  report,
  onApplySafePrice,
  onUpdateRecipeQty,
  onSimulateMenu,
}: MenuMarginCardProps) {
  const [expanded, setExpanded] = useState(false);
  const zoneToken = MarginZones[report.zone];
  const needsAction = report.zone !== 'AMAN' && report.priceDelta > 0;

  const handleApply = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    onApplySafePrice(report);
  };

  const handleStep = (ingredientId: number, currentQty: number, step: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onUpdateRecipeQty(report.menu.id, ingredientId, Math.max(1, currentQty + step));
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: zoneToken.cardBg,
          borderColor: zoneToken.cardBorder,
        },
      ]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.category}>{report.menu.category.toUpperCase()}</Text>
          <Text style={styles.menuName}>{report.menu.name}</Text>
        </View>
        <MarginZonePill zone={report.zone} />
      </View>

      {/* Aligned Tabular-Nums Accounting Strip */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Harga {report.platform.name}</Text>
          <Text style={styles.metricValue}>{formatRupiah(report.sellingPrice)}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>HPP / Porsi</Text>
          <Text style={styles.metricValue}>{formatRupiah(report.hppTotal)}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Uang Cair</Text>
          <Text style={styles.metricValue}>{formatRupiah(report.netPayout)}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Laba Bersih</Text>
          <Text
            style={[
              styles.metricValue,
              {
                color:
                  report.zone === 'BONCOS'
                    ? Palette.dangerText
                    : report.zone === 'WASPADA'
                      ? Palette.warningText
                      : Palette.brandAccent,
              },
            ]}>
            {formatRupiah(report.netProfit, { showSign: true })}
          </Text>
          <Text
            style={[
              styles.marginSub,
              {
                color:
                  report.zone === 'BONCOS'
                    ? Palette.dangerText
                    : report.zone === 'WASPADA'
                      ? Palette.warningText
                      : Palette.brandAccent,
              },
            ]}>
            {formatPercent(report.netMarginPct)}
          </Text>
        </View>
      </View>

      {/* Direct Action CTA beside Zona Boncos / Waspada — never buried in dropdown! */}
      {needsAction ? (
        <View style={styles.actionBox}>
          <Text style={styles.actionHint}>
            {report.zone === 'BONCOS'
              ? `Naikkan ${formatRupiah(report.priceDelta)} untuk keluar dari boncos (estimasi +${formatRupiah(report.monthlyImpactIfFixed)}/bln)`
              : `Naikkan ke ${formatRupiah(report.recommendedPrice)} agar margin tembus target ${report.menu.targetMarginPct}%`}
          </Text>
          <Pressable
            onPress={handleApply}
            style={({ pressed }) => [
              styles.applyBtn,
              report.zone === 'BONCOS' ? styles.applyBtnDanger : styles.applyBtnEmerald,
              pressed && styles.pressed,
            ]}>
            <MaterialCommunityIcons name="check-decagram" size={18} color={Palette.white} />
            <Text style={styles.applyBtnText}>
              Terapkan Harga Aman → {formatRupiah(report.recommendedPrice)}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Secondary Row: Recipe Breakdown Toggle & Simulator Shortcut */}
      <View style={styles.footerRow}>
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
          <MaterialCommunityIcons
            name={expanded ? 'chevron-up' : 'format-list-bulleted'}
            size={16}
            color={Palette.brandPrimary}
          />
          <Text style={styles.ghostBtnText}>
            {expanded ? 'Tutup Resep & HPP' : 'Bedah HPP & Gramasi'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onSimulateMenu(report.menu.id)}
          style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="calculator-variant" size={16} color={Palette.textPrimary} />
          <Text style={[styles.ghostBtnText, { color: Palette.textPrimary }]}>Simulasi Promo</Text>
        </Pressable>
      </View>

      {/* Expandable Recipe Editor (FR-08 Interactive Gramasi Steppers) */}
      {expanded ? (
        <View style={styles.recipePanel}>
          <Text style={styles.recipeTitle}>Komposisi Resep (per porsi)</Text>
          {report.ingredientBreakdown.map((line) => {
            const step = line.baseUnit === 'pcs' ? 0.5 : 10;
            return (
              <View key={line.ingredientId} style={styles.recipeRow}>
                <View style={styles.recipeNameCol}>
                  <Text style={styles.recipeIngName}>{line.name}</Text>
                  <Text style={styles.recipeUnitPrice}>
                    {formatRupiah(line.costPerBaseUnit)}/{line.baseUnit}
                  </Text>
                </View>

                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => handleStep(line.ingredientId, line.quantityBaseUnit, -step)}
                    style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="minus" size={14} color={Palette.textPrimary} />
                  </Pressable>
                  <Text style={styles.stepValue}>
                    {formatBaseQuantity(line.quantityBaseUnit, line.baseUnit)}
                  </Text>
                  <Pressable
                    onPress={() => handleStep(line.ingredientId, line.quantityBaseUnit, step)}
                    style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}>
                    <MaterialCommunityIcons name="plus" size={14} color={Palette.textPrimary} />
                  </Pressable>
                </View>

                <Text style={styles.recipeLineCost}>{formatRupiah(line.lineCost)}</Text>
              </View>
            );
          })}

          <View style={styles.recipeDivider} />
          <View style={styles.recipeSummaryRow}>
            <Text style={styles.recipeSummaryLabel}>Overhead gas & kemasan</Text>
            <Text style={styles.recipeLineCost}>{formatRupiah(report.overheadCost)}</Text>
          </View>
          <View style={styles.recipeSummaryRow}>
            <Text style={styles.recipeTotalLabel}>Total HPP Dinamis</Text>
            <Text style={styles.recipeTotalValue}>{formatRupiah(report.hppTotal)}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.card,
    padding: 16,
    gap: 12,
    shadowColor: '#18181B',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  category: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: Palette.textSecondary,
  },
  menuName: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.2,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 10,
  },
  metricCell: {
    minWidth: '45%',
    flexGrow: 1,
    gap: 2,
  },
  metricLabel: {
    fontSize: 11,
    color: Palette.textSecondary,
    fontWeight: '500',
  },
  metricValue: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  marginSub: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actionBox: {
    gap: 8,
  },
  actionHint: {
    fontSize: 12,
    color: Palette.textSecondary,
    lineHeight: 17,
  },
  applyBtn: {
    minHeight: 48,
    borderRadius: Radii.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  applyBtnDanger: {
    backgroundColor: '#991B1B',
  },
  applyBtnEmerald: {
    backgroundColor: Palette.brandPrimary,
  },
  applyBtnText: {
    color: Palette.white,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.borderDefault,
    paddingTop: 10,
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: Radii.control,
    minHeight: 36,
  },
  ghostBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.brandPrimary,
  },
  recipePanel: {
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.control,
    padding: 12,
    gap: 8,
  },
  recipeTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: Palette.textSecondary,
  },
  recipeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recipeNameCol: {
    flex: 1,
  },
  recipeIngName: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  recipeUnitPrice: {
    fontSize: 11,
    fontFamily: Fonts.mono,
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.bgSubtle,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    borderRadius: Radii.pill,
    padding: 3,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: Radii.pill,
    backgroundColor: Palette.bgSurface,
    borderWidth: 1,
    borderColor: Palette.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 46,
    textAlign: 'center',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  recipeLineCost: {
    minWidth: 68,
    textAlign: 'right',
    fontSize: 12,
    fontFamily: Fonts.mono,
    fontWeight: '600',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  recipeDivider: {
    height: 1,
    backgroundColor: Palette.borderDefault,
    marginVertical: 2,
  },
  recipeSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recipeSummaryLabel: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
  recipeTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textPrimary,
  },
  recipeTotalValue: {
    fontSize: 14,
    fontFamily: Fonts.mono,
    fontWeight: '700',
    color: Palette.brandPrimary,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.82,
  },
});
